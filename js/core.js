/* Grundlagen: Helfer, Zustand, TMDB-Zugriff mit Zwischenspeicher */
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const IMG = 'https://image.tmdb.org/t/p/';
const API = 'https://api.themoviedb.org/3';
const MIN = 6e4, HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

/* ---------- Symbole ---------- */
const P = {
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.6v.2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  out: '<path d="M9 6h9v9M18 6 6 18"/>',
  mark: '<path d="M6.5 3.5h11v17l-5.5-3.8-5.5 3.8z"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  share: '<path d="M12 15V3.5M8 7l4-3.5L16 7M6 11H5v9.5h14V11h-1"/>',
  heart: '<path d="M12 20s-8-4.9-8-10.6A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8 2.4C20 15.1 12 20 12 20z"/>',
  up: '<path d="M7.5 10.5 11.5 3.5c1.5 0 2.4 1.1 2.1 2.5l-.8 3.5h5a2 2 0 0 1 2 2.4l-1.3 6.5a2 2 0 0 1-2 1.6h-9zM7.5 10.5H4V20h3.5"/>',
  down: '<path d="M7.5 13.5 11.5 20.5c1.5 0 2.4-1.1 2.1-2.5l-.8-3.5h5a2 2 0 0 0 2-2.4l-1.3-6.5a2 2 0 0 0-2-1.6h-9zM7.5 13.5H4V4h3.5"/>',
  muted: '<path d="M4 9.5h3.5L12 5v14l-4.5-4.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  sound: '<path d="M4 9.5h3.5L12 5v14l-4.5-4.5H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a8 8 0 0 1 0 11"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.8 8.8v.01M15.2 8.8v.01M12 12v.01M8.8 15.2v.01M15.2 15.2v.01" stroke-width="2.6"/>',
  trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7"/>',
  wifi: '<path d="M3 3l18 18M5 12.5a10 10 0 0 1 4-2.3M2 9a15 15 0 0 1 4.5-2.7M12.5 6a14 14 0 0 1 9.5 3M15 10.5a10 10 0 0 1 4 2M8.5 16a5 5 0 0 1 7 0M12 19.5v.01"/>'
};
const PLAY = '<path d="M7 4.6v14.8a.8.8 0 0 0 1.2.7l12.3-7.4a.8.8 0 0 0 0-1.4L8.2 3.9A.8.8 0 0 0 7 4.6z"/>';
export const ico = (n, cls = '') => n === 'play'
  ? `<svg class="i f ${cls}" viewBox="0 0 24 24" aria-hidden="true">${PLAY}</svg>`
  : `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

/* ---------- Gespeicherter Zustand ----------
   Der Vorsatz "flimmer." stammt vom ersten Namen der App und muss bleiben:
   sonst verlieren bestehende Installationen Schlüssel, Abos und Merkliste. */
export const store = {
  get(k, d) { try { const v = localStorage.getItem('flimmer.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('flimmer.' + k, JSON.stringify(v)); return true; } catch { return false; } }
};
export const S = {
  key: store.get('key', ''),
  region: store.get('region', 'DE'),
  subs: store.get('subs', null),
  shops: store.get('shops', null),
  type: store.get('type', 'movie'),
  mode: store.get('mode', 'abo'),
  auto: store.get('auto', true),
  hideSeen: store.get('hideSeen', false),
  filter: 'all',
  view: 'home'
};

/* ---------- Datum und Text ---------- */
export const MON = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'];
const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => iso(new Date());
export const shiftDay = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
export const parseD = s => { const [y, m, d] = s.split('-').map(Number); return { y, m, d }; };
export const fmtDay = (s, year = true) => { if (!s) return ''; const { y, m, d } = parseD(s); return `${d}. ${MON[m - 1]}${year ? ' ' + y : ''}`; };
export function daysTo(s) {
  const { y, m, d } = parseD(s), n = new Date();
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) / DAY);
}
export function relDay(s) {
  const n = daysTo(s);
  if (n === 0) return 'Heute';
  if (n === 1) return 'Morgen';
  if (n === -1) return 'Gestern';
  if (n > 1 && n < 14) return `In ${n} Tagen`;
  if (n >= 14 && n < 60) return `In ${Math.round(n / 7)} Wochen`;
  return fmtDay(s);
}
export const de1 = n => n.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
export const title = it => it.title || it.name || it.original_title || it.original_name || '';
export const dateOf = it => it.release_date || it.first_air_date || '';
export function fmtRun(m) { if (!m) return ''; const h = Math.floor(m / 60), r = m % 60; return h ? `${h} Std.${r ? ` ${r} Min.` : ''}` : `${r} Min.`; }
export const plural = (n, one, many) => `${n.toLocaleString('de-DE')} ${n === 1 ? one : many}`;
export const keyOf = (T, id) => `${T}:${id}`;
export const splitKey = k => { const [T, id] = k.split(':'); return { T, id: Number(id) }; };
export const big = () => matchMedia('(min-width:641px) and (hover:hover)').matches;
export const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export const timeout = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);

/* ---------- Bilder ---------- */
export const srcP = p => `src="${IMG}w342${esc(p)}" srcset="${IMG}w185${esc(p)} 185w, ${IMG}w342${esc(p)} 342w, ${IMG}w500${esc(p)} 500w" sizes="(max-width:600px) 30vw, 180px"`;
export const srcB = (p, sz = '(max-width:600px) 70vw, 380px') => `src="${IMG}w780${esc(p)}" srcset="${IMG}w300${esc(p)} 300w, ${IMG}w780${esc(p)} 780w, ${IMG}w1280${esc(p)} 1280w" sizes="${sz}"`;

/* ---------- TMDB ----------
   Antworten liegen im Speicher und in der Cache-API. Frische Einträge werden
   direkt genutzt, ältere sofort gezeigt und im Hintergrund erneuert.
   Ohne Netz gilt der letzte bekannte Stand. */
const BOX = 'cinora-api-1', MAX = 700;
const mem = new Map();
const disk = 'caches' in self ? caches.open(BOX).catch(() => null) : Promise.resolve(null);
function ttl(path) {
  if (/^\/(genre|watch\/providers)\//.test(path)) return 7 * DAY;
  if (/^\/(discover|trending)\/|\/(upcoming|now_playing)$/.test(path)) return 3 * HOUR;
  if (/^\/search\//.test(path)) return HOUR;
  if (/\/images$|^\/person\/|^\/collection\//.test(path)) return 7 * DAY;
  return 12 * HOUR;
}
let busy = 0;
const queue = [];
async function gate(fn) {
  if (busy >= 8) await new Promise(r => queue.push(r));
  busy++;
  try { return await fn(); } finally { busy--; queue.shift()?.(); }
}
async function net(u, key, tries = 2) {
  const bearer = key.length > 60, url = new URL(u);
  if (!bearer) url.searchParams.set('api_key', key);
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await gate(() => fetch(url, { signal: ctl.signal, headers: { accept: 'application/json', ...(bearer ? { Authorization: 'Bearer ' + key } : {}) } }));
    if (r.status === 429 && tries) {
      await new Promise(ok => setTimeout(ok, 1000 * (Number(r.headers.get('retry-after')) || 1.5)));
      return net(u, key, tries - 1);
    }
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } finally { clearTimeout(t); }
}
async function save(id, d) {
  const c = await disk;
  try { await c?.put(id, new Response(JSON.stringify(d), { headers: { 'content-type': 'application/json', 'x-t': String(Date.now()) } })); } catch {}
}
async function load(u, id, path) {
  const c = await disk;
  let hit = null;
  try {
    const r = await c?.match(id);
    if (r) hit = { t: Number(r.headers.get('x-t')), d: await r.json() };
  } catch {}
  const age = hit ? Date.now() - hit.t : Infinity;
  if (age < ttl(path)) return hit.d;
  const fresh = net(u, S.key).then(d => { save(id, d); return d; });
  if (age < 3 * DAY) {
    fresh.then(d => mem.set(id, { p: Promise.resolve(d), t: Date.now() })).catch(() => {});
    return hit.d;
  }
  try { return await fresh; } catch (e) {
    if (hit && !/^40[134]$/.test(e.message)) return hit.d;
    throw e;
  }
}
export function api(path, params = {}) {
  const u = new URL(API + path);
  for (const [k, v] of Object.entries({ language: 'de-DE', ...params })) if (v !== undefined && v !== null && v !== '') u.searchParams.set(k, v);
  const id = u.toString(), old = mem.get(id);
  if (old && Date.now() - old.t < ttl(path)) return old.p;
  const p = load(id, id, path);
  mem.set(id, { p, t: Date.now() });
  p.catch(() => { if (mem.get(id)?.p === p) mem.delete(id); });
  return p;
}
export const checkKey = k => net(API + '/configuration', k);
export async function clearCache() { mem.clear(); try { await caches.delete(BOX); } catch {} }
export async function pruneCache() {
  try {
    const c = await disk, ks = await c.keys();
    await Promise.all(ks.slice(0, Math.max(0, ks.length - MAX)).map(k => c.delete(k)));
  } catch {}
}

/* ---------- Hinweise ---------- */
let tt;
export function toast(msg, action, run) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action)}</button>` : ''}`;
  if (action) t.lastChild.onclick = () => { t.classList.remove('show'); run(); };
  t.classList.add('show');
  clearTimeout(tt);
  tt = setTimeout(() => t.classList.remove('show'), action ? 5500 : 3200);
}
export function fail(e) {
  if (/^40[13]$/.test(e?.message)) toast('TMDB-Schlüssel ungültig. Bitte in den Einstellungen prüfen.');
  else if (!navigator.onLine) toast('Du bist offline. Gespeicherte Inhalte siehst du weiterhin.');
  else toast('TMDB antwortet gerade nicht. Bitte gleich noch einmal versuchen.');
}
export const retryBox = (text = 'Laden fehlgeschlagen') => `<div class="empty">${ico('wifi')}<b>${esc(text)}</b>Prüfe deine Verbindung und versuche es noch einmal.<br><button class="btn glass" data-retry>Erneut versuchen</button></div>`;
