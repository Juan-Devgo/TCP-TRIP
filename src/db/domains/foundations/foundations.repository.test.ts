import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { Database } from "bun:sqlite";

import { openDatabase } from "@/db/client";
import { FoundationsRepository } from "@/db/domains/foundations";
import { rfc, type FoundationDocument } from "@/lib/foundations/contract";
import { blankTopic, upsertTopic } from "@/lib/foundations/draft";

const ADMIN = { userId: "user_admin", name: "Admin" };
const OTHER = { userId: "user_other", name: "Otra" };

const SEED: FoundationDocument = {
  schemaVersion: 1,
  topics: [
    {
      ...blankTopic("ip"),
      title: { es: "IP", en: "IP" },
      body: { es: "Cuerpo", en: "Body" },
      references: [rfc(791, "Internet Protocol", { section: "3.1" })],
    },
  ],
  tools: { "ipv4-calculator": ["ip"] },
};

let db: Database;
let repo: FoundationsRepository;

beforeEach(() => {
  db = openDatabase(":memory:");
  repo = new FoundationsRepository(db);
});

afterEach(() => {
  db.close();
});

describe("seeding", () => {
  test("publishes the seed as version 1 and makes it the draft, once", () => {
    expect(repo.ensureSeeded(SEED)).toBe(true);
    expect(repo.ensureSeeded({ ...SEED, topics: [] })).toBe(false);

    const latest = repo.latest();
    expect(latest?.version).toBe(1);
    expect(latest?.system).toBe(true);
    expect(latest?.document).toEqual(SEED);
    expect(repo.draft()).toMatchObject({ document: SEED, revision: 0 });
    expect(repo.history()).toHaveLength(1);
  });

  test("a database never seeded reads as nothing published", () => {
    expect(repo.toolView("ipv4-calculator")).toEqual({ version: null, topics: [] });
    expect(repo.draft().revision).toBe(0);
    expect(repo.draft().document.topics).toEqual([]);
  });
});

describe("the draft", () => {
  beforeEach(() => {
    repo.ensureSeeded(SEED);
  });

  test("saving does not change what tools read", () => {
    const edited = upsertTopic(SEED, { ...SEED.topics[0]!, title: { es: "Nuevo", en: "New" } });
    const saved = repo.saveDraft(ADMIN.userId, 0, edited);

    expect(saved.ok).toBe(true);
    expect(repo.draft()).toMatchObject({ document: edited, revision: 1 });
    expect(repo.toolView("ipv4-calculator").topics[0]?.title.es).toBe("IP");
  });

  test("a save over an older revision is refused, not merged", () => {
    expect(repo.saveDraft(ADMIN.userId, 0, SEED).ok).toBe(true);
    expect(repo.saveDraft(OTHER.userId, 0, { ...SEED, topics: [] })).toEqual({
      ok: false,
      reason: "stale",
    });
    expect(repo.draft().document).toEqual(SEED);
  });

  test("discarding brings the draft back to the latest version", () => {
    repo.saveDraft(ADMIN.userId, 0, { ...SEED, tools: {} });
    const discarded = repo.discardDraft(ADMIN.userId, 1);

    expect(discarded.ok).toBe(true);
    expect(repo.draft()).toMatchObject({ document: SEED, revision: 2 });
  });
});

describe("publishing and history", () => {
  beforeEach(() => {
    repo.ensureSeeded(SEED);
  });

  test("publishes the draft as the next version and tools read it", () => {
    const edited = upsertTopic(SEED, { ...SEED.topics[0]!, title: { es: "Nuevo", en: "New" } });
    repo.saveDraft(ADMIN.userId, 0, edited);

    const published = repo.publish(ADMIN, 1, "2026-12-17T10:00:00.000Z");
    expect(published).toEqual({
      ok: true,
      version: {
        version: 2,
        publishedAt: "2026-12-17T10:00:00.000Z",
        publishedByName: "Admin",
        system: false,
        revertedFrom: null,
      },
    });
    expect(repo.toolView("ipv4-calculator")).toMatchObject({
      version: 2,
      topics: [{ title: { es: "Nuevo" } }],
    });
    expect(repo.history().map((entry) => entry.version)).toEqual([2, 1]);
  });

  test("refuses to publish a revision that is no longer the draft", () => {
    repo.saveDraft(OTHER.userId, 0, SEED);
    expect(repo.publish(ADMIN, 0)).toEqual({ ok: false, reason: "stale" });
    expect(repo.history()).toHaveLength(1);
  });

  test("reverting publishes an old version's content as a new version", () => {
    repo.saveDraft(ADMIN.userId, 0, { ...SEED, tools: {} });
    repo.publish(ADMIN, 1);
    expect(repo.toolView("ipv4-calculator").topics).toEqual([]);

    const reverted = repo.revert(ADMIN, 1, 1);
    expect(reverted).toMatchObject({ ok: true, version: { version: 3, revertedFrom: 1 } });
    expect(repo.toolView("ipv4-calculator").topics).toHaveLength(1);
    expect(repo.draft()).toMatchObject({ document: SEED, revision: 2 });
    expect(repo.history().map((entry) => entry.version)).toEqual([3, 2, 1]);
  });

  test("reverting refuses a missing version or a stale draft", () => {
    expect(repo.revert(ADMIN, 9, 0)).toEqual({ ok: false, reason: "version-missing" });
    repo.saveDraft(ADMIN.userId, 0, SEED);
    expect(repo.revert(ADMIN, 1, 0)).toEqual({ ok: false, reason: "stale" });
    expect(repo.history()).toHaveLength(1);
  });
});
