import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Copy, Download, Info, ShieldAlert, Trash2, Upload } from "lucide-react";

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
import { Field, FieldLabel } from "@/components/ui/field";
import { Kbd } from "@/components/ui/kbd";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ToolFoundation } from "@/components/common/ToolFoundation";
import { Base64ConverterActions } from "@/features/base64-converter/components/Base64ConverterActions";
import { BASE64_FOUNDATION } from "@/features/base64-converter/foundation";
import {
  breakdown,
  DATA_MODES,
  decodeBase64,
  decodeUtf8,
  encodeBase64,
  encodeUtf8,
  formatData,
  formatHex,
  isDataMode,
  readData,
  sizeStats,
  type Base64Group,
  type Base64Problem,
  type DataMode,
  type Sextet,
} from "@/features/base64-converter/lib/base64";
import { cn } from "@/lib/utils";

/** Rows of the breakdown table; the rest is counted, not drawn. */
const BREAKDOWN_LIMIT = 8;

type ExampleId = "basicAuth" | "dataUri" | "mime";

/**
 * Cycled by the example action. Each one is a string a student meets in a
 * real capture, encoded here rather than pasted so it can never be mistyped.
 */
const EXAMPLES: { id: ExampleId; base64: string }[] = [
  // The credentials of `Authorization: Basic …`, written `user:password`.
  { id: "basicAuth", base64: encodeBase64(encodeUtf8("usuario:clave")) },
  // The start of `data:image/png;base64,…`: PNG signature and the IHDR chunk header.
  {
    id: "dataUri",
    base64: encodeBase64(
      Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52]),
    ),
  },
  // A MIME body sent with `Content-Transfer-Encoding: base64`.
  { id: "mime", base64: encodeBase64(encodeUtf8("Hola: este correo viaja en Base64 porque lleva tildes, como «camión».")) },
];

