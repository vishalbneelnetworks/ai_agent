## Project guidance

- Use TypeScript with ES modules.
- Keep `src/index.ts` as the application bootstrap entrypoint.
- Keep WebSocket transport code in `src/communication/`.
- Keep AI providers and agent behavior in `src/agent/`.
- Read configuration from environment variables; never commit secrets.
- Keep application composition in `src/index.ts`.
- After substantive changes, run `npx tsc --noEmit` and check available linter diagnostics.
