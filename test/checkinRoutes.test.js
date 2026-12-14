import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { app } from "../src/http/app.js";
import { userRepository } from "../src/repositories/users.js";
import { createSQLiteRepository } from "../src/repositories/sqlite.js";
import { hashPassword } from "../src/lib/password.js";
import { signToken } from "../src/lib/token.js";

process.env.TICKET_TOKEN_SECRET ??= "test-only-ticket-secret";

async function withServer(run) {
    app.listen(0);
    try {
        await run(`http://localhost:${app.address().port}`);
    } finally {
        await new Promise((resolve, reject) => {
            app.close(error => error ? reject(error) : resolve());
        });
    }
}

async function post(base, path, body, token) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetch(`${base}${path}`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
    });
}

test("paid booking token is returned to its owner and staff can check it in once", async () => {
    const suffix = randomUUID();
    const repository = createSQLiteRepository();

    await withServer(async base => {
        const organizerResponse = await post(base, "/api/auth/signup", {
            name: "Build 9 Organizer",
            email: `organizer-${suffix}@example.com`,
            password: "password123",
            role: "organizer",
        });
        const organizer = await organizerResponse.json();

        const eventResponse = await post(base, "/api/events", {
            title: "Build 9 Check-in Test",
            city: "Lagos",
            venue: "Test Hall",
            date: "2027-12-30",
        }, organizer.token);
        const event = await eventResponse.json();

        const tierResponse = await post(base, `/api/events/${event.id}/tiers`, {
            name: "General",
            priceCents: 5000,
            capacity: 2,
        }, organizer.token);
        const tier = await tierResponse.json();

        const publishResponse = await post(
            base,
            `/api/events/${event.id}/publish`,
            {},
            organizer.token
        );
        assert.equal(publishResponse.status, 200);

        const attendeeResponse = await post(base, "/api/auth/signup", {
            name: "Build 9 Attendee",
            email: `attendee-${suffix}@example.com`,
            password: "password123",
        });
        const attendee = await attendeeResponse.json();

        const bookingResponse = await post(base, "/api/bookings", {
            tierId: tier.id,
            quantity: 1,
        }, attendee.token);
        const booking = await bookingResponse.json();
        assert.equal(booking.status, "pending", JSON.stringify(booking));

        const paymentResponse = await post(
            base,
            `/api/bookings/${booking.reference}/pay`,
            { paymentToken: "tok_success" },
            attendee.token
        );
        const paymentResult = await paymentResponse.json();
        assert.equal(paymentResponse.status, 200, JSON.stringify(paymentResult));
        const paidBooking = paymentResult;
        assert.ok(paidBooking.ticketToken);

        const ticketsResponse = await fetch(`${base}/api/bookings`, {
            headers: { Authorization: `Bearer ${attendee.token}` },
        });
        const tickets = await ticketsResponse.json();
        assert.equal(tickets[0].ticketToken, paidBooking.ticketToken);

        const staff = {
            id: randomUUID(),
            name: "Build 9 Staff",
            email: `staff-${suffix}@example.com`,
            role: "staff",
            passwordHash: await hashPassword("staff-password-123"),
        };
        userRepository.createUser(staff);
        await repository.assignStaffToEvent(staff.id, event.id);
        const staffToken = signToken(staff);

        const firstScan = await post(base, "/api/checkin", {
            token: paidBooking.ticketToken,
            eventId: event.id,
        }, staffToken);
        assert.equal(firstScan.status, 200);
        const checkedIn = await firstScan.json();
        assert.equal(checkedIn.status, "checked_in");
        assert.ok(checkedIn.checkedInAt);

        const secondScan = await post(base, "/api/checkin", {
            token: paidBooking.ticketToken,
            eventId: event.id,
        }, staffToken);
        assert.equal(secondScan.status, 409);
        const repeated = await secondScan.json();
        assert.equal(repeated.error.code, "ALREADY_CHECKED_IN");
        assert.match(repeated.error.message, /already used at/);
    });
});
