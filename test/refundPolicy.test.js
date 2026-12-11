import test from "node:test";
import assert from "node:assert/strict";
import { calculateRefund } from "../src/domain/refundPolicy.js";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date("2026-12-01T12:00:00Z");

function refundAfter(days, hours = 0, amountCents = 10001) {
    const startsAt = new Date(
        now.getTime() + days * DAY + hours * 60 * 60 * 1000
    );

    return calculateRefund({
        amountCents,
        startsAt,
        now,
    });
}

test("refunds 100% exactly 7 days before the event", () => {
    assert.equal(refundAfter(7), 10001);
});

test("refunds 50% at 6 days and 23 hours before the event", () => {
    assert.equal(refundAfter(6, 23), 5000);
});

test("refunds 50% exactly 2 days before the event", () => {
    assert.equal(refundAfter(2), 5000);
});

test("refunds 0% at 1 day and 23 hours before the event", () => {
    assert.equal(refundAfter(1, 23), 0);
});

test("throws EVENT_STARTED when the event has started", () => {
    assert.throws(
        () => calculateRefund({
            amountCents: 10000,
            startsAt: now,
            now,
        }),
        error => error.code === "EVENT_STARTED"
    );
});

test("uses Math.floor when calculating a 50% refund", () => {
    assert.equal(refundAfter(3, 0, 9999), 4999);
});