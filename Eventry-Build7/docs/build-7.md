# Build 7 — Login, roles and a connected app

## Implemented

- Passwords are hashed with Node.js `scrypt` and a fresh random salt.
- Signup defaults to `attendee`; public signup also allows `organizer`.
- Login returns a signed HS256 token. `/api/auth/me` verifies it.
- Protected API routes use `Authorization: Bearer <token>` instead of `x-user-id`.
- Organizer-only event creation, tier creation and publish/unpublish routes.
- Attendee-only booking routes, personal tickets page and organizer dashboard page.
- Frontend API requests use `fetch`; demo checkout does not request card details.
- Passwords are never included in public user responses.

## Local token secret

For local development, the app uses a development-only fallback secret. Before production, set a long random `TOKEN_SECRET` and `NODE_ENV=production`. Never commit a production secret.

Windows Command Prompt example:

```bat
set TOKEN_SECRET=replace-with-a-long-random-secret
set NODE_ENV=production
npm start
```

## Role note

New accounts are attendees by default. Public signup permits attendee and organizer accounts. Staff accounts are intentionally not self-created through the public signup page; they must be provisioned through a trusted administrative process.

## Current project boundary

The Build 4 service layer still uses its existing in-memory event and booking repository. User accounts are stored in SQLite. This means event and booking data currently resets when the server restarts; the existing SQLite repository work has not yet been connected to the service layer.
