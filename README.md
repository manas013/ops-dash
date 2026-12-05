# Service health dashboard

An operations lead's first page of the day: error rate, cost, and which services are getting worse.

- `backend/`: plain Node API. Cleans the data and serves it. No dependencies.
- `frontend/`: React page built with Vite.

## Run it (two terminals)

Terminal 1, the API:
```
cd backend
npm start
```
Terminal 2, the page:
```
cd frontend
npm install
npm run dev
```
Open http://localhost:5173

Tests for the data handling: `cd backend && npm test`

The backend reads `backend/data/service-usage.json`. Set `DATA_FILE` or `PORT` to change that.

## Data problems found and what I did
- Duplicate row (payments-api, Oct 12): dropped the copy.
- Negative cost (search, Oct 9): ignored that cost, kept the traffic numbers.
- Missing p95 (media-resize Oct 5, auth-api Oct 15): left blank and skipped in averages, not treated as 0.
- `Payments-API` on Oct 19: a `payments-api` row already exists that day and the numbers look like web-gateway's. I dropped it rather than guess. Side effect: web-gateway has no row for Oct 19.
- Rows out of date order (Oct 25/26): sorted on load.
- Service names are trimmed and lower-cased.

## How "getting worse" works
Last 7 days vs the 7 before. A service is flagged if its error rate is 1.5x higher (and at least 0.5 points up) or its p95 is 1.3x higher (and at least 30 ms up). Whole weeks are compared because weekends are much quieter. p95 is averaged weighted by requests, which is an approximation.

## What I'd change
Confirm the Oct 19 row with the data owner instead of dropping it, give the trend lines a shared scale, add a proper chart per service, and add a one-command start.
