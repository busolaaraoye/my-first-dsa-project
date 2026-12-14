import { randomUUID } from "node:crypto";
import { hashPassword } from "../src/lib/password.js";
import { db } from "../src/db/connection.js";

const [rawEmail, rawName, eventId] = process.argv.slice(2);
const email = rawEmail?.trim().toLowerCase();
const name = rawName?.trim();
const password = process.env.STAFF_PASSWORD;

if (!email || !name || !eventId || !password || password.length < 12) {
    console.error(
        "Usage: STAFF_PASSWORD=<12+ chars> node scripts/provision-staff.js <email> <name> <event-id>"
    );
    process.exitCode = 1;
} else {
    const event = db.prepare("SELECT id FROM events WHERE id = ?").get(eventId);

    if (!event) {
        console.error("Event not found. Create the event before assigning staff.");
        process.exitCode = 1;
    } else {
        let staff = db.prepare(
            "SELECT id, role FROM users WHERE email = ?"
        ).get(email);

        if (staff && staff.role !== "staff") {
            console.error("That email already belongs to a non-staff account.");
            process.exitCode = 1;
        } else {
            if (!staff) {
                const id = randomUUID();
                const passwordHash = await hashPassword(password);
                db.prepare(`
                    INSERT INTO users (id, name, email, password_hash, role)
                    VALUES (?, ?, ?, ?, 'staff')
                `).run(id, name, email, passwordHash);
                staff = { id, role: "staff" };
            }

            db.prepare(`
                INSERT OR IGNORE INTO staff_event_assignments (
                    staff_user_id, event_id, assigned_at
                )
                VALUES (?, ?, ?)
            `).run(staff.id, eventId, new Date().toISOString());

            console.log(`Staff account ${email} is assigned to event ${eventId}.`);
        }
    }
}
