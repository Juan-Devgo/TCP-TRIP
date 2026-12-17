import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ReferenceEditor } from "@/features/admin-foundations/components/ReferenceEditor";
import {
  blankReferenceForm,
  toReference,
  toReferenceForm,
  type ReferenceForm,
} from "@/features/admin-foundations/lib/referenceForm";
import {
  FOUNDATION_LANGUAGES,
  MAX_REFERENCES_PER_TOPIC,
  MAX_TOPIC_BODY_LENGTH,
  MAX_TOPIC_TITLE_LENGTH,
  type FoundationTopic,
  type LocalizedText,
} from "@/lib/foundations/contract";
import { topicHasSectionSign } from "@/lib/foundations/validation";

type KeyedForm = { key: string; form: ReferenceForm };

/**
 * Writes one topic: its title and body in both languages and its references.
 *
 * Saving stores it in the **draft**, never in front of students; it is
 * allowed while a language is still missing (publishing is not), but never
 * with a reference that cannot build a link or with the section sign
 * anywhere — those are refused here and again by the server.
 */
export function TopicEditor({
  topic,
  busy,
  onSave,
  onCancel,
}: {
  topic: FoundationTopic;
  busy: boolean;
  /** Resolves `true` once the draft holds it, so the editor can close. */
  onSave: (topic: FoundationTopic) => Promise<boolean>;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [title, setTitle] = useState<LocalizedText>(topic.title);
  const [body, setBody] = useState<LocalizedText>(topic.body);
  const [references, setReferences] = useState<KeyedForm[]>(() =>
    topic.references.map((reference) => ({
      key: crypto.randomUUID(),
      form: toReferenceForm(reference),
    })),
  );

  const parsed = references.map(({ form }) => toReference(form));
  const referencesValid = parsed.every((result) => result.ok);
  const next: FoundationTopic = {
    id: topic.id,
    title,
    body,
    references: parsed.flatMap((result) => (result.ok ? [result.reference] : [])),
  };
  const hasSectionSign = topicHasSectionSign(next);
  const unchanged = JSON.stringify(next) === JSON.stringify(topic);

  const updateReference = (key: string, form: ReferenceForm) =>
    setReferences((current) =>
      current.map((entry) => (entry.key === key ? { key, form } : entry)),
    );

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (!referencesValid || hasSectionSign) return;
        void onSave(next);
      }}
    >
      {FOUNDATION_LANGUAGES.map((language) => (
        <FieldSet key={language}>
          <FieldLegend>{t(`admin.foundations.languageLabels.${language}`)}</FieldLegend>
          <Field>
            <FieldLabel htmlFor={`${id}-title-${language}`}>
              {t("admin.foundations.editor.title")}
            </FieldLabel>
            <Input
              id={`${id}-title-${language}`}
              lang={language}
              value={title[language]}
              maxLength={MAX_TOPIC_TITLE_LENGTH}
              onChange={(event) => setTitle({ ...title, [language]: event.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-body-${language}`}>
              {t("admin.foundations.editor.body")}
            </FieldLabel>
            <Textarea
              id={`${id}-body-${language}`}
              lang={language}
              rows={6}
              value={body[language]}
              maxLength={MAX_TOPIC_BODY_LENGTH}
              onChange={(event) => setBody({ ...body, [language]: event.target.value })}
            />
            <FieldDescription>{t("admin.foundations.editor.bodyHint")}</FieldDescription>
          </Field>
        </FieldSet>
      ))}

      <FieldSet>
        <FieldLegend>{t("admin.foundations.editor.references")}</FieldLegend>
        <FieldDescription>{t("admin.foundations.editor.referencesHint")}</FieldDescription>

        {references.map(({ key, form }) => (
          <ReferenceEditor
            key={key}
            id={`${id}-${key}`}
            form={form}
            onChange={(updated) => updateReference(key, updated)}
            onRemove={() =>
              setReferences((current) => current.filter((entry) => entry.key !== key))
            }
          />
        ))}

        <Button
          type="button"
          size="sm"
          variant="outline"
          className="self-start"
          disabled={references.length >= MAX_REFERENCES_PER_TOPIC}
          onClick={() =>
            setReferences((current) => [
              ...current,
              { key: crypto.randomUUID(), form: blankReferenceForm() },
            ])
          }
        >
          <Plus />
          {t("admin.foundations.editor.addReference")}
        </Button>
      </FieldSet>

      {hasSectionSign && (
        <p role="alert" className="m-0 text-sm text-destructive">
          {t("admin.foundations.editor.sectionSign")}
        </p>
      )}
      {!referencesValid && (
        <p className="m-0 text-sm text-destructive">
          {t("admin.foundations.editor.fixReferences")}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={busy || unchanged || !referencesValid || hasSectionSign}>
          {busy && <Loader2 className="animate-spin" />}
          {t("admin.foundations.editor.save")}
        </Button>
        <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>
          {t("admin.foundations.cancel")}
        </Button>
        <span className="text-xs text-muted-foreground">
          {t("admin.foundations.editor.draftHint")}
        </span>
      </div>
    </form>
  );
}

