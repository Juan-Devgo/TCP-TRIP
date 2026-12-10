import { useTranslation } from "react-i18next";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { VlsmResult } from "@/features/ipv4-calculator/lib/vlsm";
import { formatIpv4, parseIpv4 } from "@/features/ipv4-calculator/lib/ipv4";
import { cn } from "@/lib/utils";

/**
 * Fill for each allocation, by its position in address order: the chart
 * tokens, which are themed and distinct from the brand inks the readout uses.
 */
export const SEGMENT_FILLS = [
  "bg-chart-1",
  "bg-chart-2",
  "bg-chart-3",
  "bg-chart-4",
  "bg-chart-5",
] as const;

export function segmentFill(position: number): string {
  return SEGMENT_FILLS[position % SEGMENT_FILLS.length]!;
}

type Segment =
  | { kind: "allocation"; position: number; offset: number; size: number; label: string }
  | { kind: "free"; offset: number; size: number };

/**
 * The network drawn to scale: one bar, one stretch per allocated block in the
 * order the addresses run, and the unallocated space between them. Makes the
 * point the table cannot: how much each requirement costs, and where the
 * space left over sits.
 */
export function AddressSpaceBar({ result }: { result: VlsmResult }) {
  const { t } = useTranslation();
  const base = parseIpv4(result.network.networkAddress);

  const segments: Segment[] = [
    ...result.allocations.map(
      (allocation, position): Segment => ({
        kind: "allocation",
        position,
        offset: allocation.offset,
        size: allocation.blockSize,
        label: `${allocation.name} · ${allocation.subnet.networkAddress}/${allocation.subnet.prefix}`,
      }),
    ),
    ...mergeFree(result.free),
  ].sort((a, b) => a.offset - b.offset);

  return (
    <div className="flex flex-col gap-1">
      <ol
        aria-label={t("tools.ipv4Calculator.vlsm.barLabel")}
        className="not-typeset flex h-8 w-full overflow-hidden rounded-md border bg-background"
      >
        {segments.map((segment) => {
          const first = formatIpv4(base + segment.offset);
          const last = formatIpv4(base + segment.offset + segment.size - 1);
          const description =
            segment.kind === "allocation"
              ? segment.label
              : t("tools.ipv4Calculator.vlsm.freeSegment", {
                  count: segment.size,
                  size: segment.size.toLocaleString(),
                });

          return (
            <Tooltip key={`${segment.kind}-${segment.offset}`}>
              <TooltipTrigger
                render={
                  <li
                    style={{ width: `${(segment.size / result.totalAddresses) * 100}%` }}
                    className={cn(
                      "h-full min-w-px border-r border-background last:border-r-0",
                      segment.kind === "allocation"
                        ? segmentFill(segment.position)
                        : "bg-muted",
                    )}
                  />
                }
              >
                <span className="sr-only">
                  {description}: {first} — {last}
                </span>
              </TooltipTrigger>
              <TooltipContent>
                <p className="font-medium">{description}</p>
                <p className="font-mono text-xs">
                  {first} — {last}
                </p>
              </TooltipContent>
            </Tooltip>
          );
        })}
      </ol>
      <div className="flex justify-between font-mono text-xs text-muted-foreground">
        <span>{result.network.networkAddress}</span>
        <span>{result.network.broadcastAddress}</span>
      </div>
    </div>
  );
}

/** Adjacent free blocks drawn as one stretch: the bar shows space, not CIDR. */
function mergeFree(free: VlsmResult["free"]): Segment[] {
  const merged: Segment[] = [];
  for (const block of free) {
    const previous = merged[merged.length - 1];
    if (previous && previous.offset + previous.size === block.offset) {
      previous.size += block.size;
    } else {
      merged.push({ kind: "free", offset: block.offset, size: block.size });
    }
  }
  return merged;
}
