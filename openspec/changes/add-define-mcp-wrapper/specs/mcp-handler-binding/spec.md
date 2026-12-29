# Spec Delta — mcp-handler-binding

## Purpose

One registration seam that produces a standards-conformant MCP request handler with all core conventions pre-wired, so servers cannot drift in how envelope/errors/datasets reach the wire.

## ADDED Requirements

### Requirement: defineMcp produces a conformant stateless request handler

`defineMcp({tools})` MUST return a request handler delegating to the official MCP SDK's handler factory — stateless per-request operation, no protocol session state of its own.

#### Scenario: Stateless request handling without session affinity
- **WHEN** two requests for the same tool arrive on different isolates
- **THEN** each is served independently with no shared protocol session state

#### Scenario: Tool listing reflects the registry exactly
- **WHEN** an MCP client lists tools of a `defineMcp` server
- **THEN** exactly the registered tools appear, with their declared names, descriptions, and input schemas

### Requirement: Conventions are wired by the wrapper, not re-implemented per tool

The wrapper MUST apply, for every registered tool: outputSchema emission from the envelope schemas, envelope validation with `ENVELOPE_INVALID` protocol fallback, and `errorOf` mapping of escapee exceptions into taxonomy domain errors.

#### Scenario: A tool returning a raw payload is impossible to register silently
- **WHEN** a tool handler's return fails envelope validation
- **THEN** the response is the `ENVELOPE_INVALID` protocol fallback, and the tool author's raw payload never reaches the client

#### Scenario: Escapee exception becomes a taxonomy error
- **WHEN** a tool handler throws an unexpected network exception
- **THEN** the wrapper maps it via `errorOf` and returns the taxonomy domain error inside the envelope, not a protocol fault

### Requirement: The official handler remains reachable

The wrapper MUST expose the underlying official request handler — integration paths that bypass the wrapper MUST keep working.

#### Scenario: Escape hatch
- **WHEN** a consumer takes the wrapped server's official handler directly
- **THEN** it functions as the unmodified official handler would, with only the registered tools wired

### Requirement: Not-now boundary

The wrapper MUST stay below 200 source LOC (excluding tests and type declarations) and MUST NOT generate servers from config manifests.

#### Scenario: No generator surface
- **WHEN** the wrapper's public API is enumerated
- **THEN** it exposes only registration/wiring functions — no manifest parsing, no code generation
