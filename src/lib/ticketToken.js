import {
    createHmac,
    timingSafeEqual,
} from "node:crypto";

function getSecret() {
    const secret = process.env.TICKET_TOKEN_SECRET;

    if (!secret) {
        throw new Error("TICKET_TOKEN_SECRET is not configured");
    }

    return secret;
}

function sign(value) {
    return createHmac("sha256", getSecret())
        .update(value)
        .digest("hex");
}

export function createTicketToken(bookingReference, issuedAt = Date.now()) {
    if (typeof bookingReference !== "string" || !bookingReference.trim()) {
        throw new Error("Booking reference is required");
    }

    if (!Number.isFinite(issuedAt)) {
        throw new Error("Ticket issue time must be a valid number");
    }

    const payload = Buffer.from(
        JSON.stringify({ bookingReference, issuedAt })
    ).toString("base64url");

    return `${payload}.${sign(payload)}`;
}

export function verifyTicketToken(token) {
    try {
        const [payload, signature, ...extra] = token.split(".");

        if (
            !payload ||
            !signature ||
            extra.length > 0 ||
            !/^[A-Za-z0-9_-]+$/.test(payload) ||
            !/^[a-f0-9]{64}$/i.test(signature)
        ) {
            return null;
        }

        const expected = Buffer.from(sign(payload), "hex");
        const received = Buffer.from(signature, "hex");

        if (
            received.length !== expected.length ||
            !timingSafeEqual(received, expected)
        ) {
            return null;
        }

        const data = JSON.parse(
            Buffer.from(payload, "base64url").toString("utf8")
        );

        if (
            typeof data.bookingReference !== "string" ||
            !Number.isFinite(data.issuedAt)
        ) {
            return null;
        }

        return data;
    } catch {
        return null;
    }
}