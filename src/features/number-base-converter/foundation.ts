import type { ToolFoundation } from "@/lib/foundations/contract";
import { RFC } from "@/lib/foundations/references";

const KEY = "tools.numberBaseConverter.foundation";

/** What the number base converter rests on, shown below the tool. */
export const NUMBER_BASE_FOUNDATION: ToolFoundation = {
  topics: [
    { key: `${KEY}.positional`, references: [RFC.ipTransmissionOrder()] },
    {
      key: `${KEY}.hexadecimal`,
      references: [RFC.dataEncodings({ section: "8" }), RFC.ieee802({ section: "1.1" })],
    },
    {
      key: `${KEY}.octets`,
      references: [RFC.ip({ section: "3.2" }), RFC.cidr({ section: "3.1" })],
    },
    { key: `${KEY}.fieldWidth`, references: [RFC.ip({ section: "3.1" })] },
  ],
};
