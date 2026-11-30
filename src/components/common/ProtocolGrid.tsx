import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { BitRuler } from "@/components/common/BitRuler";
import { ACCENT_CELL } from "@/components/common/protocolAccent";
import { PADDING_FIELD_ID } from "@/lib/protocols/codec";
import { findFieldType } from "@/lib/protocols/fieldTypes";
import {
  layoutProtocol,
  listFields,
  type FieldEntry,
  type FieldSegment,
  type GroupNode,
  type LayoutRow,
  type Protocol,
} from "@/lib/protocols/model";
import { cn } from "@/lib/utils";

/** How a cell is marked: what the decoder found, or the encoder's own check. */
export type CellTone = "default" | "error" | "warning" | "missing";

export type GridCell = {
  entry: FieldEntry;
  segment: FieldSegment;
  /**
   * A field cut between rows is drawn once per row; `primary` is its widest
   * piece, the one that carries the value or the input.
   */
  primary: boolean;
  /** The zero bits that complete the last byte (see `withPadding`). */
  padding: boolean;
};

const TONE_CELL: Record<Exclude<CellTone, "default">, string> = {
  error: "border-destructive bg-destructive/10 text-destructive ring-1 ring-destructive",
  warning: "border-warning-ink/60 bg-warning-ink/10 text-warning-ink",
  missing: "border-dashed opacity-40",
};

/** One strip per group per row, above the group's cells. */
type Band = { group: GroupNode; column: number; span: number };

function groupBands(row: LayoutRow, groups: Map<string, GroupNode>): Band[] {
  const bands: Band[] = [];
  for (const segment of row.segments) {
    if (segment.groupId === null) continue;
    const column = segment.offset - row.startBit;
    const open = bands.at(-1);
    if (open && open.group.id === segment.groupId && open.column + open.span === column) {
      open.span += segment.length;
      continue;
    }
    const group = groups.get(segment.groupId);
    if (group) bands.push({ group, column, span: segment.length });
  }
  return bands;
}

/** The widest piece of each field: where its content goes. */
function primarySegments(rows: LayoutRow[]): Set<FieldSegment> {
  const widest = new Map<string, FieldSegment>();
  for (const row of rows) {
    for (const segment of row.segments) {
      const best = widest.get(segment.fieldId);
      if (!best || segment.length > best.length) widest.set(segment.fieldId, segment);
    }
  }
  return new Set(widest.values());
}

/**
 * A saved protocol's diagram with something inside each cell — a decoded
 * value, an input — instead of the builder's editing controls. Same ruler and
 * same wrapping as the builder, so a student recognises the header they drew.
 *
 * The caller decides what a cell shows (`renderCell`) and how it is marked
 * (`toneOf`); this component only lays the cells out.
 */
export function ProtocolGrid({
  protocol,
  label,
  renderCell,
  toneOf,
}: {
  protocol: Protocol;
  /** Names the diagram for a screen reader. */
  label: string;
  renderCell: (cell: GridCell) => ReactNode;
  toneOf?: (fieldId: string) => CellTone;
}) {
  const { t } = useTranslation();
  const rows = layoutProtocol(protocol);
  const primary = primarySegments(rows);
  const entries = new Map(listFields(protocol).map((entry) => [entry.field.id, entry]));
  const groups = new Map<string, GroupNode>();
  for (const node of protocol.nodes) {
    if (node.kind === "group") groups.set(node.id, node);
  }

  const columns = { gridTemplateColumns: `repeat(${protocol.rulerWidth}, minmax(0, 1fr))` };

  return (
    // Below this the columns stop being readable, so the diagram scrolls
    // instead of squeezing thirty-two bits into a phone.
    <div className="overflow-x-auto pb-1">
      <div role="group" aria-label={label} className="m-2 min-w-136">
        <BitRuler width={protocol.rulerWidth} className="mb-1" />

        <div className="flex flex-col gap-1">
          {rows.map((row) => {
            const bands = groupBands(row, groups);
            return (
              <div key={row.index} className="flex flex-col gap-0.5">
                {bands.length > 0 && (
                  <div className="grid gap-1" style={columns}>
                    {bands.map((band) => (
                      <div
                        key={`${band.group.id}-${band.column}`}
                        style={{ gridColumn: `${band.column + 1} / span ${band.span}` }}
                        title={band.group.meaning || band.group.name}
                        className="min-w-0 truncate rounded-t-md border border-b-0 border-secondary/60 bg-secondary/15 px-1 text-[11px] font-semibold text-secondary-ink"
                      >
                        {band.group.name}
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid gap-1" style={columns}>
                  {row.segments.map((segment) => {
                    const entry = entries.get(segment.fieldId);
                    if (!entry) return null;

                    const padding = segment.fieldId === PADDING_FIELD_ID;
                    const tone = toneOf?.(segment.fieldId) ?? "default";
                    const type = findFieldType(entry.field.typeId);
                    const name = padding ? t("tools.protocolTools.padding") : entry.field.name;

                    return (
                      <div
                        key={`${segment.fieldId}-${segment.offset}`}
                        data-tone={tone}
                        title={`${name} · ${t("tools.protocolBuilder.field.bits", {
                          count: segment.fieldLength,
                        })}${entry.field.meaning ? ` — ${entry.field.meaning}` : ""}`}
                        style={{ gridColumn: `span ${segment.length} / span ${segment.length}` }}
                        className={cn(
                          "relative flex min-h-16 min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border px-0.5 py-1 text-center",
                          padding
                            ? "border-dashed border-border bg-muted text-muted-foreground"
                            : ACCENT_CELL[type?.accent ?? "muted"],
                          entry.group && "rounded-t-none",
                          segment.continued && "rounded-l-none border-l-0",
                          segment.continues && "rounded-r-none border-r-0",
                          tone !== "default" && TONE_CELL[tone],
                        )}
                      >
                        {renderCell({
                          entry,
                          segment,
                          primary: primary.has(segment),
                          padding,
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
