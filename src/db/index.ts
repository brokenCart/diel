import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

type DatabaseInstance = NodePgDatabase<typeof schema>;

declare global {
  var __dielPool: Pool | undefined;
  var __dielDb: DatabaseInstance | undefined;
}

function createDatabase(): DatabaseInstance {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not configured. Copy .env.example to .env and set DATABASE_URL to a PostgreSQL connection string."
    );
  }

  // One pool per process, in every environment. Without this each access to `db`
  // would open a new pool and exhaust the server's connections.
  globalThis.__dielPool ??= new Pool({
    connectionString,
    max: 10,
  });
  globalThis.__dielDb = drizzle(globalThis.__dielPool, { schema });
  return globalThis.__dielDb;
}

export function getDb(): DatabaseInstance {
  if (globalThis.__dielDb) {
    return globalThis.__dielDb;
  }
  return createDatabase();
}

export const db: DatabaseInstance = new Proxy({} as DatabaseInstance, {
  get(_target, prop, receiver) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, receiver);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}
