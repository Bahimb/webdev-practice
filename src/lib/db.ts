import "server-only";
import { Pool, type QueryResultRow } from "pg";

// One pool per server instance (kept across hot reloads in dev).
const globalForDb = globalThis as unknown as { pgPool?: Pool };

function getPool(): Pool {
  if (!globalForDb.pgPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is not set. See .env.example.");
    }
    globalForDb.pgPool = new Pool({ connectionString, max: 5 });
  }
  return globalForDb.pgPool;
}

export async function query<T extends QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const result = await getPool().query<T>(text, params);
  return result.rows;
}
