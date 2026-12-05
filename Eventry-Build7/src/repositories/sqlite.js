import { db } from "../db/connection.js";
import { createStore } from "../domain/inventory.js";
import { DomainError } from "../domain/errors.js";

function mapTier(row) {
    return {
        id: row.id,
        name: row.name,
        price: row.price,
        capacity: row.capacity,
        sold: row.sold,
        available: row.capacity - row.sold,
    };
}

function mapEvent(row) {
    if (!row) return null;

    const tiers = db.prepare(
        "SELECT * FROM ticket_tiers WHERE event_id = ?"
    ).all(row.id);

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
            tiers.map(tier => [tier.id, mapTier(tier)])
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
        status: row.status.toUpperCase(),
        paymentReference: row.payment_reference,
    };
}

export function createSQLiteRepository() {
    const store = createStore();

    // Restore saved events and bookings when the server starts.
    for (const row of db.prepare("SELECT * FROM events").all()) {
        const event = mapEvent(row);
        store.events.set(event.id, event);
    }

    for (const row of db.prepare("SELECT * FROM bookings").all()) {
        const booking = mapBooking(row);
        store.bookings.set(booking.id, booking);
        store.bookingsByReference.set(booking.reference, booking);
    }

    function persistTier(eventId, tier) {
        db.prepare(`
            INSERT INTO ticket_tiers
            (id, event_id, name, price, capacity, sold)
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
    }

    return {
        store,

        // EVENTS
        async saveEvent(event) {
            db.prepare(`
                INSERT INTO events
                (id, organizer_id, title, city, venue, date, starts_at, status)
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

            store.events.set(event.id, event);

            for (const tier of event.tiers.values()) {
                persistTier(event.id, tier);
            }

            return event;
        },

        async getEventById(id) {
            const cached = store.events.get(id);
            if (cached) return cached;

            const row = db.prepare(
                "SELECT * FROM events WHERE id = ?"
            ).get(id);

            const event = mapEvent(row);

            if (event) store.events.set(event.id, event);

            return event;
        },

        async listEvents() {
            const rows = db.prepare(
                "SELECT * FROM events"
            ).all();

            const events = rows.map(mapEvent);

            store.events.clear();

            for (const event of events) {
                store.events.set(event.id, event);
            }

            return events;
        },

        // TIERS
        async saveTier(eventId, tier) {
            const event =
                store.events.get(eventId) ??
                await this.getEventById(eventId);

            if (!event) return null;

            event.tiers.set(tier.id, tier);
            persistTier(eventId, tier);

            return tier;
        },

        async getTierById(tierId) {
            for (const event of store.events.values()) {
                const tier = event.tiers.get(tierId);
                if (tier) return tier;
            }

            const row = db.prepare(
                "SELECT * FROM ticket_tiers WHERE id = ?"
            ).get(tierId);

            return row ? mapTier(row) : null;
        },

        async reserveSeats(tierId, quantity) {
            const result = db.prepare(`
                UPDATE ticket_tiers
                SET sold = sold + ?
                WHERE id = ? AND sold + ? <= capacity
            `).run(quantity, tierId, quantity);

            if (result.changes === 0) {
                throw new DomainError(
                    "Not enough tickets available",
                    "SOLD_OUT"
                );
            }

            const tier = await this.getTierById(tierId);

            if (tier) {
                tier.sold += quantity;
                tier.available -= quantity;
            }

            return tier;
        },

        async releaseSeats(tierId, quantity) {
            const result = db.prepare(`
                UPDATE ticket_tiers
                SET sold = sold - ?
                WHERE id = ? AND sold >= ?
            `).run(quantity, tierId, quantity);

            if (result.changes === 0) {
                throw new DomainError(
                    "Cannot release these seats",
                    "INVALID_STATE"
                );
            }

            const tier = await this.getTierById(tierId);

            if (tier) {
                tier.sold -= quantity;
                tier.available += quantity;
            }

            return tier;
        },

        // BOOKINGS
        async saveBooking(booking) {
            db.prepare(`
                INSERT INTO bookings (
                    id, reference, event_id, tier_id, user_id,
                    customer_name, quantity, total_price,
                    status, payment_reference
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
                booking.paymentReference ?? null
            );

            const event = store.events.get(booking.eventId);
            const tier = event?.tiers.get(booking.tierId);

            if (tier) persistTier(event.id, tier);

            store.bookings.set(booking.id, booking);
            store.bookingsByReference.set(
                booking.reference,
                booking
            );

            return booking;
        },

        async getBookingByReference(reference) {
            const cached =
                store.bookingsByReference.get(reference);

            if (cached) return cached;

            const row = db.prepare(`
                SELECT * FROM bookings WHERE reference = ?
            `).get(reference);

            const booking = mapBooking(row);

            if (booking) {
                store.bookings.set(booking.id, booking);
                store.bookingsByReference.set(
                    booking.reference,
                    booking
                );
            }

            return booking;
        },

        async updateBooking(reference, updates) {
            const booking =
                await this.getBookingByReference(reference);

            if (!booking) return null;

            const updated = { ...booking, ...updates };

            db.prepare(`
                UPDATE bookings
                SET status = ?, payment_reference = ?
                WHERE reference = ?
            `).run(
                updated.status.toLowerCase(),
                updated.paymentReference ?? null,
                reference
            );

            const event = store.events.get(updated.eventId);
            const tier = event?.tiers.get(updated.tierId);

            if (tier) persistTier(event.id, tier);

            Object.assign(booking, updated);

            store.bookings.set(booking.id, booking);
            store.bookingsByReference.set(reference, booking);

            return booking;
        },
    };
}