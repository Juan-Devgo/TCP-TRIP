import { rfc, type ToolFoundation } from "@/lib/foundations/contract";
import { RFC } from "@/lib/foundations/references";

const KEY = "tools.ipv4Fragmentation.foundation";

/** What the fragmentation calculator rests on, shown below the tool. */
export const FRAGMENTATION_FOUNDATION: ToolFoundation = {
  topics: [
    {
      key: `${KEY}.when`,
      references: [RFC.ip({ section: "2.3" }), RFC.ip({ section: "3.2" })],
    },
    { key: `${KEY}.offset`, references: [RFC.ip({ section: "3.1" }), RFC.ip({ section: "3.2" })] },
    { key: `${KEY}.copied`, references: [RFC.ip({ section: "3.1" }), RFC.ip({ section: "3.2" })] },
    {
      key: `${KEY}.avoided`,
      references: [
        rfc(1191, "Path MTU Discovery", { section: "2" }),
        rfc(8900, "IP Fragmentation Considered Fragile", { section: "3" }),
      ],
    },
  ],
};
