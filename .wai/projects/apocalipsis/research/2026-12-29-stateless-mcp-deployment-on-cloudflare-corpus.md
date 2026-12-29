* Stateless MCP deployment on Cloudflare — corpus findings
Source: catitas corpus, 4 conversations (6b289769, 6b0cdb3c, 6b117af6, 6ae945f9).

** Architecture consensus
- =Cloudflare Workers= are a strong fit for public, read-only, stateless MCPs.
- Official API: ~createMcpHandler()~ — fresh MCP server per request, Streamable
  HTTP, NO Durable Objects, NO persistent session (stateless 2025-compatible).
- The Worker is an *interface/execution layer, never the authority* for the
  underlying data. Authoritative state stays external (R2 / bundled assets / D1).

** Building blocks the corpus keeps re-deriving (≥2 conversations each)
1. *Tool response envelope with provenance contract* — every result carries
   ~{result, source, edition_date, retrieved_at, dataset_version, status}~.
2. *Bounded responses* — pagination + output caps to protect agent context.
3. *Error mapping* — explicit not-found, structured rejection (never silent).
4. *Versioned static datasets* — bundled JSON / R2 / static assets, replaced
   atomically, version identifiable per response.
5. *Storage routing* — bundled JSON (small, versioned) / R2 (large immutable) /
   D1 (relational) / DO deliberately avoided for static MCPs.
6. *Conformance test kit* — adversarial matrix: list tools, unknown id,
   invalid input, missing source ⇒ cannot claim verified, dataset replacement,
   concurrent reads, replay determinism, client reconnect (no session).
7. *Stateless elicitation* — multi-round interaction without keeping the
   Worker alive (client carries request state).

** Cost envelope
$5/mo base + $0.30/M req + $0.02/M CPU-ms ⇒ ~10M req/mo ≈ $5.40. One account
hosts a portfolio of low-traffic read-only MCPs.

** Key warnings from corpus
- Authentication ≠ authorization (Cloudflare Access login ≠ MCP OAuth scopes).
- One tool invocation ≠ one HTTP request — measure actual requests per call.
- Portability (Wasm kernel shared local/Worker) was flagged "needs testing".

** Deployment matrix (6b0cdb3c)
| MCP type | Infrastructure |
| Public read-only | Worker |
| Customer-specific | Worker + OAuth + storage |
| Private/admin | Tailscale (out of scope here) |
| Wrapping existing app | Cloudflare Tunnel (out of scope here) |

Apocalipsis scope: the *static/stateless* column only.

