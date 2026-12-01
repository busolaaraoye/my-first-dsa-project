
import { db } from "../src/db/connection.js";

const userId = "seed-organizer";
const eventId = "seed-event";
const tierId = "seed-tier";

db.prepare(`
    INSERT OR IGNORE INTO users
    (id, name, email, password_hash)
    VALUES (?, ?, ?, ?)
`).run(
    userId,
    "Eventry Organizer",
    "organizer@eventry.test",
    "seed-password"
);

db.prepare(`
    INSERT OR IGNORE INTO events
    (id, organizer_id, title, city, venue, date, starts_at, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`).run(
    eventId,
    userId,
    "Eventry Launch Event",
    "Lagos",
    "Main Hall",
    "2026-12-10",
    "2026-12-10T10:00:00",
    "PUBLISHED"
);

db.prepare(`
    INSERT OR IGNORE INTO ticket_tiers
    (id, event_id, name, price, capacity, sold)
    VALUES (?, ?, ?, ?, ?, ?)
`).run(
    tierId,
    eventId,
    "Regular",
    5000,
    100,
    0
);

console.log("Database seeded successfully!");
