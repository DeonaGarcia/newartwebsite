import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

type DrizzleDb = NeonHttpDatabase<typeof schema>;

// Connect on first use, not at import, so a build (or a test copy with no
// database) works without POSTGRES_URL. Queries still fail clearly if unset.
let _db: DrizzleDb | null = null;
function realDb(): DrizzleDb {
  if (!_db) {
    if (!process.env.POSTGRES_URL) throw new Error("POSTGRES_URL is not set");
    _db = drizzle(neon(process.env.POSTGRES_URL), { schema });
  }
  return _db;
}

export const db = new Proxy({} as DrizzleDb, {
  get(_target, prop) {
    const d = realDb() as unknown as Record<string | symbol, unknown>;
    const value = d[prop];
    return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(d) : value;
  },
});
export type DB = DrizzleDb;

// Raw SQL client for shipping service
export function getDb() {
  return neon(process.env.POSTGRES_URL!);
}
