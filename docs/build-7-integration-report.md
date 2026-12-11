# Build 7 integration report

## Comparison

The Git metadata inside the uploaded main-project ZIP identifies its checked-out branch as `build-7`, not `build-8`. The ZIP also has the separate `Eventry-Build7` directory absent from the working tree but marked as deleted in Git status. The merged archive therefore omits Git metadata so it will not replace the user's local repository; verify the intended branch in VS Code before committing the integrated changes.

The main `my-first-dsa-project` archive contains the more complete SQLite-backed event and booking implementation, plus the existing Builds 1–6 documentation and scripts.

The separate `Eventry-Build7` archive contains the missing Build 7 authentication and frontend pieces, but its router and services are built around an in-memory repository. Replacing the main project's router or services with those files would discard the main project's SQLite-backed setup.

## Integrated into the main project

- Password hashing with Node.js `scrypt`.
- Signed HS256 login tokens and token verification.
- Signup and login service.
- Bearer-token and role guards.
- SQLite user repository.
- Additive SQLite migration for the `users.role` column.
- Authentication endpoints: signup, login and current-user lookup.
- Organizer-only event, tier and publish/unpublish routes.
- Attendee-only booking routes.
- Attendee ticket listing and organizer event dashboard endpoints.
- Authenticated frontend API client and session handling.
- Login, organizer dashboard and tickets pages.
- Checkout does not request or accept a card number; it uses the existing mock payment token.
- Frontend fallbacks for event fields not currently stored by the SQLite event schema.

## Preserved from the main project

- Existing domain modules, event and booking services, SQLite repository, HTTP app/server, scripts, documentation and existing tests.
- The main organizer page script, which includes ticket-tier creation and was more complete than the script in the separate Build 7 folder.
- Existing package scripts, including `seed`.
- Existing CSS and UI helper files.

## Deliberately not copied over

The separate Build 7 versions of `src/http/router.js`, `src/services/bookingService.js`, `src/services/eventService.js`, `src/repositories/memory.js`, `src/repositories/sqlite.js`, and `src/db/connection.js` were not used as replacements. Their in-memory assumptions or older implementation would conflict with the main project's SQLite-backed services. Their required Build 7 behavior was integrated into the main router and repository instead.

## Existing demo correction

The main archive's `scripts/demo.js` attempted to book tickets before publishing its event, which conflicts with the existing domain rule. The demo now publishes the event after adding its ticket tier and before creating the booking. No booking/domain rule was weakened.

## Test results

- Main archive before integration: 51 tests passed.
- Separate Build 7 archive: 56 tests passed.
- Integrated project: 59 tests passed, including five Build 7 authentication unit tests and three SQLite-backed HTTP integration tests.

The earlier 134-test result reported from the local VS Code workspace does not match the test counts discoverable in the two uploaded ZIP files. Re-run the tests after applying this integrated project to the local workspace so the difference can be checked.
