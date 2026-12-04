import { WebSocketServer } from "ws";
import type { Agent } from "../agent/agent.type.js";

const providerErrorReply =
  "Sorry, I’m unable to respond right now. Please try again.";

export function startWebSocketServer(
  port: number,
  agent: Agent,
): WebSocketServer {
  const server = new WebSocketServer({ port });

  server.on("listening", () => {
    console.log(`WebSocket server listening on ws://localhost:${port}`);
  });

  server.on("connection", async (socket) => {
    try {
      const response = await agent.sendInitialMessage();
      socket.send(response);
    } catch (error: unknown) {
      console.error("Agent greeting error:", error);
      socket.send(providerErrorReply);
    }

    socket.on("message", async (data) => {
      try {
        const response = await agent.replyToMessage(data.toString());
        socket.send(response);
      } catch (error: unknown) {
        console.error("Agent reply error:", error);
        socket.send(providerErrorReply);
      }
    });
  });

  server.on("error", (error) => {
    console.error("WebSocket server error:", error);
  });

  return server;
}
