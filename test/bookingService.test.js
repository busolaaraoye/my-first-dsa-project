import test from "node:test";
import assert from "node:assert/strict";

import { createBookingService } from "../src/services/bookingService.js";
import { BOOKING_STATES } from "../src/domain/bookingStateMachine.js";
process.env.TICKET_TOKEN_SECRET ??= "test-only-ticket-secret";

const userId = "user-1";

function setupBooking(status, createdAt, paymentReference = null) {
    const booking = {
        id: "booking-1",
        reference: "EVT-001",
        eventId: "event-1",
        tierId: "tier-1",
        userId,
        quantity: 1,
        totalPrice: 5000,
        status,
        createdAt,
        paymentReference,
    };

    const repository = {
        store: { bookings: new Map() },
        async getBookingByReference() {
            return booking;
        },
        async cancelBookingAndReleaseSeats(reference, expectedStatus, updates) {
            Object.assign(booking, updates);
            return booking;
        },
        async updateBooking(reference, updates) {
            Object.assign(booking, updates);
            return booking;
        },
    };

    const paymentGateway = {
        async charge() {
            return { success: true, reference: "PAY-001" };
        },
    };

    return {
        service: createBookingService(repository, paymentGateway),
        booking,
    };
}

test("rejects payment for an expired booking", async () => {
    const oldDate = new Date(Date.now() - 16 * 60 * 1000).toISOString();

    const { service } = setupBooking(
        BOOKING_STATES.CANCELLED,
        oldDate
    );

    await assert.rejects(
        service.payBooking("EVT-001", "tok_success", userId),
        { code: "BOOKING_EXPIRED" }
    );
});

test("expires an old pending booking when payment is attempted", async () => {
    const oldDate = new Date(Date.now() - 16 * 60 * 1000).toISOString();

    const { service, booking } = setupBooking(
        BOOKING_STATES.PENDING,
        oldDate
    );

    await assert.rejects(
        service.payBooking("EVT-001", "tok_success", userId),
        { code: "BOOKING_EXPIRED" }
    );

    assert.equal(booking.status, BOOKING_STATES.CANCELLED);
});

test("does not expire a recent pending booking", async () => {
    const recentDate = new Date(Date.now() - 5 * 60 * 1000).toISOString();

    const { service } = setupBooking(
        BOOKING_STATES.PENDING,
        recentDate
    );

    const result = await service.payBooking(
        "EVT-001",
        "tok_success",
        userId
    );

    assert.equal(result.status, BOOKING_STATES.PAID);
});