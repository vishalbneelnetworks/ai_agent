import type { PGlite } from "@electric-sql/pglite";
import { ChatGroq } from "@langchain/groq";
import type { Agent } from "./agent.type.js";
import { createLangChainGraph, type ChatModel } from "./langchain-graph.js";
import { emptyMessageReply, greetingPrompt, systemPrompt } from "./prompts.js";
import { createRetriever, type Retriever } from "../rag/retriever.js";
import type { EmbeddingProvider } from "../rag/embeddings.js";

export function createLangChainAgent(
  apiKey: string,
  model: string,
  database: PGlite,
  embeddings: EmbeddingProvider,
): Agent {
  const chatModel = new ChatGroq({
    apiKey,
    model,
  });
  const retriever = createRetriever(database, embeddings);

  return createLangChainAgentFromModel(chatModel, retriever);
}

export function createLangChainAgentFromModel(
  model: ChatModel,
  retriever?: Retriever,
): Agent {
  const graph = createLangChainGraph(model, retriever);

  return {
    async sendInitialMessage() {
      const response = await model.invoke(
        `${systemPrompt}\n\n${greetingPrompt}`,
      );
      return extractResponseText(response);
    },
    async replyToMessage(message) {
      if (!message.trim()) {
        return emptyMessageReply;
      }

      const state = await graph.invoke({ inputMessage: message });
      return state.responseText.trim();
    },
  };
}

function extractResponseText(response: unknown): string {
  if (
    response &&
    typeof response === "object" &&
    "content" in response &&
    typeof response.content === "string"
  ) {
    return response.content.trim();
  }

  if (typeof response === "string") {
    return response.trim();
  }

  return "I’m sorry, I couldn’t generate a response.";
}
