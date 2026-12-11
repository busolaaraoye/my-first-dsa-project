# Build 5: SQLite Persistence and Overselling Protection

**SQLite Repository**

* The application must use SQLite for persistent data storage.
* The server must use the SQLite database instead of relying only on in-memory data.
* The repository must support storing and retrieving application data.
* Data must remain available after the server is stopped and restarted.

**Atomic Seat Reservation**

* Ticket reservation must update ticket inventory safely.
* Seat reservation must be atomic to prevent multiple requests from booking the same available seats.
* The system must prevent ticket overselling.
* Available ticket capacity must remain correct after successful and unsuccessful booking attempts.

**Overselling Protection Test**

* The system must be tested with 50 simultaneous booking requests.
* The test must verify that available ticket capacity is never exceeded.
* The test must verify that successful bookings do not cause the event to oversell.

**Overselling Demonstration**

* The project must include a demo showing the overselling protection in action.
* The demo must demonstrate how the system handles competing booking requests.

**Database Seeding**

* The project must include a seed script for inserting initial application data.
* The seed script must create the required users, events, and ticket tiers.
* The seeded event must be named "Eventry Launch Event".

**Persistence Verification**

* The server must use the SQLite database when it starts.
* Seeded event data must remain available after restarting the server.
* The seeded event must still be retrievable after the server has been stopped and started again.