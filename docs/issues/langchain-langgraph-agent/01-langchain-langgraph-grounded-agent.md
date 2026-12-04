# 01: Introduce the LangChain/LangGraph grounded agent

**Blocked by:** None
**Type:** AFK
**Covers:** R1, R2, R3, R5, R6, R9, R10

## What

Replace the direct Groq agent used by application composition with a LangChain/LangGraph agent that preserves the existing `Agent` interface. Deliver a request-local grounded-answer path using the existing retriever, plus the existing greeting and empty-input behavior.

## Acceptance criteria

- [x] A non-empty question with relevant retrieved chunks returns a response generated with those chunks as context.
- [x] Each message starts with fresh state and does not include previous messages.
- [x] Whitespace-only input returns the existing empty-input response without invoking retrieval or the provider.
- [x] A WebSocket connection still receives the initial greeting through the existing `Agent` interface.
- [x] Existing PGlite/pgvector indexing and retrieval tests continue to pass without schema changes.
- [x] Automated tests cover the grounded path, greeting, empty input, and stateless behavior.

## Notes

Use the new LangChain/LangGraph agent, graph, state, and prompt modules described in `docs/spec/SPEC-langchain-langgraph-agent.md`. Keep `src/communication/websocket.ts`, `src/rag/*`, and `src/db/*` unchanged.
