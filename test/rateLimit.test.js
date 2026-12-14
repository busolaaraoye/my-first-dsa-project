import test from "node:test";
import assert from "node:assert/strict";
import { createRateLimiter } from "../src/lib/rateLimit.js";

test("allows requests up to the configured limit", () => {
    let now = 1000;
    const limiter = createRateLimiter({
        limit: 2,
        windowMs: 1000,
        now: () => now,
    });

    assert.equal(limiter.allow("127.0.0.1"), true);
    assert.equal(limiter.allow("127.0.0.1"), true);
    assert.equal(limiter.allow("127.0.0.1"), false);

    now += 1000;
    assert.equal(limiter.allow("127.0.0.1"), true);
});

test("tracks different client IP addresses separately", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });

    assert.equal(limiter.allow("ip-a"), true);
    assert.equal(limiter.allow("ip-b"), true);
    assert.equal(limiter.allow("ip-a"), false);
});
