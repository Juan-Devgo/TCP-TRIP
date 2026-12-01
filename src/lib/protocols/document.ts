/**
 * The saved protocol as the client reads it back: the precise version of the
 * server's `ProtocolDocumentShape`, and the two conversions between it and the
 * in-memory `Protocol`.
 *
 * Shared by every tool that reads a saved protocol — the builder writes it,
 * the encoder and decoder read it — so it sits next to the model in `lib/`.
 */

import { PROTOCOL_SCHEMA_VERSION } from "@/lib/protocols/contract";
import {
  DEFAULT_RULER_WIDTH,
  isRulerWidth,
  listFields,
  totalBits,
  type Protocol,
} from "@/lib/protocols/model";

export { PROTOCOL_SCHEMA_VERSION } from "@/lib/protocols/contract";

export type ProtocolDocument = {
  version: number;
  name: string;
  rulerWidth: number;
  totalBits: number;
  fieldCount: number;
  nodes: Protocol["nodes"];
};

export function toProtocolDocument(protocol: Protocol): ProtocolDocument {
  return {
    version: PROTOCOL_SCHEMA_VERSION,
    name: protocol.name.trim(),
    rulerWidth: protocol.rulerWidth,
    totalBits: totalBits(protocol),
    fieldCount: listFields(protocol).length,
    nodes: protocol.nodes,
  };
}

/** The inverse, so a saved or exported document comes back in. */
export function fromProtocolDocument(document: ProtocolDocument): Protocol {
  return {
    name: document.name,
    rulerWidth: isRulerWidth(document.rulerWidth)
      ? document.rulerWidth
      : DEFAULT_RULER_WIDTH,
    nodes: document.nodes,
  };
}
