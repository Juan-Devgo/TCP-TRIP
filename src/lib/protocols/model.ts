/**
 * The schema behind the RFC-style diagram: a protocol is an ordered list of
 * fields, each one a run of bits, and the diagram is that list laid out against
 * a ruler of a fixed width — exactly how RFC 791 draws a header.
 *
 * This is the part of the model every protocol tool reads — the builder that
 * edits it, the encoder and decoder that fill it with values — so it lives in
 * `lib/` and not in a feature. The editing operations stay with the builder
 * (`src/features/protocol-builder/lib/protocol.ts`), which re-exports this.
 *
 * Everything here is pure and framework-free.
 */

import { PROTOCOL_RULER_WIDTHS } from "@/lib/protocols/contract";

/** The ruler presets. Shrinking re-wraps the fields; it never truncates them. */
export const RULER_WIDTHS = PROTOCOL_RULER_WIDTHS;

export type RulerWidth = (typeof RULER_WIDTHS)[number];

export const DEFAULT_RULER_WIDTH: RulerWidth = 32;

export const MIN_FIELD_LENGTH = 1;
/** A field may outgrow the ruler — it wraps — but not without bound. */
export const MAX_FIELD_LENGTH = 256;
export const DEFAULT_FIELD_LENGTH = 8;
/** Composite members start narrow: a group is usually flags or small codes. */
export const DEFAULT_GROUP_CHILD_LENGTH = 4;

export function isRulerWidth(value: number): value is RulerWidth {
  return (RULER_WIDTHS as readonly number[]).includes(value);
}

/**
 * One cell of the diagram. A cell exists before it means anything: `typeId`
 * is `null` while it is still the `Free` slot the author dropped on the canvas.
 */
export type ProtocolField = {
  id: string;
  typeId: string | null;
  name: string;
  meaning: string;
  length: number;
  documentation: string;
  /** Extra values the field type asked for, keyed by option id. */
  options: Record<string, string>;
};

/** A field standing on its own. */
export type SingleNode = {
  kind: "single";
  id: string;
  field: ProtocolField;
};

/**
 * A named run of contiguous fields — «Flags» over its three bits. The group
 * owns the name and the meaning; each member is still defined on its own.
 */
export type GroupNode = {
  kind: "group";
  id: string;
  name: string;
  meaning: string;
  documentation: string;
  children: ProtocolField[];
};

export type ProtocolNode = SingleNode | GroupNode;

export type Protocol = {
  name: string;
  rulerWidth: RulerWidth;
  nodes: ProtocolNode[];
};

export function createProtocol(): Protocol {
  return { name: "", rulerWidth: DEFAULT_RULER_WIDTH, nodes: [] };
}

export function createField(id: string, length = DEFAULT_FIELD_LENGTH): ProtocolField {
  return {
    id,
    typeId: null,
    name: "",
    meaning: "",
    length,
    documentation: "",
    options: {},
  };
}

/** A cell nobody has given a type to yet: the diagram shows it as `Free`. */
export function isFreeField(field: ProtocolField): boolean {
  return field.typeId === null;
}

// --- reading --------------------------------------------------------------

/** A field together with the group it belongs to, if any. */
export type FieldEntry = {
  field: ProtocolField;
  group: GroupNode | null;
  /** Last member of its group — the cell that carries the `+` button. */
  lastOfGroup: boolean;
};

/** Every field in diagram order, groups flattened into their members. */
export function listFields(protocol: Protocol): FieldEntry[] {
  const entries: FieldEntry[] = [];
  for (const node of protocol.nodes) {
    if (node.kind === "single") {
      entries.push({ field: node.field, group: null, lastOfGroup: false });
      continue;
    }
    node.children.forEach((field, index) => {
      entries.push({
        field,
        group: node,
        lastOfGroup: index === node.children.length - 1,
      });
    });
  }
  return entries;
}

export function findFieldEntry(
  protocol: Protocol,
  fieldId: string,
): FieldEntry | undefined {
  return listFields(protocol).find((entry) => entry.field.id === fieldId);
}

export function findGroup(protocol: Protocol, groupId: string): GroupNode | undefined {
  const node = protocol.nodes.find((candidate) => candidate.id === groupId);
  return node?.kind === "group" ? node : undefined;
}

export function totalBits(protocol: Protocol): number {
  return listFields(protocol).reduce((sum, entry) => sum + entry.field.length, 0);
}

export function isEmpty(protocol: Protocol): boolean {
  return protocol.nodes.length === 0 && protocol.name.trim() === "";
}

// --- layout ---------------------------------------------------------------

/**
 * One field's share of one row. A field wider than what is left in the row is
 * cut here and continued on the next, the way a real RFC diagram draws it.
 */
export type FieldSegment = {
  fieldId: string;
  groupId: string | null;
  /** Absolute bit offset where this segment starts. */
  offset: number;
  /** Bits drawn in this row. */
  length: number;
  /** Continues a field that started on an earlier row. */
  continued: boolean;
  /** The field carries on into the next row. */
  continues: boolean;
  /** Where the whole field starts, for the cell's offset label. */
  fieldOffset: number;
  /** The whole field's length, which is what the cell reports. */
  fieldLength: number;
  /** First member of its group: the cell that shows the group name. */
  firstOfGroup: boolean;
  /** Last member of its group: the cell that carries the `+` button. */
  lastOfGroup: boolean;
};

export type LayoutRow = {
  index: number;
  /** Absolute bit offset of the row's first column. */
  startBit: number;
  segments: FieldSegment[];
};

/**
 * Flows the fields across rows of `rulerWidth` bits. Nothing here depends on
 * pixels: the row is a grid of `rulerWidth` columns and a segment spans
 * `length` of them, which is what keeps a cell aligned with the ruler above it.
 */
export function layoutProtocol(protocol: Protocol): LayoutRow[] {
  const width = protocol.rulerWidth;
  const rows: LayoutRow[] = [];
  let cursor = 0;

  function rowAt(index: number): LayoutRow {
    while (rows.length <= index) {
      rows.push({ index: rows.length, startBit: rows.length * width, segments: [] });
    }
    return rows[index]!;
  }

  for (const entry of listFields(protocol)) {
    const fieldOffset = cursor;
    let remaining = entry.field.length;
    let continued = false;

    while (remaining > 0) {
      const room = width - (cursor % width);
      const take = Math.min(room, remaining);
      remaining -= take;

      rowAt(Math.floor(cursor / width)).segments.push({
        fieldId: entry.field.id,
        groupId: entry.group?.id ?? null,
        offset: cursor,
        length: take,
        continued,
        continues: remaining > 0,
        fieldOffset,
        fieldLength: entry.field.length,
        firstOfGroup:
          entry.group !== null && entry.group.children[0]?.id === entry.field.id,
        lastOfGroup: entry.lastOfGroup,
      });

      cursor += take;
      continued = true;
    }
  }

  return rows;
}
