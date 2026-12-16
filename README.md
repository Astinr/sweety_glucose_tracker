# Sweety — Blood Glucose Tracker

Sweety helps patients record blood glucose readings and see how they change over time. Doctors can review reports for their assigned patients in a read-only dashboard.

[Daily log](screenshots/daily.png) · [Monthly chart](screenshots/month.png) · [Doctor dashboard](screenshots/doctor.png) · [Mobile view](screenshots/mobile.png)

## Quick start

You'll need Node.js 24.2 or later and npm. Open a terminal in the project directory and run these commands in order.

```sh
npm ci
npm run seed
npm start
```

When the terminal shows **Sweety ready**, open [Sweety in your browser](http://127.0.0.1:3000). If you set a different `PORT` in `.env`, use that port instead.

The first run creates the database automatically. Sweety uses embedded PostgreSQL through PGlite and saves your readings locally. You can skip the seed step if you'd prefer to start with an empty diary.

## Try the demo

The seed command creates sample readings for the past 63 days, including today. Use fictional data when trying the app.

| Sign in as | Email | Password |
| --- | --- | --- |
| Maya Rao, patient | `maya@example.test` | `DemoOnly42!` |
| Dr. Anika Shah, doctor | `doctor@example.test` | `DoctorDemo42!` |

**As a patient**, choose **Add reading**, select a date and time slot, and enter a whole number from 40 to 600 mg/dl. You can edit or delete entries from the daily log. Each day has four slots — fasting, after breakfast, after lunch and after dinner.

**As a doctor**, search for Arun Das or Nina Roy and select **View report**. On a fresh demo database, Maya is unassigned, so her readings stay private. Signing up through the website creates a patient account.

## Explore the reports

Choose a date to see the highest, lowest and average glucose values and the number of readings. For example, selecting **15 October 2026** gives these reports.

| Report | Dates included |
| --- | --- |
| Daily | 15 October |
| Month to date | 1–15 October |
| Previous month | 1–30 September |

![Monthly glucose chart with time-slot filters](screenshots/month.png)

Hover over a point or tap it to see that day's readings. Select a meal slot to filter the chart, or choose **PNG** to save it. The summary cards still include all readings in the selected period.

Below the daily log, [weekly insights](screenshots/insights.png) compare the selected seven days with the previous seven and show how many of the 28 slots were recorded.

## Development and testing

Sweety uses React and Recharts for the dashboard, Node.js and Express for the API, and PostgreSQL for storage. Passwords are hashed with bcrypt.

| Command | What it does |
| --- | --- |
| `npm run dev` | Builds the React client and starts Express with automatic server restarts |
| `npm --prefix frontend run dev` | Watches for React changes in a second terminal. Refresh the browser after edits |
| `npm run test:all` | Runs both test suites |
| `npm test` | Tests the API, database rules, reports and access permissions |
| `npm run test:frontend` | Tests the reading form with Vitest and React Testing Library |

The tests use isolated data. You can run them without starting the server or loading demo accounts.

## Other ways to run Sweety

### Docker Compose

With Docker Compose v2 running, start the app, PostgreSQL and Redis together.

```sh
docker compose up --build -d
docker compose exec app npm run seed
```

Open [Sweety on port 3080](http://127.0.0.1:3080). Docker keeps its database separate from your local diary. Run `docker compose down` to stop the services and retain the data.

### Standalone PostgreSQL

Create an empty database with `createdb sweety`. Copy `.env.example` to `.env` and set `DATABASE_URL` to your connection string. For example, a local installation may use `postgresql://localhost:5432/sweety`. The database user needs permission to create tables.

Run `npm run seed` and `npm start` to initialize the database and open the app. Keep your connection details private.

## Optional features

- **Reading history** — `GET /readings?page=1&limit=20` returns the signed-in patient's newest readings first. The `X-Has-More` header indicates whether another page is available.
- **Report caching** — Redis stores reports per patient. Adding, editing or deleting a reading clears that patient's cached reports. Set `REDIS_URL` to enable caching outside Docker.
- **Daily reminders** — At 9 PM India time, BullMQ logs a reminder for each patient with fewer than four readings. No messages are sent. With Compose running, use `docker compose exec app npm run reminders:now` and check `docker compose logs app`.
- **Weekly highlights** — Summaries use recorded values by default. To let a local Ollama model select two highlights, set `OLLAMA_MODEL` to an installed model name and restart the local app. If the model is unavailable, Sweety displays a calculated summary.

## Notes

Dates follow India Standard Time. Each recorded value has equal weight in the report average, which is rounded to one decimal place. Missing days appear as gaps on the chart.

Stop the local server with **Ctrl+C** before running the seed command again. Only one process can use the embedded database at a time. Restarting the server ends active sessions.

With more time, I'd add persistent sessions, sign-in rate limits and automated browser tests for the patient and doctor dashboards.
