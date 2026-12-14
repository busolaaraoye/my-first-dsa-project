import { readFile } from "node:fs/promises";
import path from "node:path";

import { DomainError } from "../domain/errors.js";
import { createSQLiteRepository } from "../repositories/sqlite.js";
import { createEventService } from "../services/eventService.js";
import { createBookingService } from "../services/bookingService.js";
import { createMockPaymentGateway } from "../lib/mockPaymentGateway.js";
import { createAuthService, publicUser } from "../services/authService.js";
import { createWaitlistService } from "../services/waitlistService.js";
import { createMaintenanceJob } from "../jobs/maintenance.js";
import { userRepository } from "../repositories/users.js";
import { requireUser, requireRole } from "./guards.js";
import { createCheckinService } from "../services/checkinService.js";
import { createRateLimiter } from "../lib/rateLimit.js";

const PUBLIC_DIR = path.resolve("public");

// Create the shared SQLite storage and services.
const repository = createSQLiteRepository();
const paymentGateway = createMockPaymentGateway();
const waitlistService = createWaitlistService();
const maintenanceJob = createMaintenanceJob({
    repository,
    waitlistService,
});
async function runMaintenance() {
    try {
        await maintenanceJob.expirePendingBookings();
    } catch (error) {
        console.error("Maintenance job failed:", error);
    }
}

void runMaintenance();

const maintenanceTimer = setInterval(runMaintenance, 60 * 1000);
maintenanceTimer.unref?.();

const eventService = createEventService(repository);
const checkinService = createCheckinService(repository);
const loginLimiter = createRateLimiter({ limit: 10, windowMs: 15 * 60 * 1000 });
const checkinLimiter = createRateLimiter({ limit: 20, windowMs: 60 * 1000 });
const bookingService = createBookingService(
    repository,
    paymentGateway
);
const authService = createAuthService(userRepository);


// Send JSON responses.
function sendJson(res, statusCode, data) {
    res.writeHead(statusCode, {
        "Content-Type": "application/json",
    });

    res.end(JSON.stringify(data));
}

function rejectIfRateLimited(req, res, limiter, retryAfterSeconds) {
    const ipAddress = req.socket?.remoteAddress ?? "unknown";

    if (limiter.allow(ipAddress)) {
        return false;
    }

    res.setHeader?.("Retry-After", String(retryAfterSeconds));
    sendJson(res, 429, {
        error: {
            code: "RATE_LIMITED",
            message: "Too many attempts. Please try again later.",
        },
    });
    return true;
}


// Convert application error codes into HTTP status codes.
function getStatusCode(error) {
    const statusCodes = {
        VALIDATION: 400,
        INVALID_QUANTITY: 400,
        INVALID_JSON: 400,
        BAD_JSON: 400,
        BAD_REQUEST: 400,
        INVALID_TICKET: 400,

        UNAUTHENTICATED: 401,
        INVALID_CREDENTIALS: 401,
        PAYMENT_DECLINED: 402,
        FORBIDDEN: 403,
        NOT_FOUND: 404,
        ALREADY_CHECKED_IN: 409,
        RATE_LIMITED: 429,

        EMAIL_TAKEN: 409,
        SOLD_OUT: 409,
        INVALID_STATE: 409,
        INVALID_TRANSITION: 409,
        ALREADY_CANCELLED: 409,
        NOT_SOLD_OUT: 409,
        ALREADY_ON_WAITLIST: 409,
        OFFER_EXPIRED: 409,
    };

    return statusCodes[error.code] ?? 500;
}


// Convert an event into a JSON-friendly object.
function serializeEvent(event) {
    return {
        id: event.id,
        title: event.title,
        city: event.city,
        venue: event.venue,
        date: event.date,
        startsAt: event.startsAt ?? event.date,
        status: event.status,

        tiers: Array.from(event.tiers.values()).map(tier => ({
            id: tier.id,
            name: tier.name,
            priceCents: tier.price,
            capacity: tier.capacity,
            sold: tier.sold,
            seatsLeft: tier.available,
        })),
    };
}


// Convert a booking into a JSON-friendly object.
function serializeBooking(booking) {
    return {
        ...booking,
        amountCents: booking.totalPrice,
    };
}


