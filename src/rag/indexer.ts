import type { PGlite } from "@electric-sql/pglite";
import { DEFAULT_PGLITE_DATA_DIRECTORY } from "../config/index.js";
import { openRagDatabase } from "../db/pglite.js";
import {
  getIndexedDocument,
  initializeRagSchema,
  replaceDocumentIndex,
} from "../db/rag-repository.js";
import { chunkDocument } from "./chunker.js";
import {
  createHuggingFaceEmbeddings,
} from "./embedding-provider.js";
import type { LoadedDocument } from "./document-loader.js";
import type { EmbeddingProvider } from "../types/index.js";

export async function buildRagIndex(
  document: LoadedDocument,
  embeddings: EmbeddingProvider = createHuggingFaceEmbeddings(),
  dataDirectory = DEFAULT_PGLITE_DATA_DIRECTORY,
): Promise<PGlite> {
  const database = await openRagDatabase(dataDirectory);

  try {
    await initializeRagSchema(database);

    const indexedDocument = await getIndexedDocument(database);
    if (
      indexedDocument?.sourcePath === document.sourcePath &&
      indexedDocument.contentHash === document.contentHash &&
      indexedDocument.embeddingModel === embeddings.model
    ) {
      return database;
    }

    const chunks = chunkDocument(document);
    const vectors: number[][] = [];
    for (const chunk of chunks) {
      vectors.push(await embeddings.embed(chunk.content));
    }

    await replaceDocumentIndex(
      database,
      document,
      chunks,
      vectors,
      embeddings.model,
    );
    return database;
  } catch (error) {
    await database.close();
    throw error;
  }
}
