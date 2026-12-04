import { createHmac, timingSafeEqual } from "node:crypto";
import { DEFAULT_WHATSAPP_GRAPH_API_VERSION } from "../config/index.js";
import type { Agent, WhatsAppConfig } from "../types/index.js";

const providerErrorReply =
  "Sorry, I’m unable to respond right now. Please try again.";
const unsupportedMessageReply =
  "Please send your question as a text message.";

export class WhatsAppHandler {
  private readonly processedMessageIds = new Set<string>();

  constructor(
    private readonly agent: Agent,
    private readonly config: WhatsAppConfig,
  ) {}

  verifyWebhook(requestUrl: string | undefined): string | undefined {
    const requestUrlObject = new URL(requestUrl ?? "/", "http://localhost");
    const mode = requestUrlObject.searchParams.get("hub.mode");
    const token = requestUrlObject.searchParams.get("hub.verify_token");
    const challenge = requestUrlObject.searchParams.get("hub.challenge");

    return mode === "subscribe" &&
      token === this.config.verifyToken &&
      challenge
      ? challenge
      : undefined;
  }

  isValidSignature(
    signature: string | string[] | undefined,
    body: string,
  ): boolean {
    if (typeof signature !== "string" || !signature.startsWith("sha256=")) {
      return false;
    }

    const expected = createHmac("sha256", this.config.appSecret)
      .update(body)
      .digest("hex");
    const received = signature.slice("sha256=".length);
    const expectedBuffer = Buffer.from(expected, "hex");
    const receivedBuffer = Buffer.from(received, "hex");

    return (
      expectedBuffer.length === receivedBuffer.length &&
      timingSafeEqual(expectedBuffer, receivedBuffer)
    );
  }

  async handleWebhook(body: string): Promise<void> {
    try {
      const event: unknown = JSON.parse(body);
      for (const message of extractMessages(event)) {
        if (this.processedMessageIds.has(message.id)) {
          continue;
        }

        this.processedMessageIds.add(message.id);
        try {
          await this.processMessage(message);
        } catch (error: unknown) {
          console.error("WhatsApp message processing error:", error);
        }
      }
    } catch (error: unknown) {
      console.error("WhatsApp webhook processing error:", error);
    }
  }

  private async processMessage(message: WhatsAppTextMessage): Promise<void> {
    const response = message.type === "text"
      ? await this.getAgentReply(message.text?.body ?? "")
      : unsupportedMessageReply;

    await this.sendWhatsAppMessage(message.from, response);
  }

  private async getAgentReply(message: string): Promise<string> {
    try {
      return await this.agent.replyToMessage(message);
    } catch (error: unknown) {
      console.error("WhatsApp agent reply error:", error);
      return providerErrorReply;
    }
  }

  private async sendWhatsAppMessage(
    recipient: string,
    text: string,
  ): Promise<void> {
    const apiVersion =
      this.config.graphApiVersion ?? DEFAULT_WHATSAPP_GRAPH_API_VERSION;
    const endpoint =
      `https://graph.facebook.com/${apiVersion}/${this.config.phoneNumberId}/messages`;
    const result = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.config.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: recipient,
        type: "text",
        text: { body: text },
      }),
    });

    if (!result.ok) {
      throw new Error(`WhatsApp API returned HTTP ${result.status}.`);
    }
  }
}

export function createWhatsAppHandler(
  agent: Agent,
  config: WhatsAppConfig,
): WhatsAppHandler {
  return new WhatsAppHandler(agent, config);
}

function extractMessages(event: unknown): WhatsAppTextMessage[] {
  if (!isRecord(event) || !Array.isArray(event.entry)) {
    return [];
  }

  return event.entry.flatMap((entry) => {
    if (!isRecord(entry) || !Array.isArray(entry.changes)) {
      return [];
    }

    return entry.changes.flatMap((change) => {
      if (
        !isRecord(change) ||
        !isRecord(change.value) ||
        !Array.isArray(change.value.messages)
      ) {
        return [];
      }

      return change.value.messages.filter(isWhatsAppTextMessage);
    });
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isWhatsAppTextMessage(
  value: unknown,
): value is WhatsAppTextMessage {
  if (
    !isRecord(value) ||
    typeof value.from !== "string" ||
    typeof value.id !== "string" ||
    typeof value.type !== "string"
  ) {
    return false;
  }

  return (
    value.type !== "text" ||
    (isRecord(value.text) && typeof value.text.body === "string")
  );
}

interface WhatsAppTextMessage {
  from: string;
  id: string;
  type: string;
  text?: {
    body: string;
  };
}
