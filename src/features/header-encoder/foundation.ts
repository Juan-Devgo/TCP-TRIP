import type { ToolFoundation } from "@/lib/foundations/contract";
import { RFC } from "@/lib/foundations/references";
import { ADDRESSES_TOPIC, DIAGRAM_TOPIC, FIELD_TYPES_TOPIC } from "@/lib/protocols/foundation";

/** What the header encoder rests on, shown below the tool. */
export const HEADER_ENCODER_FOUNDATION: ToolFoundation = {
  topics: [
    {
      key: "tools.headerEncoder.foundation.encoding",
      references: [RFC.ipTransmissionOrder(), RFC.dataEncodings({ section: "8" })],
    },
    DIAGRAM_TOPIC,
    FIELD_TYPES_TOPIC,
    ADDRESSES_TOPIC,
  ],
};
