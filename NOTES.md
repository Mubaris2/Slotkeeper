# Learning Log

## Phase 0: Setup (2026-12-16)

### Decisions
| Decision | Options I considered | Why I chose this |
|---|---|---|
| CommonJS (`require`) on the server | ES modules (`import`) | Jest needs extra config for ES modules. I wanted tests working on day 1 and not to lose time on tooling. I can switch later if needed. |
| Split `app.js` and `server.js` | One `index.js` file | Tests import `app` directly with Supertest, so no real port or database connection is needed. `server.js` only starts things. |
| Vite proxy for `/api` | Enable CORS and call `localhost:5000` from the client | Proxy means the client uses relative URLs, so same code works when deployed behind one domain. I kept `cors()` on the server anyway as a fallback. |
| MongoDB Atlas free tier | Local MongoDB | No install needed, and a reviewer can run the project with just a connection string. |
| Folders by layer: routes, controllers, services | Everything in controllers | Booking conflict logic will be reused and tested, so it should live outside the request handler. |

### Things I learned
**Why a health endpoint first.** `GET /api/health` is the smallest possible route. If it works, Express, my folder layout and Jest + Supertest are all wired correctly. When something breaks later, I know the setup is not the cause.

**How `app` and `server` separation helps tests.** Supertest takes the Express `app` and calls it in memory. Because `app.js` never calls `listen()`, tests run fast and do not clash on ports.

**What `dotenv` does.** It reads `.env` into `process.env` when the server starts. That is why `server.js` calls `require('dotenv').config()` before anything uses `MONGO_URI`.

**Why nodemon and `npm start` are different scripts.** `npm run dev` restarts on file change for development. `npm start` is plain `node`, which is what a real deployment would run.

### Bugs and fixes
None in Phase 0. Everything worked on the first run and the single health test passed.

### Where Code0 helped
Used Code0 to read the repo and review my structure. It confirmed the app/server split and caught that I have no 404 handler or error middleware yet. That is useful. Full details: `docs/CODE0_LOG.md`, Entry 1.

### Where AI was wrong
- Code0 said `src/public/` exists in the client. Vite keeps `public/` in
  `client/`. I checked the folder myself.
- It said overlap prevention already exists. Nothing is written yet. It
  guessed from folder names. Lesson: AI describes the plan like it is
  built code. Read files before trusting a summary.
- It said `db.js` was empty and later talked about code inside it.
  It contradicted itself. Lesson: when answer disagrees with itself,
  stop and read the file.
- It put resource listing under bookings routes. I kept my own design
  with separate `/api/resources` routes.

## Phase 1: Models, auth, resources (2026-12-17)

### Decisions
| Decision | Options I considered | Why I chose this |
|---|---|---|
| Role never read from request body | Accept `role` in register | Otherwise anyone could register as admin. Admin is made by a seed script only. |
| `passwordHash` has `select: false` | Select by default | Hash can never leak by accident in a response. Login asks for it explicitly. |
| Load user from DB on every request | Trust role inside the JWT | If an admin is demoted, an old token must not keep admin power. Cost is one extra query. |
| Same error for wrong email and wrong password | Separate messages | Does not reveal which emails are registered. |
| Dummy hash compare on unknown email | Return early | Early return is faster, so response time leaks which emails exist. |
| Central error middleware + `AppError` + `asyncHandler` | try/catch in every controller | One place decides status codes. Controllers stay short. |
| express-validator in `validators/` | Manual checks in services | Rules are declared per route and return per-field messages. |
| Times as "HH:mm" strings on Resource | Date objects | Open hours repeat daily and are not a point in time. Zero-padded strings compare correctly. |
| PUT replaces the whole resource | PATCH | Same validation rules for create and update. |
| In-memory MongoDB for tests | Atlas test database | Fast and isolated, no internet or cloud data touched. |

