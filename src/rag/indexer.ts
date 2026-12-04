import type { PGlite } from "@electric-sql/pglite";
import { openRagDatabase } from "../db/pglite.js";
import {
  getIndexedDocument,
  initializeRagSchema,
  replaceDocumentIndex,
} from "../db/rag-repository.js";
import { chunkDocument } from "./chunker.js";
import {
  createHuggingFaceEmbeddings,
  type EmbeddingProvider,
} from "./embeddings.js";
import type { LoadedDocument } from "./document-loader.js";

export async function buildRagIndex(
  document: LoadedDocument,
  embeddings: EmbeddingProvider = createHuggingFaceEmbeddings(),
): Promise<PGlite> {
  const database = await openRagDatabase();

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
