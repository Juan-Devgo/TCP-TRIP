import { describe, expect, test } from "bun:test";

import {
  bytesToHex,
  decodeHeader,
  formatFieldValue,
  headerSize,
  parseEnumCodes,
  parseHexSequence,
  readBits,
  toBinary,
  toHex,
  withPadding,
  PADDING_FIELD_ID,
} from "@/lib/protocols/codec";
import { buildExampleProtocol, PROTOCOL_EXAMPLES } from "@/lib/protocols/examples";
import type { Protocol, ProtocolField } from "@/lib/protocols/model";

const t = (key: string) => key;

function example(id: string): Protocol {
  const found = PROTOCOL_EXAMPLES.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`No example ${id}`);
  return buildExampleProtocol(found, t);
}

function field(overrides: Partial<ProtocolField>): ProtocolField {
  return {
    id: "f",
    typeId: "uint",
    name: "F",
    meaning: "",
    length: 8,
    documentation: "",
    options: {},
    ...overrides,
  };
}

function bytes(hex: string): Uint8Array {
  const parsed = parseHexSequence(hex);
  if (!parsed.ok) throw new Error(`Bad fixture ${hex}`);
  return parsed.bytes;
}

/** The classic RFC 791 example header, checksum included. */
const IPV4 = "45 00 00 3c 1c 46 40 00 40 06 b1 e6 ac 10 0a 63 ac 10 0a 0c";

describe("parseHexSequence", () => {
  test("ignores spaces, line breaks, colons and 0x prefixes", () => {
    const parsed = parseHexSequence("0x45 00:00\n3C 0x1c46");
    expect(parsed.ok && bytesToHex(parsed.bytes)).toBe("45 00 00 3c 1c 46");
  });

  test("an empty text is an empty sequence", () => {
    const parsed = parseHexSequence("  ");
    expect(parsed.ok && parsed.bytes.length).toBe(0);
  });

  test("points at the first character that is not hex", () => {
    expect(parseHexSequence("45 0g")).toEqual({
      ok: false,
      issue: { code: "invalidChar", position: 5, char: "g" },
    });
  });

  test("an x inside a byte is not a prefix", () => {
    expect(parseHexSequence("a0x1")).toEqual({
      ok: false,
      issue: { code: "invalidChar", position: 3, char: "x" },
    });
  });

  test("refuses half a byte", () => {
    expect(parseHexSequence("45 0")).toEqual({
      ok: false,
      issue: { code: "oddDigits", digits: 3 },
    });
  });
});

describe("bits", () => {
  test("reads most significant bit first, across byte boundaries", () => {
    const data = bytes("45 00 40 00");
    expect(readBits(data, 0, 4)).toBe(4n);
    expect(readBits(data, 4, 4)).toBe(5n);
    expect(readBits(data, 17, 1)).toBe(1n);
    expect(readBits(data, 19, 13)).toBe(0n);
  });

  test("hex and binary are padded to the field's width", () => {
    expect(toHex(5n, 13)).toBe("0005");
    expect(toBinary(5n, 4)).toBe("0101");
  });
});

describe("headerSize and padding", () => {
  const twenty: Protocol = {
    name: "Veinte",
    rulerWidth: 32,
    nodes: [{ kind: "single", id: "a", field: field({ id: "a", length: 20 }) }],
  };

  test("a 20-bit header takes three bytes, four of them padding", () => {
    expect(headerSize(twenty)).toEqual({ headerBits: 20, paddingBits: 4, headerBytes: 3 });
  });

  test("the padding is drawn as a last field", () => {
    const padded = withPadding(twenty);
    expect(padded.nodes.at(-1)?.id).toBe(PADDING_FIELD_ID);
    expect(withPadding(example("udp"))).toEqual(example("udp"));
  });

  test("padding bits that are not zero are read back", () => {
    expect(decodeHeader(twenty, bytes("ff ff ff")).padding).toBe(15n);
    expect(decodeHeader(twenty, bytes("ff ff f0")).padding).toBe(0n);
  });
});

