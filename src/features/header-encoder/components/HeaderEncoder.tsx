import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Copy, Info, TriangleAlert } from "lucide-react";

import { BackToTopButton } from "@/components/common/BackToTopButton";
import { ProtocolGrid, type CellTone, type GridCell } from "@/components/common/ProtocolGrid";
import {
  ProtocolPicker,
  useChosenProtocol,
  type ProtocolChoice,
} from "@/components/common/ProtocolPicker";
import {
  cellValue,
  enumUndefinedMessage,
  hexIssueMessage,
  reservedMessage,
  shortMessage,
  type TFunction,
} from "@/components/common/protocolMessages";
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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Toggle } from "@/components/ui/toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { HeaderEncoderActions } from "@/features/header-encoder/components/HeaderEncoderActions";
import { ENCODER_SAMPLES } from "@/features/header-encoder/lib/samples";
import {
  bytesToHex,
  decodeHeader,
  defaultFieldInput,
  encodeHeader,
  enumCodesOf,
  formatFieldInput,
  headerSize,
  parseFieldInput,
  parseHexSequence,
  toBinary,
  withPadding,
  PADDING_FIELD_ID,
  type InputIssue,
  type InputParse,
} from "@/lib/protocols/codec";
import { buildExampleProtocol, PROTOCOL_EXAMPLES } from "@/lib/protocols/examples";
import { listFields, type Protocol, type ProtocolField } from "@/lib/protocols/model";
import { usePageIntent } from "@/hooks/usePageIntent";
import { cn } from "@/lib/utils";
import { ToolFoundation } from "@/components/common/ToolFoundation";
import { HEADER_ENCODER_FOUNDATION } from "@/features/header-encoder/foundation";

/** What each field's control holds, keyed on the field id, as typed. */
type Inputs = Record<string, string>;

function defaultsOf(protocol: Protocol): Inputs {
  return Object.fromEntries(
    listFields(protocol).map(({ field }) => [field.id, defaultFieldInput(field)]),
  );
}

function inputIssueMessage(t: TFunction, field: ProtocolField, issue: InputIssue): string {
  return t(`tools.headerEncoder.errors.${issue.code}`, {
    field: field.name,
    bits: "bits" in issue ? issue.bits : field.length,
    max: "max" in issue ? issue.max.toString() : "",
    digits: "digits" in issue ? issue.digits : 0,
  });
}

/**
 * A pasted sequence, read against the protocol: the inputs it fills the
 * form with, or why it cannot (the same reasons the Decoder gives).
 */
function readSequence(
  t: TFunction,
  protocol: Protocol,
  text: string,
): { ok: true; inputs: Inputs } | { ok: false; message: string | null } {
  const parsed = parseHexSequence(text);
  if (!parsed.ok) return { ok: false, message: hexIssueMessage(t, parsed.issue) };
  if (parsed.bytes.length === 0) return { ok: false, message: null };

  const { headerBytes } = headerSize(protocol);
  if (parsed.bytes.length > headerBytes) {
    return {
      ok: false,
      message: t("tools.headerEncoder.errors.tooLong", {
        name: protocol.name,
        count: headerBytes,
        extra: parsed.bytes.length - headerBytes,
      }),
    };
  }

  const result = decodeHeader(protocol, parsed.bytes);
  if (result.short) return { ok: false, message: shortMessage(t, result.short) };

  const undefinedCode = result.fields.find((field) => field.issue?.code === "enumUndefined");
  if (undefinedCode?.issue?.code === "enumUndefined" && undefinedCode.value !== null) {
    return {
      ok: false,
      message: enumUndefinedMessage(
        t,
        undefinedCode.entry.field,
        undefinedCode.value,
        undefinedCode.issue.codes,
      ),
    };
  }

  return {
    ok: true,
    inputs: Object.fromEntries(
      result.fields.map(({ entry, value }) => [
        entry.field.id,
        formatFieldInput(entry.field, value ?? 0n),
      ]),
    ),
  };
}

/**
 * The Header Encoder: a protocol's diagram turned into a form. Every field
 * has the control its type calls for, and the header's bytes are rewritten
 * as the student types — or pasted in, to fill the form back.
 */
