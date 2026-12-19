# Code0 Usage Log

- **Mode:** Auto
- **AI Provider:** OpenRouter
- **Model:** Auto(free)
- **Agent:** Code-Zero

## Entry 1: Repo understanding and structure review
- **Date / phase:** 2026-12-16, Phase 0 (setup)
- **Goal:** Check that Code0 can read my new scaffold, explain it correctly, and tell me what is missing before I start auth and booking logic.

### Prompts
1. "Explain this project structure and what each folder is for."
2. "Review my app.js / server.js split. Any problems?"
3. "What should I add before starting auth and booking logic?"

### Screenshots of Code0's answers
![Prompt 1](/docs/screenshots/code0_p0_1.png)
![Prompt 2](/docs/screenshots/code0_p0_2.png)
![Prompt 3](/docs/screenshots/code0_p0_3.png)

### What I verified myself
I compared each claim with my actual files and my own plan.

| Code0 claim | Verdict | How I checked |
|---|---|---|
| `app.js` and `server.js` split is idiomatic and testable | Correct | Matches my reasoning. Health test imports `app` without a port. |
| No 404 handler or error middleware yet | Correct | Read `app.js`. Added to my Phase 1 list. |
| Mount routes in `app.js`, not `server.js` | Correct | Standard Express pattern, keeps the split clean. |
| `db.js` is "currently empty" | Wrong | It later discussed `process.exit(1)` in `connectDB`, so it contradicted itself. |
| Client has `src/public/` | Wrong | Vite puts `public/` in `client/`, not in `src/`. |
| `src/components/` exists "implied" | Guess | Folder is empty or missing in the listing. It did not read it. |
| System "prevents overlapping bookings" | Overclaim | Conflict logic is not written yet. It inferred from folder names. |
| User model needs "JWT token expiry" | Wrong | Token expiry is a signing option (`expiresIn`), not a user field. |
| "GET all resources" belongs in bookings routes | Weak | Resources need their own routes and admin CRUD. |
| Add logout and password reset | Out of scope | Not in my MVP. Skipped. |
| Tests and client UI listed as "before auth" | Wrong order | These are later phases. |

### What it missed
- Timezone handling for booking times (store UTC, convert on client).
- Race condition when two users book the same slot at the same time.
- DB index on Booking `(resource, startTime, endTime)`.
- Separate `Resource` routes and admin-only middleware.
- Not related to project structure, but it messed up numbering of points in prompt 2.

### What I changed because of this
- Added 404 handler and central error middleware to the Phase 1 task list.
- Kept my own endpoint design. Ignored logout, password reset and the "token expiry" field.
- Added the three missed risks to `LEARNING_LOG.md` as open questions.

### Final outcome
Useful as a quick second opinion on structure. Not reliable as a source of truth: about a third of the claims were wrong, guessed, or out of scope. I will check every Code0 claim against the code or docs before using it.

### Follow-up idea
Code0's main feature is its code graph over indexed repos. This run did not use it. Try indexing the repo later and compare answers.

## Entry 2: Security review of auth code
- **Date / phase:** 2026-12-17, Phase 1 (models, auth, resources)
- **Goal:** Find real security problems in `authService.js`, `middleware/auth.js` and `User.js`, then check each finding myself before changing anything.

### Prompts
1. "Review server/src/services/authService.js, server/src/middleware/auth.js and server/src/models/User.js. List security problems ordered by severity. For each: what is wrong, why it matters, smallest fix. Do not rewrite the files. Only report problems you can point to in the code, with line numbers."

### Screenshots of Code0's answers
![Prompt 1](/docs/screenshots/code0_p1_1.png)
![Prompt 1](/docs/screenshots/code0_p1_2.png)
![Prompt 1](/docs/screenshots/code0_p1_3.png)

![Curl checks](/docs/screenshots/code0_p1_curlcheck_1.png)
![Curl checks](/docs/screenshots/code0_p1_curlcheck_2.png)
![Curl checks](/docs/screenshots/code0_p1_curlcheck_3.png)

### What I verified myself
I reproduced each claim with curl against the running server and by reading my own files.

