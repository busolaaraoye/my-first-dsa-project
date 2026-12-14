AI Usage Log — Build One

1. Purpose of AI Assistance

AI assistance was used during Build One to explain JavaScript concepts, help identify coding errors, and support the development and understanding of the event ticketing system.

2. Areas Where AI Was Used

* Error handling: Understanding the DomainError class and error codes such as SOLD_OUT.
* ID generation: Understanding the use of Node.js’s built-in crypto module to generate unique IDs and booking references.
* Waitlist queue: Understanding FIFO behaviour and the enqueue, dequeue, peek, and size methods.
* Ticket inventory: Reviewing booking, cancellation, and ticket availability logic.
* Booking lookup: Implementing and understanding booking-reference lookup with a JavaScript Map.
* Benchmarking: Comparing Array.find() and Map.get() to understand their performance and time complexity.
* Automated testing: Creating tests for waitlist order and empty-queue behaviour.
* Debugging: Identifying a filename mismatch that prevented the benchmark script from running.

3. Learning Outcomes

Through the AI-assisted learning process, I practised JavaScript functions, objects, classes, Maps, queues, error handling, automated tests, and Big O notation.

I also learned the importance of checking return values before accessing object properties and verifying that failed bookings do not change ticket availability.

4. Review and Responsibility

AI suggestions were reviewed during development, and explanations were used to improve my understanding of the code. I remain responsible for reviewing the implementation, verifying its behaviour, and ensuring that the final project meets the requirements.

5. Remaining Verification

Before submitting Build One, I will verify the booking and cancellation logic, waitlist behaviour, booking-reference lookup, demo output, automated tests, and GitHub submission requirements.

Build 2 — Event Search, Filtering and Sorting

AI tool used: ChatGPT

Purpose: To understand and implement event searching, filtering, and sorting.

Assistance received:

* Implementing event search by title, city, and venue.
* Filtering events by city, date range, and ticket price.
* Sorting events by date, price, and ticket availability.
* Debugging errors and correcting the functions.
* Writing and running tests using Node.js’s built-in test runner.

Testing: All 9 tests passed after debugging.

My learning: I am still learning how the functions work and need to practise writing them independently.

Build 3 — Architecture, State Machine and Server

AI tool used: ChatGPT

Purpose: To understand and implement the layered architecture, booking lifecycle state machine, HTTP server and static file serving.

Assistance received

* Creating the layered architecture, data model and booking lifecycle diagrams using Mermaid.
* Implementing and understanding the booking state machine and its allowed transitions.
* Creating the HTTP router with support for route parameters.
* Setting up the server using Node.js’s built-in node:http module.
* Implementing JSON request parsing and error handling.
* Serving static files from the public folder.
* Protecting the public folder against access to files outside it.
* Writing automated tests for HTTP requests, JSON errors and static file serving.
* Debugging errors and correcting code without replacing working parts of the project.

Problems identified and corrections

* Corrected a router structure issue that caused an illegal return statement.
* Corrected the readfile import to readFile, because JavaScript is case-sensitive.
* Corrected the serveStaticfile function call to serveStaticFile to match the function name.
* Corrected the server setup so requests pass through handleRequest before reaching the router.
* Added general error handling to prevent stack traces from being sent to clients.
* Updated the architecture diagram to identify the repositories/data layer clearly.

Testing and verification

Automated tests were run using Node.js’s built-in test runner.

Latest result: 50 tests passed, 0 failed.

Additional checks included:

* Starting the server using npm start.
* Confirming that GET /health returns {"status":"ok"}.
* Confirming that the homepage is served from the public folder.
* Confirming that invalid JSON returns HTTP 400.
* Confirming that requests attempting to access files outside the public folder are blocked.
* Testing valid and invalid booking state transitions.

Learning outcomes

I practised layered architecture, Mermaid diagrams, state machines, HTTP requests and responses, asynchronous JavaScript, error handling, static file serving and automated testing.

I also learned how to identify and correct errors while preserving existing working code.

Review and responsibility

AI suggestions were reviewed, tested and corrected during development. I remain responsible for understanding the implementation and ensuring that the final project meets the course requirements.

Build 4 – Working REST API

Issues encountered and corrections

