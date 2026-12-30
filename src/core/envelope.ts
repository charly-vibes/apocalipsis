// Purpose: Zod schemas and validation helpers for the MCP result envelope.
// Responsibilities: provenance/success/error schemas, derived types, non-throwing validation, invalid-envelope fallback body, derived output schema, item dataset_version echo.
// Rationale: schema-first single source of truth so wrappers and features share one envelope contract.
import { z } from "zod";

export const provenanceSchema = z
  .object({
    source: z.string().optional(),
    edition_date: z.string(),
    retrieved_at: z.string(),
    dataset_version: z.string(),
    status: z.enum(["verified", "unverified"]),
  })
  .refine((p) => p.status !== "verified" || (p.source ?? "").length > 0, {
    message: "prov_complete: verified status requires a nonempty source",
  });

export const envelopeSuccessSchema = z.object({
  ok: z.literal(true),
  result: z.unknown(),
  provenance: provenanceSchema,
  meta: z.record(z.string(), z.unknown()),
});

export const envelopeErrorSchema = z.object({
  ok: z.literal(false),
  error: z.object({
    code: z.string(),
    message: z.string(),
    retryable: z.boolean(),
  }),
  provenance: provenanceSchema,
});

export type Provenance = z.infer<typeof provenanceSchema>;
export type SuccessEnvelope = z.infer<typeof envelopeSuccessSchema>;
export type ErrorEnvelope = z.infer<typeof envelopeErrorSchema>;

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: string };

export function validateEnvelope<S extends z.ZodType>(
  schema: S,
  candidate: unknown,
): ValidationResult<z.infer<S>> {
  const parsed = schema.safeParse(candidate);
  if (parsed.success) return { ok: true, value: parsed.data };
  return { ok: false, reason: summarize(parsed.error) };
}

function summarize(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.join(".");
      return path ? `${path}: ${issue.message}` : issue.message;
    })
    .join("; ");
}

export type EnvelopeInvalidFallback = {
  code: "ENVELOPE_INVALID";
  message: string;
  reason: string;
};

export function envelopeInvalidFallback(
  reason: string,
): EnvelopeInvalidFallback {
  return {
    code: "ENVELOPE_INVALID",
    message: "Envelope failed schema validation; request not processed",
    reason,
  };
}

export function outputSchemaFor(toolName: string): Record<string, unknown> {
  return { ...z.toJSONSchema(envelopeSuccessSchema), title: toolName };
}

export function withItemEcho<T extends Record<string, unknown>>(
  items: readonly T[],
  provenance: Provenance,
): Array<T & { dataset_version: string }> {
  return items.map((item) => ({
    ...item,
    dataset_version: provenance.dataset_version,
  }));
}
