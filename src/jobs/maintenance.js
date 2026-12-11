import { BOOKING_STATES } from "../domain/bookingStateMachine.js";

const DEFAULT_HOLD_TIME_MS = 15 * 60 * 1000;

export function createMaintenanceJob({
    repository,
    waitlistService,
    clock = { now: () => new Date() },
    holdTimeMs = DEFAULT_HOLD_TIME_MS,
}) {
    async function expirePendingBookings() {
        const now = clock.now();
        const pendingBookings = repository.listPendingBookings
            ? await repository.listPendingBookings()
            : [...repository.store.bookings.values()];
        const expiredBookings = [];

        for (const booking of pendingBookings) {
            if (!booking.createdAt) {
                continue;
            }

            const createdAt = new Date(booking.createdAt);

            if (Number.isNaN(createdAt.getTime())) {
                continue;
            }

            if (now - createdAt < holdTimeMs) {
                continue;
            }

            const updatedBooking = {
                ...booking,
                status: BOOKING_STATES.CANCELLED,
            };

            const expired =
                await repository.cancelBookingAndReleaseSeats(
                    booking.reference,
                    BOOKING_STATES.PENDING,
                    updatedBooking
                );

            if (!expired) {
                continue;
            }

            expiredBookings.push(expired);

            if (waitlistService) {
                await waitlistService.offerNext(booking.tierId);
            }
        }

            // Process expired waitlist offers
        if (waitlistService?.expireOffers) {
            await waitlistService.expireOffers();
        }

        return expiredBookings;
    }

    return {
        expirePendingBookings,
    };
}
