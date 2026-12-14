import { db } from "../db/connection.js";
import { DomainError } from "../domain/errors.js";

function mapEvent(row) {
    if (!row) return null;

    const tiers = db.prepare(`
        SELECT * FROM ticket_tiers WHERE event_id = ?
    `).all(row.id);

    return {
        id: row.id,
        title: row.title,
        city: row.city,
        venue: row.venue,
        date: row.date,
        startsAt: row.starts_at,
        organizerId: row.organizer_id,
        status: row.status,
        tiers: new Map(
            tiers.map(tier => [
                tier.id,
                {
                    id: tier.id,
                    name: tier.name,
                    price: tier.price,
                    capacity: tier.capacity,
                    sold: tier.sold,
                    available: tier.capacity - tier.sold,
                },
            ])
        ),
    };
}

function mapBooking(row) {
    if (!row) return null;

    return {
        id: row.id,
        reference: row.reference,
        eventId: row.event_id,
        tierId: row.tier_id,
        userId: row.user_id,
        customerName: row.customer_name,
        quantity: row.quantity,
        totalPrice: row.total_price,
        status: row.status,
        paymentReference: row.payment_reference,
        createdAt: row.created_at,
        ticketToken: row.ticket_token,
        checkedInAt: row.checked_in_at,
    };
}

