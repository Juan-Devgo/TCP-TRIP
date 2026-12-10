import { rfc, type ToolFoundation } from "@/lib/foundations/contract";
import { DOCUMENTS, RFC } from "@/lib/foundations/references";

const KEY = "tools.hashCalculator.foundation";

/** What the hash calculator rests on, shown below the tool. */
export const HASH_FOUNDATION: ToolFoundation = {
  topics: [
    { key: `${KEY}.digest`, references: [DOCUMENTS.fips1804, RFC.sha({ section: "1" })] },
    { key: `${KEY}.bytes`, references: [RFC.utf8({ section: "3" })] },
    { key: `${KEY}.blocks`, references: [RFC.sha({ section: "4" }), DOCUMENTS.fips1804] },
    {
      key: `${KEY}.encodings`,
      references: [RFC.dataEncodings({ section: "8" }), RFC.dataEncodings({ section: "4" })],
    },
    {
      key: `${KEY}.sha1`,
      references: [
        rfc(6194, "Security Considerations for the SHA-0 and SHA-1 Message-Digest Algorithms", {
          section: "3.1",
        }),
      ],
    },
  ],
};
