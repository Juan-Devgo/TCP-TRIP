import type { FoundationTopic } from "@/lib/foundations/contract";
import { DOCUMENTS, RFC } from "@/lib/foundations/references";

/**
 * Foundation topics the three protocol tools share — builder, encoder and
 * decoder read and write the same diagrams with the same field types. Each
 * tool composes its foundation from these plus its own topics (a feature
 * never imports another feature, so the shared ones live here).
 */

const KEY = "tools.protocolTools.foundation";

/** How a header diagram is read: 32-bit rows, bit 0 the most significant. */
export const DIAGRAM_TOPIC: FoundationTopic = {
  key: `${KEY}.diagram`,
  references: [RFC.ip({ section: "3.1" }), RFC.ipTransmissionOrder()],
};

/** Unsigned integers, flags, enumerations, reserved bits and checksums. */
export const FIELD_TYPES_TOPIC: FoundationTopic = {
  key: `${KEY}.fieldTypes`,
  references: [
    RFC.ip({ section: "3.1" }),
    DOCUMENTS.ianaProtocolNumbers,
    RFC.checksum({ section: "1" }),
  ],
};

/** The fixed-width address types: MAC (48), IPv4 (32) and port (16). */
export const ADDRESSES_TOPIC: FoundationTopic = {
  key: `${KEY}.addresses`,
  references: [
    RFC.ieee802({ section: "2.1" }),
    RFC.ip({ section: "3.2" }),
    RFC.tcp({ section: "3.1" }),
    RFC.ports({ section: "6" }),
  ],
};

/** Why a header ends on a byte (and in IPv4, a 32-bit) boundary. */
export const PADDING_TOPIC: FoundationTopic = {
  key: `${KEY}.padding`,
  references: [RFC.ip({ section: "3.1" }), RFC.dataEncodings({ section: "8" })],
};
