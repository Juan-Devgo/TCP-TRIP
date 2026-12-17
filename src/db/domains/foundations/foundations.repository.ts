/**
 * The theoretical foundations as the API talks to them: published versions
 * every tool reads, and the one draft administrators edit.
 *
 * The rules that matter live here, not in a route:
 *
 * - **Versions are append-only.** Publishing adds the next number; reverting
 *   adds one too, carrying an older document. Nothing rewrites the history.
 * - **The draft is shared and guarded by a revision.** Every write names the
 *   revision it started from and is refused (`stale`) if someone saved since,
 *   so two administrators cannot silently overwrite each other.
 * - **The app ships with content.** `ensureSeeded` publishes the seed as
 *   version 1 when the table is empty, and does nothing once any version
 *   exists — running it again can never duplicate or reset anything.
 *
 * Validation of the document itself (shape, section sign, completeness) is
 * shared with the client in `src/lib/foundations/validation.ts`; the route
 * runs it before anything reaches this layer.
 */

import type { Database } from "bun:sqlite";

import { getDb } from "@/db/client";
import { BaseRepository } from "@/db/core/repository";
import { FoundationsDao } from "@/db/domains/foundations/foundations.dao";
import type {
  HistoryRow,
  VersionRow,
} from "@/db/domains/foundations/foundations.types";
import {
  emptyFoundationDocument,
  SYSTEM_PUBLISHER,
  topicsForTool,
  type FoundationDocument,
  type FoundationDraft,
  type FoundationVersion,
  type FoundationVersionSummary,
  type ToolFoundationView,
} from "@/lib/foundations/contract";
import type { FoundationToolId } from "@/lib/foundations/tools";

/** The byline of the version the app ships with. */
const SEED_PUBLISHER_NAME = "TCP-TRIP";

export type FoundationRefusal = "stale" | "version-missing";

export type DraftWriteResult =
  | { ok: true; draft: FoundationDraft }
  | { ok: false; reason: FoundationRefusal };

export type PublishResult =
  | { ok: true; version: FoundationVersionSummary }
  | { ok: false; reason: FoundationRefusal };

export type Publisher = { userId: string; name: string };

/**
 * The latest published document, parsed once per version and per connection:
 * every tool page reads it, and it only changes when someone publishes.
 */
const parsedLatest = new WeakMap<Database, { version: number; document: FoundationDocument }>();

function summary(row: HistoryRow): FoundationVersionSummary {
  return {
    version: row.version,
    publishedAt: row.published_at,
    publishedByName: row.published_by_name,
    system: row.published_by === SYSTEM_PUBLISHER,
    revertedFrom: row.reverted_from,
  };
}

export class FoundationsRepository extends BaseRepository<VersionRow, FoundationVersion> {
  private readonly dao: FoundationsDao;

  constructor(db: Database = getDb()) {
    super(db);
    this.dao = new FoundationsDao(db);
  }

  protected toEntity(row: VersionRow): FoundationVersion {
    return {
      ...summary(row),
      document: JSON.parse(row.document) as FoundationDocument,
    };
  }

  /* -------------------------------------------------------------- seeding */

  /**
   * Publishes `seed` as version 1 — and makes it the draft — when nothing was
   * ever published. Returns whether it did. Idempotent by construction.
   */
  ensureSeeded(seed: FoundationDocument, at: string = new Date().toISOString()): boolean {
    return this.transaction(() => {
      if (this.dao.latestNumber() > 0) return false;

      const document = JSON.stringify(seed);
      this.dao.insertVersion({
        version: 1,
        document,
        publishedBy: SYSTEM_PUBLISHER,
        publishedByName: SEED_PUBLISHER_NAME,
        publishedAt: at,
        revertedFrom: null,
      });
      this.dao.insertDraft({ document, revision: 0, updatedBy: SYSTEM_PUBLISHER, updatedAt: at });
      return true;
    })();
  }

  /* -------------------------------------------------------------- reading */

  latest(): FoundationVersion | null {
    return this.toEntityOrNull(this.dao.latest());
  }

  /** What a tool shows: its topics from the latest version, in order. */
  toolView(tool: FoundationToolId): ToolFoundationView {
    const latest = this.latestDocument();
    return latest
      ? { version: latest.version, topics: topicsForTool(latest.document, tool) }
      : { version: null, topics: [] };
  }

