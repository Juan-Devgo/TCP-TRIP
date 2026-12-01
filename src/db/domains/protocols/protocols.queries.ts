/**
 * Every statement the `protocols` domain runs.
 *
 * **Ownership is in the `WHERE` clause.** Each query below except the share
 * lookup filters on `user_id`, so a request carrying someone else's protocol id
 * matches zero rows instead of returning their work — the check cannot be
 * forgotten in a branch, because it is the query.
 */

/**
 * Every read hands back the row plus `is_copy`: whether «Añadir a mis
 * protocolos» made it from somebody else's share link.
 */
const SELECT_WITH_COPY_FLAG = `
  SELECT p.*,
         EXISTS (SELECT 1 FROM protocol_copies c WHERE c.protocol_id = p.id) AS is_copy
    FROM protocols p
`;

export const INSERT_PROTOCOL = `
  INSERT INTO protocols (
    id, user_id, name, schema_version, document, share_id, created_at, updated_at
  )
  VALUES (
    $id, $userId, $name, $schemaVersion, $document, NULL, $createdAt, $updatedAt
  )
`;

export const UPDATE_PROTOCOL = `
  UPDATE protocols
     SET name = $name,
         schema_version = $schemaVersion,
         document = $document,
         updated_at = $updatedAt
   WHERE id = $id
     AND user_id = $userId
`;

export const SELECT_PROTOCOL = `
  ${SELECT_WITH_COPY_FLAG}
   WHERE p.id = $id
     AND p.user_id = $userId
`;

export const SELECT_PROTOCOLS_BY_USER = `
  ${SELECT_WITH_COPY_FLAG}
   WHERE p.user_id = $userId
   ORDER BY p.updated_at DESC
`;

export const DELETE_PROTOCOL = `
  DELETE FROM protocols
   WHERE id = $id
     AND user_id = $userId
`;

/**
 * Mints a share id, and only once: the `share_id IS NULL` guard makes a second
 * call a no-op instead of rotating the link a student already handed out.
 */
export const SET_SHARE_ID = `
  UPDATE protocols
     SET share_id = $shareId,
         updated_at = $updatedAt
   WHERE id = $id
     AND user_id = $userId
     AND share_id IS NULL
`;

/** The one query with no owner: a share link is public by definition. */
export const SELECT_PROTOCOL_BY_SHARE_ID = `
  ${SELECT_WITH_COPY_FLAG}
   WHERE p.share_id = $shareId
`;

/** Records that a row is a copy of the protocol behind `sourceShareId`. */
export const INSERT_PROTOCOL_COPY = `
  INSERT INTO protocol_copies (protocol_id, user_id, source_share_id, copied_at)
  VALUES ($protocolId, $userId, $sourceShareId, $copiedAt)
`;

/** The caller's copy of a share link, if they already made one. */
export const SELECT_COPY_OF_SHARE = `
  ${SELECT_WITH_COPY_FLAG}
    JOIN protocol_copies c2 ON c2.protocol_id = p.id
   WHERE c2.user_id = $userId
     AND c2.source_share_id = $sourceShareId
     AND p.user_id = $userId
`;
