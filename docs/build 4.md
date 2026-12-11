# Build 4: REST API and Booking Management

**Event Management API**

* Users must be able to create events through the API.
* Users must be able to add ticket tiers to existing events.
* Events must be published before they appear in public event searches.
* Users must be able to publish and unpublish events.
* Users must be able to retrieve an event by its ID.
* Users must be able to search, filter, and sort events through the API.

**Booking API**

* Users must be able to create ticket bookings through the API.
* A booking must have a unique reference.
* Users must be able to retrieve a booking using its reference.
* Booking requests must respect available ticket capacity.
* Booking responses must provide the relevant booking details and status.

**Payment Processing**

* The system must support a mock payment process.
* A successful payment must change the booking status to PAID.
* A declined payment must not mark the booking as PAID.
* A booking that has already been paid for must not be paid for again.

**Booking Cancellation**

* Users must be able to cancel eligible unpaid bookings.
* Cancelling a booking must release the reserved ticket capacity.
* A booking that cannot be cancelled must return an appropriate error.

**User Identification**

* The API must use the `x-user-id` request header to identify the user making a request.

**API Error Handling**

* The API must return consistent JSON error responses.
* Invalid requests must return appropriate HTTP status codes and error codes.
* Requests for resources that do not exist must return a NOT_FOUND error.

**Testing and Demonstration**

* API endpoints must be tested using real HTTP requests.
* Event creation, ticket tier creation, publishing, and event search must be tested.
* Booking creation, booking retrieval, payment, declined payment, and cancellation must be tested.
* The tests must verify that ticket capacity and booking statuses remain correct.