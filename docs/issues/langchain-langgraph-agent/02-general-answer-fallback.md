# 02: Add general-answer fallback routing

**Blocked by:** Issue 01
**Type:** AFK
**Covers:** R4

## What

Extend the graph so questions without sufficiently relevant document chunks are answered generally instead of being declined. The response must clearly distinguish general information from information grounded in the configured document.

## Acceptance criteria

- [x] An input with no retrieved chunks is routed to general-answer generation.
- [x] An input whose retrieved chunks are below the configured relevance threshold is routed to general-answer generation.
- [x] The general response clearly states that it is not based on the configured document.
- [x] Relevant retrieved chunks continue to use the grounded-answer route.
- [x] Automated tests cover both no-match and low-relevance fallback behavior.

## Notes

Preserve the existing retriever and its threshold behavior. Follow the general-answer and grounded-answer prompt responsibilities in `docs/spec/SPEC-langchain-langgraph-agent.md`.
