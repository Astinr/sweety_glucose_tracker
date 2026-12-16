import express from "express";
import { fileURLToPath } from "node:url";
import { connect } from "./db.js";
import { connectRedis, reportCache } from "./reports.js";
import { startReminders } from "./reminders.js";
import { authentication } from "./routes/authentication.js";
import { patientAccess } from "./routes/patientAccess.js";
import { insightRoutes } from "./routes/insightRoutes.js";
import { readingRoutes } from "./routes/readingRoutes.js";

export function appFor(query, redis = null) {
  const app = express();
  app.use(express.json({ limit: "8kb" }));
  app.use(
    express.static(
      fileURLToPath(new URL("../frontend/dist/", import.meta.url)),
    ),
  );
  authentication(app, query);
  patientAccess(app, query);
  insightRoutes(app, query);
  readingRoutes(app, query, reportCache(redis));
  app.use((err, req, res, next) => {
    res.status(err.status || 500).json({
      error: err.status ? "Invalid request." : "Could not process request.",
    });
  });
  return app;
}
if (import.meta.main) {
  const db = await connect();
  appFor(db.query, connectRedis(process.env.REDIS_URL)).listen(
    Number(process.env.PORT || 3000),
    process.env.HOST || "127.0.0.1",
    () => {
      console.log("Sweety ready");
      startReminders(db.query, process.env.QUEUE_REDIS_URL);
    },
  );
}
