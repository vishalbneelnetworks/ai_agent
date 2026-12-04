import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";

import { openRagDatabase } from "../../src/db/pglite.js";
import { getIndexedDocument } from "../../src/db/rag-repository.js";
import { buildRagIndex } from "../../src/rag/indexer.js";
import type { EmbeddingProvider } from "../../src/rag/embeddings.js";

function testEmbeddings(
  model: string,
  onEmbed: () => void,
  shouldFail = false,
): EmbeddingProvider {
  return {
    model,
    async embed(): Promise<number[]> {
      onEmbed();
      if (shouldFail) {
        throw new Error("embedding failed");
      }
      return new Array(384).fill(0).map((_, index) => (index === 0 ? 1 : 0));
    },
  };
}

describe("RAG index lifecycle", () => {
  it("reuses unchanged indexes and rebuilds changed documents or models", async () => {
    const dataDirectory = await mkdtemp(path.join(os.tmpdir(), "rag-index-"));
    const previousDataDirectory = process.env.PGLITE_DATA_DIR;
    process.env.PGLITE_DATA_DIR = dataDirectory;

    try {
      const document = {
        sourcePath: "knowledge.txt",
        content: "Returns are accepted within thirty days.",
        contentHash: "hash-1",
      };
      let embedCount = 0;

      let database = await buildRagIndex(
        document,
        testEmbeddings("model-1", () => {
          embedCount += 1;
        }),
      );
      await database.close();
      assert.equal(embedCount, 1);

      database = await buildRagIndex(
        document,
        testEmbeddings("model-1", () => {
          embedCount += 1;
        }),
      );
      assert.equal(embedCount, 1);
      await database.close();

      database = await buildRagIndex(
        { ...document, contentHash: "hash-2" },
        testEmbeddings("model-1", () => {
          embedCount += 1;
        }),
      );
      assert.equal(embedCount, 2);
      await database.close();

      database = await buildRagIndex(
        { ...document, contentHash: "hash-2" },
        testEmbeddings("model-2", () => {
          embedCount += 1;
        }),
      );
      assert.equal(embedCount, 3);
      const indexedDocument = await getIndexedDocument(database);
      assert.deepEqual(indexedDocument, {
        sourcePath: "knowledge.txt",
        contentHash: "hash-2",
        embeddingModel: "model-2",
        chunkCount: 1,
      });
      await database.close();
    } finally {
      if (previousDataDirectory === undefined) {
        delete process.env.PGLITE_DATA_DIR;
      } else {
        process.env.PGLITE_DATA_DIR = previousDataDirectory;
      }
      await rm(dataDirectory, { recursive: true, force: true });
    }
  });

  it("keeps the previous index when rebuilding fails", async () => {
    const dataDirectory = await mkdtemp(path.join(os.tmpdir(), "rag-index-"));
    const previousDataDirectory = process.env.PGLITE_DATA_DIR;
    process.env.PGLITE_DATA_DIR = dataDirectory;

    try {
      const document = {
        sourcePath: "knowledge.txt",
        content: "Original policy.",
        contentHash: "original",
      };
      let database = await buildRagIndex(
        document,
        testEmbeddings("model-1", () => {}),
      );
      await database.close();

      await assert.rejects(
        buildRagIndex(
          { ...document, content: "Updated policy.", contentHash: "updated" },
          testEmbeddings("model-1", () => {}, true),
        ),
        /embedding failed/,
      );

      database = await openRagDatabase();
      const indexedDocument = await getIndexedDocument(database);
      assert.equal(indexedDocument?.contentHash, "original");
      await database.close();
    } finally {
      if (previousDataDirectory === undefined) {
        delete process.env.PGLITE_DATA_DIR;
      } else {
        process.env.PGLITE_DATA_DIR = previousDataDirectory;
      }
      await rm(dataDirectory, { recursive: true, force: true });
    }
  });
});