export function HeaderEncoder() {
  const { t } = useTranslation();
  const fieldIdPrefix = useId();
  const sequenceId = useId();
  const [choice, setChoice] = useState<ProtocolChoice | null>(null);
  // Inputs belong to one protocol: picking another starts from its defaults.
  const [form, setForm] = useState<{ key: string; inputs: Inputs } | null>(null);
  // What the student is typing in the sequence box, until it fills the form.
  const [draft, setDraft] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const sample = useRef(0);

  // `?protocol=<id>` from `Mis Protocolos`: start on that saved protocol.
  const intent = usePageIntent("protocol");
  useEffect(() => {
    if (!intent.value) return;
    setChoice({ kind: "saved", id: intent.value });
    setForm(null);
    setDraft(null);
    sample.current = 0;
    intent.consume();
  }, [intent]);

  const protocol = useChosenProtocol(choice);
  const key = choice ? `${choice.kind}:${choice.id}` : "";
  const defaults = protocol ? defaultsOf(protocol) : {};
  const own = form?.key === key ? form.inputs : {};
  const inputs: Inputs = { ...defaults, ...own };

  const fields = protocol ? listFields(protocol) : [];
  const parses = new Map<string, InputParse>(
    fields.map(({ field }) => [field.id, parseFieldInput(field, inputs[field.id] ?? "")]),
  );
  const values = new Map<string, bigint>();
  for (const [id, parse] of parses) if (parse.ok) values.set(id, parse.value);

  const live =
    protocol && values.size === fields.length && fields.length > 0
      ? bytesToHex(encodeHeader(protocol, values))
      : null;

  // A field left wrong or emptied mid-edit keeps the last sequence on
  // screen, dimmed, instead of blanking the box under the student's cursor.
  const [lastValid, setLastValid] = useState<string | null>(null);
  if (live !== null && live !== lastValid) setLastValid(live);
  const hasInput = Object.keys(own).length > 0;
  const shown = live ?? (hasInput ? lastValid : null);
  const outdated = live === null && shown !== null;

  const pasted = protocol && draft !== null ? readSequence(t, protocol, draft) : null;
  const sequenceError = pasted && !pasted.ok ? pasted.message : null;

  function setInput(fieldId: string, value: string) {
    setForm({ key, inputs: { ...own, [fieldId]: value } });
    setDraft(null);
  }

  function changeSequence(text: string) {
    if (!protocol) return;
    const read = readSequence(t, protocol, text);
    if (read.ok) {
      setForm({ key, inputs: read.inputs });
      setDraft(null);
    } else {
      setDraft(text);
    }
  }

  function loadExample() {
    const next = ENCODER_SAMPLES[sample.current % ENCODER_SAMPLES.length];
    sample.current += 1;
    const example = PROTOCOL_EXAMPLES.find((candidate) => candidate.id === next?.protocolId);
    if (!next || !example) return;
    // Read like a paste, so a sample obeys the same rules as anything typed.
    const read = readSequence(t, buildExampleProtocol(example, t), next.hex);
    setChoice({ kind: "example", id: example.id });
    setForm(read.ok ? { key: `example:${example.id}`, inputs: read.inputs } : null);
    setDraft(null);
  }

  function clear() {
    setForm(null);
    setDraft(null);
    setLastValid(null);
  }

  function copy() {
    if (live === null) return;
    void navigator.clipboard.writeText(live);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  }

  const errors: string[] = [];
  const warnings: string[] = [];
  for (const { field } of fields) {
    const parse = parses.get(field.id);
    if (!parse) continue;
    if (!parse.ok) errors.push(inputIssueMessage(t, field, parse.issue));
    else if (field.typeId === "reserved" && parse.value !== 0n) {
      warnings.push(reservedMessage(t, field, parse.value));
    }
  }

  function toneOf(fieldId: string): CellTone {
    const parse = parses.get(fieldId);
    if (!parse) return "default";
    if (!parse.ok) return "error";
    const field = fields.find((entry) => entry.field.id === fieldId)?.field;
    return field?.typeId === "reserved" && parse.value !== 0n ? "warning" : "default";
  }

  function renderCell({ entry, segment, primary, padding }: GridCell) {
    const { field } = entry;
    const name = padding ? t("tools.protocolTools.padding") : field.name;
    if (!primary) {
      return <span className="w-full truncate font-mono text-[10px] opacity-70">↳ {name}</span>;
    }
    if (padding) {
      return (
        <>
          <span className="w-full truncate text-[10px] leading-tight">{name}</span>
          <span className="w-full truncate font-mono text-xs">{toBinary(0n, field.length)}</span>
        </>
      );
    }

    const id = `${fieldIdPrefix}-${field.id}`;
    const parse = parses.get(field.id);
    const value = parse?.ok ? parse.value : null;
    const invalid = parse !== undefined && !parse.ok;

    return (
      <>
        <label htmlFor={id} className="w-full truncate text-[10px] leading-tight">
          {name}
        </label>
        <FieldControl
          id={id}
          field={field}
          value={inputs[field.id] ?? ""}
          invalid={invalid}
          onChange={(next) => setInput(field.id, next)}
        />
        <span className="w-full truncate font-mono text-[10px] leading-tight opacity-80">
          {value === null ? "—" : cellValue(value, segment.fieldLength)}
        </span>
        {segment.fieldLength >= 4 && (
          <span className="w-full truncate font-mono text-[10px] leading-tight opacity-60">
            {value === null ? " " : toBinary(value, segment.fieldLength)}
          </span>
        )}
      </>
    );
  }

  const size = protocol ? headerSize(protocol) : null;

  return (
    <div className="mx-auto mt-16 mb-40 flex w-full max-w-5xl flex-col gap-6">
      <HeaderEncoderActions onLoadExample={loadExample} onClear={clear} />

      <Card className="w-full bg-sidebar">
        <CardHeader className="text-center">
          <CardTitle>{t("tools.headerEncoder.title")}</CardTitle>
          <CardDescription>{t("tools.headerEncoder.subtitle")}</CardDescription>
          <CardAction>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("tools.headerEncoder.intro")}
                  />
                }
              >
                <Info />
              </TooltipTrigger>
              <TooltipContent side="right" className="max-w-xs text-left">
                <p>{t("tools.headerEncoder.intro")}</p>
              </TooltipContent>
            </Tooltip>
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-col gap-6">
          <ProtocolPicker
            value={choice}
            onChange={(next) => {
              setChoice(next);
              setDraft(null);
              sample.current = 0;
            }}
          />

          {protocol && size ? (
            <>
              <p className="m-0 text-sm text-muted-foreground">
                {t("tools.protocolTools.summary", {
                  bits: size.headerBits,
                  bytes: size.headerBytes,
                })}
                {size.paddingBits > 0 &&
                  ` ${t("tools.protocolTools.paddingNote", { count: size.paddingBits })}`}
              </p>

              <ProtocolGrid
                protocol={withPadding(protocol)}
                label={t("tools.headerEncoder.diagramLabel", { name: protocol.name })}
                toneOf={(fieldId) => (fieldId === PADDING_FIELD_ID ? "default" : toneOf(fieldId))}
                renderCell={renderCell}
              />

              {errors.length > 0 && (
                <ul role="alert" className="m-0 flex list-none flex-col gap-1 p-0 text-xs text-destructive">
                  {errors.map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              )}
              {warnings.length > 0 && (
                <Alert variant="warning">
                  <TriangleAlert />
                  <AlertTitle>{t("tools.headerEncoder.warningsTitle")}</AlertTitle>
                  <AlertDescription>
                    <ul className="m-0 flex list-none flex-col gap-1 p-0">
                      {warnings.map((warning) => (
                        <li key={warning}>{warning}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}

              <section className="flex flex-col gap-2">
                <Field data-invalid={sequenceError !== null}>
                  <div className="flex items-center justify-between gap-2">
                    <FieldLabel htmlFor={sequenceId}>
                      {t("tools.headerEncoder.sequence.label", { count: size.headerBytes })}
                    </FieldLabel>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={copy}
                      disabled={live === null || draft !== null}
                    >
                      {copied ? <Check /> : <Copy />}
                      {copied ? t("common.copied") : t("common.copy")}
                    </Button>
                  </div>
                  <Textarea
                    id={sequenceId}
                    value={draft ?? shown ?? ""}
                    onChange={(event) => changeSequence(event.target.value)}
                    placeholder={t("tools.headerEncoder.sequence.placeholder")}
                    aria-invalid={sequenceError !== null}
                    spellCheck={false}
                    autoComplete="off"
                    rows={3}
                    className={cn(
                      "font-mono transition-opacity",
                      outdated && draft === null && "opacity-40",
                    )}
                  />
                  {sequenceError ? (
                    <p role="alert" className="m-0 text-xs text-destructive">
                      {sequenceError}
                    </p>
                  ) : outdated && draft === null ? (
                    <FieldDescription>{t("tools.headerEncoder.sequence.outdated")}</FieldDescription>
                  ) : (
                    <FieldDescription>{t("tools.headerEncoder.sequence.hint")}</FieldDescription>
                  )}
                </Field>
              </section>
            </>
          ) : (
            <p className="m-0 text-center text-sm text-muted-foreground">
              {t("tools.headerEncoder.noProtocol")}
            </p>
          )}
        </CardContent>
      </Card>

      <ToolFoundation foundation={HEADER_ENCODER_FOUNDATION} className="mt-4" />
      <BackToTopButton />
    </div>
  );
}

/** The control a field's type calls for. */
function FieldControl({
  id,
  field,
  value,
  invalid,
  onChange,
}: {
  id: string;
  field: ProtocolField;
  value: string;
  invalid: boolean;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();

  // A single bit has no room for a text box, whatever its type: it is a toggle.
  if (field.typeId === "flag" || field.length === 1) {
    const on = value === "1";
    return (
      <Toggle
        id={id}
        variant="outline"
        size="sm"
        pressed={on}
        onPressedChange={(pressed) => onChange(pressed ? "1" : "0")}
        aria-label={t(on ? "tools.headerEncoder.flag.on" : "tools.headerEncoder.flag.off", {
          field: field.name,
        })}
        className="w-full min-w-0 px-0 font-mono"
      >
        {on ? "1" : "0"}
      </Toggle>
    );
  }

  const codes = enumCodesOf(field);
  if (codes.length > 0) {
    const items = codes.map((code) => ({ value: code.raw, label: `${code.raw} = ${code.label}` }));
    return (
      <Select
        items={items}
        value={codes.some((code) => code.raw === value) ? value : null}
        onValueChange={(next) => {
          if (typeof next === "string") onChange(next);
        }}
      >
        <SelectTrigger id={id} size="sm" aria-invalid={invalid} className="w-full min-w-0 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  return (
    <Input
      id={id}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      aria-invalid={invalid}
      spellCheck={false}
      autoComplete="off"
      className="h-7 px-1 text-center font-mono text-xs md:text-xs"
    />
  );
}
