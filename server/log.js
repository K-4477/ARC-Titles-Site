// Change log: every create / edit / cancel of a request, and every admin title action.
// Shown on the admin page (Log tab). Entries older than LOG_RETENTION_DAYS are deleted.
import { db } from './db.js';

export const LOG_RETENTION_DAYS = 90; // same as finished requests

const iso = (v) => (v ? new Date(v).toISOString() : null);

/** The parts of a request worth showing in the log. */
export const snapshot = (r) =>
  r && { title: r.title_name, username: r.username, start: iso(r.start_time), end: iso(r.end_time), coordinates: r.coordinates || '' };

/**
 * Records one change. Never throws: a logging hiccup must not undo or fail the change itself.
 * action: created | edited | cancelled | assigned | released | made_permanent | made_temporary
 * source: website | admin | discord
 */
export async function logChange({ action, source, actor, title, username = null, before = null, after = null, note = '' }) {
  try {
    await db()`
      INSERT INTO change_log (action, source, actor, title_name, username, before, after, note)
      VALUES (${action}, ${source}, ${actor}, ${title}, ${username},
              ${before ? JSON.stringify(before) : null}::jsonb, ${after ? JSON.stringify(after) : null}::jsonb, ${note})`;
  } catch (e) {
    console.error('[change log]', e);
  }
}

export async function purgeOldLog() {
  await db()`DELETE FROM change_log WHERE at < now() - make_interval(days => ${LOG_RETENTION_DAYS})`;
}

export async function readLog(limit = 1000) {
  const rows = await db()`
    SELECT id, at, action, source, actor, title_name, username, before, after, note
    FROM change_log ORDER BY at DESC, id DESC LIMIT ${limit}`;
  return rows.map((r) => ({ ...r, at: iso(r.at) }));
}
