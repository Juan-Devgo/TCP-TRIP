/**
 * SQL for the foundation tables. Binds parameters, returns rows, decides
 * nothing: the revision check's meaning and the version numbering are the
 * repository's.
 */

import { BaseDao } from "@/db/core/dao";
import type { WriteResult } from "@/db/core/types";
import {
  INSERT_DRAFT,
  INSERT_VERSION,
  SELECT_DRAFT,
  SELECT_HISTORY,
  SELECT_LATEST_VERSION,
  SELECT_LATEST_VERSION_NUMBER,
  SELECT_VERSION,
  UPDATE_DRAFT,
} from "@/db/domains/foundations/foundations.queries";
import type {
  DraftRow,
  HistoryRow,
  VersionRow,
} from "@/db/domains/foundations/foundations.types";

export class FoundationsDao extends BaseDao<VersionRow> {
  latest(): VersionRow | null {
    return this.one(SELECT_LATEST_VERSION);
  }

  /** The highest version number, or 0 when nothing was ever published. */
  latestNumber(): number {
    return this.one<{ version: number | null }>(SELECT_LATEST_VERSION_NUMBER)?.version ?? 0;
  }

  version(version: number): VersionRow | null {
    return this.one(SELECT_VERSION, { version });
  }

  history(): HistoryRow[] {
    return this.all<HistoryRow>(SELECT_HISTORY);
  }

  insertVersion(values: {
    version: number;
    document: string;
    publishedBy: string;
    publishedByName: string;
    publishedAt: string;
    revertedFrom: number | null;
  }): WriteResult {
    return this.write(INSERT_VERSION, { ...values });
  }

  draft(): DraftRow | null {
    return this.one<DraftRow>(SELECT_DRAFT);
  }

  insertDraft(values: {
    document: string;
    revision: number;
    updatedBy: string;
    updatedAt: string;
  }): WriteResult {
    return this.write(INSERT_DRAFT, { ...values });
  }

  updateDraft(values: {
    document: string;
    revision: number;
    updatedBy: string;
    updatedAt: string;
  }): WriteResult {
    return this.write(UPDATE_DRAFT, { ...values });
  }
}
