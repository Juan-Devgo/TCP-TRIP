import { rfc, type ToolFoundation } from "@/lib/foundations/contract";
import { RFC } from "@/lib/foundations/references";

const KEY = "tools.ipv4Checksum.foundation";

/** What the IPv4 checksum calculator rests on, shown below the tool. */
export const CHECKSUM_FOUNDATION: ToolFoundation = {
  topics: [
    { key: `${KEY}.sum`, references: [RFC.checksum({ section: "1" }), RFC.ip({ section: "3.1" })] },
    { key: `${KEY}.verify`, references: [RFC.checksum({ section: "1" })] },
    {
      key: `${KEY}.properties`,
      // Section 2 has no anchor in the plain-text RFC: it starts on page 2.
      references: [RFC.checksum({ section: "2", page: 2 })],
    },
    { key: `${KEY}.headerOnly`, references: [RFC.ip({ section: "3.1" })] },
    {
      key: `${KEY}.diffServ`,
      references: [
        rfc(
          2474,
          "Definition of the Differentiated Services Field (DS Field) in the IPv4 and IPv6 Headers",
          { section: "3" },
        ),
        rfc(3168, "The Addition of Explicit Congestion Notification (ECN) to IP", {
          section: "5",
        }),
      ],
    },
  ],
};
