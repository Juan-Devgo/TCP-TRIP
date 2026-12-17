/** SQL for the published foundation versions and the shared draft. */

export const SELECT_LATEST_VERSION = `
  SELECT * FROM foundation_versions ORDER BY version DESC LIMIT 1
`;

export const SELECT_LATEST_VERSION_NUMBER = `
  SELECT MAX(version) AS version FROM foundation_versions
`;

export const SELECT_VERSION = `
  SELECT * FROM foundation_versions WHERE version = $version
`;

/** The history without the documents: a list, not a download. */
export const SELECT_HISTORY = `
  SELECT version, published_by, published_by_name, published_at, reverted_from
  FROM foundation_versions
  ORDER BY version DESC
`;

export const INSERT_VERSION = `
  INSERT INTO foundation_versions
    (version, document, published_by, published_by_name, published_at, reverted_from)
  VALUES
    ($version, $document, $publishedBy, $publishedByName, $publishedAt, $revertedFrom)
`;

export const SELECT_DRAFT = `
  SELECT * FROM foundation_draft WHERE id = 1
`;

/** The first draft. A second insert is a no-op, so seeding twice cannot reset it. */
export const INSERT_DRAFT = `
  INSERT INTO foundation_draft (id, document, revision, updated_by, updated_at)
  VALUES (1, $document, $revision, $updatedBy, $updatedAt)
  ON CONFLICT (id) DO NOTHING
`;

/**
 * Saves over the draft **only if** nobody saved since `$revision` was read:
 * zero changes means somebody did, and the caller gets a conflict.
 */
export const UPDATE_DRAFT = `
  UPDATE foundation_draft
  SET document = $document,
      revision = revision + 1,
      updated_by = $updatedBy,
      updated_at = $updatedAt
  WHERE id = 1 AND revision = $revision
`;
