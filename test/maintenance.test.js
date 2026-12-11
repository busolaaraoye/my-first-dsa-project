import test from "node:test";
import assert from "node:assert/strict";

import { createMaintenanceJob } from "../src/jobs/maintenance.js";
import { BOOKING_STATES } from "../src/domain/bookingStateMachine.js";

const NOW = new Date("2026-12-06T12:00:00.000Z");
const HOLD_TIME = 15 * 60 * 1000;

function createTestSetup(bookings) {
    const store = {
        bookings: new Map(
            bookings.map(booking => [booking.reference, booking])
        ),
    };

    const releasedBookings = [];

    const repository = {
        store,

        async cancelBookingAndReleaseSeats(reference, expectedStatus, updatedBooking) {
            const booking = store.bookings.get(reference);

            if (!booking || booking.status !== expectedStatus) {
                return null;
            }

            store.bookings.set(reference, updatedBooking);
            releasedBookings.push(reference);

            return updatedBooking;
        },
    };

    const clock = {
        now: () => NOW,
    };

    const job = createMaintenanceJob({
        repository,
        clock,
        holdTimeMs: HOLD_TIME,
    });

    return { job, store, releasedBookings };
}

test("expires pending bookings older than 15 minutes", async () => {
    const { job, store, releasedBookings } = createTestSetup([
        {
            reference: "EVT-OLD",
            status: BOOKING_STATES.PENDING,
            createdAt: new Date(NOW.getTime() - HOLD_TIME - 1000),
        },
    ]);

    const expired = await job.expirePendingBookings();

    assert.equal(expired.length, 1);
    assert.equal(
        store.bookings.get("EVT-OLD").status,
        BOOKING_STATES.CANCELLED
    );
    assert.deepEqual(releasedBookings, ["EVT-OLD"]);
});

test("does not expire a pending booking before 15 minutes", async () => {
    const { job, store, releasedBookings } = createTestSetup([
        {
            reference: "EVT-NEW",
            status: BOOKING_STATES.PENDING,
            createdAt: new Date(NOW.getTime() - HOLD_TIME + 1000),
        },
    ]);

    const expired = await job.expirePendingBookings();

    assert.equal(expired.length, 0);
    assert.equal(
        store.bookings.get("EVT-NEW").status,
        BOOKING_STATES.PENDING
    );
    assert.equal(releasedBookings.length, 0);
});

test("does not expire paid bookings", async () => {
    const { job, store, releasedBookings } = createTestSetup([
        {
            reference: "EVT-PAID",
            status: BOOKING_STATES.PAID,
            createdAt: new Date(NOW.getTime() - HOLD_TIME - 1000),
        },
    ]);

    const expired = await job.expirePendingBookings();

    assert.equal(expired.length, 0);
    assert.equal(
        store.bookings.get("EVT-PAID").status,
        BOOKING_STATES.PAID
    );
    assert.equal(releasedBookings.length, 0);
});

test("does not expire a pending booking without a creation date", async () => {
    const { job, store, releasedBookings } = createTestSetup([
        {
            reference: "EVT-NO-DATE",
            status: BOOKING_STATES.PENDING,
        },
    ]);

    const expired = await job.expirePendingBookings();

    assert.equal(expired.length, 0);
    assert.equal(
        store.bookings.get("EVT-NO-DATE").status,
        BOOKING_STATES.PENDING
    );
    assert.equal(releasedBookings.length, 0);
});