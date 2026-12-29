/* Persönliche Bibliothek: Merkliste, Gesehenes, Bewertungen, Folgen, Abo-Verfügbarkeit */
import { store, S, api, DAY, title, dateOf, keyOf, splitKey, today } from './core.js';
import { brand, ownBrands } from './providers.js';

let list = store.get('list', []);
let lib = store.get('lib', {});
let avail = store.get('avail', {});
const subsOf = new Set();
export const onChange = fn => subsOf.add(fn);
const emit = k => { for (const fn of subsOf) fn(k); };

/* ---------- Bekannte Titel ---------- */
const memo = new Map();
export function remember(it, T) {
  const k = keyOf(T, it.id), old = memo.get(k) || {};
  memo.set(k, {
    id: it.id, type: T, title: title(it) || old.title,
    poster: it.poster_path || old.poster || null,
    backdrop: it.backdrop_path || old.backdrop || null,
    year: dateOf(it).slice(0, 4) || old.year || '',
    genres: it.genre_ids || it.genres?.map(g => g.id) || old.genres || [],
    vote: it.vote_average || old.vote || 0,
    run: it.runtime || old.run || 0
  });
  return k;
}
export const known = k => ({ ...list.find(x => keyOf(x.type, x.id) === k), ...lib[k], ...memo.get(k) });
const base = k => { const { id, type, title, poster, backdrop, year, genres, vote, run } = known(k); return { id, type, title, poster, backdrop, year, genres, vote, run }; };

/* ---------- Merkliste ---------- */
export const watchlist = () => list;
export const inList = k => list.some(x => keyOf(x.type, x.id) === k);
export function setList(k, on, entry) {
  if (on === inList(k)) return null;
  let old = null;
  if (on) list.unshift(entry || { ...base(k), added: Date.now() });
  else { old = list.find(x => keyOf(x.type, x.id) === k); list = list.filter(x => x !== old); }
  store.set('list', list);
  emit(k);
  return old;
}

/* ---------- Gesehen, Bewertung, Folgen ---------- */
export const rec = k => lib[k];
export const isSeen = k => !!lib[k]?.seen;
export const rateOf = k => lib[k]?.rate || 0;
export const records = () => Object.entries(lib);
function edit(k, fn) {
  const r = { ...base(k), ...lib[k] };
  for (const [f, v] of Object.entries(base(k))) if (v && !(Array.isArray(v) && !v.length)) r[f] = v;
  fn(r);
  r.upd = Date.now();
  if (!r.seen && !r.rate && !Object.keys(r.eps || {}).length) delete lib[k]; else lib[k] = r;
  store.set('lib', lib);
  emit(k);
}
export const setRate = (k, n) => edit(k, r => { r.rate = r.rate === n ? 0 : n; });
export const setSeen = (k, on) => edit(k, r => { r.seen = on ? Date.now() : 0; });
export const setDrop = (k, on) => edit(k, r => { r.drop = on; });
export const snapshot = k => ({ rec: lib[k] && structuredClone(lib[k]), entry: list.find(x => keyOf(x.type, x.id) === k) });
export function restore(k, s) {
  if (s.rec) lib[k] = s.rec; else delete lib[k];
  store.set('lib', lib);
  if (s.entry && !inList(k)) setList(k, true, s.entry); else emit(k);
}
/** Laufzeit und Genres nachladen, damit Statistik und Vorschläge stimmen. */
export async function enrich(k) {
  const { T, id } = splitKey(k), r = lib[k];
  if (!r || (r.run && r.genres?.length)) return;
  try {
    const d = await api(`/${T}/${id}`);
    remember({ ...d, runtime: d.runtime || d.episode_run_time?.[0] || d.last_episode_to_air?.runtime || 0 }, T);
    if (lib[k]) edit(k, () => {});
  } catch {}
}
export const epsOf = (k, s) => new Set(lib[k]?.eps?.[s] || []);
export const epCount = k => Object.values(lib[k]?.eps || {}).reduce((n, a) => n + a.length, 0);
export function setEps(k, s, nums, on) {
  edit(k, r => {
    const cur = new Set(r.eps?.[s] || []);
    for (const n of nums) on ? cur.add(n) : cur.delete(n);
    r.eps = { ...r.eps };
    if (cur.size) r.eps[s] = [...cur].sort((a, b) => a - b); else delete r.eps[s];
    r.drop = false;
    if (!on) r.seen = 0;
  });
}
export const airedEps = s => (s.episodes || []).filter(e => e.air_date && e.air_date <= today());
export async function markSeries(k, on) {
  const { id } = splitKey(k);
  if (!on) { edit(k, r => { r.eps = {}; r.seen = 0; }); return; }
  const d = await api(`/tv/${id}`);
  const ss = await Promise.all((d.seasons || []).filter(s => s.season_number > 0 && s.episode_count).map(s => api(`/tv/${id}/season/${s.season_number}`)));
  edit(k, r => {
    r.eps = {};
    for (const s of ss) { const a = airedEps(s).map(e => e.episode_number); if (a.length) r.eps[s.season_number] = a; }
    r.seen = Date.now();
    r.drop = false;
  });
}
/** Nächste ungesehene, schon ausgestrahlte Folge plus Fortschritt. */
export async function nextEpisode(k) {
  const { id } = splitKey(k), eps = lib[k]?.eps || {};
  const d = await api(`/tv/${id}`);
  const ss = (d.seasons || []).filter(s => s.season_number > 0 && s.episode_count);
  const started = Object.keys(eps).map(Number).filter(n => eps[n].length);
  const cur = started.length ? Math.max(...started) : ss[0]?.season_number;
  const last = d.last_episode_to_air;
  const total = ss.reduce((n, s) => n + (!last || s.season_number > last.season_number ? 0 : s.season_number === last.season_number ? Math.min(last.episode_number, s.episode_count) : s.episode_count), 0);
  const done = epCount(k);
  for (const s of ss.filter(s => s.season_number >= cur)) {
    const full = await api(`/tv/${id}/season/${s.season_number}`);
    const max = s.season_number === cur && eps[cur]?.length ? Math.max(...eps[cur]) : -1;
    const ep = airedEps(full).find(e => e.episode_number > max);
    if (ep) return { d, ep, s: s.season_number, done, total: Math.max(total, done + 1) };
  }
  return { d, ep: null, done, total: Math.max(total, done) };
}
export const running = () => records()
  .filter(([, r]) => r.type === 'tv' && !r.drop && Object.keys(r.eps || {}).length)
  .sort((a, b) => b[1].upd - a[1].upd).map(([k]) => k);

