import { describe, expect, it } from "vitest";
import { outputSchemaFor, withItemEcho } from "../src/core/envelope";
import { fixtures } from "../src/core/envelope-test-kit";

const prov = fixtures.validProvenance;

describe("derived: outputSchemaFor", () => {
  it("derives the success envelope properties, titled with the tool name", () => {
    const schema = outputSchemaFor("get_record");
    expect(schema.title).toBe("get_record");
    const properties = schema.properties as Record<string, unknown>;
    expect(Object.keys(properties)).toEqual(
      expect.arrayContaining(["ok", "result", "provenance", "meta"]),
    );
    const provenance = properties.provenance as {
      properties: Record<string, unknown>;
    };
    expect(Object.keys(provenance.properties)).toEqual(
      expect.arrayContaining([
        "source",
        "edition_date",
        "retrieved_at",
        "dataset_version",
        "status",
      ]),
    );
  });

  it("emits a plain JSON object that survives stringify round-trips", () => {
    const schema = outputSchemaFor("list_records");
    expect(JSON.parse(JSON.stringify(schema))).toEqual(schema);
  });
});

describe("derived: withItemEcho", () => {
  it("stamps dataset_version on every item, preserving the other fields", () => {
    const echoed = withItemEcho(
      [
        { id: "a", label: "alpha" },
        { id: "b", label: "beta" },
      ],
      prov,
    );
    expect(echoed).toEqual([
      { id: "a", label: "alpha", dataset_version: prov.dataset_version },
      { id: "b", label: "beta", dataset_version: prov.dataset_version },
    ]);
  });

  it("returns a new array of new items without mutating the input", () => {
    const items = [{ id: "a" }, { id: "b" }];
    const snapshot = JSON.parse(JSON.stringify(items)) as typeof items;
    const echoed = withItemEcho(items, prov);
    expect(items).toEqual(snapshot);
    expect(echoed).not.toBe(items);
    expect(echoed[0]).not.toBe(items[0]);
  });

  it("accepts readonly item arrays", () => {
    const items: readonly { id: string }[] = [{ id: "a" }];
    expect(withItemEcho(items, prov)).toEqual([
      { id: "a", dataset_version: prov.dataset_version },
    ]);
  });
});
