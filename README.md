# Sweety

A glucose diary built with React, Express 5 and PostgreSQL. Track one reading per meal slot, correct past entries and compare a selected day with the month so far or the previous calendar month.

![Daily report](screenshots/daily.png)

[Monthly chart](screenshots/month.png) · [Mobile log](screenshots/mobile.png)

## Run locally

Use Node.js 24.2+ (tested with Node 26) and npm. From the project directory run

```sh
npm ci
npm run seed
npm start
```

Open http://127.0.0.1:3000 and sign in with **maya@example.test** and **DemoOnly42!** or create an account. Use synthetic data only. The seed creates 63 days of sample data ending today and skips an existing demo email. Stop the app before seeding embedded storage.

One command builds the React client and starts Express, which serves both the UI and JSON endpoints. Restart after source changes. Use `npm run build` for just the frontend.

## Database options

With no configuration, PGlite runs PostgreSQL inside Node and persists data in ./data. Only one process should use this directory at a time.

For a standalone PostgreSQL server, create an empty database as a role with database creation rights, for example `createdb sweety`. Copy .env.example to .env and set DATABASE_URL to your connection string such as `postgresql://localhost:5432/sweety` with credentials as needed. The connecting role needs permission to create tables. Run the seed and start commands above. Both initialize the schema automatically. PORT defaults to 3000. Keep .env private.

## Tests

`npm test` runs Node's test runner with an isolated in-memory PostgreSQL instance. It checks calendar transitions, input bounds, password rejection, account separation, the daily cap and reading changes. No running server or seed is needed.

## Notes

- Dates follow Asia/Kolkata. The date picker anchors all reports. Month to date includes the chosen date. Previous month includes every day of the preceding calendar month.
- Each reading contributes equally to the report average, shown to one decimal. The chart connects daily means for days with data and skips missing days.
- Slot numbers 0 through 3 follow meal order. A unique database constraint on owner, date and slot enforces the daily limit even under simultaneous writes. The API scopes every reading query to the signed-in account.
- Passwords use bcrypt with cost 12. Random session tokens expire after 24 hours or server restart. This local demo binds to loopback.
- With more time I would add persistent sessions with secure cookies, login throttling, accessible keyboard focus management for the editor, automated browser tests and CI against standalone PostgreSQL.
