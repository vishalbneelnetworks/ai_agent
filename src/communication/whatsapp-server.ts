import polka from "polka";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import {
  type WhatsAppHandler,
} from "./whatsapp.js";

export function startWhatsAppWebhookServer(
  port: number,
  handler: WhatsAppHandler,
): Server {
  const app = polka({
    onNoMatch: (_request, response) => response.writeHead(405).end(),
  });

  app
    .get("/", (request, response) =>
      respondToVerification(request, response, handler),
    )
    .post("/", (request, response) => {
      void receiveWebhook(request, response, handler);
    });

  app.listen(port);
  const server = app.server;
  if (!server) {
    throw new Error("WhatsApp webhook server failed to start.");
  }

  server.on("listening", () => {
    console.log(`WhatsApp webhook server listening on port ${port}`);
  });
  server.on("error", (error) => {
    console.error("WhatsApp webhook server error:", error);
  });

  return server;
}

function respondToVerification(
  request: IncomingMessage,
  response: ServerResponse,
  handler: WhatsAppHandler,
): void {
  const challenge = handler.verifyWebhook(request.url);
  if (challenge !== undefined) {
    response.writeHead(200, { "Content-Type": "text/plain" }).end(challenge);
    return;
  }

  response.writeHead(403).end();
}

async function receiveWebhook(
  request: IncomingMessage,
  response: ServerResponse,
  handler: WhatsAppHandler,
): Promise<void> {
  const body = await readRequestBody(request);
  const signature = request.headers["x-hub-signature-256"];

  if (!handler.isValidSignature(signature, body)) {
    response.writeHead(401).end();
    return;
  }

  response.writeHead(200).end("EVENT_RECEIVED");
  await handler.handleWebhook(body);
}

async function readRequestBody(request: IncomingMessage): Promise<string> {
  request.setEncoding("utf8");
  let body = "";

  for await (const chunk of request) {
    body += chunk;
  }

  return body;
}