### Bugs and fixes
#### Bug: all 17 tests failed with "Exceeded timeout of 30000 ms for a hook"
- **Symptom:** every test failed, plus "users.deleteMany() buffering timed out".
- **How I debugged:** read the log. It showed an 87MB MongoDB binary downloading inside `beforeAll`, and three test files each starting their own server in parallel.
- **Root cause:** first-run download plus parallel suites exceeded the hook timeout. The later "buffering timed out" errors were just a result of no database connection.
- **Fix:** pinned the MongoDB version, ran tests with `--runInBand`, raised the hook timeout.
- **Lesson:** one real error can produce dozens of fake ones. Find the first error in the log.

#### Bug: "Missing required sub-document 'driver' in the client metadata document"
- **Symptom:** Mongo test server started, but `mongoose.connect` failed in every test. The real server connected to Atlas fine.
- **How I debugged:** compared versions (`npm ls`, Node 26). My first guess, that the unusual OS (CachyOS) broke the handshake, was wrong, because the real server worked on the same machine. Only Jest failed, so the cause had to be the Jest environment.
- **Root cause:** a known MongoDB Node driver bug (NODE-7832, driver 7.6 and newer): client metadata cannot be built inside Jest. The error message is misleading.
- **Fix:** pass `runtimeAdapters: { os: require('os') }` as a connection option in `tests/setup.js`, with a comment pointing to the ticket. Found through a web search of the MongoDB Jira, not by Code0.
- **Lesson:** an error message can point to the wrong place. Narrowing down where it happens (test only, not real app) beat reading the message.

### Where AI was wrong
- Code0 security review: 4 of 5 findings wrong (details in `docs/CODE0_LOG.md`, Entry 2). I disproved them with curl. Example: it said a bad token crashes the server. A tampered token, an expired token and a valid token for a deleted user all returned a clean 401.
- Code0's suggested fix used `err.code`, but my `AppError` uses `statusCode`, so the fix would have broken error handling. It also named an error `ExpiredTokenError`. The real name is `TokenExpiredError`.
- The chat assistant I used for the first draft guessed the wrong cause for the Mongo driver error (blamed the OS).
- Lesson: AI reviews are only as good as the files they read. Reproduce every claim before changing code.

### What I improved from the review
Login timing fix (dummy hash), rate limit on auth routes, helmet, startup check for `JWT_SECRET` and `MONGO_URI`, password max length 72, bcrypt rounds from env.

### Verified by hand
- Duplicate register: 201 then 409.
- Tampered token, expired token, deleted-user token: all 401.
- Bad register body: 400 with a message per field.
- 17 of 17 tests pass.

## Phase 2: Bookings, availability, conflict detection (2026-12-17)

### Decisions
| Decision | Options I considered | Why I chose this |
|---|---|---|
| Store booking times as UTC `Date`, convert from facility timezone on the server | Store local time strings, or let the client send UTC | One source of truth in the database. Resource hours like "06:00" are local, so the server converts them using `FACILITY_TIMEZONE` (default `Asia/Kolkata`). |
| Client sends only `resourceId`, `date`, `startTime`. Server computes the end time | Client sends start and end | Client cannot invent odd durations. A time is valid only if it is on the slot grid built from the resource's hours, so one rule covers both "out of hours" and "misaligned". |
| Two layers against double booking: overlap check in code, plus a partial unique index in MongoDB | Code check only | Check-then-insert is not atomic. If two requests pass the check together, the index makes the database reject one. |
| Index is partial (`status: 'confirmed'` only) | Plain unique index | A cancelled booking must not block the slot. Verified in Atlas: a cancelled and a confirmed booking exist for the same start time. |
| Overlap rule `a.start < b.end AND a.end > b.start` with exclusive end | Inclusive end | Back-to-back slots (10:00 to 11:00, then 11:00 to 12:00) must be allowed. |
| Block resource delete and schedule changes (hours, slot length) while future bookings exist | Cascade delete, or allow changes | Changing the slot grid under existing bookings could create overlaps or orphaned bookings. Renaming stays allowed. |
| Cancel instead of delete for bookings | Hard delete | Keeps history. Owner or admin can cancel. Started bookings cannot be cancelled. |
| Booking window of 30 days ahead | Unlimited | Stops absurd far-future bookings. |
| Business rules in `bookingService`, controllers stay thin | Logic in controllers | Rules are in one place and can be tested without HTTP. |

