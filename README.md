# Sweety

A glucose diary built with React, Express 5 and PostgreSQL. Track one reading per meal slot, correct past entries and compare a selected day with the month so far or the previous calendar month.

![Daily report](screenshots/daily.png)

[Monthly chart](screenshots/month.png) · [Mobile log](screenshots/mobile.png)

## Project structure

| Directory | Contents |
| --- | --- |
| frontend/ | React entry point, HTML, CSS, API client, components/ and tests/ |
| backend/ | Express server, routes/, PostgreSQL connection, seed script, report cache, insights, reminders and tests/ |
| shared/ | Dependency-free date, slot and validation rules used by both packages |
| screenshots/ | Desktop and mobile previews |

Each package owns its package.json, package-lock.json and node_modules. The root package only runs commands for convenience. Keep .env and the embedded data/ directory at the project root. Dependency folders, generated bundles and private data are ignored by Git.

## Run locally

Use Node.js 24.2+ (tested with Node 26) and npm. From the project directory run

```sh
npm ci
npm run seed
npm start
```

Open http://127.0.0.1:3000 and sign in with **maya@example.test** and **DemoOnly42!** or create an account. Use synthetic data only. The seed creates 63 days of sample data ending today and skips an existing demo email. Stop the app before seeding embedded storage.

The root npm ci installs both packages. To install them independently instead, run npm ci in frontend and backend. Run all commands below from the project root.

| Command | Purpose |
| --- | --- |
| `npm --prefix frontend run build` | Bundle React and copy the HTML into frontend/dist |
| `npm --prefix backend start` | Serve the built UI and API on the same port |
| `npm run dev` | Build the UI and start the server with Node watch mode |
| `npm --prefix frontend run dev` | Watch React source and rebuild in a second terminal. Refresh the browser after edits |
| `npm --prefix frontend test` | Run React Testing Library tests |
| `npm --prefix backend test` | Run API and database tests |

Only run one server per embedded data directory. The server uses PORT from .env if set.

## Run with Docker Compose

With Docker and Compose v2 running, open a terminal in the project directory and run

```sh
docker compose up --build -d
docker compose ps
```

Open http://127.0.0.1:3080 and create an account. To load the sample readings, run `docker compose exec app npm run seed` once and sign in with the demo credentials above. Check startup logs with `docker compose logs app db`.

Compose waits for PostgreSQL 17 to accept connections before starting Express. The app serves the built React client. Only the app port is published, on loopback. The database uses a separate named volume. Your local ./data files and accounts stay separate.

Run `docker compose down` to stop the services and keep the database. Use `docker compose up -d` to start again. Rebuild after source changes.

The defaults are for local demos only. To override the host port or demo database password, set SWEETY_DOCKER_PORT or SWEETY_DB_PASSWORD in .env before the first run. Use only letters, digits and underscores for this password because Compose embeds it in the connection URL. Changing the variable later does not rotate an existing volume's password. Compose supplies its own DATABASE_URL and container port.

## Weekly insights

Sign in as a patient, choose Daily and scroll below the readings. The card covers the seven days ending on the selected date. Each reading counts equally in the weekly average. Bars show daily averages. Missing days are excluded from the average and the comparison is omitted if the preceding week has no readings. The card is hidden for an empty week.

![Weekly insights](screenshots/insights.png)

The default summary uses calculations only. To enable optional local AI selection during development, run Ollama on this computer with a downloaded local model. Set OLLAMA_MODEL in .env to its exact name from `ollama list` and restart `npm run dev`. Use a local model with cloud features disabled and synthetic demo data. The Compose app runs separately and defaults to calculated summaries.

