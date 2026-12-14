# Eventry Security Checklist — Build 9

## Ticket tokens
- [x] QR ticket payload contains only the booking reference and issue timestamp.
- [x] Ticket tokens are signed with HMAC-SHA256.
- [x] Ticket tokens use `TICKET_TOKEN_SECRET`, separate from the login-token secret.
- [x] Missing ticket-token secret causes token creation to fail.
- [x] Signature comparison uses `timingSafeEqual`.
- [x] Malformed and forged signatures are rejected.
- [x] Ticket tokens are persisted with the booking and returned only through authenticated booking-owner endpoints.
- [x] QR codes are displayed for paid bookings only.

## Check-in
- [x] Only authenticated staff can use the check-in endpoint.
- [x] Staff must be assigned to the event being checked.
- [x] The booking must belong to the event and have PAID status.
- [x] Cancelled, refunded, forged, and wrong-event tickets are rejected.
- [x] A conditional SQL UPDATE changes PAID to CHECKED_IN once only.
- [x] Repeated scans return the original check-in timestamp.
- [x] Concurrent scan tests admit exactly one request.
- [x] Public signup cannot create staff accounts.

## HTTP security
- [x] `X-Content-Type-Options: nosniff`.
- [x] `Referrer-Policy: strict-origin-when-cross-origin`.
- [x] Content Security Policy blocks inline scripts and plugins.
- [x] `X-Frame-Options: DENY`.
- [x] Request bodies are limited to 1 MB.
- [x] Login attempts are rate-limited by client IP.
- [x] Check-in attempts are rate-limited by client IP.

## Secrets and CI
- [x] `.env` and database files are ignored by Git.
- [x] `.env.example` contains placeholders only.
- [x] `TICKET_TOKEN_SECRET` is not the login `TOKEN_SECRET`.
- [x] GitHub Actions runs `npm test` on pushes and pull requests.
- [ ] Confirm GitHub Actions completes successfully after pushing the Build 9 branch.
- [ ] Confirm no real secret has ever been committed; rotate any secret that may have been exposed.

## Manual demo
- [ ] Organizer creates and publishes an event.
- [ ] Attendee books and completes mock payment.
- [ ] Paid booking appears on My Tickets with a QR code.
- [ ] Assigned staff member logs in and checks in the ticket.
- [ ] Repeated scan is rejected and shows the first check-in time.