### Bugs and fixes
No new bugs in this phase. All automated tests passed and every manual check matched the expected result on the first run.

### Verified by hand on the real database
All checks run with curl against Atlas. Every response matched what I expected.

| Check | Result |
|---|---|
| Availability for an empty day | 200, 16 slots, timezone `Asia/Kolkata`, 06:00 IST shown as `00:30Z` |
| User 1 books 10:00 | 201 |
| User 2 books same slot | 409 "Slot already booked" |
| Back-to-back 11:00 | 201 |
| 10:30 (misaligned), 05:00 (before opening), 22:00 (closing time) | 400 "Not a valid slot" |
| Yesterday's date | 400 "Cannot book a slot in the past" |
| 60 days ahead | 400 "Bookings open only 30 days ahead" |
| Bad resource id, no token | 400 with field error, 401 |
| Availability as owner vs other user | `mine=true` for owner, `mine=false` for other user, both see `booked` |
| `/mine` | user 1 gets 2, user 2 gets 0 |
| Admin list, filter by date, bad date | 2 results, then 0 for another date, 400 for `bad` |
| Normal user on admin list | 403 |
| Delete resource and change slot length with future bookings | both 409 |
| Rename only | 200 |
| Other user cancels | 403 |
| Owner cancels, cancel again, unknown id | 200, 409, 404 |
| Rebook freed slot | 201 |
| Admin cancels another user's booking | 200 |
| Delete resource after all bookings cancelled | 200, then availability returns 404 |

**Atlas check.**
- 10:00 IST is stored as `04:30:00Z` (IST is UTC+5:30). Times in the database are UTC.
- Three rows share the 10:00 and 11:00 slots: two `cancelled` and one `confirmed` for 04:30Z. This works because the unique index only covers confirmed bookings.
- Index `one_confirmed_booking_per_slot` exists with `unique: true` and `partialFilterExpression: { status: 'confirmed' }`.

### Not verified
- **Race condition proof.** The simultaneous-booking test exists in `bookings.test.js` and passes. Because of time, I did not show that it fails when the guard is removed, so I cannot claim the test alone proves the index works. What I did verify: the index exists in Atlas with the right options, and a duplicate confirmed booking for the same slot is rejected by the code check.
- Daylight saving time is untested (India has none).
- Deleting a resource also deletes its bookings. I saw the resource deleted but did not inspect the `bookings` collection afterwards.

### Concepts I learned
**Why a check in code is not enough.** Two requests can both read "slot is free" before either writes. Only the database can decide who wins, which is why the unique index is the real guard.

**Partial index.** An index with a filter. Rows that do not match (cancelled) are not in the index, so they do not count for uniqueness.

**UTC vs local time.** The database stores one absolute moment. "10:00 at the court" in India is `04:30Z`. The server converts at the edges (when creating slots) so the rest of the code compares plain UTC dates.

**Slot grid.** Valid start times are generated from open time, close time and slot length. Validating a booking means "is this start time in the generated list". Less code than separate rules.

### Where AI was wrong
- Code0 edge case review (Entry 3): 6 of 12 findings were false alarms. It claimed bad dates and `slotMinutes: 0` would crash the server, but my route validators return 400 before the service runs. Cause: I did not list `validators/` in the prompt, so it could not see them. Its race example (slot length change) was also self-contradicting.
- Useful from it: no model guard for `startTime < endTime`, no date check inside the service, and a list of untested cases that became 6 tests.

## Phase 3: Frontend (2026-12-17)

### Decisions
| Decision | Options considered | Why |
|---|---|---|
| Token in localStorage | httpOnly cookie, memory only | Simplest, and survives refresh. Trade-off: scripts can read it (XSS). Listed as a limitation. |
| React Context for auth | Redux, prop drilling | Only one global thing (user), Context is enough. |
| Plain CSS | Tailwind, UI library | No setup time, app is small. |
| Server decides everything, UI only displays | Validate bookings in the client too | Client checks can be bypassed. Slot status and rules come from the API. |
| Reload slots after every booking attempt | Update state locally | Always shows the real state, including a slot someone else just took. |
| Vite proxy for `/api` | Full URL + CORS | Same code works in dev and production. |

