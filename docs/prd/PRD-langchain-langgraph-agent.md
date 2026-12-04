# LangChain and LangGraph Agent

## Problem

The application currently uses a direct Groq chat-completion call alongside an existing PGlite/pgvector RAG implementation. It needs to adopt LangChain and LangGraph while preserving the working database, retrieval, and WebSocket capabilities.

## Goal

Provide a stateless store assistant that uses LangChain and LangGraph to support both document-grounded answers and general answers. The migration must preserve the existing plain-text WebSocket contract and single-document knowledge-base behavior.

## User Stories

- As a store customer, I want to ask questions about the configured document, so that I receive answers grounded in the available information.
- As a store customer, I want to ask general questions, so that I can still receive useful answers when the document does not contain relevant information.
- As an operator, I want existing RAG, database, and WebSocket behavior preserved, so that the migration does not disrupt the running application.

## Requirements

1. The assistant must remain stateless. Messages must not use prior conversation turns or persist conversational memory.
2. The assistant must support document-grounded answers using the existing single configured document and retrieval behavior.
3. When relevant document chunks are found, the response must use the document context.
4. When no sufficiently relevant chunks are found, the assistant must provide a general answer and clearly distinguish it from document-grounded information.
5. Empty input must return the existing dedicated empty-input response.
6. A WebSocket connection must continue to receive an initial greeting.
7. WebSocket clients must continue receiving one complete plain-text response per request.
8. Provider and retrieval failures must be logged internally and return the existing generic retry response to the client.
9. The existing PGlite/pgvector database and RAG index must remain in use.
10. The agent behavior must have clear replaceable boundaries so future model, retrieval, and workflow changes do not require changing the WebSocket or persistence behavior.

## Boundaries

The agent owns response routing between grounded document answers and general answers, along with greeting, empty-input, and failure behavior. It connects to the existing retriever, Groq provider configuration, PGlite/pgvector-backed knowledge base, and WebSocket transport. It will not change the database or WebSocket protocol.

## Out of Scope

- Conversation memory within or across WebSocket connections
- Persistent user or session memory
- Multiple documents or document selection
- Streaming responses
- Structured WebSocket events or JSON response payloads
- Tools, external actions, or autonomous agent integrations

## Success Criteria

- Automated tests prove the greeting and empty-input behavior (R5–R6).
- Automated tests prove that relevant retrieval produces a grounded answer (R2–R3).
- Automated tests prove that insufficient retrieval produces a clearly identified general answer (R4).
- Automated tests prove provider and retrieval failures return the generic retry response (R8).
- Automated tests prove the response remains plain text and compatible with the existing request/response behavior (R7).

## Decisions

- Use LangChain and LangGraph for the agent migration; rejected continuing with only direct provider calls.
- Keep the assistant stateless; rejected session and persistent memory.
- Support grounded and general answers; rejected document-only responses.
- Use general fallback when retrieval is insufficient; rejected always declining document misses and classification-first behavior.
- Preserve the plain-text WebSocket contract; rejected structured responses and streaming.
- Keep one configured document; rejected multi-document support in this release.
- Preserve current error handling; rejected exposing categorized errors and adding retry/fallback behavior.

## Assumptions

- Existing RAG, database, and WebSocket components remain compatible with the migration.
- GROQ configuration continues to be provided through environment variables.
- The existing generic retry, greeting, empty-input, and document-grounding responses remain the product behavior unless tests require clarified wording.

## Open Questions

None. Deferred capabilities are listed under Out of Scope and do not block this work.
