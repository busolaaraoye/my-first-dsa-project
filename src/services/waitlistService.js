import { randomUUID } from "node:crypto";
import { db } from "../db/connection.js";
import { DomainError } from "../domain/errors.js";

const DEFAULT_OFFER_TIME_MS = 5 * 60 * 1000;

export function createWaitlistService({
    clock = { now: () => new Date() },
    offerTimeMs = DEFAULT_OFFER_TIME_MS,
} = {}) {
    function now() {
        return clock.now();
    }

    function withTransaction(callback) {
        db.exec("BEGIN IMMEDIATE");

        try {
            const result = callback();
            db.exec("COMMIT");
            return result;
        } catch (error) {
            db.exec("ROLLBACK");
            throw error;
        }
    }

    function getTier(tierId) {
        return db.prepare(`
            SELECT id, capacity, sold
            FROM ticket_tiers
            WHERE id = ?
        `).get(tierId);
    }

    async function joinWaitlist(tierId, userId, quantity) {
        if (!userId) {
            throw new DomainError(
                "User ID is required",
                "UNAUTHENTICATED"
            );
        }

        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
            throw new DomainError(
                "Quantity must be between 1 and 10",
                "INVALID_QUANTITY"
            );
        }

        const tier = getTier(tierId);

        if (!tier) {
            throw new DomainError(
                "Ticket tier not found",
                "NOT_FOUND"
            );
        }

        if (tier.capacity - tier.sold > 0) {
            throw new DomainError(
                "Tickets are still available",
                "NOT_SOLD_OUT"
            );
        }

        const existing = db.prepare(`
            SELECT id
            FROM waitlist_entries
            WHERE tier_id = ?
              AND user_id = ?
              AND status IN ('waiting', 'offered')
        `).get(tierId, userId);

        if (existing) {
            throw new DomainError(
                "You are already on this waitlist",
                "ALREADY_ON_WAITLIST"
            );
        }

        const entry = {
            id: randomUUID(),
            tierId,
            userId,
            quantity,
            status: "waiting",
            joinedAt: now().toISOString(),
        };

        db.prepare(`
            INSERT INTO waitlist_entries (
                id, tier_id, user_id, quantity, status, joined_at
            )
            VALUES (?, ?, ?, ?, ?, ?)
        `).run(
            entry.id,
            entry.tierId,
            entry.userId,
            entry.quantity,
            entry.status,
            entry.joinedAt
        );

        return entry;
    }

    async function offerNext(tierId) {
        return withTransaction(() => {
            const tier = getTier(tierId);

            if (!tier) {
                throw new DomainError(
                    "Ticket tier not found",
                    "NOT_FOUND"
                );
            }

            const activeOffer = db.prepare(`
                SELECT o.*
                FROM waitlist_offers o
                JOIN waitlist_entries e
                  ON e.id = o.waitlist_entry_id
                WHERE e.tier_id = ?
                  AND o.status = 'active'
            `).get(tierId);

            if (activeOffer) {
                return activeOffer;
            }

            const available = tier.capacity - tier.sold;

            if (available < 1) {
                return null;
            }

            const entry = db.prepare(`
                SELECT *
                FROM waitlist_entries
                WHERE tier_id = ?
                  AND status = 'waiting'
                  AND quantity <= ?
                ORDER BY joined_at ASC, rowid ASC
                LIMIT 1
            `).get(tierId, available);

            if (!entry) {
                return null;
            }

            const currentTime = now();
            const expiresAt = new Date(
                currentTime.getTime() + offerTimeMs
            );

            const reservation = db.prepare(`
                UPDATE ticket_tiers
                SET sold = sold + ?
                WHERE id = ?
                  AND capacity - sold >= ?
            `).run(entry.quantity, tierId, entry.quantity);

            if (reservation.changes !== 1) {
                return null;
            }

            const offer = {
                id: randomUUID(),
                waitlistEntryId: entry.id,
                quantity: entry.quantity,
                status: "active",
                createdAt: currentTime.toISOString(),
                expiresAt: expiresAt.toISOString(),
            };

            db.prepare(`
                INSERT INTO waitlist_offers (
                    id, waitlist_entry_id, quantity,
                    status, created_at, expires_at
                )
                VALUES (?, ?, ?, ?, ?, ?)
            `).run(
                offer.id,
                offer.waitlistEntryId,
                offer.quantity,
                offer.status,
                offer.createdAt,
                offer.expiresAt
            );

            db.prepare(`
                UPDATE waitlist_entries
                SET status = 'offered'
                WHERE id = ?
            `).run(entry.id);

            return offer;
        });
    }

    async function expireOffers() {
        const currentTime = now().toISOString();

        const expired = db.prepare(`
            SELECT
                o.id AS offer_id,
                o.waitlist_entry_id,
                o.quantity,
                e.tier_id
            FROM waitlist_offers o
            JOIN waitlist_entries e
              ON e.id = o.waitlist_entry_id
            WHERE o.status = 'active'
              AND o.expires_at <= ?
        `).all(currentTime);

        const nextOffers = [];

        for (const offer of expired) {
            withTransaction(() => {
                const result = db.prepare(`
                    UPDATE waitlist_offers
                    SET status = 'expired'
                    WHERE id = ? AND status = 'active'
                `).run(offer.offer_id);

                if (result.changes !== 1) {
                    return;
                }

                db.prepare(`
                    UPDATE waitlist_entries
                    SET status = 'expired'
                    WHERE id = ? AND status = 'offered'
                `).run(offer.waitlist_entry_id);

                db.prepare(`
                    UPDATE ticket_tiers
                    SET sold = sold - ?
                    WHERE id = ? AND sold >= ?
                `).run(
                    offer.quantity,
                    offer.tier_id,
                    offer.quantity
                );
            });

            const nextOffer = await offerNext(offer.tier_id);

            if (nextOffer) {
                nextOffers.push(nextOffer);
            }
        }

        return nextOffers;
    }

    return {
    joinWaitlist,
    offerNext,
    expireOffers,
    acceptOffer,
};