1. Invalid JSON error-code mismatch
    * The router test initially expected BAD_JSON, but the application returned INVALID_JSON.
    * Updated the test to expect INVALID_JSON, matching the application’s error response.
2. API test servers were not closing reliably
    * Some router tests produced ERR_SERVER_ALREADY_LISTEN.
    * Updated the tests to close their servers using try/finally, so cleanup happens even when an assertion fails.
3. Router implementation issues
    * Duplicate router content was identified and cleaned up.
    * Corrected file-serving issues, including an import naming error and a function-name mismatch.

Verification

* Confirmed the health endpoint responds.
* Created an event through the API.
* Added a ticket tier and published the event.
* Confirmed published events appear in the event list.
* Created a booking for two tickets.
* Successfully paid for the booking using the mock payment gateway.
* Ran npm test: 50 tests passed, 0 failed.

Notes

The API uses in-memory storage, so its data is reset when the server restarts. The mock payment gateway uses test tokens and does not process real card details.

## Build 5 – SQLite Persistence and Overselling Protection

**AI tool used:** ChatGPT

**Purpose:** To implement SQLite persistence and prevent overselling when multiple booking requests attempt to reserve the last available ticket.

**Assistance received:**

- Setting up the SQLite database using Node.js's built-in `node:sqlite` module.
- Creating the database schema for users, events, ticket tiers and bookings.
- Implementing the SQLite repository while preserving the repository methods used by the application.
- Connecting the HTTP router to the SQLite repository.
- Implementing atomic seat reservation and release operations.
- Creating a test for 50 simultaneous reservation attempts when only one seat remains.
- Creating a database seed script and an overselling demonstration script.
- Debugging errors and running the automated tests.

**Problems identified and corrections:**

1. The overselling test initially failed on repeated runs because it reused an email address that already existed in the database.
   - Corrected this by generating unique IDs and email addresses for each test run using `randomUUID()`.

2. The reservation logic needed to prevent the number of tickets sold from exceeding the tier capacity.
   - Used an atomic SQL update with a capacity condition. If the update changes no rows, the repository returns a `SOLD_OUT` error.

**Testing and verification:**

- Ran `npm test`: 51 tests passed, 0 failed.
- Ran the overselling demonstration with 50 reservation attempts and one seat remaining.
- Exactly 1 reservation succeeded and 49 requests were rejected as sold out.
- Confirmed that tickets sold reached 50, equal to the capacity, without exceeding it.
- Ran the seed script.
- Restarted the server and confirmed that event data remained available.

**Learning outcomes:**

I practised SQLite, database schemas, repositories, SQL constraints, parameterised queries, atomic updates and automated testing. I also learned why checking available seats separately from updating the database can cause overselling.

**Review and responsibility:**

AI suggestions were reviewed and tested during development. I remain responsible for understanding the implementation and verifying that the project meets the requirements.

## Build 6 – Frontend on Mock Data

**AI tool used:** ChatGPT

**Purpose:** To build the Eventry frontend using HTML, CSS and JavaScript, allowing users to browse events, view event details, select tickets and complete a mock checkout.

**Assistance received:**

- Creating the frontend structure using HTML, CSS and JavaScript.
- Implementing event browsing using mock data.
- Implementing event search, filtering and sorting.
- Displaying individual event details and available ticket tiers.
- Implementing ticket selection and quantity controls.
- Creating the checkout countdown.
- Implementing the mock card payment interface.
- Debugging frontend issues and reviewing the implementation.

**Problems identified and corrections:**

- Frontend implementation was reviewed against the Build 6 requirement to use mock data.
- The frontend was kept separate from the real API integration, which was reserved for Build 7.

**Testing and verification:**

- The frontend was reviewed against the Build 6 milestone requirements.
- The event browsing, ticket selection and checkout features were checked during development.

**Note:** The exact final automated test count and individual Build 6 corrections are not included here because they have not been independently confirmed.

**Learning outcomes:**

I practised HTML, CSS, JavaScript in the browser, DOM manipulation, event handling, forms, ES modules and frontend development.

I also learned how a frontend can display and work with mock data before being connected to a real backend API.

**Review and responsibility:**

AI suggestions were reviewed during development. I remain responsible for understanding the frontend implementation, checking its behaviour and ensuring that it meets the course requirements.

---

## Build 7 – Login, Roles and a Connected App

