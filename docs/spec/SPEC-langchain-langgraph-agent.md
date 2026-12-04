# Technical Specification: LangChain and LangGraph Agent

## Context

The application composes its services in `src/index.ts` and exposes the `Agent` interface from `src/agent/agent.ts`. The LangChain agent uses the `Retriever` from `src/rag/retriever.ts`, which uses the PGlite/pgvector repository in `src/db/rag-repository.ts`. `src/communication/websocket.ts` sends the initial greeting and one complete text response for each incoming message.

The existing single-document indexer and database remain unchanged. TypeScript ES modules, environment-based configuration, and `src/index.ts` as the composition root remain project conventions.

## Design

Use LangChain/LangGraph as the sole implementation of the existing `Agent` contract composed by `src/index.ts`. Keep transport, persistence, indexing, embeddings, and retrieval adapters independent from the graph.

Add these modules:

- `src/agent/langchain-agent.ts`: public factory `createLangChainAgent(apiKey: string, model: string, database: PGlite, embeddings: EmbeddingProvider): Agent`; creates the Groq chat model and its internal retriever, then exposes greeting and message handling.
- `src/agent/langchain-graph.ts`: new graph builder that creates a fresh graph invocation for each message.
- `src/agent/agent-state.ts`: new graph state type containing the input message, retrieved chunks, response mode, and response text.
- `src/agent/prompts.ts`: shared system and task prompts that handle context-based answers, general answers, and greeting behavior.

Use LangChain's Groq chat-model integration and LangGraph's state graph. The existing `Retriever` remains the retrieval boundary; it is not replaced with a LangChain vector store. The graph should have explicit validation, retrieval, routing, and response-generation responsibilities. A new invocation must receive no prior graph state.

The `Agent` interface and `src/communication/websocket.ts` contract remain stable while the LangChain/LangGraph agent is the sole provider implementation.

Required package dependencies are `@langchain/groq` and `@langchain/langgraph`. Versions should be mutually compatible with the project's TypeScript and Node runtime.

## Data

None. No tables, columns, indexes, migrations, or persistence changes are required.

## Interfaces

### Agent interface

Use the `Agent` interface from `src/agent/agent.ts`:

- `sendInitialMessage(): Promise<string>`
- `replyToMessage(message: string): Promise<string>`

No new HTTP routes or WebSocket event types are introduced.

### WebSocket

`src/communication/websocket.ts` remains unchanged:

- Server to client: one plain-text greeting after connection.
- Client to server: an existing plain-text message.
- Server to client: one complete plain-text response for each message.
- Errors: the existing generic retry response, with server-side logging.

No authentication or payload changes are introduced.

## Logic

### Greeting

`sendInitialMessage()` invokes the configured chat model with the existing greeting intent and returns trimmed text. Provider failure propagates to `src/communication/websocket.ts`, which handles the client-facing error.

### Message processing

1. `replyToMessage()` checks the input after trimming.
2. Empty input returns the existing dedicated empty-input response without invoking retrieval or the provider.
3. A non-empty input starts a fresh graph state.
4. If a retriever is configured, retrieve up to its configured result limit using the existing `Retriever` interface. If no retriever is configured, continue directly to general-answer routing.
5. If relevant chunks are returned, provide the chunk content as context. The shared prompt must prohibit unsupported document claims when context is present.
6. If no sufficiently relevant chunks are returned, route to general generation. The response must clearly indicate that it is a general answer and is not based on the configured document.
7. Return the generated, trimmed text.

Retrieval or provider exceptions are not converted inside the agent. They propagate to the existing WebSocket error handling. Graph state is request-local, so concurrent requests do not share messages, chunks, or responses.

### Validation and idempotency

Whitespace-only input is invalid for generation and is handled before retrieval. Each message invocation is independent; repeating a message may call the provider again and does not mutate application state. Existing retriever validation for top-k, threshold, and embedding dimensions remains authoritative.

## Requirement Map

| Requirement | Implementation |
|---|---|
| R1 Stateless behavior | Fresh graph state in `src/agent/langchain-graph.ts`; no conversation history |
| R2 Context-based answers | Existing `Retriever` plus context-aware prompt |
| R3 Use relevant chunks | Retrieval result passed to the shared task prompt |
| R4 General fallback | Empty retrieval route plus general-answer prompt |
| R5 Empty input | Early check in `src/agent/langchain-agent.ts` |
| R6 Greeting | `sendInitialMessage()` in `src/agent/langchain-agent.ts` |
| R7 Plain-text WebSocket contract | Existing `src/communication/websocket.ts` |
| R8 Failure handling | Exceptions propagate to existing WebSocket catch blocks |
| R9 Existing persistence and RAG | `src/db/*` and `src/rag/*` remain unchanged |
| R10 Replaceable boundaries | Separate model factory, prompts, graph builder, and `Retriever` adapter |

## Testing

### Unit tests

Add `src/agent/langchain-agent.test.ts` with a fake chat model or injectable model boundary to verify:

- greeting behavior;
- whitespace-only input without retrieval or model calls;
- context-based responses contain retrieved context;
- no-match responses use general-answer routing and identify the answer as general;
- retrieval failures propagate;
- provider failures propagate;
- each call is independent and does not include previous input.

Add graph-focused tests for route selection and fresh state in `src/agent/langchain-graph.test.ts` or the agent test file.

### Regression tests

Run the existing RAG, database, chunking, indexer, and WebSocket tests without changing their behavioral expectations. Confirm `src/index.ts` composes the new agent and still starts the existing WebSocket server.

### Type and build checks

Run `npx tsc --noEmit` and the project's available test command after dependency installation. Check linter diagnostics for all changed files.

## Decisions

- Preserve the existing `Agent` interface; rejected changing the WebSocket-facing contract.
- Keep the existing `Retriever`; rejected replacing PGlite/pgvector with a LangChain vector store.
- Use a fresh graph invocation per message; rejected conversation memory.
- Keep WebSocket transport unchanged; rejected structured events and streaming.
- Keep one configured document and existing schema; rejected multi-document changes.
- Keep provider and retrieval exceptions propagating to the existing transport handler; rejected new client-facing error categories.

## Risks and Open Questions

Risks:

- LangChain package APIs and peer dependency versions may require compatible version pinning.
- Groq model output may not consistently identify general answers without prompt and test enforcement.
- A fake-model injection boundary may need to be added to make graph tests deterministic.

Open questions: none. These risks do not block the technical design.
