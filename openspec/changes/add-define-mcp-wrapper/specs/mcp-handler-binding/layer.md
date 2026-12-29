---
id: mcp.handler.binding.layer
kind: intent
statement: "WHEN a server is defined, THE wrapper SHALL wire envelope validation and error mapping onto the official handler."
---

## Constraints

| id | kind | expr | traces_to |
|----|------|------|-----------|
| fallback_wired | invariant | `envelope fails schema implies protocol fallback with ENVELOPE_INVALID, never the raw payload` | [[mcp.handler.binding.layer]] |
| escape_mapped | invariant | `escapee exception implies taxonomy domain error inside the envelope` | [[mcp.handler.binding.layer]] |
| raw_payload_leaked | effect | `mcp.handler.binding.layer.raw_payload_leaked(payload)` | [[mcp.handler.binding.layer]] |

## Model

### States

- `invoked`
- `served`
- `leak_failed` (emits: `[[mcp.handler.binding.layer.raw_payload_leaked]]`)

### Transitions

| id | from | to | guard |
|----|------|----|-------|
| serve_ok | invoked | served | [[mcp.handler.binding.layer.fallback_wired]] |
| serve_leak | invoked | leak_failed | [[mcp.handler.binding.layer.fallback_wired]] |

## Properties

| id | kind | derives_from | generator | predicate |
|----|------|--------------|-----------|-----------|
| p_fallback | unit | [[mcp.handler.binding.layer.fallback_wired]] | `todo()` | `schema-violating return yields ENVELOPE_INVALID fallback` |
| p_escape | unit | [[mcp.handler.binding.layer.escape_mapped]] | `todo()` | `thrown network exception maps to SOURCE_UNAVAILABLE envelope` |
| p_leak | unit | [[mcp.handler.binding.layer.raw_payload_leaked]] | `todo()` | `raw payload never reaches the client` |