**AI tool used:** ChatGPT

**Purpose:** To implement user signup and login, authentication, role-based permissions, private user data and connect the Eventry website to the real API.

**Assistance received:**

- Implementing user signup and login.
- Hashing passwords using Node.js `scrypt` with a fresh random salt.
- Implementing signed HS256 authentication tokens.
- Creating token verification for protected API routes.
- Implementing the `/api/auth/me` endpoint.
- Replacing the previous `x-user-id` authentication approach with bearer-token authentication.
- Implementing attendee, organizer and staff roles.
- Protecting event management and booking routes according to user roles.
- Connecting frontend API requests to the backend using `fetch`.
- Implementing the attendee tickets page and organizer dashboard.
- Storing user accounts in SQLite.
- Debugging authentication and authorization issues and reviewing the implementation.

**Problems identified and corrections:**

1. **Authentication method**

   - Build 4 used the `x-user-id` header to identify users.
   - Build 7 introduced signed bearer-token authentication.
   - Updated protected API requests to use `Authorization: Bearer <token>`.

2. **Public account registration**

   - Public signup was restricted to attendee and organizer accounts.
   - Staff accounts were excluded from public signup and reserved for trusted administrative provisioning.

3. **Database integration boundary**

   - User accounts were stored in SQLite.
   - The existing event and booking service repositories remained in memory.
   - The project documentation was kept clear that event and booking data would reset when the server restarted.

4. **Token secret configuration**

   - A development-only fallback secret was retained for local development.
   - Production was configured to require a long random `TOKEN_SECRET`.
   - Production secrets must not be committed to the repository.

**Testing and verification:**

- Tested user signup and login.
- Tested password hashing and authentication.
- Tested token verification and protected routes.
- Tested invalid-token and wrong-role access.
- Tested attendee and organizer permissions.
- Tested booking privacy and event ownership restrictions.
- Verified the connected website could communicate with the real API.
- Latest recorded result: 57 tests passed, 0 failed.

**Learning outcomes:**

I practised password hashing, authentication, authorization, signed tokens, role-based access control, SQLite user storage and frontend API communication using `fetch`.

I also learned the difference between authentication (confirming who a user is) and authorization (checking what that user is allowed to do).

Review and responsibility:

AI suggestions were reviewed, tested and corrected during development. I remain responsible for understanding the implementation, verifying its behaviour and ensuring that the final project meets the course requirements.

## Build 9 — QR Check-in, CI and Security

**AI tool used:** ChatGPT

**Purpose:** To complete signed QR tickets, staff check-in, automated CI and baseline HTTP security.

**Assistance received:**
- Reviewed the existing ticket-token implementation and hardened malformed-signature rejection.
- Connected paid-booking tokens to SQLite and the attendee tickets response.
- Added staff-to-event assignments and a trusted staff provisioning script.
- Added staff-only check-in with an atomic PAID-to-CHECKED_IN database update.
- Corrected the check-in page to use the same session storage as the rest of the frontend.
- Added security headers, request-body size limits and rate limiting for login and check-in.
- Added GitHub Actions to run the Node test suite on pushes and pull requests.

**Problems identified and corrections:**
- The check-in page originally read a different browser-storage key from the login flow. It now uses the shared session module.
- The first ticket-token verifier accepted a valid hexadecimal signature followed by malformed extra characters. It now validates the exact signature format before comparing signatures.
- The check-in route did not map invalid and repeated ticket errors to the intended HTTP status codes. These are now mapped to 400 and 409.
- Staff event assignment was not enforced. A staff member must now be assigned to the event before checking tickets in.
- The SQLite repository returned uppercase booking states while the domain state machine uses lowercase states. This prevented real database-backed payments from passing the pending-state check. The repository now returns the canonical lowercase state consistently, and the tickets page uses that same value.

**Testing:**
- The original 83 tests passed before the additional Build 9 tests.
- Added tests for check-in, forged tokens, wrong roles, event assignment, cancelled bookings, repeated scans, simultaneous scans, rate limiting and security headers.
- Latest local verification: 96 tests passed, 0 failed.

**Review and responsibility:**
The implementation was reviewed against the Build 9 requirements. The browser demo and GitHub Actions run still need to be completed after applying the final changes to the working project.
