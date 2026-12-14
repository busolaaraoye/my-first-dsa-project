import test from "node:test";
import assert from "node:assert/strict";
import { createTicketToken } from "../src/lib/ticketToken.js";
import { createCheckinService } from "../src/services/checkinService.js";

process.env.TICKET_TOKEN_SECRET ??= "test-only-ticket-secret";

function setup(status = "paid", assigned = true) {
    const booking = {
        reference: "EVT-BOOK-001",
        eventId: "event-1",
        status,
        checkedInAt: null,
    };

    const repository = {
        async isStaffAssignedToEvent(userId, eventId) {
            return assigned && userId === "staff-1" && eventId === "event-1";
        },
        async getBookingByReference(reference) {
            return reference === booking.reference ? { ...booking } : null;
        },
        async checkInBooking(reference, eventId) {
            if (
                reference !== booking.reference ||
                eventId !== booking.eventId ||
                booking.status !== "paid"
            ) {
                return null;
            }

            booking.status = "checked_in";
            booking.checkedInAt = "2026-12-13T12:00:00.000Z";
            return { ...booking };
        },
    };

    return {
        service: createCheckinService(repository),
        booking,
        token: createTicketToken(booking.reference, 123456789),
        staff: { id: "staff-1", role: "staff" },
    };
}

test("checks in a paid ticket for assigned staff", async () => {
    const { service, token, staff } = setup();

    const result = await service.checkIn(token, "event-1", staff);

    assert.equal(result.status, "checked_in");
    assert.ok(result.checkedInAt);
});

test("rejects a forged ticket token", async () => {
    const { service, token, staff } = setup();

    await assert.rejects(
        service.checkIn(`${token}tampered`, "event-1", staff),
        { code: "INVALID_TICKET" }
    );
});

test("rejects an attendee attempting staff check-in", async () => {
    const { service, token } = setup();

    await assert.rejects(
        service.checkIn(token, "event-1", { id: "attendee-1", role: "attendee" }),
        { code: "FORBIDDEN" }
    );
});

test("rejects staff who are not assigned to the event", async () => {
    const { service, token, staff } = setup("paid", false);

    await assert.rejects(
        service.checkIn(token, "event-1", staff),
        { code: "FORBIDDEN" }
    );
});

test("rejects a cancelled booking", async () => {
    const { service, token, staff } = setup("cancelled");

    await assert.rejects(
        service.checkIn(token, "event-1", staff),
        { code: "INVALID_TICKET" }
    );
});

test("rejects a ticket presented for a different event", async () => {
    const { service, token, staff } = setup();

    await assert.rejects(
        service.checkIn(token, "event-2", staff),
        { code: "FORBIDDEN" }
    );
});

test("rejects a repeated scan and reports the first check-in time", async () => {
    const { service, token, staff } = setup();

    await service.checkIn(token, "event-1", staff);

    await assert.rejects(
        service.checkIn(token, "event-1", staff),
        error => {
            assert.equal(error.code, "ALREADY_CHECKED_IN");
            assert.match(error.message, /2026-12-13T12:00:00.000Z/);
            return true;
        }
    );
});

test("simultaneous scans admit exactly one request", async () => {
    const { service, token, staff } = setup();

    const results = await Promise.allSettled([
        service.checkIn(token, "event-1", staff),
        service.checkIn(token, "event-1", staff),
    ]);

    assert.equal(results.filter(result => result.status === "fulfilled").length, 1);
    assert.equal(results.filter(result => result.status === "rejected").length, 1);
    assert.equal(
        results.find(result => result.status === "rejected").reason.code,
        "ALREADY_CHECKED_IN"
    );
});
