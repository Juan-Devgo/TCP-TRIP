import { describe, expect, test } from "bun:test";

import { MAX_PROTOCOL_NAME_LENGTH } from "@/lib/protocols/contract";
import { toProtocolDocument } from "@/lib/protocols/document";
import { createField, type Protocol } from "@/lib/protocols/model";
import {
  byLastEdited,
  duplicateName,
  groupByOrigin,
  protocolSize,
} from "@/features/protocol-builder/lib/protocolList";

const row = (id: string, updatedAt: string, copied = false) => ({ id, updatedAt, copied });

describe("byLastEdited", () => {
  test("puts the most recent edit first without touching the input", () => {
    const input = [
      row("a", "2026-01-01T10:00:00.000Z"),
      row("b", "2026-03-01T10:00:00.000Z"),
      row("c", "2026-02-01T10:00:00.000Z"),
    ];
    expect(byLastEdited(input).map((protocol) => protocol.id)).toEqual(["b", "c", "a"]);
    expect(input.map((protocol) => protocol.id)).toEqual(["a", "b", "c"]);
  });
});

describe("groupByOrigin", () => {
  test("splits own from copied, each by last edit", () => {
    const groups = groupByOrigin([
      row("own-old", "2026-01-01T00:00:00.000Z"),
      row("copy", "2026-01-02T00:00:00.000Z", true),
      row("own-new", "2026-01-03T00:00:00.000Z"),
    ]);
    expect(groups.map((group) => [group.origin, group.items.map((item) => item.id)])).toEqual([
      ["own", ["own-new", "own-old"]],
      ["copied", ["copy"]],
    ]);
  });

  test("leaves an empty group out", () => {
    const groups = groupByOrigin([row("copy", "2026-01-01T00:00:00.000Z", true)]);
    expect(groups.map((group) => group.origin)).toEqual(["copied"]);
  });
});

describe("protocolSize", () => {
  const protocol: Protocol = {
    name: "Test",
    rulerWidth: 16,
    nodes: [
      { kind: "single", id: "n1", field: createField("f1", 8) },
      {
        kind: "group",
        id: "g1",
        name: "Flags",
        meaning: "",
        documentation: "",
        children: [createField("f2", 3), createField("f3", 2)],
      },
    ],
  };

  test("counts the fields inside groups and the ruler width", () => {
    const size = protocolSize(toProtocolDocument(protocol));
    expect(size.fields).toBe(3);
    expect(size.bits).toBe(13);
    expect(size.rulerWidth).toBe(16);
  });

  test("a trailing partial byte still takes a whole byte", () => {
    expect(protocolSize(toProtocolDocument(protocol)).bytes).toBe(2);
  });

  test("an exact multiple of 8 is not rounded up", () => {
    const exact = { ...protocol, nodes: [{ kind: "single" as const, id: "n", field: createField("f", 64) }] };
    expect(protocolSize(toProtocolDocument(exact)).bytes).toBe(8);
  });
});

describe("duplicateName", () => {
  const format = (name: string) => `${name} (copia)`;

  test("appends the suffix", () => {
    expect(duplicateName("  UDP ", format)).toBe("UDP (copia)");
  });

  test("shortens the original, never the suffix, to fit the limit", () => {
    const name = duplicateName("x".repeat(MAX_PROTOCOL_NAME_LENGTH), format);
    expect(name.length).toBe(MAX_PROTOCOL_NAME_LENGTH);
    expect(name.endsWith(" (copia)")).toBe(true);
  });
});
