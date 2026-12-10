/**
 * Fixed-length subnetting (FLSM): the network split into equal subnets. The
 * added bits are typed directly, or worked out from what the student was
 * given — a number of subnets or a number of hosts per subnet.
 */

import { useEffect, useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { PaginationState } from "@tanstack/react-table";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DataTable, dataTableColumns } from "@/components/ui/data-table";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CidrGlyph,
  ipv4ErrorMessage,
  PrefixField,
  SubnetDetails,
  UsableMark,
} from "@/features/ipv4-calculator/components/readout";
import {
  bitsForHosts,
  bitsForSubnets,
  FIXED_METHODS,
  type FixedMethod,
  type FlsmDerivation,
} from "@/features/ipv4-calculator/lib/flsm";
import {
  calculateIpv4,
  isReservedSubnet,
  isValidIpv4,
  isValidMask,
  isValidSubmask,
  type Ipv4Result,
} from "@/features/ipv4-calculator/lib/ipv4";
import { cn } from "@/lib/utils";

export type FixedLengthState = {
  mask: string;
  method: FixedMethod;
  /** Added bits, read when `method` is `bits`. */
  submask: string;
  /** Subnets needed, read when `method` is `subnets`. */
  subnets: string;
  /** Hosts needed in each subnet, read when `method` is `hosts`. */
  hosts: string;
};

export const EMPTY_FIXED_LENGTH: FixedLengthState = {
  mask: "",
  method: "bits",
  submask: "",
  subnets: "",
  hosts: "",
};

export type FixedLengthOutcome = {
  result: Ipv4Result | null;
  /** How the bits were worked out; `null` when they were typed. */
  derivation: FlsmDerivation | null;
  error: string | null;
};

/** The split the inputs describe, or why there is none yet. */
export function useFixedLength(
  ip: string,
  state: FixedLengthState,
  useSubnetZero: boolean,
): FixedLengthOutcome {
  const { t } = useTranslation();

  return useMemo<FixedLengthOutcome>(() => {
    const none = { result: null, derivation: null, error: null };
    const fail = (error: string) => ({ ...none, error });

    // An empty field is not a mistake yet — it is a form still being filled in.
    if (!ip) return none;
    if (!isValidIpv4(ip)) return fail(t("tools.ipv4Calculator.errors.invalidIp"));
    if (!state.mask) return none;

    const mask = Number(state.mask);
    if (!isValidMask(mask)) return fail(t("tools.ipv4Calculator.errors.invalidMask"));

    const options = { useSubnetZero };
    try {
      let bits: number;
      let derivation: FlsmDerivation | null = null;

      if (state.method === "bits") {
        if (!state.submask) return none;
        bits = Number(state.submask);
        if (!isValidSubmask(bits, mask)) {
          return fail(
            t("tools.ipv4Calculator.errors.invalidSubmask", { max: 32 - mask }),
          );
        }
      } else {
        const typed = state.method === "subnets" ? state.subnets : state.hosts;
        if (!typed) return none;
        derivation =
          state.method === "subnets"
            ? bitsForSubnets(mask, Number(typed), options)
            : bitsForHosts(mask, Number(typed), options);
        bits = derivation.bits;
      }

      return {
        result: calculateIpv4(ip, mask, bits, options),
        derivation,
        error: null,
      };
    } catch (cause) {
      return fail(ipv4ErrorMessage(t, cause, { mask }));
    }
  }, [ip, state, useSubnetZero, t]);
}

