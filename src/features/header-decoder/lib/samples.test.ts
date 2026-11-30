import { describe, expect, test } from "bun:test";

import { DECODER_SAMPLES } from "@/features/header-decoder/lib/samples";
import { decodeHeader, parseHexSequence } from "@/lib/protocols/codec";
import { buildExampleProtocol, PROTOCOL_EXAMPLES } from "@/lib/protocols/examples";

const t = (key: string) => key;

function decode(index: number) {
  const sample = DECODER_SAMPLES[index]!;
  const example = PROTOCOL_EXAMPLES.find((candidate) => candidate.id === sample.protocolId)!;
  const parsed = parseHexSequence(sample.hex);
  if (!parsed.ok) throw new Error("Sample is not hex");
  return decodeHeader(buildExampleProtocol(example, t), parsed.bytes);
}

describe("decoder samples", () => {
  test("every sample names an example protocol", () => {
    for (const sample of DECODER_SAMPLES) {
      expect(PROTOCOL_EXAMPLES.some((example) => example.id === sample.protocolId)).toBe(true);
    }
  });

  test("each sample shows the case it is there for", () => {
    expect(decode(0).valid).toBe(true);
    expect(decode(1).payload.length).toBeGreaterThan(0);
    expect(decode(2).short).not.toBeNull();
    expect(decode(3).fields.some((field) => field.issue?.code === "enumUndefined")).toBe(true);
  });
});
