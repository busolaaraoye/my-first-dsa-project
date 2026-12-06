import test from "node:test";
import assert from "node:assert/strict";
import { matchPath } from "../src/http/router.js";
import { app } from "../src/http/app.js";
import { randomUUID } from "node:crypto";


test("matchPath captures a route parameter", () => {
    const result = matchPath("/events/:id", "/events/250");

    assert.deepEqual(result, { id: "250" });
});


test("invalid JSON returns 400 INVALID_JSON", async () => {
    app.listen(0);

    try {
        const port = app.address().port;

        const response = await fetch(`http://localhost:${port}/health`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: '{"name":'
        });

        const result = await response.json();

        assert.equal(response.status, 400);
        assert.equal(result.error.code, "INVALID_JSON");
    } finally {
        await new Promise((resolve) => app.close(resolve));
    }
});


test("static server blocks access to files outside public", async () => {
    app.listen(0);

    try {
        const port = app.address().port;

        const response = await fetch(
            `http://localhost:${port}/%2e%2e%2fpackage.json`
        );

        const result = await response.json();

        assert.equal(response.status, 403);
        assert.equal(result.error.code, "FORBIDDEN");
    } finally {
        await new Promise((resolve) => app.close(resolve));
    }
});


test("GET /health returns 200 and server status ok", async () => {
    app.listen(0);

    try {
        const port = app.address().port;

        const response = await fetch(`http://localhost:${port}/health`);
        const result = await response.json();

        assert.equal(response.status, 200);
        assert.deepEqual(result, { status: "ok" });
    } finally {
        await new Promise((resolve) => app.close(resolve));
    }
});


test("GET / serves the Eventry homepage", async () => {
    app.listen(0);

    try {
        const port = app.address().port;

        const response = await fetch(`http://localhost:${port}/`);
        const result = await response.text();

        assert.equal(response.status, 200);
        assert.match(result, /Eventry — Find your next experience/);
        assert.match(result, /id="event-list"/);
    } finally {
        await new Promise((resolve) => app.close(resolve));
    }
});

test("API protects bookings and enforces account roles and ownership", async () => {
    app.listen(0);

    try {
        const base = `http://localhost:${app.address().port}`;

        const send = async (
            path,
            { method = "GET", token, body } = {}
        ) => {
            const headers = {};

            if (token) {
                headers.Authorization = `Bearer ${token}`;
            }

            if (body !== undefined) {
                headers["Content-Type"] = "application/json";
            }

            const response = await fetch(`${base}${path}`, {
                method,
                headers,
                body: body === undefined
                    ? undefined
                    : JSON.stringify(body),
            });

            return {
                status: response.status,
                data: await response.json(),
            };
        };

        const signup = async (role, label) => {
            const result = await send("/api/auth/signup", {
                method: "POST",
                body: {
                    name: label,
                    email: `build7-${label}-${randomUUID()}@example.com`,
                    password: "Password123",
                    role,
                },
            });

            assert.equal(result.status, 201);
            return result.data;
        };


        const noToken = await send("/api/bookings");

        assert.equal(noToken.status, 401);
        assert.equal(noToken.data.error.code, "UNAUTHENTICATED");


        const badToken = await send("/api/bookings", {
            token: "not-a-valid-token",
        });

        assert.equal(badToken.status, 401);
        assert.equal(badToken.data.error.code, "UNAUTHENTICATED");


        const organizerA = await signup("organizer", "organizer-a");
        const organizerB = await signup("organizer", "organizer-b");
        const attendeeA = await signup("attendee", "attendee-a");
        const attendeeB = await signup("attendee", "attendee-b");


        const wrongRole = await send("/api/events", {
            method: "POST",
            token: attendeeA.token,
            body: {
                title: "Blocked Event",
                city: "Ibadan",
                venue: "Hall",
                date: "2027-05-20",
            },
        });

        assert.equal(wrongRole.status, 403);
        assert.equal(wrongRole.data.error.code, "FORBIDDEN");


        const created = await send("/api/events", {
            method: "POST",
            token: organizerA.token,
            body: {
                title: "Security Test Event",
                city: "Ibadan",
                venue: "Test Hall",
                date: "2027-05-20",
            },
        });

        assert.equal(created.status, 201);


        const tier = await send(
            `/api/events/${created.data.id}/tiers`,
            {
                method: "POST",
                token: organizerA.token,
                body: {
                    name: "Standard",
                    priceCents: 5000,
                    capacity: 5,
                },
            }
        );

        assert.equal(tier.status, 201);


        const publish = await send(
            `/api/events/${created.data.id}/publish`,
            {
                method: "POST",
                token: organizerA.token,
            }
        );

        assert.equal(publish.status, 200);


        const otherOrganizerEdit = await send(
            `/api/events/${created.data.id}/unpublish`,
            {
                method: "POST",
                token: organizerB.token,
            }
        );

        assert.equal(otherOrganizerEdit.status, 403);
        assert.equal(
            otherOrganizerEdit.data.error.code,
            "FORBIDDEN"
        );


        const booking = await send("/api/bookings", {
            method: "POST",
            token: attendeeA.token,
            body: {
                tierId: tier.data.id,
                quantity: 1,
            },
        });

        assert.equal(booking.status, 201);


        const anotherAttendeesBooking = await send(
            `/api/bookings/${booking.data.reference}`,
            {
                token: attendeeB.token,
            }
        );

        assert.equal(anotherAttendeesBooking.status, 404);
        assert.equal(
            anotherAttendeesBooking.data.error.code,
            "NOT_FOUND"
        );

    } finally {
        await new Promise((resolve) => app.close(resolve));
    }
});
