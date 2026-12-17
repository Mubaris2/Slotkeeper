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