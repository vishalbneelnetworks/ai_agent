import { pipeline } from "@huggingface/transformers";
import { DEFAULT_EMBEDDING_MODEL } from "../config/index.js";
import type { EmbeddingProvider } from "../types/index.js";

export { DEFAULT_EMBEDDING_MODEL } from "../config/index.js";

export const EMBEDDING_DIMENSIONS = 384;

export function createHuggingFaceEmbeddings(
  model = DEFAULT_EMBEDDING_MODEL,
): EmbeddingProvider {
  const extractorPromise = pipeline("feature-extraction", model);

  return {
    model,
    async embed(text: string): Promise<number[]> {
      const extractor = await extractorPromise;
      const output = await extractor(text, {
        pooling: "mean",
        normalize: true,
      });
      const embedding = Array.from(output.data, Number);

      if (embedding.length !== EMBEDDING_DIMENSIONS) {
        throw new Error(
          `Expected a Hugging Face embedding with ${EMBEDDING_DIMENSIONS} dimensions, received ${embedding.length}.`,
        );
      }

      return embedding;
    },
  };
}
