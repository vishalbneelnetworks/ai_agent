import { mkdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";

export type { PGlite };

const DEFAULT_PGLITE_DATA_DIR = "./data/rag";

export async function openRagDatabase(): Promise<PGlite> {
  const dataDirectory =
    process.env.PGLITE_DATA_DIR ?? DEFAULT_PGLITE_DATA_DIR;
  await mkdir(dataDirectory, { recursive: true });

  const database = new PGlite(dataDirectory, {
    extensions: { vector },
  });

  await database.exec("CREATE EXTENSION IF NOT EXISTS vector;");
  return database;
}
