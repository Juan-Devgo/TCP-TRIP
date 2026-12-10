/**
 * Variable-length subnetting (VLSM): the student lists the segments of the
 * network and the hosts each one needs, and every segment gets the smallest
 * block that fits it.
 */

import { useId, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Plus, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DataTable, dataTableColumns } from "@/components/ui/data-table";
import { Input } from "@/components/ui/input";
import { NumberInput } from "@/components/ui/number-input";
import {
  AddressSpaceBar,
  segmentFill,
} from "@/features/ipv4-calculator/components/AddressSpaceBar";
import {
  ipv4ErrorMessage,
  PrefixField,
  SubnetDetails,
} from "@/features/ipv4-calculator/components/readout";
import {
  isValidIpv4,
  isValidMask,
} from "@/features/ipv4-calculator/lib/ipv4";
import {
  allocateVlsm,
  type VlsmAllocation,
  type VlsmResult,
} from "@/features/ipv4-calculator/lib/vlsm";
import { cn } from "@/lib/utils";

/** Enough for any network a course draws on the board. */
export const MAX_REQUIREMENTS = 32;

/** One row of the requirement list, as typed. */
export type RequirementDraft = { id: number; name: string; hosts: string };

export type VariableLengthState = {
  mask: string;
  requirements: RequirementDraft[];
};

let lastRequirementId = 0;

export function newRequirement(name = "", hosts = ""): RequirementDraft {
  lastRequirementId += 1;
  return { id: lastRequirementId, name, hosts };
}

export function emptyVariableLength(): VariableLengthState {
  return { mask: "", requirements: [newRequirement()] };
}

/** Whether the list holds anything the student typed, which clearing would lose. */
export function hasTypedRequirements(state: VariableLengthState): boolean {
  return state.requirements.some((row) => row.name.trim() !== "" || row.hosts !== "");
}

/** The name a row goes by when the student left it blank: A, B, C… */
export function defaultSegmentName(index: number): string {
  return index < 26 ? String.fromCharCode(65 + index) : String(index + 1);
}

export type VariableLengthOutcome = {
  result: VlsmResult | null;
  error: string | null;
};

/** The allocation the inputs describe, or why there is none yet. */
export function useVariableLength(
  ip: string,
  state: VariableLengthState,
  useSubnetZero: boolean,
): VariableLengthOutcome {
  const { t } = useTranslation();

  return useMemo<VariableLengthOutcome>(() => {
    const none = { result: null, error: null };

    if (!ip) return none;
    if (!isValidIpv4(ip)) {
      return { result: null, error: t("tools.ipv4Calculator.errors.invalidIp") };
    }
    if (!state.mask) return none;

    const mask = Number(state.mask);
    if (!isValidMask(mask)) {
      return { result: null, error: t("tools.ipv4Calculator.errors.invalidMask") };
    }

    // A row without hosts is still being written, not a mistake.
    const requirements = state.requirements.flatMap((row, index) =>
      row.hosts === ""
        ? []
        : [
            {
              name: row.name.trim() || defaultSegmentName(index),
              hosts: Number(row.hosts),
            },
          ],
    );
    if (requirements.length === 0) return none;

    try {
      return {
        result: allocateVlsm(ip, mask, requirements, { useSubnetZero }),
        error: null,
      };
    } catch (cause) {
      return { result: null, error: ipv4ErrorMessage(t, cause, { mask }) };
    }
  }, [ip, state, useSubnetZero, t]);
}

export function VariableMaskField({
  state,
  onChange,
}: {
  state: VariableLengthState;
  onChange: (patch: Partial<VariableLengthState>) => void;
}) {
  const { t } = useTranslation();
  const maskId = useId();

  return (
    <PrefixField
      id={maskId}
      label={t("tools.ipv4Calculator.mask")}
      value={state.mask}
      onValueChange={(mask) => onChange({ mask })}
      max={32}
      inkClassName="text-secondary-ink"
    />
  );
}

/** The segments of the network and the hosts each needs, one row each. */
export function RequirementsEditor({
  state,
  onChange,
}: {
  state: VariableLengthState;
  onChange: (patch: Partial<VariableLengthState>) => void;
}) {
  const { t } = useTranslation();
  const headingId = useId();
  const { requirements } = state;

  function update(id: number, patch: Partial<RequirementDraft>) {
    onChange({
      requirements: requirements.map((row) =>
        row.id === id ? { ...row, ...patch } : row,
      ),
    });
  }

  function remove(id: number) {
    const rest = requirements.filter((row) => row.id !== id);
    // The list never disappears: removing the last row leaves an empty one.
    onChange({ requirements: rest.length > 0 ? rest : [newRequirement()] });
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h3 id={headingId} className="text-base font-semibold">
          {t("tools.ipv4Calculator.vlsm.requirements")}
        </h3>
        <span className="text-xs text-muted-foreground">
          {t("tools.ipv4Calculator.vlsm.sortNote")}
        </span>
      </div>

      <ul className="not-typeset flex flex-col gap-2">
        {requirements.map((row, index) => {
          const fallback = defaultSegmentName(index);
          const name = row.name.trim() || fallback;
          return (
            <li key={row.id} className="flex items-center gap-2">
              <Badge variant="outline" className="w-8 shrink-0 justify-center font-mono">
                {fallback}
              </Badge>
              <Input
                aria-label={t("tools.ipv4Calculator.vlsm.nameLabel", { name })}
                placeholder={t("tools.ipv4Calculator.vlsm.namePlaceholder", {
                  name: fallback,
                })}
                value={row.name}
                onChange={(event) => update(row.id, { name: event.target.value })}
                className="h-9 min-w-0 flex-1"
              />
              <NumberInput
                aria-label={t("tools.ipv4Calculator.vlsm.hostsLabel", { name })}
                placeholder={t("tools.ipv4Calculator.vlsm.hostsPlaceholder")}
                min={1}
                max={2 ** 31}
                value={row.hosts}
                onValueChange={(hosts) => update(row.id, { hosts })}
                className="h-9 w-36 shrink-0"
                inputClassName="text-center font-mono text-tertiary-ink"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t("tools.ipv4Calculator.vlsm.remove", { name })}
                onClick={() => remove(row.id)}
              >
                <X />
              </Button>
            </li>
          );
        })}
      </ul>

      <Button
        type="button"
        variant="outline"
        className="self-start"
        disabled={requirements.length >= MAX_REQUIREMENTS}
        onClick={() => onChange({ requirements: [...requirements, newRequirement()] })}
      >
        <Plus />
        {t("tools.ipv4Calculator.vlsm.add")}
      </Button>
    </section>
  );
}

