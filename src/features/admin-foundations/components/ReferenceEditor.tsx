import { useTranslation } from "react-i18next";
import { Trash2 } from "lucide-react";

import { ReferenceLink } from "@/components/common/ToolFoundation";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  toReference,
  type Locator,
  type ReferenceForm,
} from "@/features/admin-foundations/lib/referenceForm";
import {
  MAX_REFERENCE_TITLE_LENGTH,
  MAX_REFERENCE_URL_LENGTH,
  referenceUrl,
} from "@/lib/foundations/contract";

const LOCATORS: readonly Locator[] = ["section", "appendix", "none"];

/**
 * One reference of a topic. An RFC is described, not pasted: number, title,
 * section or appendix, and the page only for the old RFCs whose subsections
 * have no anchor — the link is built from that, and shown live underneath so
 * the admin sees exactly the label and the address a student will get.
 */
export function ReferenceEditor({
  id,
  form,
  onChange,
  onRemove,
}: {
  id: string;
  form: ReferenceForm;
  onChange: (next: ReferenceForm) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const result = toReference(form);
  const set = (patch: Partial<ReferenceForm>) => onChange({ ...form, ...patch });

  return (
    <div className="flex flex-col gap-3 rounded-md border border-border px-3 py-3">
      <div className="flex flex-wrap items-end gap-2">
        <Field className="w-44">
          <FieldLabel htmlFor={`${id}-kind`}>{t("admin.foundations.reference.kind")}</FieldLabel>
          <Select
            items={[
              { value: "rfc", label: t("admin.foundations.reference.kinds.rfc") },
              { value: "document", label: t("admin.foundations.reference.kinds.document") },
            ]}
            value={form.kind}
            onValueChange={(next) => set({ kind: next === "document" ? "document" : "rfc" })}
          >
            <SelectTrigger id={`${id}-kind`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="rfc">{t("admin.foundations.reference.kinds.rfc")}</SelectItem>
              <SelectItem value="document">
                {t("admin.foundations.reference.kinds.document")}
              </SelectItem>
            </SelectContent>
          </Select>
        </Field>

        {form.kind === "rfc" && (
          <Field className="w-28">
            <FieldLabel htmlFor={`${id}-rfc`}>{t("admin.foundations.reference.number")}</FieldLabel>
            <Input
              id={`${id}-rfc`}
              inputMode="numeric"
              value={form.rfc}
              placeholder="791"
              onChange={(event) => set({ rfc: event.target.value })}
            />
          </Field>
        )}

        <Button
          size="icon-sm"
          variant="ghost"
          className="mb-0.5 ml-auto text-destructive"
          aria-label={t("admin.foundations.reference.remove")}
          title={t("admin.foundations.reference.remove")}
          onClick={onRemove}
        >
          <Trash2 />
        </Button>
      </div>

      <Field>
        <FieldLabel htmlFor={`${id}-title`}>
          {t(
            form.kind === "rfc"
              ? "admin.foundations.reference.rfcTitle"
              : "admin.foundations.reference.documentTitle",
          )}
        </FieldLabel>
        <Input
          id={`${id}-title`}
          value={form.title}
          maxLength={MAX_REFERENCE_TITLE_LENGTH}
          placeholder={form.kind === "rfc" ? "Internet Protocol" : "FIPS 180-4"}
          onChange={(event) => set({ title: event.target.value })}
        />
      </Field>

      {form.kind === "rfc" ? (
        <div className="flex flex-wrap items-end gap-2">
          <Field className="w-44">
            <FieldLabel htmlFor={`${id}-locator`}>
              {t("admin.foundations.reference.locator")}
            </FieldLabel>
            <Select
              items={LOCATORS.map((locator) => ({
                value: locator,
                label: t(`admin.foundations.reference.locators.${locator}`),
              }))}
              value={form.locator}
              onValueChange={(next) => set({ locator: String(next) as Locator })}
            >
              <SelectTrigger id={`${id}-locator`} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LOCATORS.map((locator) => (
                  <SelectItem key={locator} value={locator}>
                    {t(`admin.foundations.reference.locators.${locator}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          {form.locator !== "none" && (
            <Field className="w-28">
              <FieldLabel htmlFor={`${id}-locator-value`}>
                {t(`admin.foundations.reference.locatorValue.${form.locator}`)}
              </FieldLabel>
              <Input
                id={`${id}-locator-value`}
                className="font-mono"
                value={form.locatorValue}
                placeholder={form.locator === "section" ? "3.1" : "B"}
                onChange={(event) => set({ locatorValue: event.target.value })}
              />
            </Field>
          )}

          <Field className="w-32">
            <FieldLabel htmlFor={`${id}-page`}>{t("admin.foundations.reference.page")}</FieldLabel>
            <Input
              id={`${id}-page`}
              inputMode="numeric"
              value={form.page}
              placeholder={t("admin.foundations.reference.optional")}
              onChange={(event) => set({ page: event.target.value })}
            />
          </Field>
        </div>
      ) : (
        <Field>
          <FieldLabel htmlFor={`${id}-url`}>{t("admin.foundations.reference.url")}</FieldLabel>
          <Input
            id={`${id}-url`}
            type="url"
            className="font-mono"
            value={form.url}
            maxLength={MAX_REFERENCE_URL_LENGTH}
            onChange={(event) => set({ url: event.target.value })}
          />
        </Field>
      )}

      {form.kind === "rfc" && (
        <p className="m-0 text-xs text-muted-foreground">{t("admin.foundations.reference.pageHint")}</p>
      )}

      {/* What the student will get: the label and the address, or why there is none yet. */}
      <div className="flex flex-col gap-1 rounded-md bg-muted/50 px-3 py-2">
        <span className="text-xs font-medium text-muted-foreground">
          {t("admin.foundations.reference.result")}
        </span>
        {result.ok ? (
          <>
            <ReferenceLink reference={result.reference} t={t} />
            <code className="text-xs break-all text-muted-foreground">
              {referenceUrl(result.reference)}
            </code>
          </>
        ) : (
          <p role="status" className="m-0 text-sm text-destructive">
            {t(`admin.foundations.reference.errors.${result.error}`)}
          </p>
        )}
      </div>
    </div>
  );
}