// Serve files from the public folder.
async function serveStaticFile(req, res) {
    if (req.method !== "GET") {
        return false;
    }

    let pathname;

    try {
        pathname = decodeURIComponent(
            new URL(req.url, "http://localhost").pathname
        );
    } catch {
        sendJson(res, 400, {
            error: {
                code: "BAD_REQUEST",
                message: "Invalid URL",
            },
        });

        return true;
    }

    if (pathname === "/") {
        pathname = "/index.html";
    }

    const filePath = path.resolve(PUBLIC_DIR, `.${pathname}`);
    const relativePath = path.relative(PUBLIC_DIR, filePath);

    if (
        relativePath.startsWith("..") ||
        path.isAbsolute(relativePath)
    ) {
        sendJson(res, 403, {
            error: {
                code: "FORBIDDEN",
                message: "Access denied",
            },
        });

        return true;
    }

    try {
        const content = await readFile(filePath);

        const contentTypes = {
            ".html": "text/html",
            ".css": "text/css",
            ".js": "text/javascript",
            ".json": "application/json",
            ".png": "image/png",
            ".jpg": "image/jpeg",
            ".svg": "image/svg+xml",
        };

        const contentType =
            contentTypes[path.extname(filePath).toLowerCase()] ||
            "application/octet-stream";

        res.writeHead(200, {
            "Content-Type": contentType,
        });

        res.end(content);
        return true;

    } catch (error) {
        if (error.code === "ENOENT" || error.code === "EISDIR") {
            return false;
        }

        throw error;
    }
}


// Match API paths and extract parameters.
export function matchPath(routePath, requestPath) {
    const routeParts = routePath.split("/").filter(Boolean);

    const requestParts = new URL(
        requestPath,
        "http://localhost"
    ).pathname.split("/").filter(Boolean);

    if (routeParts.length !== requestParts.length) {
        return null;
    }

    const params = {};

    for (let i = 0; i < routeParts.length; i++) {
        if (routeParts[i].startsWith(":")) {
            const paramName = routeParts[i].slice(1);
            params[paramName] = requestParts[i];
        } else if (routeParts[i] !== requestParts[i]) {
            return null;
        }
    }

    return params;
}


