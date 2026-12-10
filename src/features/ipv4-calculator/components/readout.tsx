/**
 * The pieces every mode of the calculator reads out with: the label/value
 * table, the inline "why this is not assignable" note, the details panel, the
 * skeleton shown before there is an answer, and the CIDR-looking input row.
 */

import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { ChevronDown, CircleCheck, CircleX } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Field, FieldLabel } from "@/components/ui/field";
import { NumberInput } from "@/components/ui/number-input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import {
  IP_CLASS_RANGES,
  Ipv4Error,
  type Ipv4Result,
} from "@/features/ipv4-calculator/lib/ipv4";
import { cn } from "@/lib/utils";

/**
 * The translated message for anything the IPv4 maths threw. `extra` carries
 * the values only the caller knows (the mask the student typed), which some
 * messages name next to the error's own.
 */
export function ipv4ErrorMessage(
  t: TFunction,
  cause: unknown,
  extra: Record<string, string | number> = {},
): string {
  if (!(cause instanceof Ipv4Error)) {
    return t("tools.ipv4Calculator.errors.generic");
  }
  return t(`tools.ipv4Calculator.errors.${cause.code}`, {
    max: cause.detail,
    ...extra,
    ...cause.params,
  });
}

/** The `/`, `(`, `+`, `)` glyphs that make the mask read like CIDR notation. */
export function CidrGlyph({ children }: { children: React.ReactNode }) {
  return (
    <span
      aria-hidden
      className="pb-2 font-mono text-2xl font-bold text-muted-foreground select-none"
    >
      {children}
    </span>
  );
}

export function PrefixField({
  id,
  label,
  value,
  onValueChange,
  max,
  min = 0,
  inkClassName,
  className = "w-28",
}: {
  id: string;
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  max: number;
  min?: number;
  /** Brand ink for the readout, matching the row this field feeds. */
  inkClassName: string;
  className?: string;
}) {
  return (
    <Field className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <NumberInput
        id={id}
        min={min}
        max={max}
        value={value}
        onValueChange={onValueChange}
        className="h-10"
        inputClassName={cn("text-center font-mono text-lg", inkClassName)}
      />
    </Field>
  );
}

/** One label/value line of a readout. */
export type Row = {
  label: string;
  value: React.ReactNode;
  /** Brand ink for the value cell. */
  ink?: string;
  /** Long values (reverse DNS, IPv6) that need to shrink rather than overflow. */
  small?: boolean;
};

