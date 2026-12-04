import "dotenv/config";

import type { AppConfig, WhatsAppConfig } from "../types/index.js";

export const DEFAULT_EMBEDDING_MODEL =
  "onnx-community/all-MiniLM-L6-v2-ONNX";
export const DEFAULT_PGLITE_DATA_DIRECTORY = "./data/rag";
export const DEFAULT_WHATSAPP_GRAPH_API_VERSION = "v23.0";

export function loadConfig(
  environment: NodeJS.ProcessEnv = process.env,
): AppConfig {
  const apiKey = requireValue(environment, "GROQ_API_KEY");
  const model = requireValue(environment, "GROQ_MODEL");
  const documentPath = requireValue(environment, "RAG_DOCUMENT_PATH");

  const whatsappPort = environment.WHATSAPP_PORT;
  const whatsapp = whatsappPort
    ? {
        port: parsePort(whatsappPort, "WHATSAPP_PORT"),
        config: loadWhatsAppConfig(environment),
      }
    : undefined;

  return {
    groq: { apiKey, model },
    rag: {
      documentPath,
      dataDirectory:
        environment.PGLITE_DATA_DIR ?? DEFAULT_PGLITE_DATA_DIRECTORY,
      embeddingModel:
        environment.HF_EMBEDDING_MODEL ?? DEFAULT_EMBEDDING_MODEL,
    },
    whatsapp,
  };
}

function loadWhatsAppConfig(
  environment: NodeJS.ProcessEnv,
): WhatsAppConfig {
  return {
    accessToken: requireValue(environment, "WHATSAPP_ACCESS_TOKEN"),
    appSecret: requireValue(environment, "WHATSAPP_APP_SECRET"),
    phoneNumberId: requireValue(environment, "WHATSAPP_PHONE_NUMBER_ID"),
    verifyToken: requireValue(environment, "WHATSAPP_VERIFY_TOKEN"),
    graphApiVersion:
      environment.WHATSAPP_GRAPH_API_VERSION ??
      DEFAULT_WHATSAPP_GRAPH_API_VERSION,
  };
}

function requireValue(
  environment: NodeJS.ProcessEnv,
  name: string,
): string {
  const value = environment[name];
  if (!value) {
    throw new Error(`${name} is required to start the application.`);
  }

  return value;
}

function parsePort(value: string, name: string): number {
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} must be an integer between 1 and 65535.`);
  }

  return port;
}
