import type { PGlite } from "@electric-sql/pglite";
import { ChatGroq } from "@langchain/groq";
import type { Agent, AgentPrompts, ChatModel } from "../types/index.js";
import { createLangChainGraph } from "./langchain-graph.js";
import {
  defaultPrompts,
} from "./prompts.js";
import { createRetriever, type Retriever } from "../rag/retriever.js";
import type { EmbeddingProvider } from "../types/index.js";

export function createLangChainAgent(
  apiKey: string,
  model: string,
  database: PGlite,
  embeddings: EmbeddingProvider,
  prompts: AgentPrompts = defaultPrompts,
): Agent {
  const chatModel = new ChatGroq({
    apiKey,
    model,
  });
  const retriever = createRetriever(database, embeddings);

  return createLangChainAgentFromModel(chatModel, retriever, prompts);
}

export function createLangChainAgentFromModel(
  model: ChatModel,
  retriever?: Retriever,
  prompts: AgentPrompts = defaultPrompts,
): Agent {
  const graph = createLangChainGraph(model, retriever, prompts);

  return {
    async sendInitialMessage() {
      const response = await model.invoke(
        `${prompts.system}\n\n${prompts.greeting}`,
      );
      return extractResponseText(response);
    },
    async replyToMessage(message) {
      if (!message.trim()) {
        return prompts.emptyMessageReply;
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
