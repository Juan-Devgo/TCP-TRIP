/** The foundation tables as SQLite returns them. */

export type VersionRow = {
  version: number;
  document: string;
  published_by: string;
  published_by_name: string;
  published_at: string;
  reverted_from: number | null;
};

/** A history line: everything but the document. */
export type HistoryRow = Omit<VersionRow, "document">;

export type DraftRow = {
  id: number;
  document: string;
  revision: number;
  updated_by: string;
  updated_at: string;
};
