# Eventry API examples (Build 7)

All protected routes use a signed Bearer token. Do not send `x-user-id`.

## Sign up

`POST /api/auth/signup`

```json
{"email":"ada@example.com","password":"password123","role":"attendee"}
```

Public signup creates an attendee by default. An organizer may choose `"role":"organizer"`. Staff accounts are not created through public signup.

## Login

`POST /api/auth/login`

```json
{"email":"ada@example.com","password":"password123"}
```

The response contains `token` and a public `user` object. Never store or send the password again.

## Protected request

```http
GET /api/auth/me
Authorization: Bearer YOUR_TOKEN
```

## Event and booking routes

- `GET /api/events` — public published events
- `GET /api/events/:id` — public event details
- `POST /api/events` — organizer only
- `POST /api/events/:id/tiers` — owner-organizer only
- `POST /api/events/:id/publish` — owner-organizer only
- `POST /api/events/:id/unpublish` — owner-organizer only
- `POST /api/bookings` — attendee only
- `GET /api/bookings` — current attendee's bookings only
- `GET /api/bookings/:reference` — current attendee's booking only
- `POST /api/bookings/:reference/pay` — current attendee's booking only
- `POST /api/bookings/:reference/cancel` — current attendee's booking only
- `GET /api/organizer/events` — current organizer's events only

Booking creation body:

```json
{"tierId":"TICKET_TIER_ID","quantity":2}
```

Demo payment body:

```json
{"paymentToken":"tok_success"}
```

No real card details are collected by this demo app.
