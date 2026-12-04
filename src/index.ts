import "dotenv/config";

import { createLangChainAgent } from "./agent/langchain-agent.js";
import { startWebSocketServer } from "./communication/websocket.js";
import { loadTextDocument } from "./rag/document-loader.js";
import { createHuggingFaceEmbeddings } from "./rag/embeddings.js";
import { buildRagIndex } from "./rag/indexer.js";

const port = Number(process.env.PORT ?? 8080);
const apiKey = process.env.GROQ_API_KEY;
const model = process.env.GROQ_MODEL;
const documentPath = process.env.RAG_DOCUMENT_PATH;

if (!apiKey) {
  throw new Error("GROQ_API_KEY is required to start the Groq agent.");
}

if (!model) {
  throw new Error("GROQ_MODEL is required to start the Groq agent.");
}

if (!documentPath) {
  throw new Error("RAG_DOCUMENT_PATH is required to load the RAG document.");
}

const document = await loadTextDocument(documentPath);
console.log("✅ Document loaded.");
const embeddings = createHuggingFaceEmbeddings();
console.log(`✅ Embedding model ready: ${embeddings.model}`);
const database = await buildRagIndex(document, embeddings);
console.log("✅ RAG index ready.");

try {
  const agent = createLangChainAgent(apiKey, model, database, embeddings);
  console.log(`✅ LangChain agent ready: ${model}`);

  startWebSocketServer(port, agent);
  console.log(`✅ WebSocket server started on port ${port}.`);
} catch (error) {
  await database.close();
  throw error;
}
