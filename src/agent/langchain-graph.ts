import { END, START, StateGraph } from "@langchain/langgraph";
import { AgentState, type AgentStateType } from "./agent-state.js";
import { defaultPrompts } from "./prompts.js";
import type { Retriever } from "../rag/retriever.js";
import type { AgentPrompts, ChatModel } from "../types/index.js";

export function createLangChainGraph(
  model: ChatModel,
  retriever?: Retriever,
  prompts: AgentPrompts = defaultPrompts,
) {
  const graph = new StateGraph(AgentState)
    .addNode("validate", async (state: AgentStateType) => ({
      responseMode: state.inputMessage.trim() ? "general" : "empty",
    }))
    .addNode("retrieve", async (state: AgentStateType) => ({
      retrievedChunks: retriever
        ? await retriever.retrieve(state.inputMessage)
        : [],
    }))
    .addNode("route", async (state: AgentStateType) => ({
      responseMode: state.retrievedChunks.length > 0 ? "context" : "general",
    }))
    .addNode("generate", async (state: AgentStateType) => {
      if (state.responseMode === "empty") {
        return { responseText: "" };
      }

      const context =
        state.responseMode === "context"
          ? state.retrievedChunks.map((chunk) => chunk.content).join("\n\n")
          : undefined;
      const response = await model.invoke(
        `${prompts.system}\n\n${prompts.task(state.inputMessage, context)}`,
      );

      return { responseText: extractResponseText(response) };
    })
    .addEdge(START, "validate")
    .addConditionalEdges("validate", (state: AgentStateType) =>
      state.responseMode === "empty" ? "generate" : "retrieve",
    )
    .addEdge("retrieve", "route")
    .addEdge("route", "generate")
    .addEdge("generate", END);

  return graph.compile();
}

function extractResponseText(response: unknown): string {
  if (typeof response === "string") {
    return response.trim();
  }

  if (
    response &&
    typeof response === "object" &&
    "content" in response &&
    typeof response.content === "string"
  ) {
    return response.content.trim();
  }

  return "I’m sorry, I couldn’t generate a response.";
}
