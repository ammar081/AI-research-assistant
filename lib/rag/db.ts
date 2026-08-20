import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { AppError } from "./errors";

// Stash the pool on globalThis so hot-reloading in dev doesn't spawn a new
// connection pool on every file change.
const globalForPg = globalThis as unknown as {
  pgPool?: Pool;
};

function getConnectionString() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new AppError("DATABASE_URL is missing. Add it to .env.local.", 500);
  }

  return connectionString;
}

// Lazily creates (and reuses) the Postgres connection pool.
export function getPool() {
  if (!globalForPg.pgPool) {
    globalForPg.pgPool = new Pool({
      connectionString: getConnectionString(),
      max: 10
    });
  }

  return globalForPg.pgPool;
}

// Runs a query and just gives you the rows back.
export async function query<T extends QueryResultRow>(
  text: string,
  params: unknown[] = []
) {
  const result = await getPool().query<T>(text, params);
  return result.rows;
}

// Runs a callback inside a BEGIN/COMMIT block, rolling back if anything throws.
export async function withTransaction<T>(
  callback: (client: PoolClient) => Promise<T>
) {
  const client = await getPool().connect();

  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
