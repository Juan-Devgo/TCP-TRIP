/**
 * Base64 as RFC 4648, section 4 defines it: the standard alphabet with `=`
 * padding. Pure functions, no React: the component, the breakdown table and
 * the tests all read the same thing.
 *
 * Bytes are the source of truth. Text is only one way of writing them (its
 * UTF-8 encoding) and HEX is another, which is why the decoder returns bytes
 * and leaves to the caller how to show them.
 */

/** RFC 4648, section 4, Table 1: the value of each character is its index. */
export const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

const PAD = "=";

/** How the data pane is written: text (encoded as UTF-8) or raw bytes in HEX. */
export const DATA_MODES = ["text", "hex"] as const;

export type DataMode = (typeof DATA_MODES)[number];

export function isDataMode(value: unknown): value is DataMode {
  return DATA_MODES.includes(value as DataMode);
}

export type Base64ProblemCode =
  /** A character outside the standard alphabet (RFC 4648, section 3.3). */
  | "invalidChar"
  /** A `=` followed by more data: padding only closes the string (RFC 4648, section 3.2). */
  | "misplacedPadding"
  /** A third `=`: the last group carries two at most (RFC 4648, section 3.2). */
  | "tooMuchPadding"
  /** The characters do not close a group of 4 (RFC 4648, section 4). */
  | "badLength"
  /** A character that is not a hexadecimal digit, in the HEX data pane. */
  | "invalidHex";

/**
 * Why an input could not be read in full. Carries a code instead of a message:
 * the component owns the translated copy, and re-renders it when the language
 * changes.
 */
export type Base64Problem = {
  code: Base64ProblemCode;
  /** The offending character, when there is one. */
  char?: string;
  /** 1-based position of `char` in the input, counted by character. */
  position?: number;
  /** Characters counted for `badLength` (whitespace excluded). */
  count?: number;
};

/** What reading an input gives: the bytes read, and why it stopped early, if it did. */
export type ReadResult = {
  bytes: Uint8Array;
  problem: Base64Problem | null;
};

const WHITESPACE = /\s/;

/** Encode bytes with the standard alphabet, padding the last group with `=`. */
export function encodeBase64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const group = bytes.subarray(i, i + 3);
    for (const sextet of groupSextets(Array.from(group))) {
      out += sextet.kind === "data" ? sextet.char : PAD;
    }
  }
  return out;
}

/**
 * Decode a Base64 string. Whitespace (spaces, tabs, line breaks) is skipped,
 * as MIME bodies wrap their lines. On a problem the result carries the bytes
 * of every complete group of 4 characters read before it — a partial result
 * the student can still compare against.
 */
export function decodeBase64(input: string): ReadResult {
  /** The symbols read so far, whitespace removed, `=` kept. */
  const symbols: string[] = [];
  let padding = 0;
  let position = 0;

  for (const char of input) {
    position += 1;
    if (WHITESPACE.test(char)) continue;

    if (char === PAD) {
      padding += 1;
      if (padding > 2) {
        return partial(symbols, { code: "tooMuchPadding", char, position });
      }
      symbols.push(char);
      continue;
    }

    if (!ALPHABET.includes(char)) {
      return partial(symbols, { code: "invalidChar", char, position });
    }

    if (padding > 0) {
      // The data after a `=` is the problem; the `=` itself closed a group.
      return partial(symbols, { code: "misplacedPadding", char, position });
    }

    symbols.push(char);
  }

  if (symbols.length % 4 !== 0) {
    return partial(symbols, { code: "badLength", count: symbols.length });
  }

  return { bytes: decodeGroups(symbols), problem: null };
}

/** The bytes of the complete groups in `symbols`, with the problem that stopped the reading. */
function partial(symbols: string[], problem: Base64Problem): ReadResult {
  const complete = symbols.slice(0, symbols.length - (symbols.length % 4));
  return { bytes: decodeGroups(complete), problem };
}

/**
 * Decode complete groups of 4 symbols. A group with one `=` carries 18 bits
 * (2 bytes) and one with two carries 12 (1 byte); the bits that do not reach a
 * full byte are the zeros the encoder added, and are dropped.
 */
function decodeGroups(symbols: string[]): Uint8Array {
  const out: number[] = [];

  for (let i = 0; i < symbols.length; i += 4) {
    const group = symbols.slice(i, i + 4).filter((symbol) => symbol !== PAD);
    let bits = 0;
    for (const symbol of group) bits = (bits << 6) | ALPHABET.indexOf(symbol);

    const bitCount = group.length * 6;
    const byteCount = Math.floor(bitCount / 8);
    // Drop the padding zeros so the bytes sit at the low end of `bits`.
    bits >>= bitCount - byteCount * 8;
    for (let b = byteCount - 1; b >= 0; b -= 1) out.push((bits >> (b * 8)) & 0xff);
  }

  return Uint8Array.from(out);
}