const allocationColumn = dataTableColumns<VlsmAllocation>();

/** The allocation itself: totals, the network to scale, one row per segment. */
export function VariableAllocationSection({ result }: { result: VlsmResult }) {
  const { t, i18n } = useTranslation();
  const percent = (value: number) =>
    value.toLocaleString(i18n.language, {
      style: "percent",
      maximumFractionDigits: 1,
    });

  // Position in address order, so a row's dot matches its stretch of the bar.
  const positions = useMemo(
    () => new Map(result.allocations.map((a, position) => [a, position])),
    [result],
  );

  const columns = useMemo(
    () =>
      allocationColumn.columns([
        allocationColumn.display({
          id: "name",
          header: t("tools.ipv4Calculator.vlsm.columns.segment"),
          cell: ({ row }) => (
            <span className="inline-flex items-center gap-2">
              <span
                aria-hidden
                className={cn(
                  "size-3 shrink-0 rounded-sm",
                  segmentFill(positions.get(row.original) ?? 0),
                )}
              />
              {row.original.name}
            </span>
          ),
        }),
        allocationColumn.display({
          id: "hosts",
          header: t("tools.ipv4Calculator.vlsm.columns.hosts"),
          cell: ({ row }) => (
            <span className="font-mono">
              {row.original.hostsNeeded.toLocaleString()}
              <span className="text-muted-foreground">
                {" / "}
                {row.original.hostsAvailable.toLocaleString()}
              </span>
            </span>
          ),
        }),
        allocationColumn.display({
          id: "network",
          header: t("tools.ipv4Calculator.fields.networkAddress"),
          cell: ({ row }) => (
            <span className="font-mono text-primary-ink">
              {row.original.subnet.networkAddress}
              <span className="text-quaternary-ink">/{row.original.subnet.prefix}</span>
            </span>
          ),
        }),
        allocationColumn.display({
          id: "range",
          header: t("tools.ipv4Calculator.fields.ipRange"),
          cell: ({ row }) => (
            <span className="font-mono text-xs text-tertiary-ink">
              {row.original.subnet.firstHost} — {row.original.subnet.lastHost}
            </span>
          ),
        }),
        allocationColumn.display({
          id: "broadcast",
          header: t("tools.ipv4Calculator.fields.broadcastAddress"),
          cell: ({ row }) => (
            <span className="font-mono text-primary-ink">
              {row.original.subnet.broadcastAddress}
            </span>
          ),
        }),
        allocationColumn.display({
          id: "wasted",
          header: t("tools.ipv4Calculator.vlsm.columns.wasted"),
          cell: ({ row }) => (
            <span className="font-mono text-muted-foreground">
              {row.original.wastedHosts.toLocaleString()}
            </span>
          ),
        }),
      ]),
    [t, positions],
  );

  return (
    // As wide as the fixed-length table, for the same reason.
    <Card className="mb-16 w-full bg-sidebar xl:-mx-16 xl:w-[calc(100%+8rem)]">
      <CardHeader>
        <CardTitle>
          {t("tools.ipv4Calculator.vlsm.title", { count: result.allocations.length })}
        </CardTitle>
        <CardDescription>
          {t("tools.ipv4Calculator.vlsm.usage", {
            used: result.usedAddresses.toLocaleString(),
            total: result.totalAddresses.toLocaleString(),
            percent: percent(result.usedAddresses / result.totalAddresses),
          })}{" "}
          {t("tools.ipv4Calculator.vlsm.efficiency", {
            requested: result.requestedHosts.toLocaleString(),
            available: result.availableHosts.toLocaleString(),
            percent: percent(result.requestedHosts / result.availableHosts),
          })}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <AddressSpaceBar result={result} />

        <DataTable
          columns={columns}
          data={result.allocations}
          className="bg-background"
          expandedContent={(allocation) => (
            <SubnetDetails
              title={allocation.name}
              subnet={allocation.subnet}
              reason={null}
            />
          )}
        />

        <section className="flex flex-col gap-2">
          <h4 className="text-sm font-semibold">
            {t("tools.ipv4Calculator.vlsm.freeTitle")}
          </h4>
          {result.free.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("tools.ipv4Calculator.vlsm.noFree")}
            </p>
          ) : (
            <ul className="not-typeset flex flex-wrap gap-2">
              {result.free.map((block) => (
                <li key={block.offset}>
                  <Badge variant="outline" className="font-mono">
                    {block.networkAddress}/{block.prefix}
                    <span className="text-muted-foreground">
                      {" "}
                      ({block.size.toLocaleString()})
                    </span>
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>
      </CardContent>
    </Card>
  );
}
