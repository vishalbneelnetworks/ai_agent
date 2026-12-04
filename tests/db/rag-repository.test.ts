import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { openRagDatabase } from "../../src/db/pglite.js";
import {
  initializeRagSchema,
  replaceDocumentIndex,
  searchRelevantChunks,
} from "../../src/db/rag-repository.js";

describe("PGlite RAG repository", () => {
  it("initializes pgvector and stores document chunks", async () => {
    const database = await openRagDatabase();

    try {
      await initializeRagSchema(database);
      await replaceDocumentIndex(
        database,
        {
          sourcePath: "knowledge.txt",
          content: "Store policy",
          contentHash: "hash",
        },
        [
          {
            id: "hash:0",
            index: 0,
            content: "Store policy",
            startOffset: 0,
            endOffset: 12,
          },
        ],
        [new Array(384).fill(0).map((_, index) => (index === 0 ? 1 : 0))],
        "onnx-community/all-MiniLM-L6-v2-ONNX",
      );

      const result = await database.query<{
        document_count: string;
        chunk_count: string;
        dimension: number;
      }>(`
        SELECT
          (SELECT COUNT(*) FROM rag_documents)::text AS document_count,
          (SELECT COUNT(*) FROM rag_chunks)::text AS chunk_count,
          (SELECT format_type(atttypid, atttypmod) FROM pg_attribute
             WHERE attrelid = 'rag_chunks'::regclass
               AND attname = 'embedding') AS embedding_type
      `);

      assert.deepEqual(result.rows[0], {
        document_count: "1",
        chunk_count: "1",
        embedding_type: "vector(384)",
      });

      const searchResults = await searchRelevantChunks(
        database,
        new Array(384).fill(0).map((_, index) => (index === 0 ? 1 : 0)),
        5,
      );

      assert.equal(searchResults.length, 1);
      assert.equal(searchResults[0]?.content, "Store policy");
      assert.equal(searchResults[0]?.sourcePath, "knowledge.txt");
      assert.equal(searchResults[0]?.similarity, 1);
    } finally {
      await database.close();
    }
  });
});
