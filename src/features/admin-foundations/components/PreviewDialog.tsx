import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";

import { FoundationSection, type FoundationContent } from "@/components/common/ToolFoundation";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toolName } from "@/features/admin-foundations/lib/labels";
import {
  FOUNDATION_LANGUAGES,
  topicsForTool,
  type FoundationDocument,
  type FoundationLanguage,
} from "@/lib/foundations/contract";
import { FOUNDATION_TOOLS, type FoundationToolId } from "@/lib/foundations/tools";
import { getFoundationVersion } from "@/services/foundations";

/** What is previewed: the draft in hand, or a published version fetched on demand. */
export type PreviewSource =
  | { kind: "draft"; document: FoundationDocument; tool: FoundationToolId }
  | { kind: "version"; version: number; tool: FoundationToolId };

/**
 * A tool's foundation section exactly as a student would read it — the same
 * component the tool renders — for the draft or for any published version,
 * in either language.
 */
export function PreviewDialog({
  source,
  language: initialLanguage,
  onClose,
}: {
  source: PreviewSource | null;
  language: FoundationLanguage;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [tool, setTool] = useState<FoundationToolId>(FOUNDATION_TOOLS[0].id);
  const [language, setLanguage] = useState<FoundationLanguage>(initialLanguage);

  // Every opening starts on the tool and language it was opened from.
  useEffect(() => {
    if (!source) return;
    setTool(source.tool);
    setLanguage(initialLanguage);
  }, [source, initialLanguage]);

  const versionNumber = source?.kind === "version" ? source.version : null;
  const version = useQuery({
    queryKey: ["foundation-admin", "version", versionNumber],
    queryFn: () => getFoundationVersion(versionNumber as number),
    enabled: versionNumber !== null,
    staleTime: Infinity,
  });

  let content: FoundationContent = { status: "loading" };
  if (source?.kind === "draft") {
    content = { status: "ready", topics: topicsForTool(source.document, tool) };
  } else if (version.isError) {
    content = { status: "error", retry: () => void version.refetch() };
  } else if (version.data) {
    content = { status: "ready", topics: topicsForTool(version.data.document, tool) };
  }

  return (
    <Dialog open={source !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>
            {t("admin.foundations.preview.title", { tool: toolName(tool, t) })}
          </DialogTitle>
          <DialogDescription>
            {source?.kind === "version"
              ? t("admin.foundations.preview.version", { version: source.version })
              : t("admin.foundations.preview.draft")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-end gap-3">
          <Field className="min-w-56 flex-1">
            <FieldLabel htmlFor="foundation-preview-tool">
              {t("admin.foundations.preview.tool")}
            </FieldLabel>
            <Select
              items={FOUNDATION_TOOLS.map((candidate) => ({
                value: candidate.id,
                label: toolName(candidate.id, t),
              }))}
              value={tool}
              onValueChange={(next) => setTool(String(next) as FoundationToolId)}
            >
              <SelectTrigger id="foundation-preview-tool" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FOUNDATION_TOOLS.map((candidate) => (
                  <SelectItem key={candidate.id} value={candidate.id}>
                    {toolName(candidate.id, t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <ButtonGroup aria-label={t("admin.foundations.preview.language")}>
            {FOUNDATION_LANGUAGES.map((candidate) => (
              <Button
                key={candidate}
                variant={candidate === language ? "default" : "outline"}
                aria-pressed={candidate === language}
                onClick={() => setLanguage(candidate)}
              >
                {t(`admin.foundations.languageLabels.${candidate}`)}
              </Button>
            ))}
          </ButtonGroup>
        </div>

        <FoundationSection content={content} language={language} className="pt-6" />
      </DialogContent>
    </Dialog>
  );
}