/** `ip / ( mask + bits )`, or `ip / mask` when the bits come from a requirement. */
export function FixedLengthInputs({
  state,
  onChange,
}: {
  state: FixedLengthState;
  onChange: (patch: Partial<FixedLengthState>) => void;
}) {
  const { t } = useTranslation();
  const maskId = useId();
  const bitsId = useId();
  const maskValue = Number(state.mask) || 0;

  const mask = (
    <PrefixField
      id={maskId}
      label={t("tools.ipv4Calculator.mask")}
      value={state.mask}
      onValueChange={(mask) => onChange({ mask })}
      max={32}
      inkClassName="text-secondary-ink"
    />
  );

  return (
    <>
      {state.method === "bits" ? (
        <>
          <CidrGlyph>(</CidrGlyph>
          {mask}
          <CidrGlyph>+</CidrGlyph>
          <PrefixField
            id={bitsId}
            label={t("tools.ipv4Calculator.submask")}
            value={state.submask}
            onValueChange={(submask) => onChange({ submask })}
            min={1}
            max={Math.max(1, 32 - maskValue)}
            inkClassName="text-quaternary-ink"
          />
          <CidrGlyph>)</CidrGlyph>
        </>
      ) : (
        mask
      )}
    </>
  );
}

/**
 * Bits typed by hand, or worked out from a number of subnets or of hosts —
 * and, for the latter two, the number itself, next to what it means.
 */
export function FixedMethodSelect({
  state,
  onChange,
}: {
  state: FixedLengthState;
  onChange: (patch: Partial<FixedLengthState>) => void;
}) {
  const { t } = useTranslation();
  const methodId = useId();
  const neededId = useId();
  const { method } = state;
  const methodItems = useMemo(
    () =>
      FIXED_METHODS.map((value) => ({
        value,
        label: t(`tools.ipv4Calculator.fixed.methods.${value}`),
      })),
    [t],
  );

  return (
    <div className="flex flex-wrap items-end justify-center gap-4">
      <Field className="w-52">
        <FieldLabel htmlFor={methodId}>{t("tools.ipv4Calculator.fixed.method")}</FieldLabel>
        <Select
          items={methodItems}
          value={method}
          onValueChange={(next) => {
          if (next !== method) onChange({ method: next as FixedMethod });
        }}
        >
          <SelectTrigger id={methodId} className="h-10 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {methodItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      {method !== "bits" && (
        <PrefixField
          id={neededId}
          label={t(`tools.ipv4Calculator.fixed.${method}Needed`)}
          value={method === "subnets" ? state.subnets : state.hosts}
          onValueChange={(value) =>
            onChange(method === "subnets" ? { subnets: value } : { hosts: value })
          }
          min={1}
          max={2 ** 31}
          inkClassName="text-quaternary-ink"
          className="w-40"
        />
      )}
    </div>
  );
}

/**
 * The inequality the bits came from, so the student sees the method and not
 * just the answer: `2^3 − 2 = 6 ≥ 6 → 3 bits (/27)`.
 */
export function DerivationNote({
  derivation,
  method,
  needed,
  useSubnetZero,
}: {
  derivation: FlsmDerivation;
  method: Exclude<FixedMethod, "bits">;
  needed: string;
  useSubnetZero: boolean;
}) {
  const { t } = useTranslation();
  const key =
    method === "hosts"
      ? "hosts"
      : useSubnetZero
        ? "subnetsWithZero"
        : "subnetsClassic";

  return (
    <p className="text-center font-mono text-sm text-quaternary-ink">
      {t(`tools.ipv4Calculator.fixed.derivation.${key}`, {
        ...derivation,
        needed: Number(needed),
      })}
    </p>
  );
}

/** Powers of two, so the page size reads like the subnetting itself. */
const SUBNET_PAGE_SIZES = [8, 16, 32];

/** One row of the subnet summary table. */
type SubnetRow = {
  index: number;
  subnet: Ipv4Result;
  /** Set aside by the classic rule: subnet zero or the all-ones subnet. */
  reserved: boolean;
  /** Not reserved, and it has a host range. */
  usable: boolean;
};

const subnetColumn = dataTableColumns<SubnetRow>();