describe("decodeHeader", () => {
  test("a valid IPv4 header decodes into every field", () => {
    const result = decodeHeader(example("ipv4"), bytes(IPV4));

    expect(result.valid).toBe(true);
    expect(result.short).toBeNull();
    expect(result.payload).toHaveLength(0);
    const values = Object.fromEntries(
      result.fields.map((decoded) => [decoded.entry.field.name, decoded.value]),
    );
    expect(values["Version"]).toBe(4n);
    expect(values["Total Length"]).toBe(60n);
    expect(values["DF"]).toBe(1n);
    expect(values["MF"]).toBe(0n);
    expect(values["TTL"]).toBe(64n);
    expect(values["Header Checksum"]).toBe(0xb1e6n);
  });

  test("bytes past the header are the payload, not an error", () => {
    const result = decodeHeader(example("udp"), bytes("c0 00 00 35 00 0c 00 00 de ad be ef"));

    expect(result.valid).toBe(true);
    expect(bytesToHex(result.payload)).toBe("de ad be ef");
  });

  test("a short sequence names the field the data ran out in", () => {
    const result = decodeHeader(example("ethernet"), bytes("ff ff ff ff ff ff 00 1a 2b"));

    expect(result.valid).toBe(false);
    expect(result.short).toMatchObject({ needed: 48, received: 24, missingBits: 5 * 8 });
    expect(result.short?.field.name).toBe("Source MAC");
    expect(result.fields.map((decoded) => decoded.status)).toEqual([
      "ok",
      "partial",
      "missing",
    ]);
  });

  test("data that ends exactly on a field boundary blames the next field", () => {
    const result = decodeHeader(example("udp"), bytes("c0 00"));

    expect(result.short?.field.name).toBe("Destination Port");
    expect(result.short?.received).toBe(0);
  });

  test("an enumeration code nobody defined is an error on that field only", () => {
    const result = decodeHeader(
      example("ipv4"),
      bytes("45 00 00 3c 1c 46 40 00 40 2f 00 00 ac 10 0a 63 ac 10 0a 0c"),
    );

    expect(result.valid).toBe(false);
    const flagged = result.fields.filter((decoded) => decoded.issue !== null);
    expect(flagged.map((decoded) => decoded.entry.field.name)).toEqual(["Protocol"]);
    expect(flagged[0]?.issue?.code).toBe("enumUndefined");
    expect(flagged[0]?.value).toBe(47n);
  });

  test("a reserved bit set is a warning, and the sequence stays valid", () => {
    const result = decodeHeader(
      example("ipv4"),
      bytes("45 00 00 3c 1c 46 c0 00 40 06 b1 e6 ac 10 0a 63 ac 10 0a 0c"),
    );

    expect(result.valid).toBe(true);
    expect(result.fields.find((decoded) => decoded.entry.field.name === "Reserved")?.issue).toEqual({
      code: "reservedNotZero",
    });
  });
});

describe("parseEnumCodes", () => {
  test("reads decimal and hex codes, one per line, skipping the rest", () => {
    expect(parseEnumCodes("1 = ICMP\n0x0800 = IPv4\nnonsense\n2: SYN")).toEqual([
      { value: 1n, raw: "1", label: "ICMP" },
      { value: 0x800n, raw: "0x0800", label: "IPv4" },
      { value: 2n, raw: "2", label: "SYN" },
    ]);
  });
});

describe("formatFieldValue", () => {
  test("each type reads as its own kind of value", () => {
    expect(formatFieldValue(field({ typeId: "uint" }), 16n)).toEqual({ kind: "integer", text: "16" });
    expect(formatFieldValue(field({ typeId: "flag", length: 1 }), 1n)).toEqual({ kind: "flag", on: true });
    expect(
      formatFieldValue(field({ typeId: "enum", options: { values: "2 = SYN" } }), 2n),
    ).toEqual({ kind: "enum", code: "2", label: "SYN" });
    expect(formatFieldValue(field({ typeId: "checksum", length: 16 }), 0xb1e6n)).toEqual({
      kind: "checksum",
      text: "0xB1E6",
    });
    expect(formatFieldValue(field({ typeId: "mac", length: 48 }), 0x0a1b2c3d4e5fn)).toEqual({
      kind: "mac",
      text: "0a:1b:2c:3d:4e:5f",
    });
    expect(formatFieldValue(field({ typeId: "ipv4", length: 32 }), 0xc0a80001n)).toEqual({
      kind: "ipv4",
      text: "192.168.0.1",
    });
    expect(formatFieldValue(field({ typeId: "port", length: 16 }), 80n)).toEqual({
      kind: "port",
      text: "80",
    });
  });
});
