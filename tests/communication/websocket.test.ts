import assert from "node:assert/strict";
import { once } from "node:events";
import { describe, it } from "node:test";
import WebSocket from "ws";

import { startWebSocketServer } from "../../src/communication/websocket.js";
import type { Agent } from "../../src/agent/agent.js";

async function connect(
  port: number,
): Promise<{ client: WebSocket; firstMessage: string }> {
  const client = new WebSocket(`ws://127.0.0.1:${port}`);
  const firstMessagePromise = once(client, "message");
  await once(client, "open");
  const [message] = await firstMessagePromise;

  return {
    client,
    firstMessage: message.toString(),
  };
}

describe("WebSocket RAG messaging", () => {
  it("sends a generic greeting and forwards independent plain-text messages", async () => {
    const messages: string[] = [];
    const agent: Agent = {
      async sendInitialMessage() {
        return "Hello! How can I help?";
      },
      async replyToMessage(message) {
        messages.push(message);
        return `Grounded answer for: ${message}`;
      },
    };
    const server = startWebSocketServer(0, agent);

    try {
      await once(server, "listening");
      const port = (server.address() as { port: number }).port;
      const { client, firstMessage } = await connect(port);

      assert.equal(firstMessage, "Hello! How can I help?");

      client.send("What is the return policy?");
      const [firstReply] = await once(client, "message");
      client.send("What are the store hours?");
      const [secondReply] = await once(client, "message");

      assert.equal(firstReply.toString(), "Grounded answer for: What is the return policy?");
      assert.equal(secondReply.toString(), "Grounded answer for: What are the store hours?");
      assert.deepEqual(messages, [
        "What is the return policy?",
        "What are the store hours?",
      ]);

    } finally {
      for (const client of server.clients) {
        client.terminate();
      }
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("preserves the provider error reply", async () => {
    const agent: Agent = {
      async sendInitialMessage() {
        return "Hello!";
      },
      async replyToMessage() {
        throw new Error("provider failed");
      },
    };
    const server = startWebSocketServer(0, agent);

    try {
      await once(server, "listening");
      const port = (server.address() as { port: number }).port;
      const { client } = await connect(port);

      client.send("Question");
      const [reply] = await once(client, "message");

      assert.equal(
        reply.toString(),
        "Sorry, I’m unable to respond right now. Please try again.",
      );
    } finally {
      for (const client of server.clients) {
        client.terminate();
      }
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("returns the unavailable-in-document response for an unanswerable question", async () => {
    const agent: Agent = {
      async sendInitialMessage() {
        return "Hello!";
      },
      async replyToMessage() {
        return "I couldn’t find that information in the document.";
      },
    };
    const server = startWebSocketServer(0, agent);

    try {
      await once(server, "listening");
      const port = (server.address() as { port: number }).port;
      const { client } = await connect(port);

      client.send("What is the return policy?");
      const [reply] = await once(client, "message");

      assert.equal(
        reply.toString(),
        "I couldn’t find that information in the document.",
      );
    } finally {
      for (const client of server.clients) {
        client.terminate();
      }
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("uses the transport error reply for retrieval failures", async () => {
    const agent: Agent = {
      async sendInitialMessage() {
        return "Hello!";
      },
      async replyToMessage() {
        throw new Error("retrieval failed");
      },
    };
    const server = startWebSocketServer(0, agent);

    try {
      await once(server, "listening");
      const port = (server.address() as { port: number }).port;
      const { client } = await connect(port);

      client.send("What is the return policy?");
      const [reply] = await once(client, "message");

      assert.equal(
        reply.toString(),
        "Sorry, I’m unable to respond right now. Please try again.",
      );
    } finally {
      for (const client of server.clients) {
        client.terminate();
      }
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