async function acceptOffer(offerId, userId) {
    if (!userId) {
        throw new DomainError("User ID is required", "UNAUTHENTICATED");
    }

    const result = withTransaction(() => {
        const offer = db.prepare(`
            SELECT
                o.*,
                e.id AS entry_id,
                e.user_id,
                e.tier_id,
                e.status AS entry_status,
                t.event_id,
                t.price
            FROM waitlist_offers o
            JOIN waitlist_entries e
              ON e.id = o.waitlist_entry_id
            JOIN ticket_tiers t
              ON t.id = e.tier_id
            WHERE o.id = ?
        `).get(offerId);

        if (!offer || offer.user_id !== userId) {
            throw new DomainError("Offer not found", "NOT_FOUND");
        }

        if (
            offer.status !== "active" ||
            offer.entry_status !== "offered"
        ) {
            throw new DomainError(
                "This offer is no longer available",
                "OFFER_EXPIRED"
            );
        }

        if (new Date(offer.expires_at) <= now()) {
            db.prepare(`
                UPDATE waitlist_offers
                SET status = 'expired'
                WHERE id = ? AND status = 'active'
            `).run(offerId);

            db.prepare(`
                UPDATE waitlist_entries
                SET status = 'expired'
                WHERE id = ? AND status = 'offered'
            `).run(offer.entry_id);

            db.prepare(`
                UPDATE ticket_tiers
                SET sold = sold - ?
                WHERE id = ? AND sold >= ?
            `).run(offer.quantity, offer.tier_id, offer.quantity);

            return { expired: true };
        }

        const bookingId = randomUUID();
        const reference = `EVT-${randomUUID().slice(0, 8).toUpperCase()}`;
        const totalPrice = offer.price * offer.quantity;
        const createdAt = now().toISOString();

        db.prepare(`
            INSERT INTO bookings (
                id, reference, event_id, tier_id, user_id,
                quantity, total_price, status, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)
        `).run(
            bookingId,
            reference,
            offer.event_id,
            offer.tier_id,
            userId,
            offer.quantity,
            totalPrice,
            createdAt
        );

        db.prepare(`
            UPDATE waitlist_offers
            SET status = 'accepted'
            WHERE id = ? AND status = 'active'
        `).run(offerId);

        db.prepare(`
            UPDATE waitlist_entries
            SET status = 'accepted'
            WHERE id = ? AND status = 'offered'
        `).run(offer.entry_id);

        return {
            expired: false,
            booking: {
                id: bookingId,
                reference,
                eventId: offer.event_id,
                tierId: offer.tier_id,
                userId,
                quantity: offer.quantity,
                totalPrice,
                status: "pending",
                createdAt,
            },
        };
    });

    if (result.expired) {
        throw new DomainError(
            "This offer has expired",
            "OFFER_EXPIRED"
        );
    }

    return result.booking;
}
}
