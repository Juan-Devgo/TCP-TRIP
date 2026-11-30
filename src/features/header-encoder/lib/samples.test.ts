import { describe, expect, test } from "bun:test";

import { ENCODER_SAMPLES } from "@/features/header-encoder/lib/samples";
import { decodeHeader, headerSize, parseHexSequence } from "@/lib/protocols/codec";
import { buildExampleProtocol, PROTOCOL_EXAMPLES } from "@/lib/protocols/examples";

const t = (key: string) => key;

describe("encoder samples", () => {
  test("each one is exactly a valid header of its example protocol", () => {
    for (const sample of ENCODER_SAMPLES) {
      const example = PROTOCOL_EXAMPLES.find((candidate) => candidate.id === sample.protocolId);
      expect(example).toBeDefined();
      const protocol = buildExampleProtocol(example!, t);
      const parsed = parseHexSequence(sample.hex);
      if (!parsed.ok) throw new Error(`${sample.protocolId} is not hex`);
      expect(parsed.bytes.length).toBe(headerSize(protocol).headerBytes);
      expect(decodeHeader(protocol, parsed.bytes).valid).toBe(true);
    }
  });
});
