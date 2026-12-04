import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import { loadTextDocument } from "../../src/rag/document-loader.js";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true }),
    ),
  );
});

async function createDocument(
  filename: string,
  content: string,
): Promise<string> {
  const directory = await mkdtemp(path.join(os.tmpdir(), "rag-document-"));
  temporaryDirectories.push(directory);
  const documentPath = path.join(directory, filename);
  await writeFile(documentPath, content, "utf8");
  return documentPath;
}

describe("loadTextDocument", () => {
  it("loads a non-empty text document and returns a stable hash", async () => {
    const documentPath = await createDocument("knowledge.txt", "Store policy");

    const document = await loadTextDocument(documentPath);

    assert.equal(document.sourcePath, documentPath);
    assert.equal(document.content, "Store policy");
    assert.match(document.contentHash, /^[a-f0-9]{64}$/);
    assert.equal(
      document.contentHash,
      (await loadTextDocument(documentPath)).contentHash,
    );
  });

  it("rejects unsupported file types", async () => {
    const documentPath = await createDocument("knowledge.md", "Store policy");

    await assert.rejects(
      loadTextDocument(documentPath),
      /RAG document must be a \.txt file/,
    );
  });

  it("rejects empty documents", async () => {
    const documentPath = await createDocument("knowledge.txt", " \n\t");

    await assert.rejects(
      loadTextDocument(documentPath),
      /RAG document is empty/,
    );
  });

  it("reports unreadable or missing documents", async () => {
    await assert.rejects(
      loadTextDocument(path.join(os.tmpdir(), "missing-rag-document.txt")),
      /Unable to read RAG document/,
    );
  });
});
