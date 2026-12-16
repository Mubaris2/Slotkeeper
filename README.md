# Slotkeeper

Slot booking app for small shared facilities (courts, turfs, study rooms, lab equipment). Built with the MERN stack.

## Problem
Small facilities take bookings on WhatsApp or paper. Double bookings and confusion happen. SlotKeeper gives each resource a clear schedule and blocks conflicting bookings automatically.

## Features
**Users**
- Register and log in (JWT)
- Browse resources and see available slots by date
- Book and cancel own slots
- View "My bookings"

**Admins**
- Create, edit, delete resources (open hours, slot length)
- View and filter all bookings

**System rules**
- Overlapping, past, and out-of-hours bookings are rejected (HTTP 409 / 400)
- Back-to-back slots allowed

## Tech Stack
| Layer | Tech |
|---|---|
| Database | MongoDB Atlas, Mongoose |
| Backend | Node.js, Express.js |
| Frontend | React (Vite), React Router, Axios |
| Auth | JWT, bcryptjs |
| Validation | express-validator |
| Testing | Jest, Supertest |
| AI tool | Code0 (VS Code extension) |

## Architecture
<diagram or short text>

```
React client  ->  Express API  ->  Mongoose  ->  MongoDB
                  routes -> controllers -> services
```
- `routes/`: URL mapping
- `controllers/`: request and response handling only
- `services/`: business logic (booking conflict check lives here)
- `middleware/`: auth, role check, error handler


## Setup and Installation
**Prerequisites:** Node 18+, MongoDB Atlas account (or local MongoDB), Git

```bash
git clone https://github.com/<you>/slotkeeper.git
cd slotkeeper

# server
cd server
npm install
cp .env.example .env     # then fill values

# client
cd ../client
npm install
```

**Environment variables (`server/.env`)**
| Key | Meaning |
|---|---|
| PORT | Server port (default 5000) |
| MONGO_URI | MongoDB connection string |
| JWT_SECRET | Secret for signing tokens |

## Running the App
```bash
# terminal 1
cd server && npm run dev

# terminal 2
cd client && npm run dev
```
Open http://localhost:5173

**Run tests**
```bash
cd server && npm test
```

## Author
Mohamed Sheik Mubaris