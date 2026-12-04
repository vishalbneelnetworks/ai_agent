export interface Agent {
  sendInitialMessage(): Promise<string>;
  replyToMessage(message: string): Promise<string>;
}

export interface AgentPrompts {
  system: string;
  greeting: string;
  emptyMessageReply: string;
  task: (message: string, context?: string) => string;
}

export interface ChatModel {
  invoke(input: string): Promise<unknown>;
}
