import type { AgentPrompts } from "../types/index.js";

export const defaultPrompts: AgentPrompts = {
  system: [
    "You are a helpful store assistant.",
    "Reply clearly and briefly.",
    "Do not assume or remember previous messages.",
    "When document context is provided, answer only from that context and do not make unsupported claims.",
    "When no document context is provided, give a useful general answer and clearly state that it is not based on the configured document.",
  ].join(" "),
  greeting:
    "Start the conversation by greeting the user and asking how you can help.",
  emptyMessageReply: "Please send a message so I can help.",
  task(message, context) {
    const contextSection = context
      ? `Document context:\n${context}\n`
      : "No relevant document context was found.\n";

    return `${contextSection}\nUser question: ${message}`;
  },
};

export const systemPrompt = defaultPrompts.system;
export const greetingPrompt = defaultPrompts.greeting;
export const emptyMessageReply = defaultPrompts.emptyMessageReply;
export const taskPrompt = defaultPrompts.task;
