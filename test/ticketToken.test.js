import { test } from "node:test";
import assert from "node:assert/strict";

import {
    createTicketToken,
    verifyTicketToken
} from "../src/lib/ticketToken.js";

test("creates and verifies a valid ticket token", () => {
    process.env.TICKET_TOKEN_SECRET = "test-secret-only";

    const token = createTicketToken("BOOKING-001", 123456789);

    const result = verifyTicketToken(token);

    assert.deepEqual(result, {
        bookingReference: "BOOKING-001",
        issuedAt: 123456789
    });
});

test("rejects an edited ticket token", () => {
    process.env.TICKET_TOKEN_SECRET = "test-secret-only";

    const token = createTicketToken("BOOKING-001");
    const forgedToken = token + "edited";

    assert.equal(verifyTicketToken(forgedToken), null);
});

test("rejects a token when the secret is missing", () => {
    process.env.TICKET_TOKEN_SECRET = "";

    assert.throws(
        () => createTicketToken("BOOKING-001"),
        /TICKET_TOKEN_SECRET/
    );
});