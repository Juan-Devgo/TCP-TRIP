/**
 * The theoretical foundation API: one public read per tool, and the
 * administrator's draft, publication and history.
 *
 * - **Public** — `GET /api/foundations/:tool`. What a tool shows below itself:
 *   no session required, only the latest published version, never the draft.
 * - **Admin** — everything under `/api/admin/foundations`. These change what
 *   every reader of every tool sees.
 *
 * Every write to the draft names the `revision` it started from; a stale one
 * is a 409 with `code: "draft_stale"`, which the panel answers by reloading.
 * Publishing refuses with 422 and a `code` the panel turns into a list:
 * `incomplete` (missing language, no reference), `broken_links` (an RFC or an
 * anchor that does not exist) or `links_unverified` (the site did not answer
 * — sent again with `acceptUnverified: true` once the admin agrees).
 *
 * Messages are English and for the developer; the client turns the status and
 * the code into translated copy.
 */

import type { BunRequest } from "bun";

import { getDisplayName } from "@/api/auth";
import { checkFoundationLinks } from "@/api/foundationLinks";
import { adminOnly, isRefusal } from "@/api/guards";
import { fail, ok } from "@/api/http";
import { FoundationsRepository, type FoundationRefusal } from "@/db/domains/foundations";
import { TOOL_FOUNDATIONS_SEED } from "@/db/seeds/tool-foundations";
import type { FoundationAdminView } from "@/lib/foundations/contract";
import { isFoundationToolId } from "@/lib/foundations/tools";
import {
  parseFoundationDocument,
  publishProblems,
  sectionSignTopics,
} from "@/lib/foundations/validation";

let seeded = false;

/**
 * The repository, with the shipped content published first if the database
 * has none — so a fresh volume serves every tool's foundation without anyone
 * running a script. Checked once per process; `ensureSeeded` is idempotent.
 */
function repository(): FoundationsRepository {
  const foundations = new FoundationsRepository();
  if (!seeded) {
    foundations.ensureSeeded(TOOL_FOUNDATIONS_SEED);
    seeded = true;
  }
  return foundations;
}

function refuse(reason: FoundationRefusal): Response {
  switch (reason) {
    case "stale":
      return fail(409, "The draft changed since it was read", { code: "draft_stale" });
    case "version-missing":
      return fail(404, "Version not found");
  }
}

/** The body, or `null` when it was not a JSON object. */
async function body(req: Request): Promise<Record<string, unknown> | null> {
  const payload = (await req.json().catch(() => null)) as unknown;
  return typeof payload === "object" && payload !== null && !Array.isArray(payload)
    ? (payload as Record<string, unknown>)
    : null;
}

function readRevision(payload: Record<string, unknown> | null): number | Response {
  const revision = payload?.["revision"];
  return typeof revision === "number" && Number.isInteger(revision) && revision >= 0
    ? revision
    : fail(400, "`revision` is required");
}

