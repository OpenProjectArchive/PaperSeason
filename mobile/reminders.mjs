export function planReminders(venues, saved, { days = 1, lang = 'ko', now = Date.now(), limit = 60 } = {}) {
  const selected = new Set(saved);
  const unique = new Map();
  for (const venue of venues.filter(v => selected.has(v.id))) {
    for (const event of venue.reminderEvents || []) {
      // Date-only and month-only publications do not assert a clock time.
      if (!event.at || !/(Z|[+-]\d{2}:\d{2})$/.test(event.at)) continue;
      const at = Date.parse(event.at) - days * 86400000;
      if (!Number.isFinite(at) || at <= now) continue;
      const key = `${venue.id}:${event.id}:${event.at}`;
      unique.set(key, { key, at, title: `${venue.name} ${venue.year}`,
        body: lang === 'ko' ? `${event.label} · ${days}일 전 알림` : `${event.label} · ${days} day reminder`,
        venue: venue.id });
    }
  }
  const used = new Set();
  return [...unique.values()].sort((a,b) => a.at - b.at || a.key.localeCompare(b.key)).slice(0, limit).map(item => {
    let id = 0;
    for (const ch of item.key) id = (id * 31 + ch.charCodeAt(0)) % 2147483646;
    id++;
    while (used.has(id)) id = id % 2147483646 + 1;
    used.add(id);
    return { id, title: item.title, body: item.body, isExactNotification: false, schedule: { at: new Date(item.at) },
      extra: { owner: 'paperseason', venue: item.venue } };
  });
}

export async function replaceReminders(plugin, planned) {
  const { notifications } = await plugin.getPending();
  const owned = notifications.filter(n => n.extra?.owner === 'paperseason');
  if (owned.length) await plugin.cancel({ notifications: owned.map(n => ({ id: n.id })) });
  if (planned.length) await plugin.schedule({ notifications: planned });
}
