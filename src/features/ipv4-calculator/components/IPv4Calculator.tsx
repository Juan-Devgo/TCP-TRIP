import { useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Info, Trash2 } from "lucide-react";

import { ExerciseGeneratorDialog } from "@/components/common/ExerciseGeneratorDialog";
import { ToolFoundation } from "@/components/common/ToolFoundation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DerivationNote,
  EMPTY_FIXED_LENGTH,
  FixedLengthInputs,
  FixedMethodSelect,
  FixedSubnetsSection,
  useFixedLength,
  type FixedLengthState,
} from "@/features/ipv4-calculator/components/FixedLengthPanel";
import { IPv4CalculatorActions } from "@/features/ipv4-calculator/components/IPv4CalculatorActions";
import {
  CidrGlyph,
  PrefixField,
  ResultPanel,
  SkeletonPanel,
} from "@/features/ipv4-calculator/components/readout";
import {
  emptyVariableLength,
  hasTypedRequirements,
  newRequirement,
  RequirementsEditor,
  useVariableLength,
  VariableAllocationSection,
  VariableMaskField,
  type VariableLengthState,
} from "@/features/ipv4-calculator/components/VariableLengthPanel";
import { generateIpv4Exercises } from "@/features/ipv4-calculator/exercises/ipv4Exercises";
import {
  FIXED_EXAMPLES,
  NETWORK_EXAMPLES,
  VARIABLE_EXAMPLES,
} from "@/features/ipv4-calculator/examples";
import { IPV4_CALCULATOR_FOUNDATION } from "@/features/ipv4-calculator/foundation";
import type { FixedMethod } from "@/features/ipv4-calculator/lib/flsm";
import {
  calculateIpv4,
  isValidIpv4,
  isValidMask,
  type Ipv4Result,
} from "@/features/ipv4-calculator/lib/ipv4";

/** Whole network, equal subnets (FLSM), or subnets sized to each need (VLSM). */
type Mode = "network" | "fixed" | "variable";

function fixedValuePatch(method: FixedMethod, value: string): Partial<FixedLengthState> {
  if (method === "bits") return { submask: value };
  if (method === "subnets") return { subnets: value };
  return { hosts: value };
}