export const foundationRoutes = {
  /** What a tool shows below itself. Public, read on every visit to the tool. */
  "/api/foundations/:tool": {
    GET: (req: BunRequest<"/api/foundations/:tool">) => {
      const { tool } = req.params;
      if (!isFoundationToolId(tool)) return fail(404, "Unknown tool");
      return ok(repository().toolView(tool));
    },
  },

  /* ------------------------------------------------------------ admin */

  /** The draft and the latest version, which is all the panel needs to compare them. */
  "/api/admin/foundations": {
    GET: async (req: BunRequest<"/api/admin/foundations">) => {
      const caller = await adminOnly(req);
      if (isRefusal(caller)) return caller;

      const foundations = repository();
      const view: FoundationAdminView = {
        draft: foundations.draft(),
        published: foundations.latest(),
      };
      return ok(view);
    },
  },

  /** Saves the whole draft document over the revision it was read at. */
  "/api/admin/foundations/draft": {
    PUT: async (req: BunRequest<"/api/admin/foundations/draft">) => {
      const caller = await adminOnly(req);
      if (isRefusal(caller)) return caller;

      const payload = await body(req);
      const revision = readRevision(payload);
      if (revision instanceof Response) return revision;

      const parsed = parseFoundationDocument(payload?.["document"]);
      if (!parsed.ok) {
        return fail(400, "Invalid foundation document", {
          code: "invalid_document",
          problem: parsed.problem,
        });
      }

      const signed = sectionSignTopics(parsed.document);
      if (signed.length > 0) {
        return fail(400, "Write sección/section instead of the section sign", {
          code: "section_sign",
          topics: signed,
        });
      }

      const saved = repository().saveDraft(caller.userId, revision, parsed.document);
      return saved.ok ? ok(saved.draft) : refuse(saved.reason);
    },
  },

  /** Throws the pending changes away: the draft becomes the latest version again. */
  "/api/admin/foundations/draft/discard": {
    POST: async (req: BunRequest<"/api/admin/foundations/draft/discard">) => {
      const caller = await adminOnly(req);
      if (isRefusal(caller)) return caller;

      const revision = readRevision(await body(req));
      if (revision instanceof Response) return revision;

      const discarded = repository().discardDraft(caller.userId, revision);
      return discarded.ok ? ok(discarded.draft) : refuse(discarded.reason);
    },
  },

  /**
   * Publishes the draft as the next version — after checking it is complete
   * and that every link it shows opens where it says.
   */
  "/api/admin/foundations/publish": {
    POST: async (req: BunRequest<"/api/admin/foundations/publish">) => {
      const caller = await adminOnly(req);
      if (isRefusal(caller)) return caller;

      const payload = await body(req);
      const revision = readRevision(payload);
      if (revision instanceof Response) return revision;
      const acceptUnverified = payload?.["acceptUnverified"] === true;

      const foundations = repository();
      const draft = foundations.draft();
      if (draft.revision !== revision) return refuse("stale");

      const problems = publishProblems(draft.document);
      if (problems.length > 0) {
        return fail(422, "Some topics are incomplete", { code: "incomplete", problems });
      }

      const links = await checkFoundationLinks(draft.document);
      if (links.broken.length > 0) {
        return fail(422, "Some references do not open where they say", {
          code: "broken_links",
          broken: links.broken,
          unverified: links.unverified,
        });
      }
      if (links.unverified.length > 0 && !acceptUnverified) {
        return fail(422, "Some references could not be checked", {
          code: "links_unverified",
          unverified: links.unverified,
        });
      }

      const name = await getDisplayName(caller.userId);
      const published = foundations.publish({ userId: caller.userId, name }, revision);
      return published.ok ? ok(published.version) : refuse(published.reason);
    },
  },

  "/api/admin/foundations/versions": {
    GET: async (req: BunRequest<"/api/admin/foundations/versions">) => {
      const caller = await adminOnly(req);
      if (isRefusal(caller)) return caller;

      return ok(repository().history());
    },
  },

  /** One version with its document, for the preview. */
  "/api/admin/foundations/versions/:version": {
    GET: async (req: BunRequest<"/api/admin/foundations/versions/:version">) => {
      const caller = await adminOnly(req);
      if (isRefusal(caller)) return caller;

      const number = Number(req.params.version);
      if (!Number.isInteger(number) || number < 1) return fail(404, "Version not found");

      const version = repository().version(number);
      return version ? ok(version) : refuse("version-missing");
    },
  },

  /** Publishes an older version's content again, as a new version. */
  "/api/admin/foundations/versions/:version/revert": {
    POST: async (req: BunRequest<"/api/admin/foundations/versions/:version/revert">) => {
      const caller = await adminOnly(req);
      if (isRefusal(caller)) return caller;

      const number = Number(req.params.version);
      if (!Number.isInteger(number) || number < 1) return fail(404, "Version not found");

      const revision = readRevision(await body(req));
      if (revision instanceof Response) return revision;

      const name = await getDisplayName(caller.userId);
      const reverted = repository().revert({ userId: caller.userId, name }, number, revision);
      return reverted.ok ? ok(reverted.version) : refuse(reverted.reason);
    },
  },
} as const;
