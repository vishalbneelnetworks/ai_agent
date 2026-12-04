import { pipeline } from "@huggingface/transformers";

export const DEFAULT_EMBEDDING_MODEL =
  "onnx-community/all-MiniLM-L6-v2-ONNX";
export const EMBEDDING_DIMENSIONS = 384;

export interface EmbeddingProvider {
  embed(text: string): Promise<number[]>;
  model: string;
}

export function createHuggingFaceEmbeddings(): EmbeddingProvider {
  const model = process.env.HF_EMBEDDING_MODEL ?? DEFAULT_EMBEDDING_MODEL;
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
