# 03: Verify WebSocket compatibility and failure behavior

**Blocked by:** Issue 02
**Type:** AFK
**Covers:** R7, R8

## What

Verify that the migrated agent remains compatible with the existing WebSocket transport and preserves client-safe failure behavior. Add regression coverage across the agent and WebSocket boundary without changing the plain-text protocol.

## Acceptance criteria

- [x] A client receives one complete plain-text greeting after connecting.
- [x] A plain-text client message receives one complete plain-text response.
- [x] Provider failures are logged and result in the existing generic retry response.
- [x] Retrieval failures are logged and result in the existing generic retry response.
- [x] No structured WebSocket payloads, streaming events, or protocol changes are introduced.
- [x] Existing RAG, database, agent, and WebSocket tests pass.
- [x] `npx tsc --noEmit` completes successfully and changed files have no available linter diagnostics.

## Notes

Keep `src/communication/websocket.ts` unchanged unless a compatibility-preserving test seam is required. Errors should continue propagating from the agent to the existing WebSocket error handlers.
