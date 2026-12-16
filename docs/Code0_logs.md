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
