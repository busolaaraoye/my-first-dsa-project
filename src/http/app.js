import http from "node:http";
import { router } from "./router.js";
import { applySecurityHeaders } from "./securityHeaders.js";

const MAX_BODY_BYTES = 1_000_000;

async function handleRequest(req, res) {
    applySecurityHeaders(res);

    try {
        const chunks = [];
        let bodyBytes = 0;

        for await (const chunk of req) {
            bodyBytes += chunk.length;

            if (bodyBytes > MAX_BODY_BYTES) {
                res.writeHead(413, {
                    "Content-Type": "application/json",
                });
                res.end(JSON.stringify({
                    error: {
                        code: "PAYLOAD_TOO_LARGE",
                        message: "Request body is too large",
                    },
                }));
                return;
            }

            chunks.push(chunk);
        }

        const body = Buffer.concat(chunks).toString();

        try {
            req.body = body ? JSON.parse(body) : {};
        } catch {
            res.writeHead(400, {
                "Content-Type": "application/json",
            });
            res.end(JSON.stringify({
                error: {
                    code: "INVALID_JSON",
                    message: "Request body contains invalid JSON",
                },
            }));
            return;
        }

        await router(req, res);
    } catch (error) {
        console.error(error);

        if (res.headersSent) {
            res.destroy();
            return;
        }

        res.writeHead(500, {
            "Content-Type": "application/json",
        });
        res.end(JSON.stringify({
            error: {
                code: "INTERNAL_ERROR",
                message: "An unexpected server error occurred",
            },
        }));
    }
}

export const app = http.createServer(handleRequest);