export function createSQLiteRepository() {
    return {
        // EVENTS
        async saveEvent(event) {
            db.prepare(`
                INSERT INTO events (
                    id, organizer_id, title, city, venue,
                    date, starts_at, status
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    organizer_id = excluded.organizer_id,
                    title = excluded.title,
                    city = excluded.city,
                    venue = excluded.venue,
                    date = excluded.date,
                    starts_at = excluded.starts_at,
                    status = excluded.status
            `).run(
                event.id,
                event.organizerId ?? null,
                event.title,
                event.city,
                event.venue,
                event.date,
                event.startsAt ?? null,
                event.status
            );

            return this.getEventById(event.id);
        },

        async getEventById(id) {
            const row = db.prepare(`
                SELECT * FROM events WHERE id = ?
            `).get(id);

            return mapEvent(row);
        },

        async listEvents() {
            const rows = db.prepare(`
                SELECT * FROM events
            `).all();

            return rows.map(mapEvent);
        },

        // TIERS
        async saveTier(eventId, tier) {
            db.prepare(`
                INSERT INTO ticket_tiers (
                    id, event_id, name, price, capacity, sold
                )
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    name = excluded.name,
                    price = excluded.price,
                    capacity = excluded.capacity,
                    sold = excluded.sold
            `).run(
                tier.id,
                eventId,
                tier.name,
                tier.price,
                tier.capacity,
                tier.sold
            );

            return tier;
        },

        async getTierById(tierId) {
            const row = db.prepare(`
                SELECT * FROM ticket_tiers WHERE id = ?
            `).get(tierId);

            if (!row) return null;

            return {
                id: row.id,
                name: row.name,
                price: row.price,
                capacity: row.capacity,
                sold: row.sold,
                available: row.capacity - row.sold,
            };
        },

        async reserveSeats(tierId, quantity) {
            const result = db.prepare(`
                UPDATE ticket_tiers
                SET sold = sold + ?
                WHERE id = ?
                AND sold + ? <= capacity
            `).run(quantity, tierId, quantity);

            if (result.changes === 0) {
                throw new DomainError(
                    "Not enough tickets available",
                    "SOLD_OUT"
                );
            }

            return this.getTierById(tierId);
        },

        async releaseSeats(tierId, quantity) {
            const result = db.prepare(`
                UPDATE ticket_tiers
                SET sold = sold - ?
                WHERE id = ?
                AND sold >= ?
            `).run(quantity, tierId, quantity);

            if (result.changes === 0) {
                throw new DomainError(
                    "Cannot release these seats",
                    "INVALID_STATE"
                );
            }

            return this.getTierById(tierId);
        },

        // STAFF EVENT ASSIGNMENTS
        async isStaffAssignedToEvent(staffUserId, eventId) {
            const assignment = db.prepare(`
                SELECT 1 FROM staff_event_assignments
                WHERE staff_user_id = ? AND event_id = ?
            `).get(staffUserId, eventId);

            return Boolean(assignment);
        },

        async assignStaffToEvent(staffUserId, eventId) {
            db.prepare(`
                INSERT OR IGNORE INTO staff_event_assignments (
                    staff_user_id, event_id, assigned_at
                )
                VALUES (?, ?, ?)
            `).run(staffUserId, eventId, new Date().toISOString());

            return this.isStaffAssignedToEvent(staffUserId, eventId);
        },

        // BOOKINGS
        async saveBooking(booking) {
            const createdAt =
                booking.createdAt ?? new Date().toISOString();

            db.prepare(`
                INSERT INTO bookings (
                    id, reference, event_id, tier_id, user_id,
                    customer_name, quantity, total_price, status,
                    payment_reference, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
                booking.id,
                booking.reference,
                booking.eventId,
                booking.tierId,
                booking.userId ?? null,
                booking.customerName ?? null,
                booking.quantity,
                booking.totalPrice,
                booking.status.toLowerCase(),
                booking.paymentReference ?? null,
                createdAt
            );

            return {
                ...booking,
                createdAt,
            };
        },

        async getBookingByReference(reference) {
            const row = db.prepare(`
                SELECT * FROM bookings WHERE reference = ?
            `).get(reference);

            return mapBooking(row);
        },

        async listBookingsByUser(userId) {
            const rows = db.prepare(`
                SELECT * FROM bookings
                WHERE user_id = ?
                ORDER BY rowid DESC
            `).all(userId);

            return rows.map(mapBooking);
        },

        async listPendingBookings() {
            const rows = db.prepare(`
                SELECT * FROM bookings
                WHERE status = 'pending'
                ORDER BY created_at ASC
            `).all();

            return rows.map(mapBooking);
        },

        async updateBooking(reference, updates) {
            const booking = await this.getBookingByReference(reference);

            if (!booking) return null;

            const updated = { ...booking, ...updates };

            db.prepare(`
            UPDATE bookings
            SET status = ?,
            payment_reference = ?,
            ticket_token = ?
            WHERE reference = ?
        `).run(
            updated.status.toLowerCase(),
            updated.paymentReference ?? null,
            updated.ticketToken ?? null,
            reference
        );

            return this.getBookingByReference(reference);
        },

        // ATOMIC BOOKING CANCELLATION AND SEAT RELEASE
        async cancelBookingAndReleaseSeats(
            reference,
            expectedStatus,
            updates
        ) {
            db.exec("BEGIN IMMEDIATE");

            try {
                const booking = db.prepare(`
                    SELECT * FROM bookings
                    WHERE reference = ?
                `).get(reference);

                if (
                    !booking ||
                    booking.status !== expectedStatus.toLowerCase()
                ) {
                    db.exec("ROLLBACK");
                    return null;
                }

                const updated = db.prepare(`
                    UPDATE bookings
                    SET status = ?, payment_reference = ?
                    WHERE reference = ? AND status = ?
                `).run(
                    updates.status.toLowerCase(),
                    updates.paymentReference ?? booking.payment_reference,
                    reference,
                    expectedStatus.toLowerCase()
                );

                if (updated.changes !== 1) {
                    db.exec("ROLLBACK");
                    return null;
                }

                const released = db.prepare(`
                    UPDATE ticket_tiers
                    SET sold = sold - ?
                    WHERE id = ? AND sold >= ?
                `).run(
                    booking.quantity,
                    booking.tier_id,
                    booking.quantity
                );

                if (released.changes !== 1) {
                    throw new DomainError(
                        "Cannot release these seats",
                        "INVALID_STATE"
                    );
                }

                db.exec("COMMIT");

                return this.getBookingByReference(reference);

            } catch (error) {
                db.exec("ROLLBACK");
                throw error;
            }
        },
        async checkInBooking(reference, eventId) {
    const result = db.prepare(`
        UPDATE bookings
        SET status = 'checked_in',
            checked_in_at = ?
        WHERE reference = ?
          AND event_id = ?
          AND status = 'paid'
    `).run(
        new Date().toISOString(),
        reference,
        eventId
    );

    if (result.changes !== 1) {
        return null;
    }

    return this.getBookingByReference(reference);
},
    };
}
