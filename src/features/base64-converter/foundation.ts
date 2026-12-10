import { rfc, type ToolFoundation } from "@/lib/foundations/contract";
import { RFC } from "@/lib/foundations/references";

const KEY = "tools.base64Converter.foundation";

const mime = (section: string) =>
  rfc(
    2045,
    "Multipurpose Internet Mail Extensions (MIME) Part One: Format of Internet Message Bodies",
    { section },
  );

const basicAuth = (section: string) =>
  rfc(7617, "The 'Basic' HTTP Authentication Scheme", { section });

/** What the Base64 encoder and decoder rests on, shown below the tool. */
export const BASE64_FOUNDATION: ToolFoundation = {
  topics: [
    { key: `${KEY}.alphabet`, references: [RFC.dataEncodings({ section: "4" })] },
    {
      key: `${KEY}.padding`,
      references: [RFC.dataEncodings({ section: "3.2" }), RFC.dataEncodings({ section: "4" })],
    },
    { key: `${KEY}.nonAlphabet`, references: [RFC.dataEncodings({ section: "3.3" })] },
    { key: `${KEY}.utf8`, references: [RFC.utf8({ section: "3" })] },
    { key: `${KEY}.mime`, references: [mime("6.8")] },
    { key: `${KEY}.httpBasic`, references: [basicAuth("2")] },
    {
      key: `${KEY}.notEncryption`,
      references: [RFC.dataEncodings({ section: "12" }), basicAuth("4")],
    },
  ],
};
