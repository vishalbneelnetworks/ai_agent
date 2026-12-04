import type { LoadedDocument } from "./document-loader.js";

export interface DocumentChunk {
  id: string;
  index: number;
  content: string;
  startOffset: number;
  endOffset: number;
}

const DEFAULT_CHUNK_SIZE = 500;
const DEFAULT_CHUNK_OVERLAP = 50;

export function chunkDocument(
  document: LoadedDocument,
  chunkSize = DEFAULT_CHUNK_SIZE,
  chunkOverlap = DEFAULT_CHUNK_OVERLAP,
): DocumentChunk[] {
  if (!Number.isInteger(chunkSize) || chunkSize <= 0) {
    throw new Error("Chunk size must be a positive integer.");
  }

  if (
    !Number.isInteger(chunkOverlap) ||
    chunkOverlap < 0 ||
    chunkOverlap >= chunkSize
  ) {
    throw new Error("Chunk overlap must be less than the chunk size.");
  }

  const chunks: DocumentChunk[] = [];
  let startOffset = 0;
  let index = 0;

  while (startOffset < document.content.length) {
    const proposedEnd = Math.min(
      startOffset + chunkSize,
      document.content.length,
    );
    const endOffset =
      proposedEnd === document.content.length
        ? proposedEnd
        : findChunkBoundary(document.content, startOffset, proposedEnd);
    const content = document.content.slice(startOffset, endOffset);

    if (content.length > 0) {
      chunks.push({
        id: `${document.contentHash}:${index}`,
        index,
        content,
        startOffset,
        endOffset,
      });
      index += 1;
    }

    if (endOffset === document.content.length) {
      break;
    }

    const nextStart = Math.max(endOffset - chunkOverlap, startOffset + 1);
    startOffset = nextStart;
  }

  return chunks;
}

function findChunkBoundary(
  content: string,
  startOffset: number,
  proposedEnd: number,
): number {
  let boundary = proposedEnd;
  while (boundary > startOffset && !/\s/.test(content[boundary - 1] ?? "")) {
    boundary -= 1;
  }

  return boundary > startOffset ? boundary : proposedEnd;
}
