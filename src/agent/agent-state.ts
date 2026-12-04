import { Annotation } from "@langchain/langgraph";
import type { RetrievedChunk } from "../rag/retriever.js";

export const AgentState = Annotation.Root({
  inputMessage: Annotation<string>(),
  retrievedChunks: Annotation<RetrievedChunk[]>({
    reducer: (current: RetrievedChunk[], update: RetrievedChunk[]) =>
      update ?? current,
    default: () => [],
  }),
  responseMode: Annotation<"empty" | "context" | "general">({
    reducer: (
      current: "empty" | "context" | "general",
      update: "empty" | "context" | "general",
    ) => update ?? current,
    default: () => "empty",
  }),
  responseText: Annotation<string>({
    reducer: (current: string, update: string) => update ?? current,
    default: () => "",
  }),
});

export type AgentStateType = typeof AgentState.State;
