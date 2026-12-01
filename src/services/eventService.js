
import {
    searchEvents,
    filterEventsByCity,
    filterEventsByDateRange,
    filterEventsByPrice,
    sortEvents,
} from "../domain/eventry.js";

import { DomainError } from "../domain/errors.js";
import { createId } from "../domain/ids.js";

export function createEventService(repository) {
    return {
        async createEvent(details, userId) {
            if (!userId) {
                throw new DomainError("User ID is required", "UNAUTHENTICATED");
            }

            const event = {
                id: createId(),
                organizerId: userId,
                title: details.title,
                city: details.city,
                venue: details.venue,
                date: details.date ?? details.startsAt?.slice(0, 10),
                startsAt: details.startsAt ?? details.date,
                status: "DRAFT",
                tiers: new Map(),
            };

            return repository.saveEvent(event);
        },

        async addTier(eventId, details, userId) {
            const event = await repository.getEventById(eventId);

            if (!event) {
                throw new DomainError("Event not found", "NOT_FOUND");
            }

            if (!userId) {
                throw new DomainError("User ID is required", "UNAUTHENTICATED");
            }

            if (event.organizerId !== userId) {
                throw new DomainError("You cannot edit this event", "FORBIDDEN");
            }

            if (
                !details.name ||
                !Number.isInteger(details.priceCents ?? details.price) ||
                (details.priceCents ?? details.price) < 0 ||
                !Number.isInteger(details.capacity) ||
                details.capacity < 1
            ) {
                throw new DomainError("Invalid ticket tier details", "VALIDATION");
            }

            const tier = {
                id: createId(),
                name: details.name,
                price: details.priceCents ?? details.price,
                capacity: details.capacity,
                sold: 0,
                available: details.capacity,
            };

            event.tiers.set(tier.id, tier);
            await repository.saveTier(eventId, tier);

            return tier;
        },

        async publishEvent(eventId, userId) {
            const event = await repository.getEventById(eventId);

            if (!event) {
                throw new DomainError("Event not found", "NOT_FOUND");
            }

            if (event.organizerId !== userId) {
                throw new DomainError("You cannot publish this event", "FORBIDDEN");
            }

            if (event.tiers.size === 0) {
                throw new DomainError("Add a ticket tier before publishing", "INVALID_STATE");
            }

            event.status = "PUBLISHED";
            return repository.saveEvent(event);
        },

        async unpublishEvent(eventId, userId) {
            const event = await repository.getEventById(eventId);

            if (!event) {
                throw new DomainError("Event not found", "NOT_FOUND");
            }

            if (event.organizerId !== userId) {
                throw new DomainError("You cannot unpublish this event", "FORBIDDEN");
            }

            event.status = "DRAFT";
            return repository.saveEvent(event);
        },

        async getEvents(filters = {}) {
            let events = await repository.listEvents();

            events = events.filter(event => event.status === "PUBLISHED");

            if (filters.q) {
                events = searchEvents(events, filters.q);
            }

            if (filters.city) {
                events = filterEventsByCity(events, filters.city);
            }

            if (filters.from && filters.to) {
                events = filterEventsByDateRange(events, filters.from, filters.to);
            } else if (filters.from) {
                events = events.filter(event => event.date >= filters.from);
            } else if (filters.to) {
                events = events.filter(event => event.date <= filters.to);
            }

            if (filters.maxPriceCents !== undefined) {
                events = filterEventsByPrice(events, 0, Number(filters.maxPriceCents));
            }

            if (filters.sort) {
                events = sortEvents(events, filters.sort);
            }

            if (filters.onlyAvailable === "true") {
                events = events.filter(event =>
                    Array.from(event.tiers.values()).some(tier => tier.available > 0)
                );
            }

            return events;
        },
    };
}
