import path from "node:path";
import { mkdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const databasePath = path.resolve("data/eventry.db");

mkdirSync(path.dirname(databasePath), { recursive: true });

export const db = new DatabaseSync(databasePath);

db.exec("PRAGMA foreign_keys = ON");

const schema = readFileSync(
    new URL("./schema.sql", import.meta.url),
    "utf8"
);

db.exec(schema);

// Ensure Build 8 waitlist tables exist in older databases.
db.exec(`
    CREATE TABLE IF NOT EXISTS waitlist_entries (
        id TEXT PRIMARY KEY,
        tier_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        quantity INTEGER NOT NULL CHECK (quantity >= 1),
        status TEXT NOT NULL CHECK (
            status IN ('waiting', 'offered', 'accepted', 'expired')
        ),
        joined_at TEXT NOT NULL,
        FOREIGN KEY (tier_id) REFERENCES ticket_tiers(id),
        FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS waitlist_offers (
        id TEXT PRIMARY KEY,
        waitlist_entry_id TEXT NOT NULL,
        quantity INTEGER NOT NULL CHECK (quantity >= 1),
        status TEXT NOT NULL CHECK (
            status IN ('active', 'expired', 'accepted')
        ),
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        FOREIGN KEY (waitlist_entry_id) REFERENCES waitlist_entries(id)
    );

    CREATE INDEX IF NOT EXISTS idx_waitlist_entries_fifo
    ON waitlist_entries(tier_id, status, joined_at);

    CREATE INDEX IF NOT EXISTS idx_waitlist_offers_status
    ON waitlist_offers(status);
`);


// Add the Build 7 role column to databases created by earlier builds.
const userColumns = db
    .prepare("PRAGMA table_info(users)")
    .all()
    .map(column => column.name);

if (!userColumns.includes("role")) {
    db.exec(
        "ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'attendee'"
    );
}

// Add created_at to older bookings tables.
const bookingColumns = db
    .prepare("PRAGMA table_info(bookings)")
    .all()
    .map(column => column.name);

if (!bookingColumns.includes("created_at")) {
    db.exec("ALTER TABLE bookings ADD COLUMN created_at TEXT");
}
// Add check-in timestamp to older bookings tables.
if (!bookingColumns.includes("checked_in_at")) {
    db.exec("ALTER TABLE bookings ADD COLUMN checked_in_at TEXT");
}
// Add ticket token column to older bookings tables.
if (!bookingColumns.includes("ticket_token")) {
    db.exec("ALTER TABLE bookings ADD COLUMN ticket_token TEXT");
}

// Build 9: trusted staff-to-event assignments.
db.exec(`
    CREATE TABLE IF NOT EXISTS staff_event_assignments (
        staff_user_id TEXT NOT NULL,
        event_id TEXT NOT NULL,
        assigned_at TEXT NOT NULL,
        PRIMARY KEY (staff_user_id, event_id),
        FOREIGN KEY (staff_user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
    );
`);
