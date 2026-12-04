import { createLangChainAgent } from "./agent/langchain-agent.js";
import { createWhatsAppHandler } from "./communication/whatsapp.js";
import { startWhatsAppWebhookServer } from "./communication/whatsapp-server.js";
import { loadConfig } from "./config/index.js";
import { loadTextDocument } from "./rag/document-loader.js";
import { createHuggingFaceEmbeddings } from "./rag/embedding-provider.js";
import { buildRagIndex } from "./rag/indexer.js";

// Load configuration
const config = loadConfig();

// Load document
const document = await loadTextDocument(config.rag.documentPath);
console.log("✅ Document loaded.");

// Create embeddings
const embeddings = createHuggingFaceEmbeddings(config.rag.embeddingModel);
console.log(`✅ Embedding model ready: ${embeddings.model}`);

// Build RAG index
const database = await buildRagIndex(
  document,
  embeddings,
  config.rag.dataDirectory,
);
console.log("✅ RAG index ready.");

try {
  // Create LangChain agent
  const agent = createLangChainAgent(
    config.groq.apiKey,
    config.groq.model,
    database,
    embeddings,
  );
  console.log(`✅ LangChain agent ready: ${config.groq.model}`);

  // Start WhatsApp webhook server
  if (config.whatsapp) {
    const whatsappHandler = createWhatsAppHandler(
      agent,
      config.whatsapp.config,
    );

    startWhatsAppWebhookServer(config.whatsapp.port, whatsappHandler);
  }
} catch (error) {
  await database.close();
  throw error;
}
