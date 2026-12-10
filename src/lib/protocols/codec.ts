/**
 * Bytes ↔ field values for a protocol built in the constructor: what the
 * Header Decoder reads a sequence with and the Header Encoder writes one with.
 *
 * Bits run in network order, the most significant first (RFC 791, Appendix
 * B): bit 0 of the diagram is the top bit of the first byte. A header whose
 * length is not a whole number of bytes is padded with zero bits up to the
 * next byte, and the padding is drawn as a field of its own so the student
 * sees where it went.
 *
 * Values are `bigint`: a field may be up to 64 bits wide, past what a
 * `number` holds exactly. Everything here is pure; the copy is the
 * components'.
 */

import { findFieldType } from "@/lib/protocols/fieldTypes";
import {
  listFields,
  totalBits,
  type FieldEntry,
  type Protocol,
  type ProtocolField,
} from "@/lib/protocols/model";

// --- hexadecimal input ------------------------------------------------------

export type HexIssue =
  /** `position` is 1-based, counted on the text as typed. */
  | { code: "invalidChar"; position: number; char: string }
  /** Half a byte at the end: the sequence must be whole bytes. */
  | { code: "oddDigits"; digits: number };

export type HexParse =
  | { ok: true; bytes: Uint8Array }
  | { ok: false; issue: HexIssue };

const SEPARATORS = new Set([" ", "\t", "\n", "\r", ":", "-", ",", "."]);

function isHexDigit(char: string): boolean {
  return /^[0-9a-f]$/i.test(char);
}

/**
 * Reads a pasted sequence the way a capture or an exercise writes it: spaces,
 * line breaks, `:`, `-` and `0x` prefixes are ignored, only hex digits count.
 * An empty text is an empty sequence, not an error.
 */
export function parseHexSequence(text: string): HexParse {
  const digits: string[] = [];
  let tokenStart = true;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!;

    if (SEPARATORS.has(char)) {
      tokenStart = true;
      continue;
    }

    // `0x` only counts as a prefix where a byte starts, so `a0x1` is an error
    // on the `x` rather than a silently swallowed digit.
    const next = text[index + 1];
    if (tokenStart && char === "0" && (next === "x" || next === "X")) {
      index += 1;
      tokenStart = false;
      continue;
    }

    if (!isHexDigit(char)) {
      return { ok: false, issue: { code: "invalidChar", position: index + 1, char } };
    }

    digits.push(char);
    tokenStart = false;
  }

  if (digits.length % 2 !== 0) {
    return { ok: false, issue: { code: "oddDigits", digits: digits.length } };
  }

  const bytes = new Uint8Array(digits.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(`${digits[2 * index]}${digits[2 * index + 1]}`, 16);
  }
  return { ok: true, bytes };
}

/** `45 00 00 3c`: bytes as the decoder and the encoder print them. */
export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(" ");
}

// --- bits -------------------------------------------------------------------

/** `length` bits starting at bit `offset`, most significant first. */
export function readBits(bytes: Uint8Array, offset: number, length: number): bigint {
  let value = 0n;
  for (let bit = offset; bit < offset + length; bit += 1) {
    const byte = bytes[bit >> 3] ?? 0;
    value = (value << 1n) | BigInt((byte >> (7 - (bit & 7))) & 1);
  }
  return value;
}

/** Hex digits for a field of `bits` bits, zero-padded to its width. */
export function toHex(value: bigint, bits: number): string {
  return value.toString(16).padStart(Math.ceil(bits / 4), "0");
}

export function toBinary(value: bigint, bits: number): string {
  return value.toString(2).padStart(bits, "0");
}

// --- the header's size ------------------------------------------------------

/** The id the padding pseudo-field carries in a padded protocol. */
export const PADDING_FIELD_ID = "__padding";

export type HeaderSize = {
  /** What the fields add up to. */
  headerBits: number;
  /** Zero bits that complete the last byte (0–7). */
  paddingBits: number;
  /** The header as whole bytes, padding included. */
  headerBytes: number;
};

