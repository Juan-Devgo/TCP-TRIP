import { useTranslation } from "react-i18next";
import { CircleAlert, TriangleAlert } from "lucide-react";

import { referenceLabel } from "@/components/common/ToolFoundation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { topicTitle } from "@/features/admin-foundations/lib/labels";
import type {
  FoundationDocument,
  FoundationLanguage,
  LinkIssue,
} from "@/lib/foundations/contract";
import type { PublishProblem } from "@/lib/foundations/validation";

/** Why a publication stopped, and what the admin may do about it. */
export type PublishIssues =
  | { kind: "incomplete"; problems: PublishProblem[] }
  | { kind: "broken"; broken: LinkIssue[]; unverified: LinkIssue[] }
  | { kind: "unverified"; unverified: LinkIssue[] };

/**
 * The list of what blocks (or only warns about) a publication, each line
 * naming the topic and, for a link, the reference as a student would read it.
 * Incomplete topics and broken links block; links that could not be checked
 * leave the decision to the admin.
 */
export function PublishIssuesDialog({
  issues,
  document,
  language,
  busy,
  onClose,
  onPublishAnyway,
}: {
  issues: PublishIssues | null;
  document: FoundationDocument;
  language: FoundationLanguage;
  busy: boolean;
  onClose: () => void;
  onPublishAnyway: () => void;
}) {
  const { t } = useTranslation();
  const topics = new Map(document.topics.map((topic) => [topic.id, topic]));

  const titleOf = (topicId: string) => {
    const topic = topics.get(topicId);
    return topic ? topicTitle(topic, language, t) : topicId;
  };

  const linkLine = (issue: LinkIssue) => {
    const reference = topics.get(issue.topicId)?.references[issue.index];
    return t("admin.foundations.issues.linkLine", {
      topic: titleOf(issue.topicId),
      reference: reference ? referenceLabel(reference, t) : issue.url,
      reason: t(`admin.foundations.issues.reasons.${issue.reason}`),
    });
  };

  const problemLine = (problem: PublishProblem) =>
    problem.kind === "references"
      ? t("admin.foundations.issues.noReferences", { topic: titleOf(problem.topicId) })
      : t(`admin.foundations.issues.missing.${problem.kind}`, {
          topic: titleOf(problem.topicId),
          language: t(`admin.foundations.languages.${problem.language}`),
        });

  const kind = issues?.kind ?? "incomplete";

  return (
    <Dialog open={issues !== null} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t(`admin.foundations.issues.${kind}.title`)}</DialogTitle>
          <DialogDescription>{t(`admin.foundations.issues.${kind}.description`)}</DialogDescription>
        </DialogHeader>

        <div className="-mx-1 flex max-h-[50vh] flex-col gap-3 overflow-y-auto px-1">
          {issues?.kind === "incomplete" && (
            <IssueList tone="blocking" lines={issues.problems.map(problemLine)} />
          )}

          {issues?.kind === "broken" && (
            <>
              <IssueList tone="blocking" lines={issues.broken.map(linkLine)} />
              {issues.unverified.length > 0 && (
                <>
                  <p className="m-0 text-xs text-muted-foreground">
                    {t("admin.foundations.issues.alsoUnverified")}
                  </p>
                  <IssueList tone="warning" lines={issues.unverified.map(linkLine)} />
                </>
              )}
            </>
          )}

          {issues?.kind === "unverified" && (
            <IssueList tone="warning" lines={issues.unverified.map(linkLine)} />
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={onClose}>
            {t(
              issues?.kind === "unverified"
                ? "admin.foundations.cancel"
                : "admin.foundations.issues.understood",
            )}
          </Button>
          {issues?.kind === "unverified" && (
            <Button disabled={busy} onClick={onPublishAnyway}>
              {t("admin.foundations.issues.publishAnyway")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function IssueList({ lines, tone }: { lines: string[]; tone: "blocking" | "warning" }) {
  const Icon = tone === "blocking" ? CircleAlert : TriangleAlert;

  return (
    <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
      {lines.map((line, index) => (
        <li key={index} className="m-0 flex items-start gap-2 text-sm">
          <Icon
            className={
              tone === "blocking"
                ? "mt-0.5 size-4 shrink-0 text-destructive"
                : "mt-0.5 size-4 shrink-0 text-warning-ink"
            }
            aria-hidden="true"
          />
          <span>{line}</span>
        </li>
      ))}
    </ul>
  );
}
