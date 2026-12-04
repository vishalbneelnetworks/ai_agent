import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { chunkDocument } from "../../src/rag/chunker.js";

const document = {
  sourcePath: "knowledge.txt",
  content: "alpha beta gamma delta epsilon",
  contentHash: "hash",
};

describe("chunkDocument", () => {
  it("creates deterministic chunks with source offsets", () => {
    const chunks = chunkDocument(document, 12, 2);

    assert.deepEqual(chunks, [
      {
        id: "hash:0",
        index: 0,
        content: "alpha beta ",
        startOffset: 0,
        endOffset: 11,
      },
      {
        id: "hash:1",
        index: 1,
        content: "a gamma ",
        startOffset: 9,
        endOffset: 17,
      },
      {
        id: "hash:2",
        index: 2,
        content: "a delta ",
        startOffset: 15,
        endOffset: 23,
      },
      {
        id: "hash:3",
        index: 3,
        content: "a epsilon",
        startOffset: 21,
        endOffset: 30,
      },
    ]);
  });

  it("rejects invalid chunk settings", () => {
    assert.throws(() => chunkDocument(document, 0), /positive integer/);
    assert.throws(() => chunkDocument(document, 10, 10), /less than/);
  });
});