  private latestDocument(): { version: number; document: FoundationDocument } | null {
    const number = this.dao.latestNumber();
    if (number === 0) return null;

    const cached = parsedLatest.get(this.db);
    if (cached?.version === number) return cached;

    const row = this.dao.version(number);
    if (!row) return null;

    const parsed = { version: number, document: JSON.parse(row.document) as FoundationDocument };
    parsedLatest.set(this.db, parsed);
    return parsed;
  }

  history(): FoundationVersionSummary[] {
    return this.dao.history().map(summary);
  }

  version(version: number): FoundationVersion | null {
    return this.toEntityOrNull(this.dao.version(version));
  }

  /**
   * The shared draft. With no row yet (a database that was never seeded) it
   * is the latest version, or an empty document, at revision 0 — the first
   * save then creates the row.
   */
  draft(): FoundationDraft {
    const row = this.dao.draft();
    if (row) {
      return {
        document: JSON.parse(row.document) as FoundationDocument,
        revision: row.revision,
        updatedAt: row.updated_at,
      };
    }

    return {
      document: this.latest()?.document ?? emptyFoundationDocument(),
      revision: 0,
      updatedAt: null,
    };
  }

  /* -------------------------------------------------------------- writing */

  /** Saves the draft over `revision`, or refuses with `stale` if someone saved since. */
  saveDraft(
    userId: string,
    revision: number,
    document: FoundationDocument,
    at: string = new Date().toISOString(),
  ): DraftWriteResult {
    return this.transaction((): DraftWriteResult => {
      const serialized = JSON.stringify(document);

      if (!this.dao.draft()) {
        if (revision !== 0) return { ok: false, reason: "stale" };
        this.dao.insertDraft({ document: serialized, revision: 1, updatedBy: userId, updatedAt: at });
        return { ok: true, draft: { document, revision: 1, updatedAt: at } };
      }

      const written = this.dao.updateDraft({
        document: serialized,
        revision,
        updatedBy: userId,
        updatedAt: at,
      });
      if (written.changes === 0) return { ok: false, reason: "stale" };

      return { ok: true, draft: { document, revision: revision + 1, updatedAt: at } };
    })();
  }

  /** Makes the draft equal to the latest version again. */
  discardDraft(userId: string, revision: number, at?: string): DraftWriteResult {
    const published = this.latest()?.document ?? emptyFoundationDocument();
    return this.saveDraft(userId, revision, published, at);
  }

  /**
   * Publishes the draft as the next version, provided it is still the
   * revision the caller checked — another admin's save in between would
   * otherwise publish content nobody validated.
   */
  publish(
    publisher: Publisher,
    revision: number,
    at: string = new Date().toISOString(),
  ): PublishResult {
    return this.transaction((): PublishResult => {
      const draft = this.draft();
      if (draft.revision !== revision) return { ok: false, reason: "stale" };

      return { ok: true, version: this.insertNext(publisher, draft.document, null, at) };
    })();
  }

  /**
   * Publishes an older version's document as a **new** version, and makes it
   * the draft too (whatever was pending there is replaced — the panel warns).
   */
  revert(
    publisher: Publisher,
    version: number,
    revision: number,
    at: string = new Date().toISOString(),
  ): PublishResult {
    return this.transaction((): PublishResult => {
      const source = this.dao.version(version);
      if (!source) return { ok: false, reason: "version-missing" };

      const document = JSON.parse(source.document) as FoundationDocument;
      const saved = this.saveDraft(publisher.userId, revision, document, at);
      if (!saved.ok) return saved;

      return { ok: true, version: this.insertNext(publisher, document, version, at) };
    })();
  }

  private insertNext(
    publisher: Publisher,
    document: FoundationDocument,
    revertedFrom: number | null,
    at: string,
  ): FoundationVersionSummary {
    const version = this.dao.latestNumber() + 1;
    this.dao.insertVersion({
      version,
      document: JSON.stringify(document),
      publishedBy: publisher.userId,
      publishedByName: publisher.name,
      publishedAt: at,
      revertedFrom,
    });

    return {
      version,
      publishedAt: at,
      publishedByName: publisher.name,
      system: false,
      revertedFrom,
    };
  }
}
