# SlotKeeper

Slot booking app for small shared facilities (courts, turfs, study rooms, lab equipment). Built with the MERN stack.

> Built as an internship assignment for Frigga Cloud.

## Demo

**Video walkthrough (2 minutes):** [<VIDEO_LINK>](https://drive.google.com/file/d/1kA8GBuVRWSfDu8F_nGGAgXReMPUiyPX_/view?usp=sharing)

| Screen | Screenshot |
|---|---|
| Login | ![Login](docs/screenshots/login.png) |
| Booking grid (free, booked, own slots) | ![Booking grid](docs/screenshots/book_grid.png) |
| My bookings | ![My bookings](docs/screenshots/my_bookings.png) |
| Admin | ![Admin](docs/screenshots/admin.png) |

## Problem

Small facilities take bookings on WhatsApp or paper. Double bookings and confusion happen. SlotKeeper gives each resource a clear schedule and blocks conflicting bookings automatically.

## Features

**Users**
- Register and log in (JWT)
- Browse resources and see available slots by date
- Book and cancel own slots
- View "My bookings"

**Admins**
- Create, edit and delete resources (open hours, close hours, slot length)
- View and filter all bookings
- Admin accounts are created only by a seed script, never through the public API

**System rules**
- Overlapping, past, out-of-hours and misaligned bookings are rejected (HTTP 409 or 400)
- Back-to-back slots are allowed
- Bookings open up to 30 days ahead
- A booking that has already started cannot be cancelled
- A resource's hours and slot length cannot change, and the resource cannot be deleted, while future confirmed bookings exist (HTTP 409)

## Tech Stack

| Layer | Tech |
|---|---|
| Database | MongoDB Atlas, Mongoose 9 |
| Backend | Node.js, Express |
| Frontend | React (Vite), React Router, Axios, plain CSS |
| Auth | JWT, bcryptjs |
| Validation | express-validator |
| Security | helmet, express-rate-limit |
| Dates | luxon |
| Testing | Jest, Supertest, mongodb-memory-server |
| AI tool | Code0 (VS Code extension, by Frigga Cloud) |

## Architecture

```
React client  ->  Express API  ->  Mongoose  ->  MongoDB
                  routes -> controllers -> services
```

```
slotkeeper/
  server/
    src/
      config/        database connection
      models/        User, Resource, Booking
      routes/        URL mapping
      controllers/   request and response handling only
      services/      business logic (booking conflict check lives here)
      middleware/    auth (protect, restrictTo), validation, error handler
      validators/    express-validator rules
      utils/         AppError, asyncHandler, time and slot helpers
      scripts/       seedAdmin.js
    tests/           Jest + Supertest suites
  client/
    src/
      api/           axios client with token interceptor
      context/       AuthContext
      components/    Navbar, ProtectedRoute
      pages/         Auth, Book, MyBookings, Admin, Test suite
  docs/
    CODE0_LOG.md     AI tool usage log
    screenshots/
  LEARNING_LOG.md    design decisions and study notes
```

Key design points (details in [LEARNING_LOG.md](NOTES.md)):
- **Time:** bookings are stored in UTC. Resource hours are local to one facility timezone (`FACILITY_TIMEZONE`).
- **Slots:** the client sends only resource, date and start time. The server builds the slot grid and computes the end time.
- **Double booking:** an overlap check in the service, plus a partial unique index in MongoDB so the database rejects the loser of two simultaneous requests.
- **Roles:** the role is never read from the request body. The server loads the user from the database on every protected request.

## Setup and Installation

**Prerequisites:** Node.js 20 or newer (tested on v26), Git, and either a MongoDB Atlas account (free tier) or a local MongoDB.

```bash
git clone https://github.com/Mubaris2/Slotkeeper
cd Slotkeeper

# server
cd server
npm install
cp .env.example .env     # then fill in the values below

# client
cd ../client
npm install
```

**MongoDB:** create a free cluster on MongoDB Atlas, add a database user, and under Network Access allow your IP address. Copy the connection string into `MONGO_URI`. For a local MongoDB use `mongodb://127.0.0.1:27017/slotkeeper`.

**Environment variables (`server/.env`)**

| Key | Meaning |
|---|---|
| PORT | Server port (default 5000) |
| MONGO_URI | MongoDB connection string (required) |
| JWT_SECRET | Secret for signing tokens, use a long random string (required) |
| JWT_EXPIRES_IN | Token lifetime, for example `1d` |
| BCRYPT_ROUNDS | bcrypt cost factor (default 12) |
| FACILITY_TIMEZONE | IANA timezone for resource hours (default `Asia/Kolkata`) |
| ADMIN_EMAIL | Email for the seeded admin account |
| ADMIN_PASSWORD | Password for the seeded admin account (min 8 characters) |

The server exits at startup if `JWT_SECRET` or `MONGO_URI` is missing. Never commit `.env`.

**Create the admin account**

```bash
cd server
npm run seed:admin
```

This is safe to run more than once. For local testing only, you can use `admin@example.com` with `ChangeMe123` as `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

## Running the App

```bash
# terminal 1
cd server
npm run dev

# terminal 2
cd client
npm run dev
```

Open http://localhost:5173. The Vite dev server proxies `/api` to the Express server on port 5000.

1. Register a normal user and log in, or log in with the seeded admin.
2. As admin, add a resource on the Admin page.
3. As a user, open Book, pick the resource and a date, and click a free slot.

**Run tests**

```bash
cd server
npm test

cd ../client
npm test
```

Tests use an in-memory MongoDB (no Atlas needed). The first run downloads a MongoDB binary, so it needs internet access.

## API Summary

| Method | Path | Access |
|---|---|---|
| GET | /api/health | public |
| POST | /api/auth/register | public (rate limited) |
| POST | /api/auth/login | public (rate limited) |
| GET | /api/auth/me | logged in |
| GET | /api/resources, /api/resources/:id | logged in |
| POST, PUT, DELETE | /api/resources, /api/resources/:id | admin |
| GET | /api/resources/:id/availability?date=YYYY-MM-DD | logged in |
| POST | /api/bookings | logged in |
| GET | /api/bookings/mine | logged in |
| GET | /api/bookings?resource=&date=&status= | admin |
| PATCH | /api/bookings/:id/cancel | owner or admin |

Errors use the shape `{ success: false, message }`. Validation errors add `errors: [{ field, message }]`.

## AI Development Experience (Code0)

I used the Code0 VS Code extension (listed online as CodeZero) alongside a general AI chat assistant. The chat assistant produced the first drafts of the phase 1 to 3 code. Code0 was used for reviews and for one feature build. For each Code0 task I verified every claim or line myself, kept screenshots, and recorded the result, including its mistakes. Full prompts, screenshots, verdicts and fixes are in **[CODE0_LOGS.md](docs/Code0_logs.md)**.

**How this project was built.** Most of the code (phases 1 to 3: server, auth, bookings, React frontend) was written by AI chat assistants, mainly Claude Sonnet 5.5, with me directing the design, running every check, and reviewing the results. This is an assignment for Frigga Cloud. I tested the code (backend tests, manual checklists, curl checks on the real database), and I can explain every file. Design decisions and study notes are in [LEARNING_LOG.md](NOTES.md).

**Tasks where I used Code0**

| # | Task | Outcome |
|---|---|---|
| 1 | Repo structure review (setup) | About a third of its claims were wrong or guessed. Useful finding: missing 404 and error middleware. |
| 2 | Security review of auth service, middleware and User model | 4 of 5 findings were wrong and disproved with curl. Gaps it missed were fixed separately (timing leak, rate limit, helmet, startup env check, password max length). |
| 3 | Edge case review of booking conflict logic | 6 of 12 findings were false alarms because validators were not in the prompt. Real gaps found: no model guard for start before end, no service-level date check. Its list of untested cases became 6 new tests. |
| 4 | Feature build: admin edit resource | Worked on first run, manual tests passed. Misses: one inline style against its own claim, no handling of delete while editing (caught by my test, fixed by hand). |

**Main lesson:** Code0 only reads the files it is told about. Naming every relevant file (validators, routes, controllers) and asking it to mark guesses reduced false alarms.

## Known Limitations

- JWT is stored in localStorage (XSS risk). Production should use an httpOnly cookie.
- No refresh tokens, password reset or email verification.
- Admin accounts can only be created by the seed script.
- CORS is open to all origins (development setting).
- Single facility timezone (`FACILITY_TIMEZONE`). Daylight saving is not handled specially. The client display timezone is hardcoded to Asia/Kolkata.
- Bookings open 30 days ahead only. No per-user booking limit.
- Resource hours and slot length are locked while future bookings exist.
- Deleting a resource also deletes its bookings (history is lost).
- No pagination on booking lists.
- Availability does not refresh automatically when another user books.
- Small race window between an admin schedule change and a simultaneous booking.
- No automated frontend tests (manual checklist used).
- The race condition test passes, but I did not prove that it fails without the unique index.
- Test setup includes a workaround for MongoDB Node driver bug NODE-7832 (`tests/setup.js`). Remove it when the driver is fixed.

## Author

Mohamed Sheik Mubaris