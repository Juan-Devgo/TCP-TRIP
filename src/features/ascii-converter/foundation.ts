import { rfc, type ToolFoundation } from "@/lib/foundations/contract";
import { DOCUMENTS, RFC } from "@/lib/foundations/references";

const KEY = "tools.asciiConverter.foundation";

/** What the ASCII / UTF-8 converter rests on, shown below the tool. */
export const ASCII_FOUNDATION: ToolFoundation = {
  topics: [
    {
      key: `${KEY}.ascii`,
      references: [
        // The 7-bit code inside an 8-bit byte is stated before section 1.
        RFC.ascii(),
        RFC.ascii({ section: "2" }),
        RFC.ascii({ section: "5.2" }),
      ],
    },
    { key: `${KEY}.eightBit`, references: [DOCUMENTS.unicodeLatin1, RFC.ascii({ section: "2" })] },
    {
      key: `${KEY}.utf8`,
      references: [RFC.utf8({ section: "3" }), RFC.utf8({ section: "4" }), DOCUMENTS.unicode],
    },
    {
      key: `${KEY}.network`,
      references: [rfc(2277, "IETF Policy on Character Sets and Languages", { section: "3.1" })],
    },
  ],
};
