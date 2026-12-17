import type { FoundationDocument } from "@/lib/foundations/contract";
import { parseFoundationDocument } from "@/lib/foundations/validation";

import seed from "./document.json";

/**
 * The theoretical foundation the app ships with: every tool's topics, in
 * Spanish and English, as they were written in the code before an
 * administrator could manage them. The server publishes it as version 1 the
 * first time a database has no version at all (`ensureSeeded`); after that
 * the database is the only source, and this file is never read again.
 *
 * Parsed through the same validation an admin's draft goes through, so a
 * broken edit here fails at boot and in `seed.test.ts`, not in a reader's tab.
 */
function load(): FoundationDocument {
  const parsed = parseFoundationDocument(seed);
  if (!parsed.ok) throw new Error(`Invalid foundation seed: ${parsed.problem}`);
  return parsed.document;
}

export const TOOL_FOUNDATIONS_SEED: FoundationDocument = load();