/** Every subnet of the split, paginated, each one opening its details. */
export function FixedSubnetsSection({
  result,
  useSubnetZero,
}: {
  result: Ipv4Result;
  useSubnetZero: boolean;
}) {
  const { t } = useTranslation();
  const subnets = result.subnets ?? [];
  const totalSubnets = result.totalSubnets ?? subnets.length;
  const [page, setPage] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: SUBNET_PAGE_SIZES[0]!,
  });

  // A new split invalidates the page the reader was on.
  useEffect(() => {
    setPage((current) =>
      current.pageIndex === 0 ? current : { ...current, pageIndex: 0 },
    );
  }, [result.subnets]);

  const rows = useMemo<SubnetRow[]>(
    () =>
      subnets.map((subnet, index) => {
        const reserved = isReservedSubnet(index, totalSubnets, { useSubnetZero });
        return { index, subnet, reserved, usable: !reserved && subnet.hasHosts };
      }),
    [subnets, totalSubnets, useSubnetZero],
  );

  const columns = useMemo(
    () =>
      subnetColumn.columns([
        subnetColumn.display({
          id: "index",
          header: "#",
          cell: ({ row }) => <span className="font-mono">{row.original.index}</span>,
        }),
        subnetColumn.display({
          id: "network",
          header: t("tools.ipv4Calculator.fields.networkAddress"),
          cell: ({ row }) => (
            <span
              className={cn(
                "font-mono",
                row.original.reserved && row.original.index === 0
                  ? "text-destructive"
                  : "text-primary-ink",
              )}
            >
              {row.original.subnet.networkAddress}
            </span>
          ),
        }),
        subnetColumn.display({
          id: "range",
          header: t("tools.ipv4Calculator.fields.ipRange"),
          cell: ({ row }) => (
            <span
              className={cn(
                "font-mono text-xs",
                row.original.usable ? "text-tertiary-ink" : "text-destructive",
              )}
            >
              {row.original.subnet.firstHost} — {row.original.subnet.lastHost}
            </span>
          ),
        }),
        subnetColumn.display({
          id: "broadcast",
          header: t("tools.ipv4Calculator.fields.broadcastAddress"),
          cell: ({ row }) => (
            <span
              className={cn(
                "font-mono",
                row.original.reserved && row.original.index !== 0
                  ? "text-destructive"
                  : "text-primary-ink",
              )}
            >
              {row.original.subnet.broadcastAddress}
            </span>
          ),
        }),
        subnetColumn.display({
          id: "usable",
          header: t("tools.ipv4Calculator.usable"),
          cell: ({ row }) => <UsableMark usable={row.original.usable} />,
        }),
      ]),
    [t],
  );

  return (
    // Wider than the reading column: the split is a table, not prose. Only
    // past `xl` is there room to break out without pushing the page sideways.
    <Card className="mb-16 w-full bg-sidebar xl:-mx-16 xl:w-[calc(100%+8rem)]">
      <CardHeader>
        <CardTitle>
          {t("tools.ipv4Calculator.subnetsTitle", { count: totalSubnets })}
        </CardTitle>
        {result.subnetsTruncated && (
          <CardDescription>
            {t("tools.ipv4Calculator.subnetsTruncated", {
              listed: subnets.length,
              total: totalSubnets.toLocaleString(),
            })}
          </CardDescription>
        )}
      </CardHeader>

      <CardContent>
        <DataTable
          columns={columns}
          data={rows}
          className="bg-background"
          pagination={page}
          onPaginationChange={setPage}
          pageSizeOptions={SUBNET_PAGE_SIZES}
          expandedContent={(row) => (
            <SubnetDetails
              title={t("tools.ipv4Calculator.subnetLabel", { index: row.index })}
              subnet={row.subnet}
              reason={
                row.reserved
                  ? t(
                      row.index === 0
                        ? "tools.ipv4Calculator.firstSubnetReason"
                        : "tools.ipv4Calculator.lastSubnetReason",
                    )
                  : null
              }
            />
          )}
        />
      </CardContent>
    </Card>
  );
}
