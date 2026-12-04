import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  DEFAULT_EMBEDDING_MODEL,
  DEFAULT_PGLITE_DATA_DIRECTORY,
  DEFAULT_WHATSAPP_GRAPH_API_VERSION,
  loadConfig,
} from "../../src/config/index.js";

const baseEnvironment = {
  GROQ_API_KEY: "groq-key",
  GROQ_MODEL: "groq-model",
  RAG_DOCUMENT_PATH: "./knowledge.txt",
};

describe("application configuration", () => {
  it("uses defaults and keeps WhatsApp optional", () => {
    const config = loadConfig(baseEnvironment);

    assert.deepEqual(config, {
      groq: {
        apiKey: "groq-key",
        model: "groq-model",
      },
      rag: {
        documentPath: "./knowledge.txt",
        dataDirectory: DEFAULT_PGLITE_DATA_DIRECTORY,
        embeddingModel: DEFAULT_EMBEDDING_MODEL,
      },
      whatsapp: undefined,
    });
  });

  it("loads and validates WhatsApp configuration when enabled", () => {
    const config = loadConfig({
      ...baseEnvironment,
      WHATSAPP_PORT: "8081",
      WHATSAPP_ACCESS_TOKEN: "access-token",
      WHATSAPP_APP_SECRET: "app-secret",
      WHATSAPP_PHONE_NUMBER_ID: "phone-number-id",
      WHATSAPP_VERIFY_TOKEN: "verify-token",
    });

    assert.deepEqual(config.whatsapp, {
      port: 8081,
      config: {
        accessToken: "access-token",
        appSecret: "app-secret",
        phoneNumberId: "phone-number-id",
        verifyToken: "verify-token",
        graphApiVersion: DEFAULT_WHATSAPP_GRAPH_API_VERSION,
      },
    });
  });

  it("rejects invalid configured ports", () => {
    assert.throws(
      () =>
        loadConfig({
          ...baseEnvironment,
          WHATSAPP_PORT: "not-a-port",
        }),
      /WHATSAPP_PORT must be an integer between 1 and 65535/,
    );
  });
});
