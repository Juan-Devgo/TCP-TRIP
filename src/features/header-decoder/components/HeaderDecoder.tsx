import { Fragment, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, CircleCheck, CircleX, Copy, Info, TriangleAlert } from "lucide-react";

import { BackToTopButton } from "@/components/common/BackToTopButton";
import { ProtocolGrid, type CellTone } from "@/components/common/ProtocolGrid";
import {
  ProtocolPicker,
  useChosenProtocol,
  type ProtocolChoice,
} from "@/components/common/ProtocolPicker";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { HeaderDecoderActions } from "@/features/header-decoder/components/HeaderDecoderActions";
import { DECODER_SAMPLES } from "@/features/header-decoder/lib/samples";
import {
  bytesToHex,
  decodeHeader,
  formatFieldValue,
  headerSize,
  parseHexSequence,
  toBinary,
  toHex,
  withPadding,
  PADDING_FIELD_ID,
  type DecodeResult,
  type DecodedField,
  type FormattedValue,
  type HexIssue,
} from "@/lib/protocols/codec";
import type { Protocol } from "@/lib/protocols/model";
import { cn } from "@/lib/utils";

type TFunction = ReturnType<typeof useTranslation>["t"];

/** `(entero) 16`, `(bandera) activa`, `(enum) 2 = SYN`… */
function formatValue(t: TFunction, value: FormattedValue): string {
  const prefix = t(`tools.headerDecoder.format.${value.kind}`);
  switch (value.kind) {
    case "flag":
      return `${prefix} ${t(value.on ? "tools.headerDecoder.format.on" : "tools.headerDecoder.format.off")}`;
    case "enum":
      return value.label === null
        ? `${prefix} ${value.code}`
        : `${prefix} ${value.code} = ${value.label}`;
    default:
      return `${prefix} ${value.text}`;
  }
}

/**
 * What a diagram cell prints. A field under four bits has no room for `0x…`
 * — and its bits are the clearer reading anyway.
 */
function cellValue(value: bigint, bits: number): string {
  return bits < 4 ? toBinary(value, bits) : `0x${toHex(value, bits)}`;
}

/** `0000 0000 0011 1100`: bits in nibbles, counted from the right. */
function groupedBinary(value: bigint, bits: number): string {
  const digits = toBinary(value, bits);
  const head = digits.length % 4;
  const groups = head > 0 ? [digits.slice(0, head)] : [];
  for (let index = head; index < digits.length; index += 4) {
    groups.push(digits.slice(index, index + 4));
  }
  return groups.join(" ");
}

function hexIssueMessage(t: TFunction, issue: HexIssue): string {
  return issue.code === "invalidChar"
    ? t("tools.headerDecoder.errors.invalidChar", { char: issue.char, position: issue.position })
    : t("tools.headerDecoder.errors.oddDigits", { digits: issue.digits });
}

function issueMessage(t: TFunction, decoded: DecodedField): string | null {
  const { issue, entry, value } = decoded;
  if (!issue || value === null) return null;
  if (issue.code === "reservedNotZero") {
    return t("tools.headerDecoder.warnings.reservedNotZero", {
      field: entry.field.name,
      value: value.toString(),
    });
  }
  return t("tools.headerDecoder.errors.enumUndefined", {
    field: entry.field.name,
    value: value.toString(),
    codes: issue.codes.map((code) => `${code.raw} = ${code.label}`).join(", "),
  });
}

function toneOf(result: DecodeResult | null, fieldId: string): CellTone {
  if (!result) return "default";
  if (fieldId === PADDING_FIELD_ID) {
    if (result.short) return "missing";
    return result.padding !== null && result.padding !== 0n ? "warning" : "default";
  }
  const decoded = result.fields.find((field) => field.entry.field.id === fieldId);
  if (!decoded) return "default";
  if (decoded.status === "partial") return "error";
  if (decoded.status === "missing") return "missing";
  if (decoded.issue?.code === "enumUndefined") return "error";
  if (decoded.issue?.code === "reservedNotZero") return "warning";
  return "default";
}

