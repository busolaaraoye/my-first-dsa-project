
import { db } from "../src/db/connection.js";
import { createSQLiteRepository } from "../src/repositories/sqlite.js";

const repository = createSQLiteRepository();

const userId = "demo-user";
const eventId = "demo-event";
const tierId = "demo-tier";

db.prepare(`
    INSERT OR IGNORE INTO users (id, name, email, password_hash)
    VALUES (?, ?, ?, ?)
`).run(userId, "Demo User", "demo@example.com", "demo");

db.prepare(`
    INSERT OR IGNORE INTO events
    (id, organizer_id, title, city, venue, date, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
`).run(
    eventId, userId, "Oversell Demo", "Lagos",
    "Demo Venue", "2026-12-01", "PUBLISHED"
);

db.prepare(`
    INSERT OR IGNORE INTO ticket_tiers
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

console.log("Successful reservations:", successes.length);
console.log("Sold-out requests:", soldOut.length);
console.log("Tickets sold:", tier.sold);
console.log("Ticket capacity:", tier.capacity);
