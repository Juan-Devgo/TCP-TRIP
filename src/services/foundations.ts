/**
 * Client for the theoretical foundation API — what each tool shows below
 * itself, and the administrator's panel that manages it.
 *
 * The public read is a plain `fetch` (no session); everything that edits goes
 * through the shared `request`, which attaches the Clerk token the server
 * decides the role from.
 */

import { useQuery, type QueryClient } from "@tanstack/react-query";

import type {
  FoundationAdminView,
  FoundationDocument,
  FoundationDraft,
  FoundationVersion,
  FoundationVersionSummary,
  ToolFoundationView,
} from "@/lib/foundations/contract";
import type { FoundationToolId } from "@/lib/foundations/tools";
import { ApiError, request, shouldRetry } from "@/services/client";

export const foundationKeys = {
  /** Every tool's published foundation: invalidated after a publish or a revert. */
  all: ["foundation"] as const,
  tool: (tool: FoundationToolId) => ["foundation", tool] as const,
};

/** A tool's published topics. Public. */
export async function getToolFoundation(tool: FoundationToolId): Promise<ToolFoundationView> {
  const response = await fetch(`/api/foundations/${tool}`);
  if (!response.ok) {
    throw new ApiError(response.status, `Request failed with ${response.status}`);
  }
  return (await response.json()) as ToolFoundationView;
}

/**
 * The foundation a tool renders, cached per tool: switching tabs does not
 * refetch, and a publication refreshes every open tool through
 * `refreshToolFoundations`.
 */
export function useToolFoundation(tool: FoundationToolId) {
  return useQuery({
    queryKey: foundationKeys.tool(tool),
    queryFn: () => getToolFoundation(tool),
    retry: shouldRetry,
  });
}

/** After a publish or a revert: every open tool reads the new version. */
export function refreshToolFoundations(client: QueryClient): Promise<void> {
  return client.invalidateQueries({ queryKey: foundationKeys.all });
}

/* -------------------------------------------------------------------- admin */

export function getFoundationAdminView(): Promise<FoundationAdminView> {
  return request<FoundationAdminView>("/api/admin/foundations");
}

export function saveFoundationDraft(
  revision: number,
  document: FoundationDocument,
): Promise<FoundationDraft> {
  return request<FoundationDraft>("/api/admin/foundations/draft", {
    method: "PUT",
    body: JSON.stringify({ revision, document }),
  });
}

export function discardFoundationDraft(revision: number): Promise<FoundationDraft> {
  return request<FoundationDraft>("/api/admin/foundations/draft/discard", {
    method: "POST",
    body: JSON.stringify({ revision }),
  });
}

/** Can take a while: the server checks every link before publishing. */
export function publishFoundations(
  revision: number,
  acceptUnverified = false,
): Promise<FoundationVersionSummary> {
  return request<FoundationVersionSummary>("/api/admin/foundations/publish", {
    method: "POST",
    body: JSON.stringify({ revision, acceptUnverified }),
  });
}

export function listFoundationVersions(): Promise<FoundationVersionSummary[]> {
  return request<FoundationVersionSummary[]>("/api/admin/foundations/versions");
}

export function getFoundationVersion(version: number): Promise<FoundationVersion> {
  return request<FoundationVersion>(`/api/admin/foundations/versions/${version}`);
}

export function revertFoundations(
  version: number,
  revision: number,
): Promise<FoundationVersionSummary> {
  return request<FoundationVersionSummary>(
    `/api/admin/foundations/versions/${version}/revert`,
    { method: "POST", body: JSON.stringify({ revision }) },
  );
}
