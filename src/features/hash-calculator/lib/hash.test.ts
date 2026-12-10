import { describe, expect, test } from "bun:test";

import {
  DIGEST_BITS,
  HASH_ALGORITHMS,
  digest,
  digestAll,
  encodeDigest,
  encodedLength,
  formatDigestFile,
  isDigestEncoding,
  toBase64,
  toHex,
} from "./hash";

/** The one-block "abc" vectors of FIPS 180-4. */
const ABC: Record<(typeof HASH_ALGORITHMS)[number], string> = {
  "SHA-1": "a9993e364706816aba3e25717850c26c9cd0d89d",
  "SHA-256": "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  "SHA-384":
    "cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7",
  "SHA-512":
    "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f",
};

describe("digest", () => {
  test.each([...HASH_ALGORITHMS])("%s matches the FIPS 180-4 vector for abc", async (algorithm) => {
    expect(toHex(await digest("abc", algorithm))).toBe(ABC[algorithm]);
  });

  test("the empty string has a digest", async () => {
    expect(toHex(await digest("", "SHA-256"))).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
  });

  test("hashes the exact UTF-8 bytes, trailing newline included", async () => {
    const plain = toHex(await digest("hola", "SHA-256"));
    expect(toHex(await digest("hola\n", "SHA-256"))).not.toBe(plain);
    expect(toHex(await digest(" hola", "SHA-256"))).not.toBe(plain);
  });

  test("encodes non-ASCII text as UTF-8, not Latin-1", async () => {
    // `ñ` is C3 B1 in UTF-8; its SHA-1 is the one `printf 'ñ' | sha1sum` prints.
    expect(toHex(await digest("ñ", "SHA-1"))).toBe(
      toHex(new Uint8Array(await crypto.subtle.digest("SHA-1", new Uint8Array([0xc3, 0xb1])))),
    );
  });

  test("is deterministic and one character changes the whole digest", async () => {
    const a = toHex(await digest("Hola", "SHA-256"));
    expect(toHex(await digest("Hola", "SHA-256"))).toBe(a);
    expect(toHex(await digest("hola", "SHA-256"))).not.toBe(a);
  });
});

describe("digestAll", () => {
  test("returns every algorithm with its fixed length", async () => {
    const digests = await digestAll("una entrada bastante más larga que cualquier resumen".repeat(20));
    for (const algorithm of HASH_ALGORITHMS) {
      expect(digests[algorithm].length * 8).toBe(DIGEST_BITS[algorithm]);
    }
  });
});

describe("encoding", () => {
  test("base64 pads with = per RFC 4648 section 4", async () => {
    const digests = await digestAll("");
    expect(toBase64(digests["SHA-1"])).toBe("2jmj7l5rSw0yVb/vlWAYkK/YBwk=");
    expect(toBase64(digests["SHA-256"])).toBe("47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=");
    expect(toBase64(digests["SHA-384"]).endsWith("=")).toBe(false);
    expect(toBase64(digests["SHA-512"]).endsWith("==")).toBe(true);
  });

  test("encodedLength matches the written digest", async () => {
    const digests = await digestAll("abc");
    for (const algorithm of HASH_ALGORITHMS) {
      const bytes = digests[algorithm];
      expect(encodeDigest(bytes, "hex")).toHaveLength(encodedLength(bytes.length, "hex"));
      expect(encodeDigest(bytes, "base64")).toHaveLength(encodedLength(bytes.length, "base64"));
    }
    expect([20, 32, 48, 64].map((n) => encodedLength(n, "base64"))).toEqual([28, 44, 64, 88]);
  });

  test("isDigestEncoding", () => {
    expect(isDigestEncoding("hex")).toBe(true);
    expect(isDigestEncoding("base64")).toBe(true);
    expect(isDigestEncoding("HEX")).toBe(false);
  });
});

describe("formatDigestFile", () => {
  test("one line per selected algorithm, in table order", async () => {
    const digests = await digestAll("abc");
    expect(formatDigestFile(digests, ["SHA-512", "SHA-1"], "hex")).toBe(
      `SHA-1: ${ABC["SHA-1"]}\nSHA-512: ${ABC["SHA-512"]}\n`,
    );
  });
});
