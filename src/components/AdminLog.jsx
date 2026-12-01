import { useMemo, useState } from 'react';
import { metaFor } from '../lib/titles.js';
import { dayKey, dayLabel, fromApi, hm, shortDate } from '../lib/time.js';

const ACTIONS = {
  created: { label: 'Requested', group: 'requests' },
  edited: { label: 'Edited', group: 'requests' },
  cancelled: { label: 'Cancelled', group: 'requests' },
  assigned: { label: 'Assigned', group: 'titles' },
  released: { label: 'Released', group: 'titles' },
  made_permanent: { label: 'Made permanent', group: 'titles' },
  made_temporary: { label: 'Made temporary', group: 'titles' }
};
const SOURCES = { website: 'website', admin: 'admin page', discord: 'Discord' };
const FILTERS = [
  ['all', 'All'], ['created', 'Requested'], ['edited', 'Edited'], ['cancelled', 'Cancelled'], ['titles', 'Title changes']
];

const span = (r, tz) => {
  const a = fromApi(r.start);
  const b = fromApi(r.end);
  if (!a || !b) return '?';
  return `${shortDate(a, tz)} ${hm(a, tz)}–${hm(b, tz)}`;
};
const hours = (r) => (fromApi(r.end) - fromApi(r.start)) / 3_600_000;

/** What changed in an edit, as short "old → new" lines. */
function editLines(before, after, tz) {
  if (!before || !after) return [];
  const lines = [];
  if (before.title !== after.title) lines.push(`Title: ${before.title} → ${after.title}`);
  if (before.start !== after.start || before.end !== after.end) lines.push(`Time: ${span(before, tz)} → ${span(after, tz)}`);
  else if (hours(before) !== hours(after)) lines.push(`Length: ${hours(before)}h → ${hours(after)}h`);
  return lines.length ? lines : ['No visible change'];
}

function Entry({ e, tz }) {
  const at = fromApi(e.at);
  const info = ACTIONS[e.action] || { label: e.action };
  const color = metaFor(e.title_name).color;
  const req = e.after || e.before;
  return (
    <div className="res log-row" style={{ '--c': `var(--${color})` }}>
      <div className="res-time">
        {at ? hm(at, tz) : '?'}
        <small>{at ? `${hm(at, 'UTC')} UTC` : ''}</small>
      </div>
      <div className="res-main">
        <span className={`log-tag ${e.action}`}>{info.label}</span>{' '}
        <b>{e.title_name || 'Unknown title'}</b>
        {e.username && <> · {e.username}</>}
        {e.note && <> · {e.note}</>}
        {e.action === 'edited'
          ? editLines(e.before, e.after, tz).map((l) => <div key={l} className="res-meta">{l}</div>)
          : req && <div className="res-meta">{span(req, tz)}{req.coordinates ? ` · Coords ${req.coordinates}` : ''}</div>}
        <div className="res-meta log-by">by {e.actor} on the {SOURCES[e.source] || e.source}</div>
      </div>
    </div>
  );
}

export default function AdminLog({ log, tz }) {
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');

  const days = useMemo(() => {
    const q = query.trim().toLowerCase();
    const shown = log.filter((e) => {
      if (filter === 'titles' ? ACTIONS[e.action]?.group !== 'titles' : filter !== 'all' && e.action !== filter) return false;
      if (!q) return true;
      return [e.title_name, e.username, e.actor, e.note].some((v) => String(v || '').toLowerCase().includes(q));
    });
    const groups = [];
    for (const e of shown) {
      const at = fromApi(e.at);
      const key = at ? dayKey(at, tz) : '?';
      if (groups.at(-1)?.key !== key) groups.push({ key, label: at ? dayLabel(at, tz) : 'Unknown day', entries: [] });
      groups.at(-1).entries.push(e);
    }
    return groups;
  }, [log, filter, query, tz]);

  return (
    <section>
      <div className="sec-head">
        <h2>Change log</h2>
        <span>Newest first · kept for 90 days · times in {tz.replace(/_/g, ' ')}</span>
      </div>
      <div className="chips" role="group" aria-label="Filter the log">
        {FILTERS.map(([key, label]) => (
          <button key={key} type="button" className={`chip${filter === key ? ' on' : ''}`} onClick={() => setFilter(key)}>
            {label}
          </button>
        ))}
        <input className="log-search" type="search" placeholder="Search player, title or who…" aria-label="Search the log"
          value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {days.length === 0 && <div className="empty">{log.length ? 'Nothing matches.' : 'No changes logged yet.'}</div>}
      {days.map((d) => (
        <div className="day" key={d.key}>
          <h3>{d.label}</h3>
          {d.entries.map((e) => <Entry key={e.id} e={e} tz={tz} />)}
        </div>
      ))}
    </section>
  );
}
