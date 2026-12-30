import { describe, expect, it } from "vitest";
import {
  envelopeErrorSchema,
  envelopeSuccessSchema,
  outputSchemaFor,
  provenanceSchema,
} from "../src/core/envelope";

describe("envelope: not-now boundary", () => {
  it("envelope schemas carry no consent, approval, or mutation fields", () => {
    const rendered = [
      JSON.stringify(provenanceSchema),
      JSON.stringify(envelopeSuccessSchema),
      JSON.stringify(envelopeErrorSchema),
      JSON.stringify(outputSchemaFor("get_record")),
    ].join("\n");
    expect(/consent|approv|mutat/i.test(rendered)).toBe(false);
  });
});
