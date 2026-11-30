/**
 * The copy both protocol tools say the same way: a sequence that is not hex,
 * one too short for the header, a code the schema never defined. One wording
 * per rule, so the encoder and the decoder never contradict each other.
 */
import type { useTranslation } from "react-i18next";

import { toBinary, toHex, type EnumCode, type HexIssue, type ShortSequence } from "@/lib/protocols/codec";
import type { ProtocolField } from "@/lib/protocols/model";

export type TFunction = ReturnType<typeof useTranslation>["t"];

/**
 * What a diagram cell prints. A field under four bits has no room for `0x…`
 * — and its bits are the clearer reading anyway.
 */
export function cellValue(value: bigint, bits: number): string {
  return bits < 4 ? toBinary(value, bits) : `0x${toHex(value, bits)}`;
}

/** `0000 0000 0011 1100`: bits in nibbles, counted from the right. */
export function groupedBinary(value: bigint, bits: number): string {
  const digits = toBinary(value, bits);
  const head = digits.length % 4;
  const groups = head > 0 ? [digits.slice(0, head)] : [];
  for (let index = head; index < digits.length; index += 4) {
    groups.push(digits.slice(index, index + 4));
  }
  return groups.join(" ");
}

export function hexIssueMessage(t: TFunction, issue: HexIssue): string {
  return issue.code === "invalidChar"
    ? t("tools.protocolTools.errors.invalidChar", { char: issue.char, position: issue.position })
    : t("tools.protocolTools.errors.oddDigits", { digits: issue.digits });
}

export function shortMessage(t: TFunction, short: ShortSequence): string {
  return t("tools.protocolTools.errors.short", {
    missing: short.missingBits,
    field: short.field.name,
    needed: short.needed,
    received: short.received,
  });
}

export function enumUndefinedMessage(
  t: TFunction,
  field: ProtocolField,
  value: bigint,
  codes: EnumCode[],
): string {
  return t("tools.protocolTools.errors.enumUndefined", {
    field: field.name,
    value: value.toString(),
    codes: codes.map((code) => `${code.raw} = ${code.label}`).join(", "),
  });
}

export function reservedMessage(t: TFunction, field: ProtocolField, value: bigint): string {
  return t("tools.protocolTools.warnings.reservedNotZero", {
    field: field.name,
    value: value.toString(),
  });
}
