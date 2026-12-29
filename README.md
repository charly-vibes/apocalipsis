# apocalipsis

> **Why:** every stateless MCP server in the charly-vibes portfolio would
> re-implement the same deployment plumbing — tool-result envelopes with
> provenance, bounded responses, structured errors, versioned static datasets,
> Cloudflare Workers `createMcpHandler` conventions, and the adversarial
> conformance tests that prove statelessness. apocalipsis centralizes it so
> MCP behavior stays identical across servers and fixes land once.

Shared TypeScript building blocks for **stateless, statically-deployable MCP
servers** (Cloudflare Workers) — the MCP analogue of
[genesis](https://github.com/charly-vibes/genesis).

- `src/core/` — substrate: envelope + provenance contract, errors, pagination, versioned datasets
- `src/features/` — governed capabilities: mcp-handler conventions, conformance kit

Design references: `wai` artifacts in this repo (research: "Stateless MCP
deployment on Cloudflare"; design: "Apocalipsis crate shape").