### Bugs and fixes
Server and client worked separately, but the first attempt to combine them failed. No error codes, no network errors, no blank pages. Just a forever loading from server on the client. The fix was restarting the entire VSCode window. No idea why, but it worked.

### Manual test result
| # | Action | Expect | Result |
|---|---|---|---|
| 1 | Open `/` logged out | Redirect to `/login` | Pass |
| 2 | Register with a short password | Red error with the password message | Pass |
| 3 | Register a valid user | Lands on Book page, name in navbar | Pass |
| 4 | Refresh the page | Still logged in | Pass |
| 5 | Visit `/admin` as normal user | Redirect to `/` | Pass |
| 6 | Login as admin (seed account), open Admin | Admin link visible | Pass |
| 7 | Add resource "Court 1", then one with invalid hours (close before open) | First appears in list, second shows validation error | Pass |
| 8 | Book page: pick tomorrow, click a green slot | Success message, slot turns blue "yours" | Pass |
| 9 | Log in as a second user, same slot | Slot red "booked", button disabled | Pass |
| 10 | My bookings: cancel it | Status badge becomes cancelled | Pass |
| 11 | Book page again as second user | Freed slot is green again | Pass |
| 12 | Admin: delete resource with a future booking | Red error 409 message | Pass |
| 13 | Admin: filter bookings by date | List narrows | Pass |
| 14 | Logout | Redirect to login, `/my` blocked | Pass |
| 15 | Stop the server, click something | Readable error, no blank page | Pass |

### Notes
- Not doing any automated tests for the frontend. The backend is the critical part, and the frontend is just a thin layer on top of it. Manual tests are enough to verify that the UI calls the API correctly and displays the results.
- No verification using code0 AI. It cannot see the frontend code, so it would just guess based on the code.

## Phase 4: Admin edit resource, built by Code0 (2026-12-17)

### Decisions
| Decision | Options I considered | Why I chose this |
|---|---|---|
| Let Code0 write this feature, then review and test it | Write it myself, or have the chat assistant write it | Entries 1 to 3 were reviews only. A build shows a different side of the tool, and a feature is easy to judge: it works or it does not. |
| Use the existing `PUT /api/resources/:id`, no server change | Add a new endpoint | The route already had validation and the 409 guard for future bookings. Code0 read the server files and agreed. |
| One shared form for add and edit, switched by `editingId` | A separate edit form or modal | Less code and the same fields and validation. Trade-off: the submit handler does two jobs. |
| Commit Code0's raw output first, then tests, then my fix | One combined commit | Git history shows what Code0 wrote and what I changed. |
| Frontend tests with Vitest and React Testing Library, API mocked | Manual testing only | Server tests cannot reach `Admin.jsx`. A mocked API makes the tests fast and repeatable. This reverses my Phase 3 decision, see Corrections below. |

