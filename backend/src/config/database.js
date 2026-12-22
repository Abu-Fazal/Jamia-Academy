import mongoose from "mongoose";
import { env } from "./env.js";

mongoose.set("strictQuery", true);
mongoose.set("sanitizeFilter", true);

const globalCache = globalThis.__jamiaMongooseCache || {
  conn: null,
  promise: null,
  listenersAttached: false,
};

globalThis.__jamiaMongooseCache = globalCache;

const CONNECTION_OPTIONS = {
  dbName: "jamia_academy",
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
};

export function sanitizeDatabaseError(err) {
  const raw = err?.message || "Unknown database error";
  return raw.replace(/mongodb(?:\+srv)?:\/\/[^@\s]+@/gi, "mongodb://[REDACTED]@");
}

function attachConnectionListeners() {
  if (globalCache.listenersAttached) {
    return;
  }
  globalCache.listenersAttached = true;

  mongoose.connection.on("error", (err) => {
    if (!env.isTest) {
      process.stderr.write(`Database connection error: ${sanitizeDatabaseError(err)}\n`);
    }
  });

  mongoose.connection.on("disconnected", () => {
    if (!env.isTest) {
      process.stderr.write("Database disconnected\n");
    }
  });
}

export async function connectToDatabase(uriOverride) {
  if (globalCache.conn && mongoose.connection.readyState === 1) {
    return globalCache.conn;
  }

  const uri = uriOverride || env.mongodbUri;
  if (!uri) {
    throw new Error("MONGODB_URI is not configured");
  }

  attachConnectionListeners();

  if (!globalCache.promise) {
    globalCache.promise = mongoose.connect(uri, CONNECTION_OPTIONS).catch((err) => {
      globalCache.promise = null;
      throw err;
    });
  }

  globalCache.conn = await globalCache.promise;
  return globalCache.conn;
}

export async function disconnectFromDatabase() {
  globalCache.promise = null;
  globalCache.conn = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function getDatabaseHealth() {
  const readyState = mongoose.connection.readyState;
  return {
    connected: readyState === 1,
    readyState,
  };
}

export async function measureDatabaseLatencyMs() {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return null;
  }
  const startedAt = Date.now();
  try {
    await mongoose.connection.db.admin().command({ ping: 1 });
    return Date.now() - startedAt;
  } catch {
    return null;
  }
}