/**
 * The Header Decoder: pick a protocol from the library, paste a sequence, and
 * see each field of the diagram with its value — or where and why the bytes
 * do not fit the protocol.
 */
export function HeaderDecoder() {
  const { t } = useTranslation();
  const sequenceId = useId();
  const [choice, setChoice] = useState<ProtocolChoice | null>(null);
  const [text, setText] = useState("");
  const sample = useRef(0);

  const protocol = useChosenProtocol(choice);
  const parsed = parseHexSequence(text);
  const result =
    protocol && parsed.ok && parsed.bytes.length > 0 ? decodeHeader(protocol, parsed.bytes) : null;

  function loadExample() {
    const next = DECODER_SAMPLES[sample.current % DECODER_SAMPLES.length];
    sample.current += 1;
    if (!next) return;
    setChoice({ kind: "example", id: next.protocolId });
    setText(next.hex);
  }

  return (
    <div className="mx-auto mt-16 mb-40 flex w-full max-w-5xl flex-col gap-6">
      <HeaderDecoderActions onLoadExample={loadExample} onClear={() => setText("")} />

      <Card className="w-full bg-sidebar">
        <CardHeader className="text-center">
          <CardTitle>{t("tools.headerDecoder.title")}</CardTitle>
          <CardDescription>{t("tools.headerDecoder.subtitle")}</CardDescription>
          <CardAction>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("tools.headerDecoder.intro")}
                  />
                }
              >
                <Info />
              </TooltipTrigger>
              <TooltipContent side="right" className="max-w-xs text-left">
                <p>{t("tools.headerDecoder.intro")}</p>
              </TooltipContent>
            </Tooltip>
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-col gap-6">
          <ProtocolPicker
            value={choice}
            onChange={(next) => {
              setChoice(next);
              sample.current = 0;
            }}
          />

          {protocol ? (
            <>
              <ProtocolSummary protocol={protocol} />

              <Field data-invalid={!parsed.ok}>
                <FieldLabel htmlFor={sequenceId}>{t("tools.headerDecoder.sequence.label")}</FieldLabel>
                <Textarea
                  id={sequenceId}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder={t("tools.headerDecoder.sequence.placeholder")}
                  aria-invalid={!parsed.ok}
                  spellCheck={false}
                  autoComplete="off"
                  rows={3}
                  className="font-mono"
                />
                {parsed.ok ? (
                  <FieldDescription>{t("tools.headerDecoder.sequence.hint")}</FieldDescription>
                ) : (
                  <p role="alert" className="m-0 text-xs text-destructive">
                    {hexIssueMessage(t, parsed.issue)}
                  </p>
                )}
              </Field>

              {result && <Verdict protocol={protocol} result={result} />}

              <ProtocolGrid
                protocol={withPadding(protocol)}
                label={t("tools.headerDecoder.diagramLabel", { name: protocol.name })}
                toneOf={(fieldId) => toneOf(result, fieldId)}
                renderCell={({ entry, segment, primary, padding }) => {
                  const name = padding ? t("tools.protocolTools.padding") : entry.field.name;
                  if (!primary) {
                    return (
                      <span className="w-full truncate font-mono text-[10px] opacity-70">↳ {name}</span>
                    );
                  }
                  const value = padding
                    ? result?.padding ?? null
                    : (result?.fields.find((field) => field.entry.field.id === entry.field.id)
                        ?.value ?? null);
                  return (
                    <>
                      <span className="w-full truncate text-[10px] leading-tight opacity-80">{name}</span>
                      <span className="w-full truncate font-mono text-xs font-semibold">
                        {value === null
                          ? result
                            ? "—"
                            : t("tools.protocolBuilder.field.bits", { count: segment.fieldLength })
                          : cellValue(value, segment.fieldLength)}
                      </span>
                    </>
                  );
                }}
              />

              {result ? (
                <>
                  <FieldsTable result={result} />
                  {result.payload.length > 0 && <Payload bytes={result.payload} />}
                </>
              ) : (
                <p className="m-0 text-center text-sm text-muted-foreground">
                  {t("tools.headerDecoder.empty")}
                </p>
              )}
            </>
          ) : (
            <p className="m-0 text-center text-sm text-muted-foreground">
              {t("tools.headerDecoder.noProtocol")}
            </p>
          )}
        </CardContent>
      </Card>
      <BackToTopButton />
    </div>
  );
}

