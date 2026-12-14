export function createRateLimiter({ limit, windowMs, now = () => Date.now() }) {
    if (!Number.isInteger(limit) || limit < 1) {
        throw new TypeError("Rate limit must be a positive integer");
    }
    if (!Number.isFinite(windowMs) || windowMs < 1) {
        throw new TypeError("Rate-limit window must be positive");
    }

    const clients = new Map();

    return {
        allow(key) {
            const clientKey = String(key || "unknown");
            const currentTime = now();
            const record = clients.get(clientKey);

            if (!record || currentTime - record.startedAt >= windowMs) {
                clients.set(clientKey, { startedAt: currentTime, count: 1 });
                return true;
            }

            if (record.count >= limit) {
                return false;
            }

            record.count += 1;
            return true;
        },

        reset() {
            clients.clear();
        },
    };
}
