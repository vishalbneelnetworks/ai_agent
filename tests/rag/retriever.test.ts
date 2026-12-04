import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { openRagDatabase } from "../../src/db/pglite.js";
import {
  initializeRagSchema,
  replaceDocumentIndex,
} from "../../src/db/rag-repository.js";
import { createRetriever } from "../../src/rag/retriever.js";

function vector(index: number): number[] {
  return new Array(384).fill(0).map((_, itemIndex) =>
    itemIndex === index ? 1 : 0,
  );
}

describe("RAG retriever", () => {
  it("embeds a query and returns bounded relevant chunks", async () => {
    const database = await openRagDatabase();

    try {
      await initializeRagSchema(database);
      await replaceDocumentIndex(
        database,
        {
          sourcePath: "knowledge.txt",
          content: "Returns are accepted within thirty days.",
          contentHash: "retriever-test",
        },
        [
          {
            id: "retriever-test:0",
            index: 0,
            content: "Returns are accepted within thirty days.",
            startOffset: 0,
            endOffset: 40,
          },
          {
            id: "retriever-test:1",
            index: 1,
            content: "Unrelated warehouse information.",
            startOffset: 41,
            endOffset: 75,
          },
        ],
        [vector(0), vector(1)],
        "onnx-community/all-MiniLM-L6-v2-ONNX",
      );

      const queries: string[] = [];
      const retriever = createRetriever(
        database,
        {
          model: "onnx-community/all-MiniLM-L6-v2-ONNX",
          async embed(query: string): Promise<number[]> {
            queries.push(query);
            return vector(0);
          },
        },
        { topK: 1, relevanceThreshold: 0.9 },
      );

      const results = await retriever.retrieve("What is the return policy?");

      assert.deepEqual(queries, ["What is the return policy?"]);
      assert.equal(results.length, 1);
      assert.equal(results[0]?.content, "Returns are accepted within thirty days.");
    } finally {
      await database.close();
    }
  });

  it("returns an empty array when all matches are below the threshold", async () => {
    const database = await openRagDatabase();

    try {
      await initializeRagSchema(database);
      await replaceDocumentIndex(
        database,
        {
          sourcePath: "knowledge.txt",
          content: "Returns are accepted within thirty days.",
          contentHash: "retriever-test",
        },
        [
          {
            id: "retriever-test:0",
            index: 0,
            content: "Returns are accepted within thirty days.",
            startOffset: 0,
            endOffset: 40,
          },
        ],
        [vector(0)],
        "onnx-community/all-MiniLM-L6-v2-ONNX",
      );

      const retriever = createRetriever(
        database,
        {
          model: "onnx-community/all-MiniLM-L6-v2-ONNX",
          async embed(): Promise<number[]> {
            return vector(1);
          },
        },
        { relevanceThreshold: 0.9 },
      );

      assert.deepEqual(await retriever.retrieve("shipping"), []);
    } finally {
      await database.close();
    }
  });
});