Clicking Generate AI highlights sends precomputed weekly facts to the [Ollama generate endpoint](https://docs.ollama.com/api/generate) on loopback. The app supplies no names, identifiers or individual records. It accepts only two distinct valid fact indexes, then displays the selected sentences. Failed or invalid responses fall back to a labeled calculated summary. These observations describe logged data and provide no treatment advice.

## Daily reminders

The app runs a BullMQ worker when QUEUE_REDIS_URL is configured. At 9 PM India time it counts each user's readings for the current calendar day. Users with zero through three readings get one server log line each. Accounts with four are skipped. Only the user ID and number missing are logged alongside the date. No messages are sent.

Docker Compose starts a dedicated private Redis queue with persistence and no eviction, separate from the disposable report cache. Keep the app and queue running for scheduled checks. With the demo account seeded, try a check immediately from the project directory.

```sh
docker compose exec app npm run reminders:now
docker compose logs --tail=30 app
```

Look for a line like `[reminder] 2026-12-16 user=1 pending=1`. The final line shows the number of users with missing readings. Manual checks do not change the daily schedule. The worker checks the date when it runs and does not reconstruct missed days.

For local development leave QUEUE_REDIS_URL blank to disable the worker. To enable it, set QUEUE_REDIS_URL to an available Redis 7 instance using noeviction, restart the app and run `npm run reminders:now` from another terminal. The worker shares the app's database connection.

## Redis report cache

Compose starts a private Redis 7 service with disk persistence disabled. For local Node development, leave REDIS_URL blank to skip caching or set it to the address of an available Redis instance, for example `redis://127.0.0.1:6379`, and restart. No local Redis installation is required for the default setup.

The dashboard requests `GET /reports?day=2026-10-15&period=month`. The result includes the rows, average, count, minimum and maximum. Daily, month-to-date and previous-month reports share results for identical date ranges within one account. Unpaginated date queries on /readings reuse those rows. Pagination always queries PostgreSQL.

To verify caching, open the browser Network panel, select a report request and inspect the X-Report-Cache response header. A new range gives MISS, a repeat gives HIT, and an unavailable cache gives BYPASS. After adding, editing or deleting a reading, the first report request for that user should miss again. The dashboard may make this request automatically.

Each successful change invalidates all reports for that account, including both sides of a date change. A user's Redis hash expires five minutes after its last cache fill. This demo assumes one app process and writes through the API. Multiple replicas would need shared invalidation and session storage.

## Doctor dashboard

Run `npm run seed` with the local embedded app stopped, then `npm run dev`. For Compose use `docker compose exec app npm run seed`. Sign in through the same login page as **doctor@example.test** with **DoctorDemo42!**. Choose Arun Das or Nina Roy to view daily readings, month-to-date and previous-month reports. Search by name or #ID and select a card to open the report. The overview counts all assigned patients, even while filtering. Refresh the list to get current data. Latest reading means the latest date and meal slot. Switching patients resets the report to today. Weekly insights are read-only for doctors.

![Read-only doctor dashboard](screenshots/doctor.png)

The seed creates separate synthetic patients (arun@example.test and nina@example.test, password DemoOnly42!). Maya remains unassigned. Existing accounts are never promoted or linked by the seed. Public registration creates patients only. Doctor provisioning and assignments are database-managed for this demo. To assign another test patient as the database operator, use the following SQL with the desired account emails.

```sql
INSERT INTO assignments (doctor,patient)
SELECT d.id,p.id FROM users d CROSS JOIN users p
WHERE d.email='doctor@example.test' AND d.role='doctor'
  AND p.email='maya@example.test' AND p.role='patient'
ON CONFLICT DO NOTHING;
```

GET /patients lists only the signed-in doctor's assignments. GET /reports with a patient ID in the patient query parameter checks the assignment before every cache lookup. Removing the assignment blocks future requests. Doctors cannot change readings and are excluded from reminder jobs.

## Database options

With no configuration, PGlite runs PostgreSQL inside Node and persists data in ./data. Only one process should use this directory at a time.

For a standalone PostgreSQL server, create an empty database as a role with database creation rights, for example `createdb sweety`. Copy .env.example to .env and set DATABASE_URL to your connection string such as `postgresql://localhost:5432/sweety` with credentials as needed. The connecting role needs permission to create tables. Run the seed and start commands above. Both initialize the schema automatically. PORT defaults to 3000. Keep .env private.

## Tests

Run `npm run test:frontend` for the reading form tests. React Testing Library and Vitest simulate entering readings, selecting slots, correcting values and closing the form in jsdom. A mock API checks the submitted request and simulates duplicate slots and daily limits without writing to your database.

Run `npm run test:all` for both suites.

`npm test` runs Node's test runner with an isolated in-memory PostgreSQL instance. It checks calendar transitions, input bounds, password rejection, account separation, the daily cap and reading changes. No running server or seed is needed.

## Reading history API

Send the login token in the Authorization header. `GET /readings?page=1&limit=20` returns an array of the signed-in user's readings, newest date first and then meal slot. Increase page by one while the response header `X-Has-More` is true. Past the last page the array is empty.

Page defaults to 1 and limit to 20. Both must be positive integers, with at most 100 readings per page. Invalid values return HTTP 400.

Date reports such as `GET /readings?day=2026-10-15&period=month` return the complete range in chronological order unless page or limit is supplied. This keeps dashboard averages and counts accurate.

## Notes

- Dates follow Asia/Kolkata. The date picker anchors all reports. Month to date includes the chosen date. Previous month includes every day of the preceding calendar month.
- Each reading contributes equally to the report average, shown to one decimal. The Recharts monthly chart plots daily means or a selected meal slot. Missing dates leave gaps. High and low markers refer to the plotted points, while the dashed average weights each selected reading equally. The summary cards always cover all slots. Hover or tap to see the full day, or choose PNG to save the filtered chart locally.
- Slot numbers 0 through 3 follow meal order. A unique database constraint on owner, date and slot enforces the daily limit even under simultaneous writes. The API scopes every reading query to the signed-in account.
- Passwords use bcrypt with cost 12. Random session tokens expire after 24 hours or server restart. This local demo binds to loopback.
- With more time I would add persistent sessions with secure cookies, login throttling, accessible keyboard focus management for the editor, automated browser tests and CI against standalone PostgreSQL.
