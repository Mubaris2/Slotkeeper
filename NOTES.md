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

### Self-check
- [x] I can explain why `app.js` and `server.js` are separate