### Bugs and fixes
**Delete while editing.** Code0's `removeResource` never reset `editingId`. If I edit Court A and then delete Court A, the form still says "Update". Saving sends a PUT for a resource that no longer exists, and the server answers "not found". Low severity, no crash, but the UI state is wrong.
- How I found it: reading the diff, then an automated test (test 6) that failed on Code0's raw output. 
- Fix (mine, not Code0's): in `removeResource`, after `await api.delete(...)`, added `if (id === editingId) resetForm();`.
- After the fix all 6 tests pass.

**Lint failure in Code0's first write.** A stray `>` in `{error && <p className="error">{error}</p>>`. `npm run lint` failed twice, and Code0 rewrote the file. No effect on the final code.

### Manual test result (on Code0's raw output)
| # | Action | Expect | Result |
|---|---|---|---|
| 1 | Edit name only | Saves, list updates | Pass |
| 2 | Change hours, no future bookings | Saves | Pass |
| 3 | Change hours, future booking exists | 409 message shown | Pass |
| 4 | closeTime before openTime | Validation message | Pass |
| 5 | slotMinutes 5 or 500 | Validation message | Pass |
| 6 | Double click Save | One request | Pass |
| 7 | Cancel edit | Form resets, nothing saved | Pass |
| 8 | Refresh after save | New values persist | Pass |
| 9 | Delete the resource being edited | Edit mode ends | Partly. Form stayed in "Update" mode, save showed "not found". Fixed afterwards. |

### Automated tests (new)
`client/src/pages/Admin.test.jsx`, 6 tests, API mocked. Written by my chat assistant, not Code0.
1. Form is pre-filled on Edit.
2. Save sends PUT with numeric `slotMinutes` and returns to add mode.
3. A 409 message is shown and the form stays in edit mode.
4. Save is disabled while the request runs, and only one request is sent.
5. Cancel clears the form and sends nothing.
6. Deleting the resource being edited leaves edit mode.

Before the fix: 5 of 6 passed (test 6 failed). After the fix: 6 of 6 passed.

### Not verified
- The frontend tests use a mocked API. They prove the component behaves correctly for the responses I gave it, not that the real server sends those responses. The real 409 was checked by hand only.
- Frontend tests cover only the admin edit feature. Book, MyBookings and Auth are still manual only.
- Not fixed on purpose: the inline `style` Code0 added, the naming of `create` (it also handles updates), and the extra `GET /resources/:id` call in `edit()`.
- No test for two admins editing the same resource at the same time.

### Concepts I learned
**Edit mode as state.** `editingId` is `null` for "adding" and an id for "editing". One variable switches the button label, the submit action and whether Cancel shows. Any action that can remove the thing being edited (delete) must reset it, which is the bug above.

**Controlled form.** Each input shows `form.<field>` and updates it on change. Pre-filling for edit is just `setForm(values)`.

**Why `finally` for `saving`.** `setSaving(false)` runs after both success and error. Without it, one failed request would leave the button disabled for good.

**Why `slotMinutes` is cast with `Number`.** Inputs return strings. The server validator expects a number.

**Why server tests say nothing about React.** Jest and Supertest call the API. They never render `Admin.jsx`. "50 tests pass" and "lint clean" are true, but they do not test this feature.

**Mocking in tests.** `vi.mock` replaces the axios client, so a test chooses what the "server" returns, including a 409. Tests run without a database or a server.

**A failing test as evidence.** Writing the test before the fix shows the bug is real, and the passing run afterwards shows the fix works.

### Where AI was wrong
- Code0 (Entry 4): said "no new CSS, existing classes only", but added an inline `style={{ display: 'flex', gap: '8px' }}`.
- Code0: summary gave no list of changed files or commands, although the prompt asked for both. I used the transcript and `git diff`.
- Code0: did not think of the delete-while-editing case.
- Code0: "lint clean" came only after two failed runs and a rewrite. "50 tests pass" was a server check that proves nothing about the frontend.
- Useful from it: it read the server route, controller and validators and correctly decided no server change was needed. Unlike Entry 3, naming every relevant file in the prompt meant no false alarms about missing checks.

### Corrections to earlier notes
Two notes in Phase 3 are no longer accurate. I left them unchanged on purpose and correct them here.

| Phase 3 note | Correction |
|---|---|
| "Not doing any automated tests for the frontend. The backend is the critical part, and the frontend is just a thin layer on top of it. Manual tests are enough." | Partly wrong. Manual tests missed the delete-while-editing bug in Code0's raw output. A Vitest test caught it. In Phase 4 I added 6 automated tests for the admin edit feature. Book, MyBookings and Auth are still manual only. |
| "No verification using code0 AI. It cannot see the frontend code, so it would just guess based on the code." | Wrong. Code0 reads any file I name in the prompt. It read `Admin.jsx` and the server files in Phase 4. As I thought of this as a thin layer, I never tried to review it. |
