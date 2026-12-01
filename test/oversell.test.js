
import test from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/db/connection.js";
import { createSQLiteRepository } from "../src/repositories/sqlite.js";
import { randomUUID } from "node:crypto";

test("50 simultaneous requests cannot oversell the last seat", async () => {
    const repository = createSQLiteRepository();

    const userId = randomUUID();
    const eventId = randomUUID();
    const tierId = randomUUID();
    const email = `${randomUUID()}@example.com`;
    db.prepare(`
        INSERT INTO users (id, name, email, password_hash)
        VALUES (?, ?, ?, ?)
        `).run(userId, "Test User", email, "test");

    db.prepare(`
        INSERT INTO events
        (id, organizer_id, title, city, venue, date, status)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
        eventId, userId, "Oversell Test", "Lagos",
        "Test Venue", "2026-12-01", "PUBLISHED"
    );

    db.prepare(`
        INSERT INTO ticket_tiers
        (id, event_id, name, price, capacity, sold)
        VALUES (?, ?, ?, ?, ?, ?)
    `).run(tierId, eventId, "Regular", 5000, 50, 49);

    const attempts = Array.from({ length: 50 }, () =>
        repository.reserveSeats(tierId, 1)
    );

    const results = await Promise.allSettled(attempts);

    const successes = results.filter(
        result => result.status === "fulfilled"
    );

    const soldOut = results.filter(
        result =>
            result.status === "rejected" &&
            result.reason.code === "SOLD_OUT"
    );

    const tier = await repository.getTierById(tierId);

    assert.equal(successes.length, 1);
    assert.equal(soldOut.length, 49);
    assert.equal(tier.sold, 50);
    assert.ok(tier.sold <= tier.capacity);
});
