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

**Authorship note.** The first draft of Phase 1 code came from an AI chat assistant, not Code0. I then reviewed the auth code with Code0 (Entry 2), tested it with curl and Jest, and changed it. Because of time, I deferred line-by-line study until after the build and before submission (see "Deferred study").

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
Login timing fix (dummy hash), rate limit on auth routes, helmet, startup check for `JWT_SECRET` and `MONGO_URI`, password max length 72, bcrypt rounds from env. [confirm each is applied]

### Verified by hand
- Duplicate register: 201 then 409.
- Tampered token, expired token, deleted-user token: all 401.
- Bad register body: 400 with a message per field.
- Login timing for unknown vs known email: <fill the two numbers> [confirm]
- 22 rapid bad logins: 429 appears after the limit [confirm]
- 17 of 17 tests pass.