// All Build 4 API routes.
const routes = [
    {
    method: "POST",
    path: "/api/checkin",
    handler: async (req, res) => {
        if (rejectIfRateLimited(req, res, checkinLimiter, 60)) return;

        const user = requireRole(req, "staff");

        const { token, eventId } = req.body ?? {};

        if (!token || !eventId) {
            throw new DomainError(
                "Ticket code and event ID are required",
                "BAD_REQUEST"
            );
        }

        const booking = await checkinService.checkIn(token, eventId, user);
        sendJson(res, 200, booking);
    },
},

    // AUTHENTICATION
    {
        method: "POST",
        path: "/api/auth/signup",
        handler: async (req, res) => {
            const result = await authService.signup(req.body);
            sendJson(res, 201, result);
        },
    },
    {
        method: "POST",
        path: "/api/auth/login",
        handler: async (req, res) => {
            if (rejectIfRateLimited(req, res, loginLimiter, 900)) return;

            const result = await authService.login(req.body);
            sendJson(res, 200, result);
        },
    },
    {
        method: "GET",
        path: "/api/auth/me",
        handler: (req, res) => {
            const user = requireUser(req);
            const savedUser = userRepository.getUserById(user.id);
            if (!savedUser) {
                throw new DomainError("User not found", "UNAUTHENTICATED");
            }
            sendJson(res, 200, publicUser(savedUser));
        },
    },

    // HEALTH
    {
        method: "GET",
        path: "/health",
        handler: (req, res) => {
            sendJson(res, 200, { status: "ok" });
        },
    },


    // CREATE EVENT
    {
        method: "POST",
        path: "/api/events",
        handler: async (req, res) => {
            const user = requireRole(req, "organizer");
            const event = await eventService.createEvent(req.body, user.id);

            sendJson(res, 201, serializeEvent(event));
        },
    },


    // ADD TICKET TIER
    {
        method: "POST",
        path: "/api/events/:id/tiers",
        handler: async (req, res) => {
            const user = requireRole(req, "organizer");
            const tier = await eventService.addTier(req.params.id, req.body, user.id);

            sendJson(res, 201, {
                id: tier.id,
                name: tier.name,
                priceCents: tier.price,
                capacity: tier.capacity,
                sold: tier.sold,
                seatsLeft: tier.available,
            });
        },
    },


    // PUBLISH EVENT
    {
        method: "POST",
        path: "/api/events/:id/publish",
        handler: async (req, res) => {
            const user = requireRole(req, "organizer");
            const event = await eventService.publishEvent(req.params.id, user.id);

            sendJson(res, 200, serializeEvent(event));
        },
    },


    // UNPUBLISH EVENT
    {
        method: "POST",
        path: "/api/events/:id/unpublish",
        handler: async (req, res) => {
            const user = requireRole(req, "organizer");
            const event = await eventService.unpublishEvent(req.params.id, user.id);

            sendJson(res, 200, serializeEvent(event));
        },
    },


    // SEARCH EVENTS
    {
        method: "GET",
        path: "/api/events",
        handler: async (req, res) => {
            const url = new URL(req.url, "http://localhost");

            const filters = {
                q: url.searchParams.get("q") ?? undefined,
                city: url.searchParams.get("city") ?? undefined,
                from: url.searchParams.get("from") ?? undefined,
                to: url.searchParams.get("to") ?? undefined,
                maxPriceCents:
                    url.searchParams.get("maxPriceCents") ?? undefined,
                onlyAvailable:
                    url.searchParams.get("onlyAvailable") ?? undefined,
                sort: url.searchParams.get("sort") ?? undefined,
            };

            const events = await eventService.getEvents(filters);

            sendJson(res, 200, events.map(serializeEvent));
        },
    },


    // GET ONE EVENT
    {
        method: "GET",
        path: "/api/events/:id",
        handler: async (req, res) => {
            const event = await repository.getEventById(
                req.params.id
            );

            if (!event) {
                throw new DomainError(
                    "Event not found",
                    "NOT_FOUND"
                );
            }

            sendJson(res, 200, serializeEvent(event));
        },
    },


    // ATTENDEE TICKETS
    {
        method: "GET",
        path: "/api/bookings",
        handler: async (req, res) => {
            const user = requireRole(req, "attendee");
            const bookings = await repository.listBookingsByUser(user.id);
            sendJson(res, 200, bookings.map(serializeBooking));
        },
    },

    // ORGANIZER DASHBOARD EVENTS
    {
        method: "GET",
        path: "/api/organizer/events",
        handler: async (req, res) => {
            const user = requireRole(req, "organizer");
            const events = (await repository.listEvents())
                .filter(event => event.organizerId === user.id);
            sendJson(res, 200, events.map(serializeEvent));
        },
    },

    // JOIN WAITLIST
{
    method: "POST",
    path: "/api/waitlist",
    handler: async (req, res) => {
        const user = requireRole(req, "attendee");

        const entry = await waitlistService.joinWaitlist(
            req.body.tierId,
            user.id,
            req.body.quantity
        );

        sendJson(res, 201, entry);
    },
},

// ACCEPT WAITLIST OFFER
{
    method: "POST",
    path: "/api/waitlist/offers/:offerId/accept",
    handler: async (req, res) => {
        const user = requireRole(req, "attendee");

        const booking = await waitlistService.acceptOffer(
            req.params.offerId,
            user.id
        );

        sendJson(res, 201, serializeBooking(booking));
    },
},

    // CREATE BOOKING
    {
        method: "POST",
        path: "/api/bookings",
        handler: async (req, res) => {
            const user = requireRole(req, "attendee");
            const booking = await bookingService.createBooking(
                req.body.tierId,
                req.body.quantity,
                user.id
            );

            sendJson(res, 201, serializeBooking(booking));
        },
    },


    // GET ONE BOOKING
    {
        method: "GET",
        path: "/api/bookings/:reference",
        handler: async (req, res) => {
            const user = requireRole(req, "attendee");
            const booking = await bookingService.getBooking(
                req.params.reference,
                user.id
            );

            sendJson(res, 200, serializeBooking(booking));
        },
    },


    // PAY FOR BOOKING
    {
        method: "POST",
        path: "/api/bookings/:reference/pay",
        handler: async (req, res) => {
            const user = requireRole(req, "attendee");
            const booking = await bookingService.payBooking(
                req.params.reference,
                req.body.paymentToken,
                user.id
            );

            sendJson(res, 200, serializeBooking(booking));
        },
    },

// REFUND PREVIEW
{
    method: "GET",
    path: "/api/bookings/:reference/refund-preview",
    handler: async (req, res) => {
        const user = requireRole(req, "attendee");

        const preview = await bookingService.getRefundPreview(
            req.params.reference,
            user.id
        );

        sendJson(res, 200, preview);
    },
},

    // CANCEL BOOKING
    {
        method: "POST",
        path: "/api/bookings/:reference/cancel",
        handler: async (req, res) => {
            const user = requireRole(req, "attendee");
            const booking = await bookingService.cancelBooking(
                req.params.reference,
                user.id
            );

            sendJson(res, 200, serializeBooking(booking));
        },
    },
];


// Main router.
export async function router(req, res) {
    try {
        for (const route of routes) {
            if (route.method !== req.method) {
                continue;
            }

            const params = matchPath(route.path, req.url);

            if (params !== null) {
                req.params = params;
                await route.handler(req, res);
                return;
            }
        }

        const served = await serveStaticFile(req, res);

        if (served) {
            return;
        }

        sendJson(res, 404, {
            error: {
                code: "NOT_FOUND",
                message: `Route ${req.method} ${req.url} not found`,
            },
        });

    } catch (error) {
        if (error.code === undefined) console.error("Request failed");

        if (res.headersSent) {
          res.destroy();
          return;
        }

        sendJson(res, getStatusCode(error), {
            error: {
                code: error.code ?? "INTERNAL_ERROR",
                message:
                    getStatusCode(error) === 500
                        ? "An unexpected server error occurred"
                        : error.message,
            },
        });
    }
}