* Apocalipsis crate shape — design decision
** Intent
Shared building-blocks library for *stateless, statically-deployable MCP
servers* — the MCP analogue of ../genesis: consumers depend on it instead of
re-deriving the same protocol/deployment plumbing.

** Language: TypeScript (not Rust)
- genesis is Rust because its consumers are Rust CLIs. Apocalipsis consumers
  are MCP servers deployed on Cloudflare Workers; the platform API
  (~createMcpHandler~) is JS/TS. Corpus verdict: "use the official
  createMcpHandler API, not a custom MCP transport implementation".
- Rust→Wasm kernels remain a *consumer-side* option (portable computation),
  not part of this library's contract.

** Layout: mirror genesis's crystal/fluid split
- ~src/core/~ — substrate: envelope (tool result + provenance contract),
  errors (structured rejection/not-found), pagination (bounded responses),
  datasets (versioned bundled-JSON/R2 loading), versioning/provenance types.
- ~src/features/~ — governed capabilities: ~mcp-handler~ (createMcpHandler
  wrapper conventions), ~conformance~ (adversarial test kit for stateless
  MCPs), ~oauth~ (deferred until a consumer needs it).
- Boundary rule (pretender): features may use core + own subtree, never
  each other. Modules extracted only when ≥2 consumers need them.

** Non-goalties ("not now")
- OAuth/authenticated MCPs (until first customer-specific consumer).
- Stateful workflows / Durable Objects / background jobs.
- Tailscale/Tunnel private deployment (infrastructure concern, not library).
- Rust kernel portability experiments.

