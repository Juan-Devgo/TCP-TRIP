/**
 * The pure half of `Mis Protocolos`: ordering, grouping and the size summary
 * each card prints. No React, so it is tested on its own.
 */

import { MAX_PROTOCOL_NAME_LENGTH } from "@/lib/protocols/contract";
import { fromProtocolDocument, type ProtocolDocument } from "@/lib/protocols/document";
import { listFields, totalBits } from "@/lib/protocols/model";

/** The slice of a saved protocol the listing reads. */
type Listed = { updatedAt: string; copied: boolean };

/** Most recently edited first; the input is left untouched. */
export function byLastEdited<T extends Listed>(protocols: readonly T[]): T[] {
  return [...protocols].sort(
    (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
  );
}

export type ProtocolOrigin = "own" | "copied";

/**
 * The `Por origen` view: what the user designed, then what they added from a
 * share link, each by last edit. A group with nothing in it is left out.
 */
export function groupByOrigin<T extends Listed>(
  protocols: readonly T[],
): { origin: ProtocolOrigin; items: T[] }[] {
  const sorted = byLastEdited(protocols);
  const groups: { origin: ProtocolOrigin; items: T[] }[] = [
    { origin: "own", items: sorted.filter((protocol) => !protocol.copied) },
    { origin: "copied", items: sorted.filter((protocol) => protocol.copied) },
  ];
  return groups.filter((group) => group.items.length > 0);
}

export type ProtocolSize = {
  fields: number;
  bits: number;
  /** Whole bytes the header occupies: a trailing partial byte still counts. */
  bytes: number;
  rulerWidth: number;
};

/** What a card says about a protocol without opening it. */
export function protocolSize(document: ProtocolDocument): ProtocolSize {
  const protocol = fromProtocolDocument(document);
  const bits = totalBits(protocol);
  return {
    fields: listFields(protocol).length,
    bits,
    bytes: Math.ceil(bits / 8),
    rulerWidth: protocol.rulerWidth,
  };
}

/**
 * The name a duplicate gets, `format` being the localized «<nombre> (copia)».
 * The original name is shortened, never the suffix, so the result still fits
 * the server's limit and still reads as a copy.
 */
export function duplicateName(name: string, format: (name: string) => string): string {
  const trimmed = name.trim();
  const overhead = format("").length;
  const room = Math.max(0, MAX_PROTOCOL_NAME_LENGTH - overhead);
  return format(trimmed.length > room ? trimmed.slice(0, room).trimEnd() : trimmed);
}
