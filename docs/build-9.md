# Build 9: QR Check-in, CI and Security

## Deliverables
- Signed QR token for each paid booking.
- Staff-only check-in for events to which staff are assigned.
- Rejection of forged, wrong-event, cancelled, refunded and repeated tickets.
- Atomic check-in so concurrent scans admit only one request.
- Security headers and request rate limits.
- Automated tests on pushes and pull requests.
- Security checklist and demo-ready flow.

## Implementation notes
- Ticket tokens use HMAC-SHA256 and `TICKET_TOKEN_SECRET`.
- The ticket payload contains only `bookingReference` and `issuedAt`.
- Login tokens continue to use the separate `TOKEN_SECRET`.
- Staff accounts are created through the trusted provisioning script, never public signup.
- Staff are assigned to an event using the same provisioning script.
- QR codes are rendered in the browser using the vendored `public/js/qr.js` library.
- Check-in uses a single conditional SQLite update from `paid` to `checked_in`.

## Provision a staff account
After an event has been created, set a temporary `STAFF_PASSWORD` environment variable with a unique password of at least 12 characters, then run:

```bash
npm run provision:staff -- staff@example.com "Door Staff" EVENT_ID
```

The script creates or reuses a staff account and assigns it to that event. Do not add the password to source code or commit it.

## Verification
Run:

```bash
npm test
```

The tests cover ticket-token signing, forged tokens, role checks, event assignment, cancelled bookings, repeated scans, concurrent scans, rate limiting and security headers.

Then complete the manual demo checklist in `docs/security-checklist.md`.