export function Base64Converter() {
  const { t, i18n } = useTranslation();
  const dataId = useId();
  const base64Id = useId();
  const dataFileRef = useRef<HTMLInputElement>(null);
  const base64FileRef = useRef<HTMLInputElement>(null);
  const exampleIndex = useRef(0);

  const [mode, setMode] = useState<DataMode>("text");
  const [data, setData] = useState("");
  const [base64, setBase64] = useState("");
  /** The bytes both panes write: the source of truth when the data mode changes. */
  const [bytes, setBytes] = useState<Uint8Array>(() => new Uint8Array());
  /** Which pane the student typed in; the other one shows the result. */
  const [lastEdited, setLastEdited] = useState<"data" | "base64">("data");
  /** Kept as a code, not a message, so switching language re-translates it. */
  const [problem, setProblem] = useState<Base64Problem | null>(null);
  const [example, setExample] = useState<ExampleId | null>(null);

  function writeData(next: string) {
    const result = readData(next, mode);
    setData(next);
    setLastEdited("data");
    setExample(null);
    setBytes(result.bytes);
    setBase64(encodeBase64(result.bytes));
    setProblem(result.problem);
  }

  function writeBase64(next: string) {
    const result = decodeBase64(next);
    setBase64(next);
    setLastEdited("base64");
    setExample(null);
    setBytes(result.bytes);
    setData(formatData(result.bytes, mode));
    setProblem(result.problem);
  }

  function changeMode(value: string) {
    if (!isDataMode(value) || value === mode) return;
    setMode(value);
    // Same bytes, written the other way. A HEX typo no longer exists once the
    // pane is rewritten from the bytes, so its error goes with it; a problem
    // in the Base64 pane is still there.
    setData(formatData(bytes, value));
    if (lastEdited === "data") setProblem(null);
  }

  function clearAll() {
    setData("");
    setBase64("");
    setBytes(new Uint8Array());
    setProblem(null);
    setExample(null);
  }

  function loadExample() {
    const next = EXAMPLES[exampleIndex.current % EXAMPLES.length];
    exampleIndex.current += 1;
    if (!next) return;
    writeBase64(next.base64);
    setExample(next.id);
  }

  async function loadFile(input: HTMLInputElement | null, apply: (content: string) => void) {
    const file = input?.files?.[0];
    if (!input || !file) return;
    apply(await file.text());
    input.value = ""; // so picking the same file twice still fires `change`
  }

  function describe(found: Base64Problem): string {
    return t(`tools.base64Converter.errors.${found.code}`, {
      char: found.char,
      position: found.position,
      count: found.count,
    });
  }

  const utf8 = decodeUtf8(bytes);
  const stats = sizeStats(bytes.length);
  const percent = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 });
  /** The output pane holds only what was read before the problem. */
  const partialPane = problem ? (lastEdited === "data" ? "base64" : "data") : null;
  const empty = !data && !base64;

  return (
    <div className="flex w-full flex-col gap-10">
      <Card className="w-full bg-sidebar">
        <Base64ConverterActions onLoadExample={loadExample} onClear={clearAll} />
        <CardHeader className="text-center">
          <CardTitle>{t("tools.base64Converter.title")}</CardTitle>
          <CardDescription>{t("tools.base64Converter.subtitle")}</CardDescription>
          <CardAction>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("tools.base64Converter.intro")}
                  />
                }
              >
                <Info />
              </TooltipTrigger>
              <TooltipContent side="right" className="max-w-xs text-left">
                <p>{t("tools.base64Converter.intro")}</p>
              </TooltipContent>
            </Tooltip>
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          <Tabs value={mode} onValueChange={(value) => changeMode(String(value))}>
            <TabsList className="w-full" aria-label={t("tools.base64Converter.modeLabel")}>
              {DATA_MODES.map((value) => (
                <ModeTab key={value} mode={value} />
              ))}
            </TabsList>
          </Tabs>

          <div className="flex items-center gap-2">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button type="button" variant="destructive" onClick={clearAll} disabled={empty}>
                    <Trash2 />
                    {t("tools.base64Converter.actions.clear")}
                  </Button>
                }
              />
              <TooltipContent>
                <Kbd>ESC</Kbd>
              </TooltipContent>
            </Tooltip>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-3">
              <Pane
                id={dataId}
                label={t(`tools.base64Converter.dataLabel.${mode}`)}
                placeholder={t(`tools.base64Converter.dataPlaceholder.${mode}`)}
                value={data}
                onValueChange={writeData}
                downloadName="datos.txt"
                fileRef={dataFileRef}
                onFilePicked={() => loadFile(dataFileRef.current, writeData)}
                valueClassName="text-tertiary-ink"
                footer={t("tools.base64Converter.bytes", { count: bytes.length })}
                partial={partialPane === "data"}
              />
              {bytes.length > 0 && (
                <Readout
                  label={t(`tools.base64Converter.complementLabel.${mode}`)}
                  value={mode === "text" ? formatHex(bytes) : utf8.text}
                />
              )}
              {bytes.length > 0 && !utf8.valid && (
                <p className="text-xs text-warning-ink">{t("tools.base64Converter.notUtf8")}</p>
              )}
            </div>

            <Pane
              id={base64Id}
              label={t("tools.base64Converter.base64Label")}
              placeholder={t("tools.base64Converter.base64Placeholder")}
              value={base64}
              onValueChange={writeBase64}
              downloadName="base64.txt"
              fileRef={base64FileRef}
              onFilePicked={() => loadFile(base64FileRef.current, writeBase64)}
              valueClassName="text-secondary-ink"
              footer={t("tools.base64Converter.characters", { count: base64.length })}
              partial={partialPane === "base64"}
            />
          </div>

          {problem && (
            <p role="alert" className="text-center text-xs text-destructive">
              {describe(problem)}
            </p>
          )}

          {example && (
            <p className="text-center text-xs text-muted-foreground">
              {t(`tools.base64Converter.examples.${example}`)}
            </p>
          )}

          {example === "basicAuth" && (
            <Alert variant="warning">
              <ShieldAlert />
              <AlertTitle>{t("tools.base64Converter.notEncryption.title")}</AlertTitle>
              <AlertDescription>{t("tools.base64Converter.notEncryption.body")}</AlertDescription>
            </Alert>
          )}

          {stats.bytes > 0 && (
            <dl className="grid grid-cols-2 gap-2 text-center text-xs sm:grid-cols-4">
              <Stat label={t("tools.base64Converter.stats.data")}>
                {t("tools.base64Converter.bytes", { count: stats.bytes })}
              </Stat>
              <Stat label={t("tools.base64Converter.stats.encoded")}>
                {t("tools.base64Converter.characters", { count: stats.chars })}
              </Stat>
              <Stat label={t("tools.base64Converter.stats.growth")}>
                {t("tools.base64Converter.stats.growthValue", {
                  value: percent.format(stats.growthPercent),
                })}
              </Stat>
              <Stat label={t("tools.base64Converter.stats.padding")}>
                {t("tools.base64Converter.stats.paddingValue", { count: stats.padding })}
              </Stat>
            </dl>
          )}

          {bytes.length > 0 && <Breakdown bytes={bytes} />}
        </CardContent>
      </Card>
      <ToolFoundation foundation={BASE64_FOUNDATION} />
    </div>
  );
}

