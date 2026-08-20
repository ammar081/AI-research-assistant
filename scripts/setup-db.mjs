import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import pg from "pg";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Load .env.local first, then fall back to a plain .env if present.
config({ path: resolve(__dirname, "..", ".env.local") });
config();

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is missing. Copy .env.example to .env.local first.");
  process.exit(1);
}

// Just runs schema.sql against the configured database. Safe to run more than
// once since the schema uses CREATE ... IF NOT EXISTS everywhere.
const schema = await readFile(resolve(__dirname, "schema.sql"), "utf8");
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

try {
  await pool.query(schema);
  console.log("Database schema is ready.");
} finally {
  await pool.end();
}