| Code0 claim | Verdict | How I checked |
|---|---|---|
| HIGH: `throw new AppError` in `authService` becomes a 500 | Wrong | Registered the same email twice: got 201, then 409. `asyncHandler` passes the throw to `errorHandler`, which reads `statusCode`. |
| HIGH: bad token or missing user crashes `protect` | Wrong | Tampered token `abc.def.ghi`, expired token and valid token for a deleted user all returned a clean 401 JSON. No crash. |
| Its suggested fix for the token issue | Would break the app | It uses `res.status(err.code)`, but `AppError` sets `statusCode` and JWT errors have no `code`. It also bypasses the central error handler. It named an error `ExpiredTokenError`, which does not exist (real name is `TokenExpiredError`). |
| MEDIUM: bcrypt rounds (10) too low | Partly right | 10 is still acceptable, but 12 is a common default. Made it configurable. Not really MEDIUM severity. |
| MEDIUM: no input validation on register and login | Wrong | It never read `validators/authValidators.js` or `validate.js`. Sent `{"name":"A","email":"bad","password":"1"}` and got 400 with a message per field. Its suggested "min 6" would also clash with my rule of 8. |
| LOW: `toPublic` leaks id and role | Wrong | The function is in `authService.js`, not `auth.js` (its line numbers were off). The client needs its own id and role to show admin features. Not a leak. |

### What it missed
- Login timing difference: unknown email skips bcrypt and answers faster, so attackers can find which emails exist even though the message is the same.
- No rate limit on login and register (brute force).
- No `helmet` security headers.
- No startup check for `JWT_SECRET`, so a missing secret only fails on the first login.
- No max password length (bcrypt only uses the first 72 bytes).
- Review only covered 3 files, so it never saw validators, error middleware or routes, then reported crashes that cannot happen.

### What I changed because of this
- Login now compares against a dummy hash when the email is unknown, to even out timing.
- Added `express-rate-limit` on `/login` and `/register`, and `helmet` in `app.js`.
- Server exits at startup if `JWT_SECRET` or `MONGO_URI` is missing.
- Password rule is now 8 to 72 characters.
- bcrypt rounds read from `BCRYPT_ROUNDS` (default 12).
- Ignored all five of its suggested code fixes.

### Final outcome
Only one of five findings was partly useful, and none of its code fixes were safe to apply. The review was confident but only read three files, so it invented crashes that my error middleware already handles. What actually improved the code came from checking what it missed. I will tell Code0 which files to read next time and reproduce every claim before touching code.

## Entry 3: Edge case review of booking and conflict logic
- **Date / phase:** 2026-12-17, Phase 2 (bookings)
- **Goal:** Find bugs and untested edge cases in the slot generation and conflict check, then check each one myself before changing code.

### Prompts
1. "Read server/src/utils/slots.js, server/src/utils/time.js, server/src/services/bookingService.js, server/src/models/Booking.js and server/tests/bookings.test.js. Look for bugs and untested edge cases in the booking conflict logic. Think about: timezone and day boundaries, midnight, slot length changes, cancelled bookings, simultaneous requests, invalid input. For each issue give the exact line or rule and a request or test that would trigger it. Do not write fixes. Mark anything you are guessing."

### Screenshots of Code0's answers
![Prompt 1](/docs/screenshots/code0_p2_1.png)
![Prompt 1](/docs/screenshots/code0_p2_2.png)
![Curl checks](/docs/screenshots/code0_p2_curlcheck.png)

### What I verified myself
I tried each trigger it gave, by curl against the running server and by reading my own validators.

| Code0 claim | Verdict | How I checked |
|---|---|---|
| HIGH #1: missing or impossible date crashes `createBooking` (500) | Wrong via the API | Route has a validator (`isValidDate`). Missing date and `2026-02-30` both returned 400. It said "no equivalent validation in the booking path" but never read `validators/`. A direct service call with a bad date would crash, though (see changes). |
| HIGH #2: bad date crashes `getAvailability` | Wrong via the API | `date=foo` returned 400 from the route validator. |
| MEDIUM #3: `slotMinutes` 0 or negative makes `generateSlots` loop forever | Wrong | Resource validator allows 15 to 240 only, and the model has the same limit. 0 and -30 both returned 400. It admitted it was guessing. |
| MEDIUM #4: malformed open or close time silently gives zero slots | Wrong | Validator and model use an HH:mm regex. `abc` and `25:99` returned 400. |
| MEDIUM #5: overlapping confirmed bookings after a slot length change | Mostly wrong, narrow residue | Its example is inconsistent: after the change to 30 minutes, 10:00 is 10:00 to 10:30, so no overlap. Also my code blocks slot length changes while future bookings exist (409, verified in Phase 2). A tiny race between a schedule update and a simultaneous booking is theoretically possible. Added to known limitations. |
| MEDIUM #6: `GET /api/bookings?date=foo` returns all bookings | Wrong | Returned 400 (also seen in my Phase 2 manual check). It guessed how Luxon behaves and never read `bookingValidators.list`. |
| MEDIUM #7: DST drift in slot end (fixed minutes added to UTC) | Correct, latent | Reading `slots.js`: end is start plus real minutes, while starts come from local time. Matters only in a DST zone. Default zone is `Asia/Kolkata` (no DST). Not fixed, documented. |
| LOW #8: a started slot with a booking shows `booked`, not `past` | Correct, minor | Matches the status order in the code. Both states are unbookable and `mine` stays useful, so I kept it. |
| LOW #9: cannot cancel a booking that already started | Intentional | Written on purpose in `cancelBooking`. It called it "arguable" itself. |
| LOW #10: model does not enforce `startTime < endTime` | Correct | Only my service creates bookings, but the model had no guard. Fixed. |
| LOW #11: date filter misses bookings that span midnight | Wrong | Slots come from one day's open and close time, so none cross midnight. It said it needs data made outside the slot grid. |
| LOW #12: `isValidDate` not used in service paths | Correct as an observation | Validation lives in the route layer. Added a guard in the service too. |

