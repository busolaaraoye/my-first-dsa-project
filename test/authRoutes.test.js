import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { app } from "../src/http/app.js";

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

test("signup, login and /me use SQLite-backed accounts and signed tokens", async () => {
    const email = `attendee-${randomUUID()}@example.com`;
    await withServer(async base => {
        const signupResponse = await post(base, "/api/auth/signup", {
            name: "Test Attendee",
            email,
            password: "password123",
        });
        assert.equal(signupResponse.status, 201);
        const signup = await signupResponse.json();
        assert.equal(signup.user.role, "attendee");
        assert.equal("passwordHash" in signup.user, false);
        assert.ok(signup.token);

        const meResponse = await fetch(`${base}/api/auth/me`, {
            headers: { Authorization: `Bearer ${signup.token}` },
        });
        assert.equal(meResponse.status, 200);
        const me = await meResponse.json();
        assert.equal(me.email, email);
        assert.equal(me.role, "attendee");

        const loginResponse = await post(base, "/api/auth/login", {
            email,
            password: "password123",
        });
        assert.equal(loginResponse.status, 200);
        const login = await loginResponse.json();
        assert.equal(login.user.id, signup.user.id);
    });
});

test("event creation is restricted to authenticated organizers", async () => {
    const attendeeEmail = `attendee-${randomUUID()}@example.com`;
    const organizerEmail = `organizer-${randomUUID()}@example.com`;

    await withServer(async base => {
        const missingToken = await post(base, "/api/events", {
            title: "Protected Event",
            city: "Lagos",
            venue: "Test Venue",
            date: "2027-05-01",
        });
        assert.equal(missingToken.status, 401);

        const attendeeSignup = await post(base, "/api/auth/signup", {
            email: attendeeEmail,
            password: "password123",
        });
        const attendee = await attendeeSignup.json();

        const forbidden = await post(base, "/api/events", {
            title: "Protected Event",
            city: "Lagos",
            venue: "Test Venue",
            date: "2027-05-01",
        }, attendee.token);
        assert.equal(forbidden.status, 403);

        const organizerSignup = await post(base, "/api/auth/signup", {
            email: organizerEmail,
            password: "password123",
            role: "organizer",
        });
        const organizer = await organizerSignup.json();

        const createResponse = await post(base, "/api/events", {
            title: "Integrated Build 7 Event",
            city: "Lagos",
            venue: "Test Venue",
            date: "2027-05-02",
        }, organizer.token);
        assert.equal(createResponse.status, 201);
        const event = await createResponse.json();

        const tierResponse = await post(base, `/api/events/${event.id}/tiers`, {
            name: "Regular",
            priceCents: 250000,
            capacity: 5,
        }, organizer.token);
        assert.equal(tierResponse.status, 201);

        const publishResponse = await post(base, `/api/events/${event.id}/publish`, {}, organizer.token);
        assert.equal(publishResponse.status, 200);

        const dashboardResponse = await fetch(`${base}/api/organizer/events`, {
            headers: { Authorization: `Bearer ${organizer.token}` },
        });
        assert.equal(dashboardResponse.status, 200);
        const dashboard = await dashboardResponse.json();
        assert.ok(dashboard.some(item => item.id === event.id));
    });
});

test("attendees can book and retrieve only their own tickets", async () => {
    const attendeeEmail = `buyer-${randomUUID()}@example.com`;
    const organizerEmail = `host-${randomUUID()}@example.com`;

    await withServer(async base => {
        const organizerSignup = await post(base, "/api/auth/signup", {
            email: organizerEmail,
            password: "password123",
            role: "organizer",
        });
        const organizer = await organizerSignup.json();

        const createResponse = await post(base, "/api/events", {
            title: "Ticket Test Event",
            city: "Lagos",
            venue: "Test Venue",
            date: "2027-06-01",
        }, organizer.token);
        const event = await createResponse.json();

        const tierResponse = await post(base, `/api/events/${event.id}/tiers`, {
            name: "Regular",
            priceCents: 10000,
            capacity: 3,
        }, organizer.token);
        const tier = await tierResponse.json();

        await post(base, `/api/events/${event.id}/publish`, {}, organizer.token);

        const attendeeSignup = await post(base, "/api/auth/signup", {
            email: attendeeEmail,
            password: "password123",
        });
        const attendee = await attendeeSignup.json();

        const bookingResponse = await post(base, "/api/bookings", {
            tierId: tier.id,
            quantity: 2,
        }, attendee.token);
        assert.equal(bookingResponse.status, 201);
        const booking = await bookingResponse.json();
        assert.equal(booking.quantity, 2);

        const ticketsResponse = await fetch(`${base}/api/bookings`, {
            headers: { Authorization: `Bearer ${attendee.token}` },
        });
        assert.equal(ticketsResponse.status, 200);
        const tickets = await ticketsResponse.json();
        assert.equal(tickets.length, 1);
        assert.equal(tickets[0].reference, booking.reference);

        const tierAfterBookingResponse = await fetch(`${base}/api/events/${event.id}`);
        const eventAfterBooking = await tierAfterBookingResponse.json();
        assert.equal(eventAfterBooking.tiers[0].sold, 2);
        assert.equal(eventAfterBooking.tiers[0].seatsLeft, 1);
    });
});
