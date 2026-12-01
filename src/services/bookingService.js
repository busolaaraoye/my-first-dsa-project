
import {
    BOOKING_STATES,
    transitionBooking,
} from "../domain/bookingStateMachine.js";

import { DomainError } from "../domain/errors.js";
import {
    createId,
    createBookingReference,
} from "../domain/ids.js";

export function createBookingService(repository, paymentGateway) {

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

    return {
        async createBooking(tierId, quantity, userId) {
            if (!userId) {
                throw new DomainError("User ID is required", "UNAUTHENTICATED");
            }

            if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
                throw new DomainError(
                    "Quantity must be a whole number from 1 to 10",
                    "INVALID_QUANTITY"
                );
            }

            const { event, tier } = await findEventAndTier(tierId);

            if (event.status !== "PUBLISHED") {
                throw new DomainError("Event is not published", "INVALID_STATE");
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

        async cancelBooking(reference, userId) {
            const booking = await repository.getBookingByReference(reference);

            if (!booking) {
                throw new DomainError("Booking not found", "NOT_FOUND");
            }

            checkOwnership(booking, userId);

            if (booking.status !== BOOKING_STATES.PENDING) {
                throw new DomainError(
                    "Only unpaid bookings can be cancelled",
                    "INVALID_STATE"
                );
            }

            const updatedBooking = transitionBooking(
                booking,
                BOOKING_STATES.CANCELLED
            );

            await repository.releaseSeats(booking.tierId, booking.quantity);
            await repository.updateBooking(reference, updatedBooking);

            return updatedBooking;
        },

        async payBooking(reference, paymentToken, userId) {
            const booking = await repository.getBookingByReference(reference);

            if (!booking) {
                throw new DomainError("Booking not found", "NOT_FOUND");
            }

            checkOwnership(booking, userId);

            if (booking.status !== BOOKING_STATES.PENDING) {
                throw new DomainError(
                    "Only pending bookings can be paid",
                    "INVALID_TRANSITION"
                );
            }

            const payment = await paymentGateway.charge(paymentToken);

            if (!payment.success) {
                throw new DomainError(payment.message, "PAYMENT_DECLINED");
            }

            const updatedBooking = transitionBooking(
                booking,
                BOOKING_STATES.PAID
            );

            updatedBooking.paymentReference = payment.reference;

            await repository.updateBooking(reference, updatedBooking);

            return updatedBooking;
        },
    };
}
