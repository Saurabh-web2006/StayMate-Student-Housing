# StayMate

StayMate is a student-housing single-page app for discovering accommodations, connecting with roommates, and managing property listings.

## Run locally

Requirements: Node.js and npm.

```sh
npm install
npm run dev
```

The development command starts the Vite app, property API, and local account API. Open the Vite URL printed in the terminal (normally `http://localhost:5173`). The property API uses port `3001`; the account API uses port `3002`.

## Owner portal

Sign in or create an owner account, then use the sidebar to navigate between:

- `/owner` — overview
- `/owner/properties` — manage listings belonging to the signed-in owner
- `/owner/properties/new` — add a listing
- `/owner/properties/:id/edit` — edit an owned listing
- `/owner/bookings` — review requests for owned listings and accept or decline them
- `/owner/messages` — owner conversations

Listings are associated with the owner account identifier. A listing is only shown or editable in the portal when its `ownerId` matches that identifier.

All `/student/*` pages require a signed-in student account. Booking requests are scoped to that account's email or phone; signing out prevents access to another session's booking list.

## State and persistence

Redux Toolkit stores shared property and booking state. Property data is loaded and changed through the JSON Server REST API. Booking data is managed in Redux and persisted to this browser's `localStorage`, including migration of older per-student booking records; it is not yet a shared server-side booking database.

Student and owner accounts are stored in `data/accounts.json`, created on startup and ignored by Git. Passwords are stored as salted PBKDF2 hashes. The local account API binds to the computer and is for this prototype only; do not expose it to the public internet or use it as production authentication.

Optional Vite variables:

- `VITE_API_URL` — property collection endpoint (defaults to `http://localhost:3001/properties`)
- `VITE_ACCOUNT_API_URL` — account API base URL (defaults to `http://127.0.0.1:3002/api/accounts`)

## Commands

```sh
npm run dev
npm run lint
npm test
npm run build
npm run preview
```

`npm test` runs the project tests with Jest and React Testing Library:

- `tests/Signup.jest.test.jsx` checks that an empty signup form shows required field messages.
- `tests/FindPGs.jest.test.jsx` is an integration test: it types a location into the real search form and checks the filtered listings.
- `tests/listingRules.jest.test.jsx` contains unit tests for listing search, budget filtering, and owner listing access.

The signup and PG search tests use React Testing Library to interact with the app as a student would.

The account API is local-file based, so deploying only the frontend will not provide working account or property services. A hosted deployment needs a separately deployed backend and persistent database.