### What it missed
- No pagination: `GET /api/bookings` and `/mine` return every row.
- No limit on bookings per user.
- Deleting a resource also deletes its past bookings, so history is lost.
- Race between an admin schedule update and a booking at the same moment (the real version of its finding #5).

### What I changed because of this
- `isValidDate` guard at the start of `getAvailability`, `createBooking` and `listAll` in the service (defense in depth).
- Model validator: `endTime` must be after `startTime`.
- 6 new tests: slotMinutes 0 and negative, malformed times, missing and impossible booking date, admin list with bad date, service guard, model guard.
- Added DST, pagination and the update race to known limitations.
- Ignored findings #1, #2, #3, #4, #6, #11 as unreachable through the API.

### Final outcome
Better than Entry 2: it marked its guesses honestly and found two small real gaps (no model guard, no service-level date check). But 6 of 12 findings were false alarms, because I listed `utils`, `services`, the model and tests but not `validators/` or `routes/`, so it did not see the input validation. Lesson: the files I give it set the limit of the review. Next time include validators, routes and controllers. Its "untested edge cases" list was still useful, because I turned it into tests.

## Entry 4: Feature build, admin edit resource
- **Date / phase:** 2026-12-17, Phase 4 (extra feature)
- **Goal:** Let Code0 build a small feature (edit a resource from the admin page), then test it, find what it got wrong, and fix it. First time Code0 writes code for this project. Entries 1 to 3 were reviews.

### Prompts
1. "Add an 'edit resource' feature to the admin page. Read these first and do not change anything you have not read: client/src/pages/Admin.jsx, client/src/api/client.js, client/src/utils/format.js, client/src/index.css, server/src/routes/resourceRoutes.js, server/src/controllers/resourceController.js, server/src/validators/resourceValidators.js, server/src/services/bookingService.js. Requirements: edit name, type, openTime, closeTime, slotMinutes through the existing PUT /api/resources/:id. Pre-fill the form and allow cancel. Show the server message on 400 or 409. Disable the save button while the request runs. Do not change server code unless you find a real bug. Match existing style, plain CSS, no new libraries. Mark assumptions as GUESS. List every file you changed and every command you ran."

### Screenshots of Code0's transcript
![Prompt 1](/docs/screenshots/code0_p4_1.png)
![Prompt 1](/docs/screenshots/code0_p4_2.png)
![Prompt 1](/docs/screenshots/code0_p4_3.png)
![Prompt 1](/docs/screenshots/code0_p4_4.png)
![Prompt 1](/docs/screenshots/code0_p4_5.png)

### What Code0 produced
- **Process:** it wrote a plan first. The plan tool flagged the first submission (no summary) and the second (no verification commands), so it resubmitted twice. I approved the plan and ran the task.
- **Source files changed:** `client/src/pages/Admin.jsx` only. It read the server files and correctly decided no server change was needed (the PUT route, validators and 409 guard already existed).
- **Other files in the diff:** `.code0/tasks/6b239e377db42e8b273a36ae.md` (Code0's own task trace).
- **Commands it ran:** `cd client && npm run lint`, `cd server && npm test`.
- **Did it list files and commands as I asked?** Only partly. Its final summary described the changes but had no explicit list. I took the list from the transcript and `git diff`.
- **GUESS markers:** one (the shape of the PUT response). It did not matter, because the code never reads the PUT response and reloads the list instead. One assumption was not marked (`res.data.resource` in `edit()`). It was correct.
- **Lint:** its first write had a stray `>` in the error line. `npm run lint` failed (exit 1) twice, then Code0 rewrote the file. Final report: 0 errors, 3 old warnings in unrelated files.

### What the code does
- New state: `editingId`, `saving`.
- `edit(id)` calls `GET /resources/:id` and pre-fills the form.
- One shared form. The submit handler `create` calls `updateResource` when `editingId` is set.
- `updateResource` sends PUT with `slotMinutes` cast to Number, resets the form and reloads the list on success, and shows `errMsg(err)` on failure.
- The save button is disabled while `saving`. `finally` resets it, so it cannot stay stuck.
- Cancel button in edit mode only. Edit button added next to Delete.

### What I verified myself
I read the full diff and final file, then tested each requirement in the browser.

| Code0 claim | Verdict | How I checked |
|---|---|---|
| Only Admin.jsx changed (source) | Correct | `git diff main --stat` |
| No new CSS, existing classes only | Partly wrong | It added an inline `style={{ display: 'flex', gap: '8px' }}` on a new `div` |
| Save button disabled while saving | Correct | Read code, manual double click, automated test |
| 400 and 409 messages shown | Correct | `catch` uses `errMsg(err)`, manual test, automated test |
| slotMinutes sent as Number | Correct | Read code, automated test |
| Lint clean | Correct at the end, after 2 failed runs and a rewrite | Transcript |
| 50 server tests pass | True, but says nothing about the frontend | Server tests do not touch React |

Manual test results on Code0's raw output:

| Test | Result |
|---|---|
| Edit name only | Pass |
| Change hours, no future bookings | Pass |
| Change hours, future booking exists (409 message) | Pass |
| closeTime before openTime | Pass |
| slotMinutes 5 or 500 | Pass |
| Double click Save | Pass |
| Cancel edit | Pass |
| Refresh after save | Pass |
| Delete the resource being edited | Partly. The form stays in "Update" mode. Saving shows the server's "resource not found" message. No crash. |

### What it missed
- **Delete while editing (found by me, not by Code0):** `removeResource` never resets `editingId`. After deleting the resource being edited, the form still says "Update" and a save sends a PUT for a resource that no longer exists. The server returns not found, so it is low severity, but the UI state is wrong.
- **Naming:** `create` handles both add and update, and `updateResource` calls `e.preventDefault()` a second time. Harmless, but confusing. Left as it is.
- **Extra request:** `edit()` calls `GET /resources/:id` although the list already has the data. It gets fresh data, so I kept it.
- **Inline style:** goes against its own "no new CSS" claim.

### Automated tests
Server tests cannot cover `Admin.jsx`, so I added frontend tests with Vitest and React Testing Library (new dev dependencies: `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/dom`). The test file is `client/src/pages/Admin.test.jsx`. It was written by my chat assistant, not Code0. It has 6 tests:
1. Form is pre-filled on Edit.
2. Save sends PUT with numeric `slotMinutes` and returns to add mode.
3. A 409 message is shown and the form stays in edit mode.
4. Save is disabled while the request runs and only one request is sent.
5. Cancel clears the form and sends nothing.
6. Deleting the resource being edited leaves edit mode.

**Before the fix (Code0's raw output):** 5 of 6 passed. Test 6 failed. This confirms the bug automatically.
![Tests before fix](/docs/screenshots/code0_p4_testfail.png)

**After the fix:** 6 of 6 passed.
![Tests after fix](/docs/screenshots/code0_p4_testspass.png)

### What I changed because of this
- **Fix in `Admin.jsx` (my edit, not Code0's):** in `removeResource`, after the `api.delete` call, added `if (id === editingId) resetForm();`.
- Added the Vitest setup, a `test` script in `client/package.json`, and the test file.
- README: added `cd client && npm test`, replaced "No automated frontend tests" with "Frontend tests cover only the admin edit feature", and added the Code0 table row for this entry.
- Did not change: the inline style, the naming of `create`, the extra GET request.

### Final outcome
Better than Entries 1 to 3 in one way: all feature requirements passed my manual tests on the first run, so the feature itself was Code0's work. Its misses were small: a syntax error it fixed itself after failed lint runs, one inline style against its own claim, a summary with no file or command list, and one unhandled edge case (delete while editing) that it did not think of and I found by review. Of the final code in `Admin.jsx`, about 50 lines are Code0's and 1 line is mine. Lessons: (1) naming every relevant file worked. Unlike Entry 3 there were no false alarms about the server lacking checks. (2) Code0 builds well from a clear spec but checks its own work weakly. "Lint clean" came after two failed runs, and "tests pass" only covered the server. (3) Its summary needs checking against the diff every time, as in the earlier entries.

### Honest note
Code0 wrote this feature. I read every line of the diff, tested it manually, and fixed one edge case by hand. The tests and the one-line fix came from my chat assistant and me, not Code0. First-draft code for phases 1 to 3 came from a chat assistant, not Code0.