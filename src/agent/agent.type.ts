export interface Agent {
  sendInitialMessage(): Promise<string>;
  replyToMessage(message: string): Promise<string>;
}