export function headerSize(protocol: Protocol): HeaderSize {
  const headerBits = totalBits(protocol);
  const headerBytes = Math.ceil(headerBits / 8);
  return { headerBits, paddingBits: headerBytes * 8 - headerBits, headerBytes };
}

/**
 * The protocol with its padding drawn as a last field, so the diagram lays it
 * out on the same grid as everything else. Untouched when there is none.
 */
export function withPadding(protocol: Protocol): Protocol {
  const { paddingBits } = headerSize(protocol);
  if (paddingBits === 0) return protocol;

  return {
    ...protocol,
    nodes: [
      ...protocol.nodes,
      {
        kind: "single",
        id: PADDING_FIELD_ID,
        field: {
          id: PADDING_FIELD_ID,
          typeId: "reserved",
          name: "",
          meaning: "",
          length: paddingBits,
          documentation: "",
          options: {},
        },
      },
    ],
  };
}

// --- enumerations -----------------------------------------------------------

export type EnumCode = {
  value: bigint;
  /** The code as the author wrote it — `6`, `0x0800`. */
  raw: string;
  label: string;
};

const ENUM_LINE = /^\s*(0x[0-9a-f]+|0b[01]+|\d+)\s*[=:]\s*(.+?)\s*$/i;

/**
 * The codes of an enumeration field, one `code = label` per line as the
 * builder's form asks for them. Lines that do not read as a code are skipped.
 */
export function parseEnumCodes(text: string | undefined): EnumCode[] {
  const codes: EnumCode[] = [];
  for (const line of (text ?? "").split("\n")) {
    const match = ENUM_LINE.exec(line);
    if (!match) continue;
    const [, raw = "", label = ""] = match;
    codes.push({ value: BigInt(raw.toLowerCase()), raw, label });
  }
  return codes;
}

export function enumCodesOf(field: ProtocolField): EnumCode[] {
  return field.typeId === "enum" ? parseEnumCodes(field.options["values"]) : [];
}

// --- decoding ---------------------------------------------------------------

export type FieldIssue =
  /** An error: the value is none of the codes the author defined. */
  | { code: "enumUndefined"; codes: EnumCode[] }
  /** A warning: a reserved field should be zero. */
  | { code: "reservedNotZero" };

export type DecodedField = {
  entry: FieldEntry;
  offset: number;
  length: number;
  /** `partial` is the field where the data ran out; `missing` comes after. */
  status: "ok" | "partial" | "missing";
  /** `null` unless every bit of the field arrived. */
  value: bigint | null;
  /** Bits of the field the sequence did carry. */
  received: number;
  issue: FieldIssue | null;
};

export type ShortSequence = {
  /** The field the data ran out in. */
  field: ProtocolField;
  needed: number;
  received: number;
  /** Bits missing to complete the header, padding included. */
  missingBits: number;
};

export type DecodeResult = HeaderSize & {
  fields: DecodedField[];
  short: ShortSequence | null;
  /** The padding bits as received; `null` without padding or without data. */
  padding: bigint | null;
  /** Bytes past the header, shown apart as the payload. */
  payload: Uint8Array;
  /** No missing bits and no field error — warnings do not count. */
  valid: boolean;
};

function issueFor(field: ProtocolField, value: bigint): FieldIssue | null {
  if (field.typeId === "reserved" && value !== 0n) return { code: "reservedNotZero" };

  const codes = enumCodesOf(field);
  // An enumeration with no readable code cannot be checked against anything.
  if (codes.length > 0 && !codes.some((code) => code.value === value)) {
    return { code: "enumUndefined", codes };
  }
  return null;
}

