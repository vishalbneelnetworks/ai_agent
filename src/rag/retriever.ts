import {
  searchRelevantChunks,
  type VectorSearchResult,
} from "../db/rag-repository.js";
import type { PGlite } from "../db/pglite.js";
import type { EmbeddingProvider } from "../types/index.js";

export interface RetrievedChunk {
  content: string;
  sourcePath: string;
  chunkIndex: number;
  similarity: number;
  startOffset: number;
  endOffset: number;
}

export interface Retriever {
  retrieve(query: string): Promise<RetrievedChunk[]>;
}

export interface RetrieverOptions {
  topK?: number;
  relevanceThreshold?: number;
}

export const DEFAULT_RETRIEVAL_TOP_K = 5;
export const DEFAULT_RELEVANCE_THRESHOLD = 0.25;

export function createRetriever(
  database: PGlite,
  embeddings: EmbeddingProvider,
  options: RetrieverOptions = {},
): Retriever {
  const topK = options.topK ?? DEFAULT_RETRIEVAL_TOP_K;
  const relevanceThreshold =
    options.relevanceThreshold ?? DEFAULT_RELEVANCE_THRESHOLD;

  if (!Number.isInteger(topK) || topK <= 0) {
    throw new Error("Retriever top-k must be a positive integer.");
  }

  if (relevanceThreshold < -1 || relevanceThreshold > 1) {
    throw new Error("Retriever relevance threshold must be between -1 and 1.");
  }

  return {
    async retrieve(query: string): Promise<RetrievedChunk[]> {
      const embedding = await embeddings.embed(query);
      const results = await searchRelevantChunks(database, embedding, topK);

      return results
        .filter((result) => result.similarity >= relevanceThreshold)
        .map(toRetrievedChunk);
    },
  };
}

function toRetrievedChunk(result: VectorSearchResult): RetrievedChunk {
  return {
    content: result.content,
    sourcePath: result.sourcePath,
    chunkIndex: result.chunkIndex,
    similarity: result.similarity,
    startOffset: result.startOffset,
    endOffset: result.endOffset,
  };
}
