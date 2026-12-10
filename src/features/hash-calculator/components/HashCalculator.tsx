import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Copy, Download, Info, Trash2, Upload } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Kbd } from "@/components/ui/kbd";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { HashCalculatorActions } from "@/features/hash-calculator/components/HashCalculatorActions";
import {
  DEPRECATED_ALGORITHMS,
  DIGEST_BITS,
  DIGEST_ENCODINGS,
  HASH_ALGORITHMS,
  digestAll,
  encodeDigest,
  encodedLength,
  formatDigestFile,
  isDigestEncoding,
  isDigestSupported,
  type DigestEncoding,
  type Digests,
  type HashAlgorithm,
} from "@/features/hash-calculator/lib/hash";
import { cn } from "@/lib/utils";
import { ToolFoundation } from "@/components/common/ToolFoundation";
import { HASH_FOUNDATION } from "@/features/hash-calculator/foundation";

/**
 * Cycled by the example action. Consecutive entries differ in one character,
 * so stepping through them shows the avalanche effect; `abc` is the FIPS
 * 180-4 test vector a student can check against the standard.
 */
const EXAMPLES = [
  "abc",
  "abd",
  "Hola mundo",
  "Hola mundo.",
  "TCP/IP",
  "TCP/IPv6",
];

export function HashCalculator() {
  const { t } = useTranslation();
  const textId = useId();
  const resultsId = useId();
  const checkboxId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const exampleIndex = useRef(0);

  const [text, setText] = useState("");
  const [selected, setSelected] = useState<readonly HashAlgorithm[]>(HASH_ALGORITHMS);
  const [encoding, setEncoding] = useState<DigestEncoding>("hex");
  const [digests, setDigests] = useState<Digests | null>(null);
  const [failed, setFailed] = useState(false);
  const [supported] = useState(isDigestSupported);

  // Web Crypto is asynchronous: a slower answer for an older text must not
  // overwrite the newer one, hence the `stale` flag.
  useEffect(() => {
    if (!supported) return;
    let stale = false;
    digestAll(text).then(
      (next) => {
        if (stale) return;
        setDigests(next);
        setFailed(false);
      },
      () => {
        if (!stale) setFailed(true);
      },
    );
    return () => {
      stale = true;
    };
  }, [text, supported]);

  const rows = HASH_ALGORITHMS.filter((algorithm) => selected.includes(algorithm));
  const canExport = digests !== null && rows.length > 0;

  function toggle(algorithm: HashAlgorithm, checked: boolean) {
    setSelected((current) =>
      checked
        ? [...current, algorithm]
        : current.filter((value) => value !== algorithm),
    );
  }

  function loadExample() {
    const example = EXAMPLES[exampleIndex.current % EXAMPLES.length] ?? "";
    exampleIndex.current += 1;
    setText(example);
  }

  async function loadFile() {
    const input = fileRef.current;
    const file = input?.files?.[0];
    if (!input || !file) return;
    setText(await file.text());
    input.value = ""; // so picking the same file twice still fires `change`
  }

  function download() {
    if (!digests) return;
    downloadTextFile(formatDigestFile(digests, rows, encoding), "hashes.txt");
  }

  return (
    <div className="flex w-full flex-col gap-10">
      <Card className="w-full bg-sidebar">
        <HashCalculatorActions
          onLoadExample={loadExample}
          onClear={() => setText("")}
        />
        <CardHeader className="text-center">
          <CardTitle>{t("tools.hashCalculator.title")}</CardTitle>
          <CardDescription>{t("tools.hashCalculator.subtitle")}</CardDescription>
          <CardAction>
            <InfoTip label={t("tools.hashCalculator.intro")} side="right" />
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => setText("")}
                    disabled={!text}
                  />
                }
              >
                <Trash2 />
                {t("tools.hashCalculator.actions.clear")}
              </TooltipTrigger>
              <TooltipContent>
                <Kbd>ESC</Kbd>
              </TooltipContent>
            </Tooltip>
          </div>

          <Field>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor={textId}>
                {t("tools.hashCalculator.textLabel")}
              </FieldLabel>
              <IconAction
                label={t("tools.hashCalculator.upload")}
                onClick={() => fileRef.current?.click()}
              >
                <Upload />
              </IconAction>
              <input
                ref={fileRef}
                type="file"
                accept=".txt,text/plain"
                className="hidden"
                onChange={() => void loadFile()}
              />
            </div>
            <Textarea
              id={textId}
              value={text}
              placeholder={t("tools.hashCalculator.textPlaceholder")}
              spellCheck={false}
              onChange={(event) => setText(event.target.value)}
              className="h-32 resize-none font-mono text-sm text-tertiary-ink"
            />
            <p className="text-xs text-muted-foreground">
              {t("tools.hashCalculator.characters", {
                count: Array.from(text).length,
              })}
            </p>
          </Field>

          {/* Representation sits next to the algorithms: both shape the results right below. */}
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
            <FieldSet className="w-auto">
              <FieldLegend variant="label">
                {t("tools.hashCalculator.algorithmsLabel")}
              </FieldLegend>
              <div className="flex flex-wrap gap-x-6 gap-y-2">
                {HASH_ALGORITHMS.map((algorithm) => (
                  <Field key={algorithm} orientation="horizontal" className="w-auto">
                    <Checkbox
                      id={`${checkboxId}-${algorithm}`}
                      checked={selected.includes(algorithm)}
                      onCheckedChange={(checked) => toggle(algorithm, checked)}
                    />
                    <FieldLabel
                      htmlFor={`${checkboxId}-${algorithm}`}
                      className="font-mono font-normal"
                    >
                      {algorithm}
                    </FieldLabel>
                  </Field>
                ))}
              </div>
            </FieldSet>

            <div className="flex items-center gap-1">
              <Tabs
                value={encoding}
                onValueChange={(value) => {
                  if (isDigestEncoding(value)) setEncoding(value);
                }}
              >
                <TabsList aria-label={t("tools.hashCalculator.encodingLabel")}>
                  {DIGEST_ENCODINGS.map((value) => (
                    <TabsTrigger
                      key={value}
                      value={value}
                      className={cn(
                        "border-transparent opacity-50 transition-opacity",
                        "hover:opacity-100 focus-visible:opacity-100",
                        "data-active:opacity-100",
                        "data-active:border-primary! data-active:bg-primary/10!",
                        "data-active:text-foreground",
                      )}
                    >
                      {t(`tools.hashCalculator.encodings.${value}`)}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
              <InfoTip label={t("tools.hashCalculator.encodingHint")} side="top" />
            </div>
          </div>

          <section className="flex flex-col gap-2" aria-labelledby={resultsId}>
            <div className="flex items-center justify-between gap-2">
              <h3 id={resultsId} className="m-0 text-sm font-medium">
                {t("tools.hashCalculator.resultsLabel")}
              </h3>
              <IconAction
                label={t("tools.hashCalculator.download")}
                onClick={download}
                disabled={!canExport}
              >
                <Download />
              </IconAction>
            </div>

            {!supported || failed ? (
              <p role="alert" className="text-center text-xs text-destructive">
                {t("tools.hashCalculator.unavailable")}
              </p>
            ) : rows.length === 0 ? (
              <p
                role="status"
                className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground"
              >
                {t("tools.hashCalculator.noAlgorithm")}
              </p>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {rows.map((algorithm) => (
                  <DigestRow
                    key={algorithm}
                    algorithm={algorithm}
                    bytes={digests?.[algorithm] ?? null}
                    encoding={encoding}
                  />
                ))}
              </ul>
            )}
          </section>
        </CardContent>
      </Card>
      <ToolFoundation foundation={HASH_FOUNDATION} />
    </div>
  );
}

function DigestRow({
  algorithm,
  bytes,
  encoding,
}: {
  algorithm: HashAlgorithm;
  /** Null only before the first digest of the page has resolved. */
  bytes: Uint8Array | null;
  encoding: DigestEncoding;
}) {
  const { t } = useTranslation();
  const byteLength = DIGEST_BITS[algorithm] / 8;
  const value = bytes ? encodeDigest(bytes, encoding) : "";

  return (
    <li className="m-0 flex flex-col gap-1.5 rounded-lg border bg-background p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm font-semibold">{algorithm}</span>
          {DEPRECATED_ALGORITHMS.has(algorithm) && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Badge
                    variant="destructive"
                    render={<button type="button" />}
                  />
                }
              >
                {t("tools.hashCalculator.deprecated")}
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs text-left">
                <p>{t("tools.hashCalculator.deprecatedHint")}</p>
              </TooltipContent>
            </Tooltip>
          )}
        </div>
        <div className="flex items-center gap-1">
          <span className="text-xs text-muted-foreground">
            {t("tools.hashCalculator.lengths", {
              bits: DIGEST_BITS[algorithm],
              bytes: byteLength,
              chars: encodedLength(byteLength, encoding),
            })}
          </span>
          <CopyButton value={value} algorithm={algorithm} />
        </div>
      </div>
      <output className="font-mono text-sm break-all text-secondary-ink">
        {value}
      </output>
    </li>
  );
}

function InfoTip({ label, side }: { label: string; side: "top" | "right" }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={label}
          />
        }
      >
        <Info />
      </TooltipTrigger>
      <TooltipContent side={side} className="max-w-xs text-left">
        <p>{label}</p>
      </TooltipContent>
    </Tooltip>
  );
}

/** Icon-only button whose label is both its tooltip and its accessible name. */
function IconAction({
  label,
  onClick,
  disabled = false,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            onClick={onClick}
            disabled={disabled}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function CopyButton({ value, algorithm }: { value: string; algorithm: HashAlgorithm }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const label = copied
    ? t("common.copied")
    : t("tools.hashCalculator.copyDigest", { algorithm });

  return (
    <IconAction
      label={label}
      disabled={!value}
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