/** Splits `bytes` across the protocol's fields, flagging what does not fit. */
export function decodeHeader(protocol: Protocol, bytes: Uint8Array): DecodeResult {
  const size = headerSize(protocol);
  const available = bytes.length * 8;

  let offset = 0;
  let short: ShortSequence | null = null;

  const fields = listFields(protocol).map((entry): DecodedField => {
    const { length } = entry.field;
    const start = offset;
    offset += length;

    if (start + length <= available) {
      const value = readBits(bytes, start, length);
      return {
        entry,
        offset: start,
        length,
        status: "ok",
        value,
        received: length,
        issue: issueFor(entry.field, value),
      };
    }

    // The first field that does not fit is where the data ran out, even when
    // it ended exactly on its first bit; every field after it got nothing.
    const missing = { entry, offset: start, length, value: null, issue: null };
    if (short !== null) return { ...missing, status: "missing", received: 0 };

    const received = Math.max(0, available - start);
    short = {
      field: entry.field,
      needed: length,
      received,
      missingBits: size.headerBytes * 8 - available,
    };
    return { ...missing, status: "partial", received };
  });

  const complete = short === null;
  const padding =
    complete && size.paddingBits > 0
      ? readBits(bytes, size.headerBits, size.paddingBits)
      : null;

  return {
    ...size,
    fields,
    short,
    padding,
    payload: complete ? bytes.slice(size.headerBytes) : new Uint8Array(),
    valid: complete && fields.every((field) => field.issue?.code !== "enumUndefined"),
  };
}

// --- reading a value --------------------------------------------------------

export type FormattedValue =
  | { kind: "integer"; text: string }
  | { kind: "flag"; on: boolean }
  | { kind: "enum"; code: string; label: string | null }
  | { kind: "reserved"; text: string }
  | { kind: "checksum"; text: string }
  | { kind: "mac"; text: string }
  | { kind: "ipv4"; text: string }
  | { kind: "port"; text: string };

function octets(value: bigint, count: number): number[] {
  return Array.from({ length: count }, (_, index) =>
    Number((value >> BigInt(8 * (count - 1 - index))) & 0xffn),
  );
}

/** The natural reading of a field's value, by the type the author gave it. */
export function formatFieldValue(field: ProtocolField, value: bigint): FormattedValue {
  switch (findFieldType(field.typeId)?.id) {
    case "flag":
      return { kind: "flag", on: value !== 0n };
    case "enum": {
      const match = enumCodesOf(field).find((code) => code.value === value);
      return match
        ? { kind: "enum", code: match.raw, label: match.label }
        : { kind: "enum", code: value.toString(), label: null };
    }
    case "reserved":
      return { kind: "reserved", text: value.toString() };
    case "checksum":
      return { kind: "checksum", text: `0x${toHex(value, field.length).toUpperCase()}` };
    case "mac":
      return {
        kind: "mac",
        text: octets(value, 6)
          .map((octet) => octet.toString(16).padStart(2, "0"))
          .join(":"),
      };
    case "ipv4":
      return { kind: "ipv4", text: octets(value, 4).join(".") };
    case "port":
      return { kind: "port", text: value.toString() };
    default:
      return { kind: "integer", text: value.toString() };
  }
}

// --- encoding ---------------------------------------------------------------

/** Writes `length` bits of `value` at bit `offset`, most significant first. */
export function writeBits(bytes: Uint8Array, offset: number, length: number, value: bigint): void {
  for (let index = 0; index < length; index += 1) {
    const bit = offset + index;
    const set = (value >> BigInt(length - 1 - index)) & 1n;
    const mask = 1 << (7 - (bit & 7));
    const byte = bytes[bit >> 3] ?? 0;
    bytes[bit >> 3] = set === 1n ? byte | mask : byte & ~mask;
  }
}

/**
 * The header as bytes, every field at its offset and the padding left at
 * zero. A field missing from `values` is written as zero.
 */
export function encodeHeader(protocol: Protocol, values: ReadonlyMap<string, bigint>): Uint8Array {
  const { headerBytes } = headerSize(protocol);
  const bytes = new Uint8Array(headerBytes);
  let offset = 0;
  for (const { field } of listFields(protocol)) {
    writeBits(bytes, offset, field.length, values.get(field.id) ?? 0n);
    offset += field.length;
  }
  return bytes;
}

/** The largest value `bits` bits hold: 2ⁿ − 1. */
export function maxValue(bits: number): bigint {
  return (1n << BigInt(bits)) - 1n;
}

