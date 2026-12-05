import { mockEvents } from "./mockData.js";

const wait = (value) => Promise.resolve(structuredClone(value));

export const api = {
  async listEvents(filters = {}) {
    let events = mockEvents.map(event => ({
      ...event,
      tiers: event.tiers.map(tier => ({ ...tier }))
    }));

    const query = (filters.q ?? "").trim().toLowerCase();
    if (query) {
      events = events.filter(event =>
        `${event.title} ${event.city} ${event.category} ${event.venue}`.toLowerCase().includes(query)
      );
    }
    if (filters.city) events = events.filter(event => event.city === filters.city);
    if (filters.maxPriceCents !== "" && filters.maxPriceCents != null) {
      const max = Number(filters.maxPriceCents) * 100;
      if (Number.isFinite(max)) events = events.filter(event => Math.min(...event.tiers.map(t => t.priceCents)) <= max);
    }

    switch (filters.sort) {
      case "price": events.sort((a, b) => Math.min(...a.tiers.map(t => t.priceCents)) - Math.min(...b.tiers.map(t => t.priceCents))); break;
      case "title": events.sort((a, b) => a.title.localeCompare(b.title)); break;
      default: events.sort((a, b) => a.date.localeCompare(b.date));
    }
    return wait(events);
  },

  async getEvent(id) {
    const event = mockEvents.find(item => item.id === id);
    if (!event) throw new Error("We couldn't find that event.");
    return wait(event);
  },

  async createBooking({ eventId, tierId, quantity }) {
    const event = mockEvents.find(item => item.id === eventId);
    const tier = event?.tiers.find(item => item.id === tierId);
    if (!tier) throw new Error("Please choose a valid ticket type.");
    const seatsLeft = tier.capacity - tier.sold;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10 || quantity > seatsLeft) {
      throw new Error("That ticket quantity is no longer available.");
    }
    const booking = {
      reference: `EVT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      eventId, tierId, quantity, amountCents: tier.priceCents * quantity,
      status: "pending", createdAt: Date.now()
    };
    sessionStorage.setItem("eventry-current-booking", JSON.stringify(booking));
    return wait(booking);
  },

  async pay(reference, cardNumber) {
    const booking = JSON.parse(sessionStorage.getItem("eventry-current-booking") || "null");
    if (!booking || booking.reference !== reference) throw new Error("Your checkout session could not be found. Please start again.");
    // Demo card ending in 0002 is declined. Any other 12–19 digit number succeeds.
    const digits = String(cardNumber).replace(/\D/g, "");
    if (digits.endsWith("0002")) throw new Error("Payment declined. Please check your card details or try another card.");
    if (digits.length < 12 || digits.length > 19) throw new Error("Enter a valid demo card number (12–19 digits).");
    booking.status = "paid";
    booking.paidAt = Date.now();
    sessionStorage.setItem("eventry-current-booking", JSON.stringify(booking));
    return wait(booking);
  }
};
