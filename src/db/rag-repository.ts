import type { PGlite, Transaction } from "@electric-sql/pglite";
import type { LoadedDocument } from "../rag/document-loader.js";
import { EMBEDDING_DIMENSIONS } from "../rag/embedding-provider.js";
import type { DocumentChunk } from "../types/index.js";

export interface VectorSearchResult {
  content: string;
  sourcePath: string;
  chunkIndex: number;
  similarity: number;
  startOffset: number;
  endOffset: number;
}

export interface IndexedDocument {
  sourcePath: string;
  contentHash: string;
  embeddingModel: string;
  chunkCount: number;
}

export async function initializeRagSchema(database: PGlite): Promise<void> {
  const existingEmbedding = await database.query<{ embeddingType: string }>(
    `
      SELECT format_type(atttypid, atttypmod) AS "embeddingType"
      FROM pg_attribute
      WHERE attrelid = to_regclass('rag_chunks')
        AND attname = 'embedding'
    `,
  );

  if (
    existingEmbedding.rows[0]?.embeddingType &&
    existingEmbedding.rows[0].embeddingType !==
      `vector(${EMBEDDING_DIMENSIONS})`
  ) {
    await database.exec(`
      DROP TABLE IF EXISTS rag_chunks;
      DROP TABLE IF EXISTS rag_documents;
    `);
  }

  await database.exec(`
    CREATE TABLE IF NOT EXISTS rag_documents (
      id TEXT PRIMARY KEY,
      source_path TEXT NOT NULL,
      content_hash TEXT NOT NULL,
      indexed_at TIMESTAMPTZ NOT NULL,
      embedding_model TEXT NOT NULL,
      chunk_count INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rag_chunks (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL REFERENCES rag_documents(id) ON DELETE CASCADE,
      chunk_index INTEGER NOT NULL,
      content TEXT NOT NULL,
      start_offset INTEGER NOT NULL,
      end_offset INTEGER NOT NULL,
      embedding vector(${EMBEDDING_DIMENSIONS}) NOT NULL,
      UNIQUE (document_id, chunk_index)
    );

    CREATE INDEX IF NOT EXISTS rag_chunks_embedding_idx
      ON rag_chunks USING hnsw (embedding vector_cosine_ops);
  `);
}

export async function replaceDocumentIndex(
  database: PGlite,
  document: LoadedDocument,
  chunks: DocumentChunk[],
  embeddings: number[][],
  embeddingModel: string,
): Promise<void> {
  if (chunks.length !== embeddings.length) {
    throw new Error("Each document chunk must have one embedding.");
  }

  await database.transaction(async (transaction) => {
    await replaceDocumentIndexInTransaction(
      transaction,
      document,
      chunks,
      embeddings,
      embeddingModel,
    );
  });
}

export async function getIndexedDocument(
  database: PGlite,
): Promise<IndexedDocument | undefined> {
  const result = await database.query<IndexedDocument>(
    `
      SELECT
        source_path AS "sourcePath",
        content_hash AS "contentHash",
        embedding_model AS "embeddingModel",
        chunk_count AS "chunkCount"
      FROM rag_documents
      WHERE id = $1
    `,
    ["default"],
  );

  return result.rows[0];
}

async function replaceDocumentIndexInTransaction(
  transaction: Transaction,
  document: LoadedDocument,
  chunks: DocumentChunk[],
  embeddings: number[][],
  embeddingModel: string,
): Promise<void> {
  await transaction.query(
    "DELETE FROM rag_documents WHERE id = $1",
    ["default"],
  );

  await transaction.query(
    `
      INSERT INTO rag_documents
        (id, source_path, content_hash, indexed_at, embedding_model, chunk_count)
      VALUES ($1, $2, $3, NOW(), $4, $5)
    `,
    [
      "default",
      document.sourcePath,
      document.contentHash,
      embeddingModel,
      chunks.length,
    ],
  );

  for (let index = 0; index < chunks.length; index += 1) {
    const chunk = chunks[index];
    const embedding = embeddings[index];

    await transaction.query(
      `
        INSERT INTO rag_chunks
          (id, document_id, chunk_index, content, start_offset, end_offset, embedding)
        VALUES ($1, $2, $3, $4, $5, $6, $7::vector)
      `,
      [
        chunk.id,
        "default",
        chunk.index,
        chunk.content,
        chunk.startOffset,
        chunk.endOffset,
        JSON.stringify(embedding),
      ],
    );
  }
}

export async function searchRelevantChunks(
  database: PGlite,
  embedding: number[],
  limit: number,
): Promise<VectorSearchResult[]> {
  if (embedding.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Expected a query embedding with ${EMBEDDING_DIMENSIONS} dimensions, received ${embedding.length}.`,
    );
  }

  if (!Number.isInteger(limit) || limit <= 0) {
    throw new Error("Retrieval limit must be a positive integer.");
  }

  const result = await database.query<VectorSearchResult>(
    `
      SELECT
        chunks.content,
        documents.source_path AS "sourcePath",
        chunks.chunk_index AS "chunkIndex",
        (1 - (chunks.embedding <=> $1::vector))::float8 AS similarity,
        chunks.start_offset AS "startOffset",
        chunks.end_offset AS "endOffset"
      FROM rag_chunks AS chunks
      INNER JOIN rag_documents AS documents
        ON documents.id = chunks.document_id
      ORDER BY chunks.embedding <=> $1::vector
      LIMIT $2
    `,
    [JSON.stringify(embedding), limit],
  );

  return result.rows;
}
