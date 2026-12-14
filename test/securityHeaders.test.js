import test from "node:test";
import assert from "node:assert/strict";
import { applySecurityHeaders } from "../src/http/securityHeaders.js";

test("sets required security headers and blocks inline scripts", () => {
    const headers = new Map();
    const response = {
        setHeader(name, value) {
            headers.set(name.toLowerCase(), value);
        },
    };

    applySecurityHeaders(response);

    assert.equal(headers.get("x-content-type-options"), "nosniff");
    assert.equal(
        headers.get("referrer-policy"),
        "strict-origin-when-cross-origin"
    );

    const csp = headers.get("content-security-policy");
    assert.match(csp, /script-src 'self'/);
    assert.match(csp, /object-src 'none'/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.doesNotMatch(csp, /unsafe-inline[^;]*script/);
});
