
import test, { beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { db } from "../src/db/connection.js";
import { createWaitlistService } from "../src/services/waitlistService.js";

let eventId;
let tierId;
let userA;
let userB;
let clock;
let service;

function createTestClock() {
    let currentTime = new Date("2026-12-01T10:00:00.000Z");

    return {
        now: () => new Date(currentTime),
        advanceBy(milliseconds) {
            currentTime = new Date(
                currentTime.getTime() + milliseconds
            );
        },
    };
}

function createTestUser(id, name, email) {
    db.prepare(`
        INSERT INTO users (id, name, email, password_hash)
        VALUES (?, ?, ?, ?)
    `).run(id, name, email, "test-password-hash");
}

beforeEach(() => {
    eventId = randomUUID();
    tierId = randomUUID();
    userA = randomUUID();
    userB = randomUUID();
    clock = createTestClock();

    createTestUser(userA, "User A", `${userA}@example.test`);
    createTestUser(userB, "User B", `${userB}@example.test`);

    db.prepare(`
        INSERT INTO events (
            id, title, city, venue, date, starts_at
        )
        VALUES (?, ?, ?, ?, ?, ?)
    `).run(
        eventId,
        "Waitlist Test Event",
        "Ibadan",
        "Test Venue",
        "2026-12-20",
        "2026-12-20T10:00:00.000Z"
    );

    db.prepare(`
        INSERT INTO ticket_tiers (
            id, event_id, name, price, capacity, sold
        )
        VALUES (?, ?, ?, ?, ?, ?)
    `).run(eventId ? tierId : null, eventId, "Regular", 5000, 1, 1);

    service = createWaitlistService({
        clock,
        offerTimeMs: 5 * 60 * 1000,
    });
});

afterEach(() => {
    db.prepare(`
        DELETE FROM waitlist_offers
        WHERE waitlist_entry_id IN (
            SELECT id FROM waitlist_entries WHERE tier_id = ?
        )
    `).run(tierId);

    db.prepare(`
    DELETE FROM bookings WHERE tier_id = ?
`).run(tierId);

    db.prepare(`
        DELETE FROM waitlist_entries WHERE tier_id = ?
    `).run(tierId);

    db.prepare(`
        DELETE FROM ticket_tiers WHERE id = ?
    `).run(tierId);

    db.prepare(`
        DELETE FROM events WHERE id = ?
    `).run(eventId);

    db.prepare(`DELETE FROM users WHERE id IN (?, ?)`)
        .run(userA, userB);
});

test("a customer can join a sold-out ticket tier", async () => {
    const entry = await service.joinWaitlist(tierId, userA, 1);

    assert.equal(entry.tierId, tierId);
    assert.equal(entry.userId, userA);
    assert.equal(entry.status, "waiting");
});

test("joining a waitlist is rejected when the tier is not sold out", async () => {
    db.prepare(`
        UPDATE ticket_tiers SET sold = 0 WHERE id = ?
    `).run(tierId);

    await assert.rejects(
        service.joinWaitlist(tierId, userA, 1),
        error => error.code === "NOT_SOLD_OUT"
    );
});

test("a customer cannot join the same waitlist twice", async () => {
    await service.joinWaitlist(tierId, userA, 1);

    await assert.rejects(
        service.joinWaitlist(tierId, userA, 1),
        error => error.code === "ALREADY_ON_WAITLIST"
    );
});

test("waitlist offers are made in FIFO order", async () => {
    await service.joinWaitlist(tierId, userA, 1);
    clock.advanceBy(1000);
    await service.joinWaitlist(tierId, userB, 1);

    db.prepare(`
        UPDATE ticket_tiers SET sold = 0 WHERE id = ?
    `).run(tierId);

    const firstOffer = await service.offerNext(tierId);

    assert.ok(firstOffer);

    const firstEntry = db.prepare(`
        SELECT user_id FROM waitlist_entries WHERE id = ?
    `).get(firstOffer.waitlistEntryId);

    assert.equal(firstEntry.user_id, userA);
});

test("an expired offer is passed to the next person", async () => {
    await service.joinWaitlist(tierId, userA, 1);
    await service.joinWaitlist(tierId, userB, 1);

    db.prepare(`
        UPDATE ticket_tiers SET sold = 0 WHERE id = ?
    `).run(tierId);

    const firstOffer = await service.offerNext(tierId);
    assert.ok(firstOffer);

    clock.advanceBy(5 * 60 * 1000);

    const nextOffers = await service.expireOffers();

    assert.equal(nextOffers.length, 1);

    const nextEntry = db.prepare(`
        SELECT user_id FROM waitlist_entries WHERE id = ?
    `).get(nextOffers[0].waitlistEntryId);

    assert.equal(nextEntry.user_id, userB);
});

test("a customer can accept an active offer and receive a pending booking", async () => {
    await service.joinWaitlist(tierId, userA, 1);

    db.prepare(`
        UPDATE ticket_tiers SET sold = 0 WHERE id = ?
    `).run(tierId);

    const offer = await service.offerNext(tierId);
    const soldBeforeAcceptance = db.prepare(`
        SELECT sold FROM ticket_tiers WHERE id = ?
    `).get(tierId).sold;

    const booking = await service.acceptOffer(offer.id, userA);

    const soldAfterAcceptance = db.prepare(`
        SELECT sold FROM ticket_tiers WHERE id = ?
    `).get(tierId).sold;

    assert.equal(booking.userId, userA);
    assert.equal(booking.status, "pending");
    assert.equal(booking.quantity, 1);
    assert.equal(soldAfterAcceptance, soldBeforeAcceptance);
});

test("an expired offer cannot be accepted", async () => {
    await service.joinWaitlist(tierId, userA, 1);

    db.prepare(`
        UPDATE ticket_tiers SET sold = 0 WHERE id = ?
    `).run(tierId);

    const offer = await service.offerNext(tierId);

    clock.advanceBy(5 * 60 * 1000);

    await assert.rejects(
        service.acceptOffer(offer.id, userA),
        error => error.code === "OFFER_EXPIRED"
    );
});

test("an offer cannot be accepted twice", async () => {
    await service.joinWaitlist(tierId, userA, 1);

    db.prepare(`
        UPDATE ticket_tiers SET sold = 0 WHERE id = ?
    `).run(tierId);

    const offer = await service.offerNext(tierId);

    await service.acceptOffer(offer.id, userA);

    await assert.rejects(
        service.acceptOffer(offer.id, userA),
        error => error.code === "OFFER_EXPIRED"
    );
});