/** Characters accepted between bytes in the HEX pane; they carry no information. */
const HEX_SEPARATORS = /[\s:,;-]/;
const HEX_DIGIT = /^[0-9a-fA-F]$/;

/**
 * Read a HEX byte stream. Separators are optional, so `48 6F`, `486f` and
 * `48:6F` give the same bytes. A last lone digit is a byte still being typed:
 * it is ignored, not reported.
 */
export function parseHex(input: string): ReadResult {
  const digits: string[] = [];
  let position = 0;
  let problem: Base64Problem | null = null;

  for (const char of input) {
    position += 1;
    if (HEX_SEPARATORS.test(char)) continue;
    if (!HEX_DIGIT.test(char)) {
      problem = { code: "invalidHex", char, position };
      break;
    }
    digits.push(char);
  }

  const bytes: number[] = [];
  for (let i = 0; i + 1 < digits.length; i += 2) {
    bytes.push(Number.parseInt(`${digits[i]}${digits[i + 1]}`, 16));
  }

  return { bytes: Uint8Array.from(bytes), problem };
}

/** Bytes as HEX pairs, uppercase, one space between bytes: `48 6F 6C 61`. */
export function formatHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).toUpperCase().padStart(2, "0")).join(" ");
}

export function encodeUtf8(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

/**
 * Read bytes as UTF-8. `valid` is false when some sequence is not UTF-8 (the
 * first bytes of an image, a binary header): those come back as `�`, and the
 * caller should say the data is not text rather than pretend it is.
 */
export function decodeUtf8(bytes: Uint8Array): { text: string; valid: boolean } {
  // `ignoreBOM` so EF BB BF is shown, not silently dropped.
  try {
    const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
    return { text, valid: true };
  } catch {
    const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
    return { text, valid: false };
  }
}

/** How bytes are written in a data pane of the given mode. */
export function formatData(bytes: Uint8Array, mode: DataMode): string {
  return mode === "hex" ? formatHex(bytes) : decodeUtf8(bytes).text;
}

/** How a data pane of the given mode is read back into bytes. */
export function readData(value: string, mode: DataMode): ReadResult {
  return mode === "hex" ? parseHex(value) : { bytes: encodeUtf8(value), problem: null };
}

/**
 * One of the 4 characters of a group. A `data` sextet holds `real` bits taken
 * from the bytes and, in the last group, `pad` zero bits the encoder added to
 * complete it; a `padding` sextet has no bits at all and is written `=`.
 */
export type Sextet =
  | { kind: "data"; real: string; pad: string; index: number; char: string }
  | { kind: "padding" };

/** One row of the breakdown: up to 3 bytes and the 4 characters they become. */
export type Base64Group = {
  bytes: number[];
  sextets: Sextet[];
  /** The group is short (1 or 2 bytes), so it carries zero bits and `=`. */
  padded: boolean;
};

/**
 * Cut 1 to 3 bytes into 4 sextets. With 3 bytes the 24 bits fill all four;
 * with fewer, the last data sextet is completed with zeros and the missing
 * ones become `=`.
 */
function groupSextets(bytes: number[]): Sextet[] {
  const bits = bytes.map((byte) => byte.toString(2).padStart(8, "0")).join("");
  const dataSextets = Math.ceil(bits.length / 6);
  const sextets: Sextet[] = [];

  for (let s = 0; s < 4; s += 1) {
    if (s >= dataSextets) {
      sextets.push({ kind: "padding" });
      continue;
    }
    const real = bits.slice(s * 6, s * 6 + 6);
    const pad = "0".repeat(6 - real.length);
    const index = Number.parseInt(real + pad, 2);
    sextets.push({ kind: "data", real, pad, index, char: ALPHABET[index] ?? "" });
  }

  return sextets;
}

/** The first `limit` groups of 3 bytes, cut into sextets, and how many groups there are in all. */
export function breakdown(bytes: Uint8Array, limit: number): { groups: Base64Group[]; total: number } {
  const total = Math.ceil(bytes.length / 3);
  const groups: Base64Group[] = [];

  for (let g = 0; g < Math.min(total, limit); g += 1) {
    const group = Array.from(bytes.subarray(g * 3, g * 3 + 3));
    groups.push({ bytes: group, sextets: groupSextets(group), padded: group.length < 3 });
  }

  return { groups, total };
}

/** What encoding `byteCount` bytes costs: characters, `=` added and growth in percent. */
export function sizeStats(byteCount: number): {
  bytes: number;
  chars: number;
  padding: number;
  growthPercent: number;
} {
  const chars = 4 * Math.ceil(byteCount / 3);
  const padding = (3 - (byteCount % 3)) % 3;
  const growthPercent = byteCount === 0 ? 0 : ((chars - byteCount) / byteCount) * 100;
  return { bytes: byteCount, chars, padding, growthPercent };
}
