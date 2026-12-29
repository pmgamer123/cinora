/* Streaming-Dienste, Genres und Absprung in die Apps */
import { S, store, api } from './core.js';

export function brand(n) {
  if (/^Amazon Prime Video/i.test(n)) return 'Prime Video';
  if (/^Amazon Video/i.test(n)) return 'Amazon';
  let s = n, prev;
  do { prev = s; s = s.replace(/\s+(with Ads|Basic|Standard|Premium|Free|Channel|Store|Kids)$/i, '').trim(); } while (s !== prev);
  return s;
}
export const ownBrands = () => new Set((S.subs || []).map(p => brand(p.name)));
export const shopBrands = () => new Set((S.shops || []).map(p => brand(p.name)));
export const MT = { abo: 'flatrate|free|ads', kauf: 'rent|buy', alle: 'flatrate|free|ads|rent|buy' };
export function active(mode = S.mode) {
  if (mode === 'abo') return S.subs || [];
  if (mode === 'kauf') return S.shops || [];
  return [...new Map([...(S.subs || []), ...(S.shops || [])].map(p => [p.id, p])).values()];
}
export function groups(list = active()) {
  const m = new Map();
  for (const p of list) {
    const lab = brand(p.name);
    if (!m.has(lab)) m.set(lab, { label: lab, ids: [], logo: p.logo });
    m.get(lab).ids.push(p.id);
  }
  return [...m.values()];
}
export async function loadProviders(region = S.region) {
  const [a, b] = await Promise.all(['movie', 'tv'].map(t => api(`/watch/providers/${t}`, { watch_region: region })));
  const m = new Map();
  for (const p of [...a.results, ...b.results]) if (!m.has(p.provider_id)) m.set(p.provider_id, p);
  const rank = p => p.display_priorities?.[region] ?? p.display_priority ?? 999;
  return [...m.values()].sort((x, y) => rank(x) - rank(y));
}
export const slim = p => ({ id: p.provider_id, name: p.provider_name, logo: p.logo_path });
const DEFAULT = /^(Netflix|Amazon Prime Video|YouTube|YouTube Premium|YouTube Free)$/i;
const SHOPS = /^(Amazon Video|Apple TV|Apple TV Store|Apple iTunes|Google Play Movies|YouTube|Rakuten TV|Sky Store)$/i;
export async function ensureSubs() {
  if (S.subs && S.shops) return;
  const all = await loadProviders();
  if (!S.subs) { S.subs = all.filter(p => DEFAULT.test(p.provider_name)).map(slim); store.set('subs', S.subs); }
  if (!S.shops) { S.shops = all.filter(p => SHOPS.test(p.provider_name)).map(slim); store.set('shops', S.shops); }
}
export function deepLink(n, t, T) {
  const q = encodeURIComponent(t);
  if (/netflix/i.test(n)) return 'https://www.netflix.com/search?q=' + q;
  if (/prime|amazon/i.test(n)) return 'https://www.amazon.de/s?k=' + q + '&i=instant-video';
  if (/youtube/i.test(n)) return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(T === 'movie' ? t + ' ganzer film' : t);
  if (/disney/i.test(n)) return 'https://www.disneyplus.com/search?q=' + q;
  if (/apple/i.test(n)) return 'https://tv.apple.com/search?term=' + q;
  if (/google/i.test(n)) return 'https://play.google.com/store/search?q=' + q + '&c=movies';
  return null;
}

/* ---------- Genres ---------- */
export const GEN = { movie: {}, tv: {} };
export async function loadGenres() {
  try {
    const [m, t] = await Promise.all([api('/genre/movie/list'), api('/genre/tv/list')]);
    for (const g of m.genres) GEN.movie[g.id] = g.name;
    for (const g of t.genres) GEN.tv[g.id] = g.name;
  } catch {}
}
export const genresOf = (it, T, n = 3) => (it.genre_ids || it.genres || []).map(g => GEN[T][g]).filter(Boolean).slice(0, n);
/** Gemeinsame Genres für Filme (m) und Serien (t); fehlt eine Seite, gibt es sie dort nicht. */
export const GENRES = {
  action: { n: 'Action & Abenteuer', m: '28|12', t: '10759', c: '#8f2f1c' },
  comedy: { n: 'Komödie', m: '35', t: '35', c: '#a2650a' },
  thriller: { n: 'Thriller', m: '53', c: '#2c4a63' },
  krimi: { n: 'Krimi', m: '80', t: '80', c: '#3a3f55' },
  drama: { n: 'Drama', m: '18', t: '18', c: '#6b2f52' },
  scifi: { n: 'Sci-Fi & Fantasy', m: '878|14', t: '10765', c: '#2b3b92' },
  horror: { n: 'Horror', m: '27', c: '#4d1420' },
  liebe: { n: 'Liebe', m: '10749', c: '#a02a4c' },
  animation: { n: 'Animation', m: '16', t: '16', c: '#0f6d78' },
  familie: { n: 'Familie', m: '10751', t: '10751|10762', c: '#4b7a1f' },
  mystery: { n: 'Mystery', m: '9648', t: '9648', c: '#4a3480' },
  doku: { n: 'Doku', m: '99', t: '99', c: '#6d5a3a' },
  krieg: { n: 'Krieg & Geschichte', m: '10752|36', t: '10768', c: '#55583a' },
  western: { n: 'Western', m: '37', t: '37', c: '#8a4a22' },
  musik: { n: 'Musik', m: '10402', c: '#7b2a8c' },
  reality: { n: 'Reality', t: '10764', c: '#a33c63' }
};