export function IPv4Calculator() {
  const { t } = useTranslation();
  const ipId = useId();
  const networkMaskId = useId();
  const subnetZeroId = useId();
  const exampleIndex = useRef<Record<Mode, number>>({
    network: 0,
    fixed: 0,
    variable: 0,
  });

  const [mode, setMode] = useState<Mode>("network");
  const [ip, setIp] = useState("");
  // One mask per mode, so switching never loses what was typed in another.
  const [networkMask, setNetworkMask] = useState("");
  const [fixed, setFixed] = useState<FixedLengthState>(EMPTY_FIXED_LENGTH);
  const [variable, setVariable] = useState<VariableLengthState>(emptyVariableLength);
  const [useSubnetZero, setUseSubnetZero] = useState(false);
  const [exercisesOpen, setExercisesOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const network = useMemo<{ result: Ipv4Result | null; error: string | null }>(() => {
    // An empty field is not a mistake yet — it is a form still being filled in.
    if (!ip) return { result: null, error: null };
    if (!isValidIpv4(ip)) {
      return { result: null, error: t("tools.ipv4Calculator.errors.invalidIp") };
    }
    if (!networkMask) return { result: null, error: null };
    const prefix = Number(networkMask);
    if (!isValidMask(prefix)) {
      return { result: null, error: t("tools.ipv4Calculator.errors.invalidMask") };
    }
    return { result: calculateIpv4(ip, prefix), error: null };
  }, [ip, networkMask, t]);

  const fixedOutcome = useFixedLength(ip, fixed, useSubnetZero);
  const variableOutcome = useVariableLength(ip, variable, useSubnetZero);

  const masks: Record<Mode, string> = {
    network: networkMask,
    fixed: fixed.mask,
    variable: variable.mask,
  };

  function updateFixed(patch: Partial<FixedLengthState>) {
    setFixed((current) => ({ ...current, ...patch }));
  }

  function updateVariable(patch: Partial<VariableLengthState>) {
    setVariable((current) => ({ ...current, ...patch }));
  }

  function changeMode(next: Mode) {
    // Carry the prefix into a mode that has none yet, so the reading stays put.
    const carried = masks[mode];
    if (!masks[next] && carried) {
      if (next === "network") setNetworkMask(carried);
      else if (next === "fixed") updateFixed({ mask: carried });
      else updateVariable({ mask: carried });
    }
    setMode(next);
  }

  function loadExample() {
    const index = exampleIndex.current[mode];
    exampleIndex.current[mode] = index + 1;

    if (mode === "network") {
      const example = NETWORK_EXAMPLES[index % NETWORK_EXAMPLES.length]!;
      setIp(example.ip);
      setNetworkMask(String(example.mask));
    } else if (mode === "fixed") {
      const example = FIXED_EXAMPLES[index % FIXED_EXAMPLES.length]!;
      setIp(example.ip);
      updateFixed({
        mask: String(example.mask),
        method: example.method,
        ...fixedValuePatch(example.method, String(example.value)),
      });
    } else {
      const example = VARIABLE_EXAMPLES[index % VARIABLE_EXAMPLES.length]!;
      setIp(example.ip);
      setVariable({
        mask: String(example.mask),
        requirements: example.requirements.map((requirement) =>
          newRequirement(
            t(`tools.ipv4Calculator.vlsm.sampleNames.${requirement.name}`),
            String(requirement.hosts),
          ),
        ),
      });
    }
  }

  function clearAll() {
    setIp("");
    setNetworkMask("");
    setFixed(EMPTY_FIXED_LENGTH);
    setVariable(emptyVariableLength());
    setConfirmClear(false);
    exampleIndex.current = { network: 0, fixed: 0, variable: 0 };
  }

  /** The segment list is a draft the student built row by row: ask first. */
  function requestClear() {
    if (hasTypedRequirements(variable)) setConfirmClear(true);
    else clearAll();
  }

  const typedSegments = variable.requirements.filter(
    (row) => row.name.trim() !== "" || row.hosts !== "",
  ).length;
  const hasInput =
    ip !== "" ||
    networkMask !== "" ||
    fixed.mask !== "" ||
    fixed.submask !== "" ||
    fixed.subnets !== "" ||
    fixed.hosts !== "" ||
    variable.mask !== "" ||
    typedSegments > 0;

  const { result, error } =
    mode === "network"
      ? network
      : mode === "fixed"
        ? fixedOutcome
        : {
            result: variableOutcome.result?.network ?? null,
            error: variableOutcome.error,
          };

  return (
    <div className="mt-16 flex w-full flex-col gap-6">
      <IPv4CalculatorActions
        onLoadExample={loadExample}
        onGenerateExercises={() => setExercisesOpen(true)}
        onClear={requestClear}
        clearPending={confirmClear}
      />
      <ExerciseGeneratorDialog
        open={exercisesOpen}
        onOpenChange={setExercisesOpen}
        toolTitle={t("tools.ipv4Calculator.title")}
        generator={generateIpv4Exercises}
      />
      <ClearDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        segments={typedSegments}
        onConfirm={clearAll}
      />

      <Card className="w-full bg-sidebar">
        <CardHeader className="text-center">
          <CardTitle>{t("tools.ipv4Calculator.title")}</CardTitle>
          <CardDescription>{t("tools.ipv4Calculator.subtitle")}</CardDescription>
          <CardAction>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("tools.ipv4Calculator.intro")}
                  />
                }
              >
                <Info />
              </TooltipTrigger>
              <TooltipContent side="right" className="max-w-xs text-left">
                <p>{t("tools.ipv4Calculator.intro")}</p>
              </TooltipContent>
            </Tooltip>
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-col gap-6">
          <Tabs
            value={mode}
            onValueChange={(next) => changeMode(next as Mode)}
            className="items-center"
          >
            <TabsList aria-label={t("tools.ipv4Calculator.modes.label")}>
              <TabsTrigger value="network">
                {t("tools.ipv4Calculator.modes.network")}
              </TabsTrigger>
              <span
                aria-hidden
                className="pr-1 pl-3 text-xs font-medium text-muted-foreground"
              >
                {t("tools.ipv4Calculator.modes.subnets")}
              </span>
              <TabsTrigger value="fixed">
                {t("tools.ipv4Calculator.modes.fixed")}
              </TabsTrigger>
              <TabsTrigger value="variable">
                {t("tools.ipv4Calculator.modes.variable")}
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex items-center justify-between">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={requestClear}
                    disabled={!hasInput}
                  >
                    <Trash2 />
                    {t("tools.ipv4Calculator.actions.clear")}
                  </Button>
                }
              />
              <TooltipContent>
                <Kbd>ESC</Kbd>
              </TooltipContent>
            </Tooltip>

            {mode !== "network" && (
              <Field orientation="horizontal" className="w-auto">
                <FieldLabel htmlFor={subnetZeroId}>
                  {t("tools.ipv4Calculator.useSubnetZero")}
                </FieldLabel>
                <Switch
                  id={subnetZeroId}
                  checked={useSubnetZero}
                  onCheckedChange={setUseSubnetZero}
                />
              </Field>
            )}
          </div>

          {mode === "fixed" && (
            <div className="flex justify-center">
              <FixedMethodSelect state={fixed} onChange={updateFixed} />
            </div>
          )}

          <div className="flex flex-wrap items-end justify-center gap-2">
            <Field className="w-64">
              <FieldLabel htmlFor={ipId}>
                {t("tools.ipv4Calculator.ipAddress")}
              </FieldLabel>
              <Input
                id={ipId}
                inputMode="numeric"
                spellCheck={false}
                autoComplete="off"
                placeholder={t("tools.ipv4Calculator.ipPlaceholder")}
                value={ip}
                onChange={(event) => setIp(event.target.value)}
                aria-invalid={ip !== "" && !isValidIpv4(ip)}
                className="h-10 text-center font-mono text-lg text-tertiary-ink"
              />
            </Field>

            <CidrGlyph>/</CidrGlyph>

            {mode === "network" && (
              <PrefixField
                id={networkMaskId}
                label={t("tools.ipv4Calculator.mask")}
                value={networkMask}
                onValueChange={setNetworkMask}
                max={32}
                inkClassName="text-secondary-ink"
              />
            )}
            {mode === "fixed" && (
              <FixedLengthInputs state={fixed} onChange={updateFixed} />
            )}
            {mode === "variable" && (
              <VariableMaskField state={variable} onChange={updateVariable} />
            )}
          </div>

          {mode === "fixed" &&
            fixedOutcome.derivation &&
            fixed.method !== "bits" && (
              <DerivationNote
                derivation={fixedOutcome.derivation}
                method={fixed.method}
                needed={fixed.method === "subnets" ? fixed.subnets : fixed.hosts}
                useSubnetZero={useSubnetZero}
              />
            )}

          {mode === "variable" && (
            <RequirementsEditor state={variable} onChange={updateVariable} />
          )}

          {error && (
            <p role="alert" className="text-center text-xs text-destructive">
              {error}
            </p>
          )}

          <section className="flex flex-col gap-2">
            <h3 className="text-base font-semibold">
              {t("tools.ipv4Calculator.results")}
            </h3>
            {result ? (
              <ResultPanel result={result} />
            ) : (
              <SkeletonPanel subnetMode={mode === "fixed"} />
            )}
          </section>
        </CardContent>
      </Card>

      {mode === "fixed" && fixedOutcome.result?.subnets && (
        <FixedSubnetsSection
          result={fixedOutcome.result}
          useSubnetZero={useSubnetZero}
        />
      )}
      {mode === "variable" && variableOutcome.result && (
        <VariableAllocationSection result={variableOutcome.result} />
      )}

      <ToolFoundation foundation={IPV4_CALCULATOR_FOUNDATION} className="mt-4" />
    </div>
  );
}

/** Clearing throws away the segment list, which took a while to type. */
function ClearDialog({
  open,
  onOpenChange,
  segments,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  segments: number;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("tools.ipv4Calculator.clearDialog.title")}</DialogTitle>
          <DialogDescription>
            {t("tools.ipv4Calculator.clearDialog.description", { count: segments })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            {t("tools.ipv4Calculator.clearDialog.cancel")}
          </DialogClose>
          <Button variant="destructive" onClick={onConfirm}>
            <Trash2 />
            {t("tools.ipv4Calculator.clearDialog.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