export type InputIssue =
  | { code: "empty" }
  /** Not a whole number (decimal, or `0x…` / `0b…`). */
  | { code: "notInteger" }
  /** Does not fit the width the schema gave the field. */
  | { code: "outOfRange"; bits: number; max: bigint }
  /** Four octets 0–255 separated by dots (RFC 791, section 3.1). */
  | { code: "ipv4Malformed" }
  /** 0–65535 (RFC 9293, section 3.1). */
  | { code: "portRange" }
  /** Six octets in hex separated by `:` or `-` (IEEE 802). */
  | { code: "macMalformed" }
  /** Hex digits only, at most the field's width. */
  | { code: "checksumMalformed"; digits: number };

export type InputParse = { ok: true; value: bigint } | { ok: false; issue: InputIssue };

const INTEGER = /^(?:0x[0-9a-f]+|0b[01]+|\d+)$/i;
const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const MAC = /^[0-9a-f]{2}([:-])[0-9a-f]{2}(?:\1[0-9a-f]{2}){4}$/i;

function fits(value: bigint, bits: number): InputParse {
  return value <= maxValue(bits)
    ? { ok: true, value }
    : { ok: false, issue: { code: "outOfRange", bits, max: maxValue(bits) } };
}

/**
 * Reads what a student typed into a field, in the notation its type uses:
 * a dotted address for IPv4, `aa:bb:…` for a MAC, hex for a checksum, a
 * whole number for everything else.
 */
export function parseFieldInput(field: ProtocolField, text: string): InputParse {
  const input = text.trim();
  if (input === "") return { ok: false, issue: { code: "empty" } };

  switch (findFieldType(field.typeId)?.id) {
    case "ipv4": {
      const match = IPV4.exec(input);
      const octets = match ? match.slice(1).map(Number) : [];
      if (octets.length !== 4 || octets.some((octet) => octet > 255)) {
        return { ok: false, issue: { code: "ipv4Malformed" } };
      }
      return fits(octets.reduce((value, octet) => (value << 8n) | BigInt(octet), 0n), field.length);
    }
    case "mac": {
      if (!MAC.test(input)) return { ok: false, issue: { code: "macMalformed" } };
      return fits(BigInt(`0x${input.replace(/[:-]/g, "")}`), field.length);
    }
    case "checksum": {
      const digits = input.replace(/^0x/i, "");
      const width = Math.ceil(field.length / 4);
      if (!/^[0-9a-f]+$/i.test(digits) || digits.length > width) {
        return { ok: false, issue: { code: "checksumMalformed", digits: width } };
      }
      return fits(BigInt(`0x${digits}`), field.length);
    }
    case "port": {
      if (!INTEGER.test(input)) return { ok: false, issue: { code: "notInteger" } };
      const value = BigInt(input.toLowerCase());
      if (value > 65535n) return { ok: false, issue: { code: "portRange" } };
      return fits(value, field.length);
    }
    default: {
      if (!INTEGER.test(input)) return { ok: false, issue: { code: "notInteger" } };
      return fits(BigInt(input.toLowerCase()), field.length);
    }
  }
}

/**
 * A value written the way the field's control expects it back — the reverse
 * of `parseFieldInput`, used to fill the form from a pasted sequence.
 */
export function formatFieldInput(field: ProtocolField, value: bigint): string {
  switch (findFieldType(field.typeId)?.id) {
    case "flag":
      return value === 0n ? "0" : "1";
    case "enum": {
      const match = enumCodesOf(field).find((code) => code.value === value);
      return match ? match.raw : value.toString();
    }
    case "checksum":
      return toHex(value, field.length);
    case "mac":
    case "ipv4": {
      const formatted = formatFieldValue(field, value);
      return "text" in formatted ? formatted.text : value.toString();
    }
    default:
      return value.toString();
  }
}

/** What a field shows before the student touches it. */
export function defaultFieldInput(field: ProtocolField): string {
  const first = enumCodesOf(field)[0];
  return first ? first.raw : formatFieldInput(field, 0n);
}