/** One data-mode tab, styled like the ASCII converter's charset tabs; its hint is the tooltip. */
function ModeTab({ mode }: { mode: DataMode }) {
  const { t } = useTranslation();

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <TabsTrigger
            value={mode}
            className={cn(
              "border-transparent opacity-50 transition-opacity",
              "hover:opacity-100 focus-visible:opacity-100",
              "data-active:opacity-100",
              "data-active:border-primary! data-active:bg-primary/10!",
              "data-active:text-foreground",
            )}
          />
        }
      >
        {t(`tools.base64Converter.modes.${mode}`)}
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs text-left">
        <p>{t(`tools.base64Converter.modeHint.${mode}`)}</p>
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * Groups of 3 bytes and the 4 characters each becomes. The last group, when
 * short, is highlighted, and its added zero bits stand out from the real ones.
 */
function Breakdown({ bytes }: { bytes: Uint8Array }) {
  const { t } = useTranslation();
  const titleId = useId();
  const { groups, total } = breakdown(bytes, BREAKDOWN_LIMIT);
  const hidden = total - groups.length;
  const hasPad = groups.some((group) => group.padded);

  return (
    <section className="flex flex-col gap-2" aria-labelledby={titleId}>
      <h3 id={titleId} className="text-sm font-medium">
        {t("tools.base64Converter.breakdown.title")}
      </h3>
      <Table className="font-mono text-xs [font-variant-ligatures:none]">
        <TableHeader>
          <TableRow>
            <TableHead>{t("tools.base64Converter.breakdown.bytes")}</TableHead>
            <TableHead>{t("tools.base64Converter.breakdown.bits")}</TableHead>
            <TableHead colSpan={4}>{t("tools.base64Converter.breakdown.sextets")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {groups.map((group, index) => (
            <BreakdownRow key={index} group={group} />
          ))}
        </TableBody>
      </Table>
      {hasPad && (
        <p className="text-xs text-muted-foreground">
          <span className="font-mono font-semibold text-primary-ink">0000</span>{" "}
          {t("tools.base64Converter.breakdown.padLegend")}
        </p>
      )}
      {hidden > 0 && (
        <p className="text-xs text-muted-foreground">
          {t("tools.base64Converter.breakdown.more", { count: hidden })}
        </p>
      )}
    </section>
  );
}

function BreakdownRow({ group }: { group: Base64Group }) {
  const padBits = group.sextets.map((sextet) => (sextet.kind === "data" ? sextet.pad : "")).join("");

  return (
    <TableRow className={cn(group.padded && "bg-primary/10")}>
      <TableCell>{formatHex(Uint8Array.from(group.bytes))}</TableCell>
      <TableCell>
        {group.bytes.map((byte) => byte.toString(2).padStart(8, "0")).join(" ")}
        {padBits && (
          <>
            {" "}
            <PadBits bits={padBits} />
          </>
        )}
      </TableCell>
      {group.sextets.map((sextet, index) => (
        <TableCell key={index} className="text-center">
          <SextetCell sextet={sextet} />
        </TableCell>
      ))}
    </TableRow>
  );
}

function PadBits({ bits }: { bits: string }) {
  return <span className="font-semibold text-primary-ink">{bits}</span>;
}

/**
 * One 6-bit group, read top to bottom: its bits (added zeros highlighted),
 * its index in the alphabet and the character that index is written with. A
 * group with no bits at all is the `=` padding.
 */
function SextetCell({ sextet }: { sextet: Sextet }) {
  const { t } = useTranslation();

  if (sextet.kind === "padding") {
    return (
      <div className="flex flex-col gap-0.5" aria-label={t("tools.base64Converter.breakdown.paddingCell")}>
        <span className="text-muted-foreground">——————</span>
        <span className="text-muted-foreground">—</span>
        <span className="text-sm font-semibold text-primary-ink">=</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-0.5">
      <span>
        {sextet.real}
        {sextet.pad && <PadBits bits={sextet.pad} />}
      </span>
      <span className="text-muted-foreground">{sextet.index}</span>
      <span className="text-sm font-semibold text-secondary-ink">{sextet.char}</span>
    </div>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg border bg-card px-2 py-1.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-mono [font-variant-ligatures:none]">{children}</dd>
    </div>
  );
}

/** A read-only line under the data pane: the same bytes written the other way. */
function Readout({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">{label}</span>
        <CopyButton value={value} />
      </div>
      <output className="max-h-24 overflow-y-auto font-mono text-xs break-all whitespace-pre-wrap [font-variant-ligatures:none]">
        {value}
      </output>
    </div>
  );
}

function Pane({
  id,
  label,
  placeholder,
  value,
  onValueChange,
  downloadName,
  fileRef,
  onFilePicked,
  valueClassName,
  footer,
  partial,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onValueChange: (value: string) => void;
  /** Name suggested when the pane's content is saved to disk. */
  downloadName: string;
  fileRef: React.RefObject<HTMLInputElement | null>;
  onFilePicked: () => void;
  /** Brand ink class for the monospace readout — emphasis only. */
  valueClassName: string;
  footer: string;
  /** The pane shows only what was read before an error. */
  partial: boolean;
}) {
  const { t } = useTranslation();

  return (
    <Field>
      <div className="flex items-center justify-between gap-2">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <div className="flex items-center gap-0.5">
          <CopyButton value={value} />
          <IconAction
            label={t("tools.base64Converter.download")}
            onClick={() => downloadTextFile(value, downloadName)}
          >
            <Download />
          </IconAction>
          <IconAction
            label={t("tools.base64Converter.upload")}
            onClick={() => fileRef.current?.click()}
          >
            <Upload />
          </IconAction>
          <input
            ref={fileRef}
            type="file"
            accept=".txt,text/plain"
            className="hidden"
            onChange={onFilePicked}
          />
        </div>
      </div>

      <Textarea
        id={id}
        value={value}
        placeholder={placeholder}
        spellCheck={false}
        onChange={(event) => onValueChange(event.target.value)}
        className={cn("h-40 resize-none font-mono text-sm break-all [font-variant-ligatures:none]", valueClassName)}
      />

      <p className="text-xs text-muted-foreground">
        {footer}
        {partial && (
          <>
            {" · "}
            <span className="text-warning-ink">{t("tools.base64Converter.partial")}</span>
          </>
        )}
      </p>
    </Field>
  );
}

/** Icon-only button whose label is both its tooltip and its accessible name. */
function IconAction({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button type="button" variant="ghost" size="icon-sm" aria-label={label} onClick={onClick} />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function CopyButton({ value }: { value: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const label = copied ? t("common.copied") : t("common.copy");

  return (
    <IconAction
      label={label}
      onClick={() => {
        void navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1200);
      }}
    >
      {copied ? <Check className="text-tertiary-ink" /> : <Copy />}
    </IconAction>
  );
}

function downloadTextFile(content: string, filename: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
