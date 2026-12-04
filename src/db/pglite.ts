import { mkdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { DEFAULT_PGLITE_DATA_DIRECTORY } from "../config/index.js";

export type { PGlite };

export async function openRagDatabase(
  dataDirectory = DEFAULT_PGLITE_DATA_DIRECTORY,
): Promise<PGlite> {
  await mkdir(dataDirectory, { recursive: true });

  const database = new PGlite(dataDirectory, {
    extensions: { vector },
  });

  await database.exec("CREATE EXTENSION IF NOT EXISTS vector;");
  return database;
}
