import { DomainError } from "./errors.js";

const DAY_IN_MS = 24 * 60 * 60 * 1000;

export function calculateRefund({ amountCents, startsAt, now }) {
    const eventTime = new Date(startsAt).getTime();
    const currentTime = new Date(now).getTime();

    if (
        !Number.isFinite(amountCents) ||
        !Number.isInteger(amountCents) ||
        amountCents < 0 ||
        !Number.isFinite(eventTime) ||
        !Number.isFinite(currentTime)
    ) {
        throw new DomainError("Invalid refund details", "VALIDATION");
    }

    if (eventTime <= currentTime) {
        throw new DomainError(
            "The event has already started",
            "EVENT_STARTED"
        );
    }

    const timeLeft = eventTime - currentTime;

    if (timeLeft >= 7 * DAY_IN_MS) {
        return Math.floor(amountCents);
    }

    if (timeLeft >= 2 * DAY_IN_MS) {
        return Math.floor(amountCents * 0.5);
    }

    return 0;
}