function ProtocolSummary({ protocol }: { protocol: Protocol }) {
  const { t } = useTranslation();
  const size = headerSize(protocol);
  return (
    <p className="m-0 text-sm text-muted-foreground">
      {t("tools.protocolTools.summary", { bits: size.headerBits, bytes: size.headerBytes })}
      {size.paddingBits > 0 &&
        ` ${t("tools.protocolTools.paddingNote", { count: size.paddingBits })}`}
    </p>
  );
}

/** Valid or not, and every reason why, before the diagram that shows where. */
function Verdict({ protocol, result }: { protocol: Protocol; result: DecodeResult }) {
  const { t } = useTranslation();

  const errors: string[] = [];
  if (result.short) {
    errors.push(
      t("tools.headerDecoder.errors.short", {
        missing: result.short.missingBits,
        field: result.short.field.name,
        needed: result.short.needed,
        received: result.short.received,
      }),
    );
  }
  const warnings: string[] = [];
  for (const decoded of result.fields) {
    const message = issueMessage(t, decoded);
    if (!message) continue;
    if (decoded.issue?.code === "enumUndefined") errors.push(message);
    else warnings.push(message);
  }
  if (result.padding !== null && result.padding !== 0n) {
    warnings.push(
      t("tools.headerDecoder.warnings.paddingNotZero", {
        count: result.paddingBits,
        value: `0x${toHex(result.padding, result.paddingBits)}`,
      }),
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {result.valid ? (
        <Alert variant="success" role="status">
          <CircleCheck />
          <AlertTitle>{t("tools.headerDecoder.valid", { name: protocol.name })}</AlertTitle>
        </Alert>
      ) : (
        <Alert variant="destructive">
          <CircleX />
          <AlertTitle>{t("tools.headerDecoder.invalid", { name: protocol.name })}</AlertTitle>
          <AlertDescription>
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
      {warnings.length > 0 && (
        <Alert variant="warning">
          <TriangleAlert />
          <AlertTitle>{t("tools.headerDecoder.warningsTitle")}</AlertTitle>
          <AlertDescription>
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}

/** `shown` is what reads best on screen; `value` is what lands in the clipboard. */
function CopyValue({ value, shown = value }: { value: string; shown?: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  return (
    <span className="flex min-w-0 items-center gap-1">
      <span className="min-w-0 whitespace-normal">{shown}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={copied ? t("common.copied") : t("common.copy")}
        onClick={() => {
          void navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        }}
        className="shrink-0 text-muted-foreground"
      >
        {copied ? <Check className="text-tertiary-ink" /> : <Copy />}
      </Button>
    </span>
  );
}

/** One row per field: where it sits, and its value in hex, binary and its own format. */
function FieldsTable({ result }: { result: DecodeResult }) {
  const { t } = useTranslation();
  let openGroup: string | null = null;

  return (
    <div className="overflow-x-auto rounded-md border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("tools.headerDecoder.table.field")}</TableHead>
            <TableHead>{t("tools.headerDecoder.table.bits")}</TableHead>
            <TableHead>{t("tools.headerDecoder.table.hex")}</TableHead>
            <TableHead>{t("tools.headerDecoder.table.binary")}</TableHead>
            <TableHead>{t("tools.headerDecoder.table.value")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {result.fields.map((decoded) => {
            const { entry, offset, length, value, status } = decoded;
            const group = entry.group;
            const startsGroup = group !== null && group.id !== openGroup;
            openGroup = group?.id ?? null;
            const message = issueMessage(t, decoded);
            const error = decoded.issue?.code === "enumUndefined" || status === "partial";

            return (
              <Fragment key={entry.field.id}>
                {startsGroup && (
                  <TableRow className="bg-secondary/10 hover:bg-secondary/10">
                    <TableCell colSpan={5} className="text-xs font-semibold text-secondary-ink">
                      {group.name}
                    </TableCell>
                  </TableRow>
                )}
                <TableRow
                  className={cn(
                    error && "bg-destructive/10",
                    decoded.issue?.code === "reservedNotZero" && "bg-warning-ink/10",
                    status === "missing" && "opacity-50",
                  )}
                >
                  <TableCell className={cn("font-medium", group && "pl-6")}>
                    {entry.field.name}
                  </TableCell>
                  <TableCell className="font-mono text-xs whitespace-nowrap">
                    {length === 1 ? offset : `${offset}–${offset + length - 1}`}
                    <span className="text-muted-foreground"> ({length})</span>
                  </TableCell>
                  {value === null ? (
                    <TableCell colSpan={3} className="text-xs text-muted-foreground">
                      {status === "partial"
                        ? t("tools.headerDecoder.table.partial", {
                            received: decoded.received,
                            needed: length,
                          })
                        : t("tools.headerDecoder.table.missing")}
                    </TableCell>
                  ) : (
                    <>
                      <TableCell className="font-mono text-xs">
                        <CopyValue value={`0x${toHex(value, length)}`} />
                      </TableCell>
                      <TableCell className="min-w-40 font-mono text-xs">
                        <CopyValue
                          value={toBinary(value, length)}
                          shown={groupedBinary(value, length)}
                        />
                      </TableCell>
                      <TableCell className="min-w-40 text-xs">
                        <CopyValue value={formatValue(t, formatFieldValue(entry.field, value))} />
                        {message && (
                          <p
                            className={cn(
                              "m-0 mt-1 text-xs",
                              error ? "text-destructive" : "text-warning-ink",
                            )}
                          >
                            {message}
                          </p>
                        )}
                      </TableCell>
                    </>
                  )}
                </TableRow>
              </Fragment>
            );
          })}
          {result.padding !== null && (
            <TableRow className={cn(result.padding !== 0n && "bg-warning-ink/10")}>
              <TableCell className="font-medium text-muted-foreground">
                {t("tools.protocolTools.padding")}
              </TableCell>
              <TableCell className="font-mono text-xs whitespace-nowrap">
                {`${result.headerBits}–${result.headerBits + result.paddingBits - 1}`}
                <span className="text-muted-foreground"> ({result.paddingBits})</span>
              </TableCell>
              <TableCell className="font-mono text-xs">
                0x{toHex(result.padding, result.paddingBits)}
              </TableCell>
              <TableCell className="font-mono text-xs">
                {groupedBinary(result.padding, result.paddingBits)}
              </TableCell>
              <TableCell className="text-xs text-muted-foreground">
                {t("tools.headerDecoder.table.paddingValue")}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}

/** What came after the header: shown apart, never an error. */
function Payload({ bytes }: { bytes: Uint8Array }) {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-2">
      <h3 className="m-0 text-base font-semibold">
        {t("tools.headerDecoder.payload.title", { count: bytes.length })}
      </h3>
      <p className="m-0 text-sm text-muted-foreground">{t("tools.headerDecoder.payload.hint")}</p>
      <div className="rounded-md border bg-card p-3 font-mono text-sm break-all">
        <CopyValue value={bytesToHex(bytes)} />
      </div>
    </section>
  );
}
