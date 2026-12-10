import type { ToolFoundation } from "@/lib/foundations/contract";
import {
  ADDRESSES_TOPIC,
  DIAGRAM_TOPIC,
  FIELD_TYPES_TOPIC,
  PADDING_TOPIC,
} from "@/lib/protocols/foundation";

/** What the protocol builder rests on, shown below the tool. */
export const PROTOCOL_BUILDER_FOUNDATION: ToolFoundation = {
  topics: [DIAGRAM_TOPIC, FIELD_TYPES_TOPIC, ADDRESSES_TOPIC, PADDING_TOPIC],
};
