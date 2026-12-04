import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

export interface LoadedDocument {
  sourcePath: string;
  content: string;
  contentHash: string;
}

export async function loadTextDocument(
  sourcePath: string,
): Promise<LoadedDocument> {
  if (path.extname(sourcePath).toLowerCase() !== ".txt") {
    throw new Error(`RAG document must be a .txt file: ${sourcePath}`);
  }

  let content: string;
  try {
    content = await readFile(sourcePath, "utf8");
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Unable to read RAG document "${sourcePath}": ${reason}`);
  }

  if (!content.trim()) {
    throw new Error(`RAG document is empty: ${sourcePath}`);
  }

  return {
    sourcePath,
    content,
    contentHash: createHash("sha256").update(content, "utf8").digest("hex"),
  };
}
