import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { once } from "node:events";
import { request, type Server } from "node:http";
import { afterEach, describe, it } from "node:test";

import type { Agent, WhatsAppConfig } from "../../src/types/index.js";
import {
  createWhatsAppHandler,
} from "../../src/communication/whatsapp.js";
import { startWhatsAppWebhookServer } from "../../src/communication/whatsapp-server.js";

const config: WhatsAppConfig = {
  accessToken: "access-token",
  appSecret: "app-secret",
  phoneNumberId: "phone-number-id",
  verifyToken: "verify-token",
  graphApiVersion: "v23.0",
};

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("WhatsApp webhook", () => {
  it("verifies Meta webhook subscriptions", async () => {
    const server = startServer(createAgent());

    try {
      const port = await getPort(server);
      const result = await sendRequest(
        port,
        "GET",
        "/?hub.mode=subscribe&hub.verify_token=verify-token&hub.challenge=12345",
      );

      assert.equal(result.statusCode, 200);
      assert.equal(result.body, "12345");
    } finally {
      await closeServer(server);
    }
  });

  it("rejects invalid signatures without invoking the agent", async () => {
    let receivedMessage = false;
    const agent = createAgent(async () => {
      receivedMessage = true;
      return "reply";
    });
    const server = startServer(agent);

    try {
      const port = await getPort(server);
      const result = await sendRequest(
        port,
        "POST",
        "/",
        JSON.stringify(textEvent("invalid-signature")),
        "sha256=invalid",
      );

      assert.equal(result.statusCode, 401);
      assert.equal(receivedMessage, false);
    } finally {
      await closeServer(server);
    }
  });

  it("forwards text messages and sends the agent response", async () => {
    const receivedMessages: string[] = [];
    const agent = createAgent(async (message) => {
      receivedMessages.push(message);
      return "Grounded answer";
    });
    const sentRequests: Request[] = [];
    globalThis.fetch = async (input, init) => {
      sentRequests.push({
        input: input.toString(),
        init,
      });
      return new Response(null, { status: 200 });
    };
    const server = startServer(agent);
    const body = JSON.stringify(textEvent("message-1", "What are your hours?"));

    try {
      const port = await getPort(server);
      const result = await sendRequest(
        port,
        "POST",
        "/",
        body,
        sign(body),
      );

      assert.equal(result.statusCode, 200);
      await waitFor(() => sentRequests.length === 1);
      assert.deepEqual(receivedMessages, ["What are your hours?"]);
      assert.equal(
        sentRequests[0]?.input,
        "https://graph.facebook.com/v23.0/phone-number-id/messages",
      );
      assert.deepEqual(
        JSON.parse(String(sentRequests[0]?.init?.body)),
        {
          messaging_product: "whatsapp",
          to: "15551234567",
          type: "text",
          text: { body: "Grounded answer" },
        },
      );
    } finally {
      await closeServer(server);
    }
  });

  it("ignores duplicate message IDs", async () => {
    let calls = 0;
    const agent = createAgent(async () => {
      calls += 1;
      return "reply";
    });
    globalThis.fetch = async () => new Response(null, { status: 200 });
    const server = startServer(agent);
    const body = JSON.stringify(textEvent("duplicate-message"));

    try {
      const port = await getPort(server);
      await sendRequest(port, "POST", "/", body, sign(body));
      await sendRequest(port, "POST", "/", body, sign(body));
      await waitFor(() => calls === 1);

      assert.equal(calls, 1);
    } finally {
      await closeServer(server);
    }
  });

  it("sends a fallback when the agent fails", async () => {
    const sentBodies: string[] = [];
    const agent = createAgent(async () => {
      throw new Error("agent failed");
    });
    globalThis.fetch = async (_input, init) => {
      sentBodies.push(String(init?.body));
      return new Response(null, { status: 200 });
    };
    const server = startServer(agent);
    const body = JSON.stringify(textEvent("message-2"));

    try {
      const port = await getPort(server);
      await sendRequest(port, "POST", "/", body, sign(body));
      await waitFor(() => sentBodies.length === 1);

      assert.equal(
        JSON.parse(sentBodies[0] ?? "").text.body,
        "Sorry, I’m unable to respond right now. Please try again.",
      );
    } finally {
      await closeServer(server);
    }
  });

  it("asks users to send unsupported message types as text", async () => {
    const sentBodies: string[] = [];
    globalThis.fetch = async (_input, init) => {
      sentBodies.push(String(init?.body));
      return new Response(null, { status: 200 });
    };
    const server = startServer(createAgent());
    const body = JSON.stringify(textEvent("image-message", "", "image"));

    try {
      const port = await getPort(server);
      await sendRequest(port, "POST", "/", body, sign(body));
      await waitFor(() => sentBodies.length === 1);

      assert.equal(
        JSON.parse(sentBodies[0] ?? "").text.body,
        "Please send your question as a text message.",
      );
    } finally {
      await closeServer(server);
    }
  });
});

function createAgent(
  replyToMessage: (message: string) => Promise<string> = async () => "reply",
): Agent {
  return {
    async sendInitialMessage() {
      return "Hello";
    },
    replyToMessage,
  };
}

function startServer(agent: Agent): Server {
  return startWhatsAppWebhookServer(
    0,
    createWhatsAppHandler(agent, config),
  );
}

function textEvent(
  id: string,
  body = "Hello",
  type = "text",
): object {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            value: {
              messages: [
                {
                  from: "15551234567",
                  id,
                  type,
                  ...(type === "text" ? { text: { body } } : {}),
                },
              ],
            },
          },
        ],
      },
    ],
  };
}

function sign(body: string): string {
  return `sha256=${createHmac("sha256", config.appSecret)
    .update(body)
    .digest("hex")}`;
}

async function getPort(server: Server): Promise<number> {
  if (!server.listening) {
    await once(server, "listening");
  }
  return (server.address() as { port: number }).port;
}

async function closeServer(server: Server): Promise<void> {
  if (server.listening) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

async function sendRequest(
  port: number,
  method: "GET" | "POST",
  path: string,
  body?: string,
  signature?: string,
): Promise<{ statusCode: number | undefined; body: string }> {
  return new Promise((resolve, reject) => {
    const requestBody = body ?? "";
    const clientRequest = request(
      {
        host: "127.0.0.1",
        port,
        method,
        path,
        headers: {
          ...(body ? { "Content-Type": "application/json" } : {}),
          ...(signature ? { "X-Hub-Signature-256": signature } : {}),
        },
      },
      (response) => {
        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer) => chunks.push(chunk));
        response.on("end", () =>
          resolve({
            statusCode: response.statusCode,
            body: Buffer.concat(chunks).toString("utf8"),
          }),
        );
      },
    );
    clientRequest.on("error", reject);
    if (body) {
      clientRequest.write(requestBody);
    }
    clientRequest.end();
  });
}

async function waitFor(condition: () => boolean): Promise<void> {
  const deadline = Date.now() + 1_000;
  while (!condition() && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  assert.equal(condition(), true);
}

interface Request {
  input: string;
  init?: RequestInit;
}
