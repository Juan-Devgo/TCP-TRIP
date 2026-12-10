/**
 * Domain logic of the hash calculator: SHA digests of a text and the two ways
 * of writing them. Built on the platform only — Web Crypto (`crypto.subtle`)
 * and `TextEncoder` exist in every browser the SPA targets and in Bun, so the
 * same module runs in the tool and in its tests with no dependency.
 *
 * The algorithms are the SHA family of FIPS 180-4 (also published as RFC
 * 6234); base64 is the standard alphabet with `=` padding of RFC 4648 section 4.
 */

/** In table order: the order a student meets them, smallest digest first. */
export const HASH_ALGORITHMS = ["SHA-1", "SHA-256", "SHA-384", "SHA-512"] as const;

export type HashAlgorithm = (typeof HASH_ALGORITHMS)[number];

/** Digest size fixed by FIPS 180-4, independent of the input's length. */
export const DIGEST_BITS: Record<HashAlgorithm, number> = {
  "SHA-1": 160,
  "SHA-256": 256,
  "SHA-384": 384,
  "SHA-512": 512,
};

/** SHA-1 collisions are practical (RFC 6194): computed, but flagged. */
export const DEPRECATED_ALGORITHMS: ReadonlySet<HashAlgorithm> = new Set(["SHA-1"]);

export const DIGEST_ENCODINGS = ["hex", "base64"] as const;

export type DigestEncoding = (typeof DIGEST_ENCODINGS)[number];

export function isDigestEncoding(value: unknown): value is DigestEncoding {
  return DIGEST_ENCODINGS.includes(value as DigestEncoding);
}

export type Digests = Record<HashAlgorithm, Uint8Array>;

/**
 * Web Crypto is only exposed in a secure context (HTTPS or localhost). A page
 * served over plain HTTP from another host has no `crypto.subtle` at all.
 */
export function isDigestSupported(): boolean {
  return typeof globalThis.crypto?.subtle?.digest === "function";
}

/** The digest of the text's exact UTF-8 bytes — nothing is trimmed. */
export async function digest(text: string, algorithm: HashAlgorithm): Promise<Uint8Array> {
  const bytes = new TextEncoder().encode(text);
  return new Uint8Array(await crypto.subtle.digest(algorithm, bytes));
}

/** Every algorithm at once, so ticking a checkbox never waits on a hash. */
export async function digestAll(text: string): Promise<Digests> {
  const entries = await Promise.all(
    HASH_ALGORITHMS.map(async (algorithm) => [algorithm, await digest(text, algorithm)] as const),
  );
  return Object.fromEntries(entries) as Digests;
}

/** Lowercase, two digits per byte — the form `sha256sum` prints. */
export function toHex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
  return out;
}

/** Standard base64 alphabet with `=` padding (RFC 4648 section 4). */
export function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function encodeDigest(bytes: Uint8Array, encoding: DigestEncoding): string {
  return encoding === "hex" ? toHex(bytes) : toBase64(bytes);
}

/**
 * Characters a digest of `byteLength` bytes takes once written: two per byte
 * in hex, four per started group of three bytes in base64.
 */
export function encodedLength(byteLength: number, encoding: DigestEncoding): number {
  return encoding === "hex" ? byteLength * 2 : Math.ceil(byteLength / 3) * 4;
}

/** The downloadable `.txt`: one `SHA-256: <digest>` line per algorithm. */
export function formatDigestFile(
  digests: Digests,
  algorithms: readonly HashAlgorithm[],
  encoding: DigestEncoding,
): string {
  return HASH_ALGORITHMS.filter((algorithm) => algorithms.includes(algorithm))
    .map((algorithm) => `${algorithm}: ${encodeDigest(digests[algorithm], encoding)}\n`)
    .join("");
}