/* ---------- Geschmack ---------- */
export const liked = () => records().filter(([, r]) => r.rate >= 2 || (r.seen && r.rate !== 1)).sort((a, b) => (b[1].rate || 0) - (a[1].rate || 0) || b[1].upd - a[1].upd);
export function topGenres(T, n = 3) {
  const m = new Map();
  const add = (gs, w) => { for (const g of gs || []) m.set(g, (m.get(g) || 0) + w); };
  for (const [, r] of records()) if (r.type === T) add(r.genres, [.5, -2, 1.5, 3][r.rate || 0]);
  for (const x of list) if (x.type === T) add(x.genres, .5);
  return [...m].filter(([, w]) => w > 0).sort((a, b) => b[1] - a[1]).slice(0, n).map(([g]) => g);
}
export function stats() {
  const o = { films: 0, eps: 0, min: 0 };
  for (const [k, r] of records()) {
    if (r.type === 'movie') { if (r.seen) { o.films++; o.min += r.run || 0; } }
    else { const n = epCount(k); o.eps += n; o.min += n * (r.run || 0); }
  }
  return o;
}

/* ---------- Merkliste mit den Abos abgleichen ---------- */
export const availOf = k => avail[k];
export const isNew = k => !!avail[k]?.since && Date.now() - avail[k].since < 14 * DAY;
export const unseenNews = () => list.filter(x => { const a = avail[keyOf(x.type, x.id)]; return a?.on?.length && a.since > store.get('newsSeen', 0); }).length;
export const newsSeen = () => store.set('newsSeen', Date.now());
export function resetAvail() { avail = {}; store.set('avail', avail); }
let running_ = null;
export function checkList() {
  return running_ ||= (async () => {
    const own = ownBrands();
    await Promise.all(list.map(async x => {
      const k = keyOf(x.type, x.id);
      /* Einträge aus älteren Versionen kennen weder Jahr noch Genres */
      if (!x.genres?.length) try { remember(await api(`/${x.type}/${x.id}`), x.type); Object.assign(x, base(k)); } catch {}
      try {
        const d = await api(`/${x.type}/${x.id}/watch/providers`, { language: '' });
        const r = d.results?.[S.region] || {};
        const on = [];
        for (const p of [...(r.flatrate || []), ...(r.free || []), ...(r.ads || [])]) {
          const b = brand(p.provider_name);
          if (own.has(b) && !on.some(o => o.b === b)) on.push({ b, logo: p.logo_path });
        }
        const old = avail[k];
        avail[k] = { on, since: !on.length ? 0 : old && !old.on.length ? Date.now() : old?.since || 0 };
      } catch {}
    }));
    const live = new Set(list.map(x => keyOf(x.type, x.id)));
    for (const k of Object.keys(avail)) if (!live.has(k)) delete avail[k];
    store.set('avail', avail);
    store.set('list', list);
  })().finally(() => { running_ = null; });
}

/* ---------- Sicherung ---------- */
export const exportData = () => JSON.stringify({ app: 'cinora', version: 1, date: today(), region: S.region, subs: S.subs, shops: S.shops, list, lib }, null, 1);
const okKey = k => /^(movie|tv):\d+$/.test(k);
const num = a => Array.isArray(a) ? a.map(Number).filter(Number.isFinite) : [];
const path = p => typeof p === 'string' && /^\/[\w.-]+$/.test(p) ? p : null;
const clean = x => ({ id: Number(x.id), type: x.type, title: String(x.title || ''), poster: path(x.poster), backdrop: path(x.backdrop), year: String(x.year || '').slice(0, 4), genres: num(x.genres), vote: Number(x.vote) || 0, run: Number(x.run) || 0 });
/** Führt eine Sicherung mit dem vorhandenen Stand zusammen, löscht nichts. */
export function importData(text) {
  const d = JSON.parse(text);
  if (d?.app !== 'cinora' || !Array.isArray(d.list) || typeof d.lib !== 'object') throw new Error('format');
  let n = 0;
  for (const x of d.list) {
    const k = keyOf(x.type, x.id);
    if (okKey(k) && !inList(k)) { list.push({ ...clean(x), added: Number(x.added) || Date.now() }); n++; }
  }
  for (const [k, r] of Object.entries(d.lib || {})) {
    if (!okKey(k) || (lib[k] && lib[k].upd >= (Number(r.upd) || 0))) continue;
    const eps = {};
    for (const [s, a] of Object.entries(r.eps || {})) if (/^\d+$/.test(s) && num(a).length) eps[s] = num(a);
    lib[k] = { ...clean({ ...r, ...splitKey(k), type: splitKey(k).T }), seen: Number(r.seen) || 0, rate: [1, 2, 3].includes(r.rate) ? r.rate : 0, eps, drop: !!r.drop, upd: Number(r.upd) || Date.now() };
    n++;
  }
  store.set('list', list); store.set('lib', lib);
  emit(null);
  return n;
}