export function ReadoutTable({ rows }: { rows: Row[] }) {
  return (
    <Table>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.label} className="hover:bg-transparent">
            <TableCell className="w-1/3 px-3 font-medium text-muted-foreground">
              {row.label}
            </TableCell>
            <TableCell
              className={cn(
                "px-3 font-mono whitespace-normal",
                row.small && "text-xs",
                row.ink,
              )}
            >
              {row.value}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Why an address is not assignable, shown inline next to the value. */
export function InlineNote({ message }: { message: string }) {
  return (
    <span className="ml-2 inline-flex items-center gap-1 text-xs text-destructive italic">
      <CircleX className="size-3.5 shrink-0" />
      {message}
    </span>
  );
}

/** The host rows and the notations, shared by every readout that has details. */
function useDetailRows(result: Ipv4Result): Row[] {
  const { t } = useTranslation();
  const key = (name: string) => t(`tools.ipv4Calculator.fields.${name}`);
  const hostInk = result.hasHosts ? "text-tertiary-ink" : "text-destructive";
  const invalidRange = result.hasHosts ? null : (
    <InlineNote message={t("tools.ipv4Calculator.invalidHostRange")} />
  );

  return [
    {
      label: key("firstHost"),
      value: (
        <>
          {result.firstHost}
          {invalidRange}
        </>
      ),
      ink: hostInk,
    },
    {
      label: key("lastHost"),
      value: (
        <>
          {result.lastHost}
          {invalidRange}
        </>
      ),
      ink: hostInk,
    },
    {
      label: key("totalHosts"),
      value: result.totalHosts.toLocaleString(),
      ink: "text-primary-ink",
    },
    {
      label: key("wildcardMask"),
      value: result.wildcardMask,
      ink: "text-secondary-ink",
    },
    { label: key("inAddrArpa"), value: result.inAddrArpa, small: true },
    { label: key("ipv6Mapped"), value: result.ipv6Mapped, small: true },
  ];
}

/** The readout of one address: its network, masks and host range. */
export function ResultPanel({ result }: { result: Ipv4Result }) {
  const { t } = useTranslation();
  const key = (name: string) => t(`tools.ipv4Calculator.fields.${name}`);
  const details = useDetailRows(result);

  const main: Row[] = [];
  // Only worth a row when it differs from the network address it resolves to.
  if (result.ipAddress !== result.networkAddress) {
    main.push({
      label: key("ipAddress"),
      value: result.ipAddress,
      ink: "text-tertiary-ink",
    });
  }
  main.push({
    label: key("netMask"),
    value: result.netMask,
    ink: "text-secondary-ink",
  });
  if (result.subMask && result.fullMask) {
    main.push(
      {
        label: key("subMask"),
        value: result.subMask,
        ink: "text-quaternary-ink",
      },
      {
        label: key("fullMask"),
        value: `${result.fullMask} (/${result.prefix})`,
        ink: "text-quaternary-ink",
      },
    );
  }
  main.push(
    {
      label: key("networkAddress"),
      value: result.networkAddress,
      ink: "text-primary-ink",
    },
    {
      label: key("broadcastAddress"),
      value: result.broadcastAddress,
      ink: "text-primary-ink",
    },
    {
      label: key("ipClass"),
      value: `${result.ipClass} (${IP_CLASS_RANGES[result.ipClass]})`,
    },
  );
  if (result.hasHosts) {
    main.push({
      label: key("ipRange"),
      value: `${result.firstHost} — ${result.lastHost}`,
      ink: "text-tertiary-ink",
    });
  }

  return (
    <div className="overflow-hidden rounded-lg border bg-background">
      <ReadoutTable rows={main} />
      <DetailsCollapsible rows={details} />
    </div>
  );
}

/** The "show details" panel under a readout. */
function DetailsCollapsible({ rows }: { rows: Row[] }) {
  const { t } = useTranslation();

  return (
    <Collapsible className="border-t">
      <CollapsibleTrigger
        render={
          <Button
            variant="ghost"
            className="w-full justify-start rounded-none px-3"
          >
            {t("tools.ipv4Calculator.showDetails")}
            <ChevronDown className="ml-auto transition-transform group-data-panel-open/button:rotate-180" />
          </Button>
        }
      />
      <CollapsibleContent>
        <ReadoutTable rows={rows} />
      </CollapsibleContent>
    </Collapsible>
  );
}

/** The shape of the answer, before there is an answer to put in it. */
export function SkeletonPanel({ subnetMode }: { subnetMode: boolean }) {
  const { t } = useTranslation();
  const key = (name: string) => t(`tools.ipv4Calculator.fields.${name}`);
  const names = [
    "ipAddress",
    "netMask",
    ...(subnetMode ? ["subMask", "fullMask"] : []),
    "networkAddress",
    "broadcastAddress",
    "ipClass",
    "ipRange",
  ];

  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-hidden rounded-lg border bg-background">
        <ReadoutTable
          rows={names.map((name) => ({
            label: key(name),
            value: <Skeleton className="h-4 w-3/4" />,
          }))}
        />
      </div>
      <p className="text-center text-xs text-muted-foreground">
        {t("tools.ipv4Calculator.noData")}
      </p>
    </div>
  );
}

export function UsableMark({ usable }: { usable: boolean }) {
  const { t } = useTranslation();
  const label = t(`tools.ipv4Calculator.${usable ? "usableYes" : "usableNo"}`);

  return (
    <span
      title={label}
      className={cn(
        "inline-flex items-center",
        usable ? "text-tertiary-ink" : "text-destructive",
      )}
    >
      {usable ? (
        <CircleCheck className="size-4" />
      ) : (
        <CircleX className="size-4" />
      )}
      <span className="sr-only">{label}</span>
    </span>
  );
}

/**
 * What a summary row leaves out, opened underneath it: the mask and class
 * the row is derived from, the host range spelled out end to end, and the
 * notations a student has to hand in (wildcard, reverse DNS, IPv6-mapped).
 */
export function SubnetDetails({
  title,
  subnet,
  reason,
}: {
  /** "Subnet 3", "Segment A": what the row is called. */
  title: string;
  subnet: Ipv4Result;
  /** Why the subnet is set aside, when it is. */
  reason: string | null;
}) {
  const { t } = useTranslation();
  const key = (name: string) => t(`tools.ipv4Calculator.fields.${name}`);
  const details = useDetailRows(subnet);

  const rows: Row[] = [
    {
      label: key("netMask"),
      value: `${subnet.netMask} (/${subnet.prefix})`,
      ink: "text-secondary-ink",
    },
    {
      label: key("ipClass"),
      value: `${subnet.ipClass} (${IP_CLASS_RANGES[subnet.ipClass]})`,
    },
    ...details,
  ];

  return (
    <div className="border-t px-3 py-2">
      <p className="flex flex-wrap items-center gap-2 pb-1">
        <span className="font-medium">{title}</span>
        <span className="font-mono text-xs text-muted-foreground">
          {subnet.networkAddress}/{subnet.prefix}
        </span>
        {reason && (
          <span className="text-xs text-destructive italic">— {reason}</span>
        )}
      </p>
      <ReadoutTable rows={rows} />
    </div>
  );
}
