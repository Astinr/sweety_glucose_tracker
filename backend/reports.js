import { randomUUID } from "node:crypto";
import Redis from "ioredis";

export function connectRedis(url) {
  if (!url) return null;
  const client = new Redis(url, {
    enableOfflineQueue: false,
    maxRetriesPerRequest: 0,
    commandTimeout: 800,
  });
  client.on("error", () =>
    console.warn("Redis unavailable. Using PostgreSQL."),
  );
  return client;
}

function summarize(rows) {
  const values = rows.map((row) => row.value);
  const count = values.length;
  return {
    rows,
    count,
    highest: count ? Math.max(...values) : null,
    lowest: count ? Math.min(...values) : null,
    average: count
      ? (values.reduce((sum, v) => sum + v, 0) / count).toFixed(1)
      : null,
  };
}

export function reportCache(redis) {
  // Each login session belongs to this server process. Rotate the user's
  // namespace before DEL so a racing read or failed deletion cannot revive it.
  const namespaces = new Map();
  return {
    async read(owner, field, load) {
      if (!redis || redis.status !== "ready")
        return { status: "BYPASS", report: summarize(await load()) };
      if (!namespaces.has(owner))
        namespaces.set(owner, "sweety:reports:" + owner + ":" + randomUUID());
      const key = namespaces.get(owner);
      try {
        const entry = await redis.hget(key, field);
        if (entry) return { status: "HIT", report: JSON.parse(entry) };
      } catch {
        return { status: "BYPASS", report: summarize(await load()) };
      }
      const report = summarize(await load());
      if (namespaces.get(owner) === key) {
        try {
          const results = await redis
            .multi()
            .hset(key, field, JSON.stringify(report))
            .expire(key, 300)
            .exec();
          if (results.some(([error]) => error))
            return { status: "BYPASS", report };
        } catch {
          return { status: "BYPASS", report };
        }
      }
      return { status: "MISS", report };
    },
    async invalidate(owner) {
      const key = namespaces.get(owner);
      namespaces.delete(owner);
      if (key) await redis.del(key).catch(() => {});
    },
  };
}
