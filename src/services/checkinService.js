import { verifyTicketToken } from "../lib/ticketToken.js";
import { DomainError } from "../domain/errors.js";

export function createCheckinService(repository) {
    return {
        async checkIn(token, eventId, user) {
            if (user?.role !== "staff") {
                throw new DomainError(
                    "Only staff can check in tickets",
                    "FORBIDDEN"
                );
            }

            if (!eventId || typeof eventId !== "string") {
                throw new DomainError("A valid event ID is required", "BAD_REQUEST");
            }

            const assigned = await repository.isStaffAssignedToEvent(
                user.id,
                eventId
            );

            if (!assigned) {
                throw new DomainError(
                    "You are not assigned to this event",
                    "FORBIDDEN"
                );
            }

            const ticket = verifyTicketToken(token);

            if (!ticket) {
                throw new DomainError("Invalid ticket code", "INVALID_TICKET");
            }

            const booking = await repository.getBookingByReference(
                ticket.bookingReference
            );

            if (!booking || booking.eventId !== eventId) {
                throw new DomainError(
                    "Ticket is not valid for this event",
                    "INVALID_TICKET"
                );
            }

            if (booking.status === "checked_in") {
                throw new DomainError(
                    `Ticket already used at ${booking.checkedInAt}`,
                    "ALREADY_CHECKED_IN"
                );
            }

            if (booking.status !== "paid") {
                throw new DomainError(
                    "Only paid tickets can be checked in",
                    "INVALID_TICKET"
                );
            }

            // The repository performs one conditional UPDATE. This is the
            // concurrency boundary: only one request can change PAID to CHECKED_IN.
            const checkedInBooking = await repository.checkInBooking(
                booking.reference,
                eventId
            );

            if (!checkedInBooking) {
                const latest = await repository.getBookingByReference(
                    booking.reference
                );

                if (latest?.status === "checked_in") {
                    throw new DomainError(
                        `Ticket already used at ${latest.checkedInAt}`,
                        "ALREADY_CHECKED_IN"
                    );
                }

                throw new DomainError(
                    "Ticket could not be checked in",
                    "INVALID_TICKET"
                );
            }

            return checkedInBooking;
        },
    };
}
