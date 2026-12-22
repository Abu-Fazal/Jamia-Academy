import { connectToDatabase } from "../../config/database.js";
import { RateLimitHit } from "../models/rate-limit-hit.model.js";

function toKey(namespace, key) {
  return `${namespace}:${key}`;
}

function toClientInfo(document) {
  return {
    totalHits: Number.isInteger(document?.count) ? document.count : 0,
    resetTime: document?.resetAt instanceof Date ? document.resetAt : undefined,
  };
}

export function createMongoRateLimitStore({
  Model = RateLimitHit,
  connectDb = connectToDatabase,
  namespace = "default",
} = {}) {
  let windowMs = 15 * 60 * 1000;
  const fallbackHits = new Map();

  function incrementFallback(key) {
    const now = Date.now();
    const existing = fallbackHits.get(key);
    if (!existing || existing.resetAt.getTime() <= now) {
      const next = { totalHits: 1, resetTime: new Date(now + windowMs) };
      fallbackHits.set(key, { count: 1, resetAt: next.resetTime });
      return next;
    }
    existing.count += 1;
    return { totalHits: existing.count, resetTime: existing.resetAt };
  }

  return {
    localKeys: false,
    prefix: namespace,

    init(options = {}) {
      if (Number.isFinite(options.windowMs) && options.windowMs > 0) {
        windowMs = options.windowMs;
      }
    },

    async get(key) {
      const storageKey = toKey(namespace, key);
      const now = new Date();
      try {
        await connectDb();
        const document = await Model.findOne({
          _id: storageKey,
          resetAt: { $gt: now },
        }).lean();
        return document ? toClientInfo(document) : undefined;
      } catch {
        const existing = fallbackHits.get(storageKey);
        if (!existing || existing.resetAt.getTime() <= now.getTime()) {
          return undefined;
        }
        return { totalHits: existing.count, resetTime: existing.resetAt };
      }
    },

    async increment(key) {
      const storageKey = toKey(namespace, key);
      const now = new Date();
      const nextResetAt = new Date(now.getTime() + windowMs);

      try {
        await connectDb();
        const document = await Model.findOneAndUpdate(
          { _id: storageKey },
          [
            {
              $set: {
                count: {
                  $cond: [
                    { $gt: ["$resetAt", now] },
                    { $add: [{ $ifNull: ["$count", 0] }, 1] },
                    1,
                  ],
                },
                resetAt: {
                  $cond: [{ $gt: ["$resetAt", now] }, "$resetAt", nextResetAt],
                },
              },
            },
          ],
          { upsert: true, new: true, lean: true }
        );
        return toClientInfo(document);
      } catch {
        return incrementFallback(storageKey);
      }
    },

    async decrement(key) {
      const storageKey = toKey(namespace, key);
      try {
        await connectDb();
        await Model.updateOne(
          { _id: storageKey, count: { $gt: 0 } },
          [{ $set: { count: { $subtract: ["$count", 1] } } }]
        );
      } catch {
        const existing = fallbackHits.get(storageKey);
        if (existing && existing.count > 0) {
          existing.count -= 1;
        }
      }
    },

    async resetKey(key) {
      const storageKey = toKey(namespace, key);
      fallbackHits.delete(storageKey);
      try {
        await connectDb();
        await Model.deleteOne({ _id: storageKey });
      } catch {
        // Reset failures are non-critical and must not break requests.
      }
    },

    async resetAll() {
      fallbackHits.clear();
      try {
        await connectDb();
        await Model.deleteMany({});
      } catch {
        // Reset failures are non-critical and must not break requests.
      }
    },
  };
}
