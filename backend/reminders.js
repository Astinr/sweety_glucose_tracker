import { Queue, Worker } from "bullmq";
import Redis from "ioredis";
import { today } from "../shared/rules.js";

export const schedule = { pattern: "0 21 * * *", tz: "Asia/Kolkata" };
const queueName = "sweety-reminders";
const options = { removeOnComplete: 10, removeOnFail: 20 };

export async function logReminders(query, day = today(), log = console.log) {
  // Keep the date filter in the join so users with zero readings are included.
  const users = await query(
    `SELECT u.id, 4 - COUNT(r.id)::int AS pending
     FROM users u LEFT JOIN readings r ON r.owner = u.id AND r.day = $1
     WHERE u.role='patient' GROUP BY u.id HAVING COUNT(r.id) < 4 ORDER BY u.id`,
    [day],
  );
  for (const { id, pending } of users) {
    log(`[reminder] ${day} user=${id} pending=${pending}`);
  }
  log(`[reminders] ${day} users=${users.length}`);
  return users.length;
}

export function startReminders(query, url) {
  if (!url) return;
  const connection = new Redis(url, { maxRetriesPerRequest: null });
  const queue = new Queue(queueName, { connection });
  const worker = new Worker(queueName, () => logReminders(query), {
    connection,
  });
  const reportError = (err) =>
    console.warn("[reminders]", err.code || err.name);
  for (const source of [connection, queue, worker])
    source.on("error", reportError);
  worker.on("failed", (_, error) => reportError(error));
  queue
    .upsertJobScheduler("daily-check", schedule, {
      name: "daily-check",
      opts: options,
    })
    .then(() =>
      console.log("[reminders] Scheduled daily at 21:00 Asia/Kolkata"),
    )
    .catch(reportError);
}

// Enqueue a one-off demo without opening a second embedded database.
if (import.meta.main) {
  const url = process.env.QUEUE_REDIS_URL;
  if (!url) throw new Error("Set QUEUE_REDIS_URL and start the app first.");
  const connection = new Redis(url, {
    maxRetriesPerRequest: 1,
    retryStrategy: () => null,
  });
  const queue = new Queue(queueName, { connection });
  try {
    await queue.add("manual-check", {}, options);
    console.log("Reminder check queued. See the app logs for results.");
  } finally {
    await queue.close();
    connection.disconnect();
  }
}
