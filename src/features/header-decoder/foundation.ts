import type { ToolFoundation } from "@/lib/foundations/contract";
import { DOCUMENTS, RFC } from "@/lib/foundations/references";
import { ADDRESSES_TOPIC, DIAGRAM_TOPIC, FIELD_TYPES_TOPIC } from "@/lib/protocols/foundation";

const KEY = "tools.headerDecoder.foundation";

/** What the header decoder rests on, shown below the tool. */
export const HEADER_DECODER_FOUNDATION: ToolFoundation = {
  topics: [
    {
      key: `${KEY}.decoding`,
      references: [RFC.ipTransmissionOrder(), RFC.dataEncodings({ section: "8" })],
    },
    {
      key: `${KEY}.validation`,
      references: [
        // 1.2.2 has no anchor in the plain-text RFC: it starts on page 12.
        RFC.hostRequirements({ section: "1.2.2", page: 12 }),
        RFC.ip({ section: "3.1" }),
        DOCUMENTS.ianaProtocolNumbers,
      ],
    },
    DIAGRAM_TOPIC,
    FIELD_TYPES_TOPIC,
    ADDRESSES_TOPIC,
  ],
};
