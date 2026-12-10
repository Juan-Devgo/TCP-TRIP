import { describe, expect, test } from "bun:test";

import {
  breakdown,
  decodeBase64,
  decodeUtf8,
  encodeBase64,
  encodeUtf8,
  formatData,
  formatHex,
  parseHex,
  readData,
  sizeStats,
} from "@/features/base64-converter/lib/base64";

const text = (value: string) => encodeUtf8(value);
const utf8 = (bytes: Uint8Array) => decodeUtf8(bytes).text;

/** RFC 4648, section 10: the test vectors every implementation must reproduce. */
const VECTORS: [string, string][] = [
  ["", ""],
  ["f", "Zg=="],
  ["fo", "Zm8="],
  ["foo", "Zm9v"],
  ["foob", "Zm9vYg=="],
  ["fooba", "Zm9vYmE="],
  ["foobar", "Zm9vYmFy"],
];

describe("encodeBase64", () => {
  test.each(VECTORS)("RFC 4648 test vector %p", (plain, encoded) => {
    expect(encodeBase64(text(plain))).toBe(encoded);
  });

  test("text is encoded through its UTF-8 bytes", () => {
    expect(encodeBase64(text("Hola"))).toBe("SG9sYQ==");
    // ñ is C3 B1 in UTF-8: two bytes, not one.
    expect(encodeBase64(text("ñ"))).toBe("w7E=");
  });

  test("uses + and / from the standard alphabet", () => {
    expect(encodeBase64(Uint8Array.from([0xfb, 0xff]))).toBe("+/8=");
  });
});

describe("decodeBase64", () => {
  test.each(VECTORS)("RFC 4648 test vector %p", (plain, encoded) => {
    const result = decodeBase64(encoded);
    expect(result.problem).toBeNull();
    expect(utf8(result.bytes)).toBe(plain);
  });

  test("skips spaces and line breaks, as MIME bodies wrap", () => {
    const result = decodeBase64("Zm9v\r\nYmFy  \n");
    expect(result.problem).toBeNull();
    expect(utf8(result.bytes)).toBe("foobar");
  });

  test("a character outside the alphabet keeps the complete groups before it", () => {
    const result = decodeBase64("Zm9vYm-y");
    expect(result.problem).toEqual({ code: "invalidChar", char: "-", position: 7 });
    expect(utf8(result.bytes)).toBe("foo");
  });

  test("the position counts characters, whitespace included", () => {
    expect(decodeBase64("Zm 9ñ").problem).toEqual({ code: "invalidChar", char: "ñ", position: 5 });
  });

  test("data after a = is misplaced padding", () => {
    const result = decodeBase64("Zm8=Zm8=");
    expect(result.problem).toEqual({ code: "misplacedPadding", char: "Z", position: 5 });
    expect(utf8(result.bytes)).toBe("fo");
  });

  test("a third = is too much padding", () => {
    const result = decodeBase64("Zm9vZ===");
    expect(result.problem).toEqual({ code: "tooMuchPadding", char: "=", position: 8 });
    expect(utf8(result.bytes)).toBe("foo");
  });

  test("a length that does not close a group of 4 is reported with the count", () => {
    const result = decodeBase64("Zm9vYmE");
    expect(result.problem).toEqual({ code: "badLength", count: 7 });
    expect(utf8(result.bytes)).toBe("foo");
  });

  test("decodes bytes that are not text", () => {
    const result = decodeBase64("iVBORw0KGgo=");
    expect(formatHex(result.bytes)).toBe("89 50 4E 47 0D 0A 1A 0A");
  });
});

describe("parseHex", () => {
  test("separators are optional and case does not matter", () => {
    for (const input of ["48 6F 6C 61", "486F6C61", "48:6f:6c:61", "48,6f;6C-61"]) {
      const result = parseHex(input);
      expect(result.problem).toBeNull();
      expect(utf8(result.bytes)).toBe("Hola");
    }
  });

  test("a last lone digit is a byte still being typed", () => {
    const result = parseHex("48 6F 6");
    expect(result.problem).toBeNull();
    expect(formatHex(result.bytes)).toBe("48 6F");
  });

  test("a non-hex digit stops the reading and is reported", () => {
    const result = parseHex("48 6G");
    expect(result.problem).toEqual({ code: "invalidHex", char: "G", position: 5 });
    expect(formatHex(result.bytes)).toBe("48");
  });
});

describe("decodeUtf8", () => {
  test("flags bytes that are not UTF-8", () => {
    expect(decodeUtf8(Uint8Array.from([0x48, 0x6f]))).toEqual({ text: "Ho", valid: true });
    const binary = decodeUtf8(Uint8Array.from([0x89, 0x50]));
    expect(binary.valid).toBe(false);
    expect(binary.text).toBe("�P");
  });

  test("keeps a byte order mark instead of dropping it", () => {
    expect(decodeUtf8(Uint8Array.from([0xef, 0xbb, 0xbf])).text).toBe("﻿");
  });
});

describe("formatData / readData", () => {
  test("round-trip in both modes", () => {
    const bytes = text("añ");
    expect(formatData(bytes, "hex")).toBe("61 C3 B1");
    expect(formatData(bytes, "text")).toBe("añ");
    expect(readData("61 C3 B1", "hex").bytes).toEqual(bytes);
    expect(readData("añ", "text").bytes).toEqual(bytes);
  });
});

describe("breakdown", () => {
  test("3 bytes fill the 4 sextets with no padding", () => {
    const { groups, total } = breakdown(text("Hol"), 8);
    expect(total).toBe(1);
    expect(groups[0]?.padded).toBe(false);
    expect(groups[0]?.sextets).toEqual([
      { kind: "data", real: "010010", pad: "", index: 18, char: "S" },
      { kind: "data", real: "000110", pad: "", index: 6, char: "G" },
      { kind: "data", real: "111101", pad: "", index: 61, char: "9" },
      { kind: "data", real: "101100", pad: "", index: 44, char: "s" },
    ]);
  });

  test("1 byte left: 4 zero bits and two =", () => {
    const last = breakdown(text("Hola"), 8).groups[1];
    expect(last?.padded).toBe(true);
    expect(last?.sextets).toEqual([
      { kind: "data", real: "011000", pad: "", index: 24, char: "Y" },
      { kind: "data", real: "01", pad: "0000", index: 16, char: "Q" },
      { kind: "padding" },
      { kind: "padding" },
    ]);
  });

  test("2 bytes left: 2 zero bits and one =", () => {
    const [group] = breakdown(text("fo"), 8).groups;
    expect(group?.sextets.at(2)).toEqual({ kind: "data", real: "1111", pad: "00", index: 60, char: "8" });
    expect(group?.sextets.at(3)).toEqual({ kind: "padding" });
  });

  test("stops at the limit but reports the total", () => {
    const { groups, total } = breakdown(new Uint8Array(30), 8);
    expect(groups).toHaveLength(8);
    expect(total).toBe(10);
  });
});

describe("sizeStats", () => {
  test("characters, padding and growth", () => {
    expect(sizeStats(4)).toEqual({ bytes: 4, chars: 8, padding: 2, growthPercent: 100 });
    expect(sizeStats(5).padding).toBe(1);
    expect(sizeStats(300).growthPercent).toBeCloseTo(33.33, 2);
    expect(sizeStats(0)).toEqual({ bytes: 0, chars: 0, padding: 0, growthPercent: 0 });
  });
});
