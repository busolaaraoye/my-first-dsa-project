# Build 3: Layered Architecture, Booking State Machine, and HTTP Server

**Layered Architecture**

* The application must separate routes, services, domain rules, and repositories.
* Routes must handle HTTP requests and responses.
* Services must coordinate application operations.
* Domain rules must enforce business logic.
* Repositories must handle data access.
* Routes must not directly contain business rules or access repositories.

**Booking State Machine**

* A booking must support pending, paid, cancelled, refunded, and checked-in states.
* A pending booking can transition to paid or cancelled.
* A paid booking can transition to checked-in, refunded, or cancelled.
* Cancelled, refunded, and checked-in bookings must be terminal states.
* Invalid state transitions must return an INVALID_TRANSITION error.

**HTTP Server and Routing**

* The application must use Node.js built-in HTTP functionality.
* The server must provide a `/health` endpoint.
* The router must support matching routes and extracting URL parameters.
* The application must read and parse JSON request bodies.
* The server must serve the frontend files from the public directory.

**Error Handling**

* Invalid JSON must return a 400 response with a BAD_JSON error.
* Unknown API routes must return a 404 response.
* API errors must use consistent JSON responses.

**Static File Security**

* Static files must be served from the public directory.
* Requests must not be able to access files outside the public directory.

**Testing and Verification**

* Booking state transitions must be tested.
* Valid and invalid HTTP requests must be tested.
* The health endpoint must be tested.
* Invalid JSON handling must be tested.
* Static file serving and protection against accessing files outside the public directory must be tested.