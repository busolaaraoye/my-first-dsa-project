import { calculateRefund } from "../domain/refundPolicy.js";
import { createTicketToken } from "../lib/ticketToken.js";

import {
    BOOKING_STATES,
    transitionBooking,
} from "../domain/bookingStateMachine.js";

import { DomainError } from "../domain/errors.js";

import {
    createId,
    createBookingReference,
} from "../domain/ids.js";

const BOOKING_EXPIRY_MS = 15 * 60 * 1000;

export function createBookingService(
    repository,
    paymentGateway,
    clock = { now: () => new Date() }
) {
    async function findEventAndTier(tierId) {
        const events = await repository.listEvents();

        for (const event of events) {
            const tier = event.tiers.get(tierId);

            if (tier) {
                return { event, tier };
            }
        }

        throw new DomainError("Ticket tier not found", "NOT_FOUND");
    }

    function checkOwnership(booking, userId) {
        if (!userId) {
            throw new DomainError("User ID is required", "UNAUTHENTICATED");
        }

        if (booking.userId !== userId) {
            throw new DomainError(
                "You cannot access this booking",
                "FORBIDDEN"
            );
        }
    }

    async function checkBookingExpiry(booking, reference) {
        if (!booking.createdAt) {
            return;
        }

        const createdTime = new Date(booking.createdAt).getTime();

        if (!Number.isFinite(createdTime)) {
            return;
        }

        if (clock.now().getTime() - createdTime < BOOKING_EXPIRY_MS) {
            return;
        }

        if (booking.status === BOOKING_STATES.CANCELLED) {
            throw new DomainError(
                "This booking has expired",
                "BOOKING_EXPIRED"
            );
        }

        if (booking.status !== BOOKING_STATES.PENDING) {
            return;
        }

        const updatedBooking = transitionBooking(
            booking,
            BOOKING_STATES.CANCELLED
        );

        await repository.cancelBookingAndReleaseSeats(
            reference,
            BOOKING_STATES.PENDING,
            updatedBooking
        );

        throw new DomainError(
            "This booking has expired",
            "BOOKING_EXPIRED"
        );
    }

    return {
        async createBooking(tierId, quantity, userId) {
            if (!userId) {
                throw new DomainError(
                    "User ID is required",
                    "UNAUTHENTICATED"
                );
            }

            if (
                !Number.isInteger(quantity) ||
                quantity < 1 ||
                quantity > 10
            ) {
                throw new DomainError(
                    "Quantity must be a whole number from 1 to 10",
                    "INVALID_QUANTITY"
                );
            }

            const { event, tier } = await findEventAndTier(tierId);

            if (event.status !== "PUBLISHED") {
                throw new DomainError(
                    "Event is not published",
                    "INVALID_STATE"
                );
            }

            if (!Number.isInteger(tier.price) || tier.price < 0) {
                throw new DomainError(
                    "Ticket price must be a valid whole number",
                    "VALIDATION"
                );
            }

            await repository.reserveSeats(tierId, quantity);

            const booking = {
                id: createId(),
                reference: createBookingReference(),
                eventId: event.id,
                tierId: tier.id,
                customerName: userId,
                userId,
                quantity,
                totalPrice: tier.price * quantity,
                status: BOOKING_STATES.PENDING,
                createdAt: clock.now().toISOString(),
            };

            await repository.saveBooking(booking);

            return booking;
        },

        async getBooking(reference, userId) {
            const booking = await repository.getBookingByReference(reference);

            if (!booking) {
                throw new DomainError("Booking not found", "NOT_FOUND");
            }

            checkOwnership(booking, userId);

            return booking;
        },

        async getRefundPreview(reference, userId) {
            const booking = await repository.getBookingByReference(reference);

            if (!booking) {
                throw new DomainError("Booking not found", "NOT_FOUND");
            }

            checkOwnership(booking, userId);

            if (
                booking.status !== BOOKING_STATES.PENDING &&
                booking.status !== BOOKING_STATES.PAID
            ) {
                throw new DomainError(
                    "This booking cannot be cancelled",
                    "INVALID_STATE"
                );
            }

            if (booking.status === BOOKING_STATES.PENDING) {
                return { refundAmountCents: 0 };
            }

            const { event } = await findEventAndTier(booking.tierId);

            const refundAmountCents = calculateRefund({
                amountCents: booking.totalPrice,
                startsAt: event.date,
                now: clock.now(),
            });

            return { refundAmountCents };
        },

        async cancelBooking(reference, userId) {
            const booking = await repository.getBookingByReference(reference);

            if (!booking) {
                throw new DomainError("Booking not found", "NOT_FOUND");
            }

            checkOwnership(booking, userId);

            if (
                booking.status !== BOOKING_STATES.PENDING &&
                booking.status !== BOOKING_STATES.PAID
            ) {
                throw new DomainError(
                    "This booking cannot be cancelled",
                    "INVALID_STATE"
                );
            }

            let refundAmountCents = 0;

            if (booking.status === BOOKING_STATES.PAID) {
                const { event } = await findEventAndTier(booking.tierId);

                refundAmountCents = calculateRefund({
                    amountCents: booking.totalPrice,
                    startsAt: event.date,
                    now: clock.now(),
                });
            }

            const previousStatus = booking.status;

            const nextStatus =
                previousStatus === BOOKING_STATES.PAID &&
                refundAmountCents > 0
                    ? BOOKING_STATES.REFUNDED
                    : BOOKING_STATES.CANCELLED;

            const updatedBooking = transitionBooking(
                booking,
                nextStatus
            );

            updatedBooking.refundAmountCents = refundAmountCents;

            const cancelled =
                await repository.cancelBookingAndReleaseSeats(
                    reference,
                    previousStatus,
                    updatedBooking
                );

            if (!cancelled) {
                throw new DomainError(
                    "Booking has already been cancelled",
                    "INVALID_STATE"
                );
            }

            if (
                previousStatus === BOOKING_STATES.PAID &&
                refundAmountCents > 0
            ) {
                const refund = await paymentGateway.refund(
                    booking.paymentReference,
                    refundAmountCents
                );

                if (!refund.success) {
                    throw new DomainError(
                        refund.message || "Refund failed",
                        "REFUND_FAILED"
                    );
                }

                updatedBooking.refundReference = refund.reference;

                await repository.updateBooking(
                    reference,
                    updatedBooking
                );
            }

            return updatedBooking;
        },

        async payBooking(reference, paymentToken, userId) {
            const booking = await repository.getBookingByReference(reference);

            if (!booking) {
                throw new DomainError("Booking not found", "NOT_FOUND");
            }

            checkOwnership(booking, userId);

            await checkBookingExpiry(booking, reference);

            if (booking.status !== BOOKING_STATES.PENDING) {
                throw new DomainError(
                    "Only pending bookings can be paid",
                    "INVALID_TRANSITION"
                );
            }

            const payment = await paymentGateway.charge(paymentToken);

            if (!payment.success) {
                throw new DomainError(
                    payment.message,
                    "PAYMENT_DECLINED"
                );
            }

            const updatedBooking = transitionBooking(
                booking,
                BOOKING_STATES.PAID
            );

            updatedBooking.paymentReference = payment.reference;
            updatedBooking.ticketToken = createTicketToken(
                booking.reference,
                clock.now().getTime()
            );

            await repository.updateBooking(reference, updatedBooking);

            return updatedBooking;
        },
    };
}
