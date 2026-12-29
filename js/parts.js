/* Bausteine: Karten, Artwork, Trailer */
import { $, $$, esc, IMG, S, api, ico, title, dateOf, keyOf, srcP, srcB, toast, fail } from './core.js';
import { remember, inList, isSeen, setList, setSeen, snapshot, restore, markSeries, enrich, known, onChange, setDrop } from './lib.js';
import { genresOf } from './providers.js';

/* ---------- Logos, textfreie Cover und Hintergründe ---------- */
const artCache = new Map();
const bestImg = a => a.slice().sort((x, y) => (y.vote_average - x.vote_average) || (y.vote_count - x.vote_count))[0]?.file_path || null;
export function pickLogo(ls = []) {
  const ok = ls.filter(l => l.file_path), png = l => !l.file_path.endsWith('.svg');
  const by = lang => ok.filter(l => l.iso_639_1 === lang).sort((a, b) => png(b) - png(a))[0];
  return (by('de') || by('en') || ok[0])?.file_path || null;
}
export function getArt(T, id) {
  const k = keyOf(T, id);
  if (!artCache.has(k)) artCache.set(k, api(`/${T}/${id}/images`, { language: '', include_image_language: 'de,en,null' })
    .then(im => ({
      logo: pickLogo(im.logos),
      poster: bestImg((im.posters || []).filter(x => x.iso_639_1 == null)),
      backdrop: bestImg((im.backdrops || []).filter(x => x.iso_639_1 == null))
    })).catch(() => { artCache.delete(k); return {}; }));
  return artCache.get(k);
}
const artObs = new IntersectionObserver(es => {
  for (const e of es) if (e.isIntersecting) { artObs.unobserve(e.target); fillArt(e.target); }
}, { rootMargin: '300px 600px' });
async function fillArt(el) {
  const [T, id] = el.dataset.art.split(':');
  if (el.classList.contains('nimg')) getTrailer(T, id);
  const a = await getArt(T, id), img = $('img.art', el), bd = el.dataset.still || a.backdrop || el.dataset.fb;
  if (img && bd) img.outerHTML = `<img class="art fade" ${srcB(bd)} alt="">`;
  else for (const s of [el, ...$$('.skel', el)]) s.classList.remove('skel');
  const wl = $('.wl', el);
  if (a.logo && wl) {
    const wt = $('.wt', wl);
    wt.outerHTML = `<img class="wlogo" src="${IMG}w300${esc(a.logo)}" alt="${esc(wt.textContent)}">`;
  }
}
export const watchArt = root => { for (const el of $$('[data-art]:not([data-obs])', root)) { el.dataset.obs = 1; artObs.observe(el); } };

/* ---------- Trailer ---------- */
const YT = 'https://www.youtube-nocookie.com/embed/';
const trKey = new Map(), trWait = new Map();
export function pickTrailer(vs = []) {
  const y = vs.filter(v => v.site === 'YouTube');
  const f = (type, lang) => y.filter(v => v.type === type && (!lang || v.iso_639_1 === lang)).sort((a, b) => b.official - a.official)[0];
  return f('Trailer', 'de') || f('Trailer', 'en') || f('Trailer') || f('Teaser', 'de') || f('Teaser') || y[0] || null;
}
export function getTrailer(T, id) {
  const k = keyOf(T, id);
  if (!trWait.has(k)) trWait.set(k, api(`/${T}/${id}/videos`, { include_video_language: 'de,en,null' })
    .then(d => { const v = pickTrailer(d.results)?.key || null; trKey.set(k, v); return v; })
    .catch(() => { trWait.delete(k); return null; }));
  return trWait.get(k);
}
export const player = (key, quiet) => {
  const k = encodeURIComponent(key);
  return quiet
    ? `<iframe src="${YT}${k}?autoplay=1&mute=1&controls=0&loop=1&playlist=${k}&playsinline=1&rel=0&iv_load_policy=3&disablekb=1&enablejsapi=1" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media" tabindex="-1" title="Trailer"></iframe>`
    : `<iframe src="${YT}${k}?autoplay=1&playsinline=1&rel=0" referrerpolicy="strict-origin-when-cross-origin" title="Trailer" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
};
let inline = null;
export function stopInline() {
  if (!inline) return;
  $('iframe', inline)?.remove();
  inline.classList.remove('playing');
  inline = null;
}
export async function playInline(btn) {
  const box = btn.closest('.nimg'), ref = btn.dataset.inline, [T, id] = ref.split(':');
  const key = trKey.has(ref) ? trKey.get(ref) : await getTrailer(T, id);
  if (!key) return toast('Für diesen Titel gibt es noch keinen Trailer.');
  stopInline();
  box.insertAdjacentHTML('beforeend', player(key));
  box.classList.add('playing');
  inline = box;
}

/* ---------- Karten ---------- */
const state = k => (isSeen(k) ? ' is-seen' : '') + (inList(k) ? ' is-list' : '');
const MARKS = `<span class="mk mk-s">${ico('check')}</span><span class="mk mk-l">${ico('mark')}</span>`;
export function card(it, T, { rank, badge, cap, flag } = {}) {
  const k = remember(it, T), t = title(it);
  const img = it.poster_path ? `<img class="fade" loading="lazy" decoding="async" ${srcP(it.poster_path)} alt="">` : `<span class="ph">${esc(t)}</span>`;
  const b = badge?.logo ? `<img class="pbadge" src="${IMG}w92${esc(badge.logo)}" alt="">` : '';
  return `<button class="card${rank != null ? ' top' : ''}${state(k)}" data-id="${esc(it.id)}" data-type="${esc(T)}" data-k="${esc(k)}" aria-label="${esc(t)}">${rank != null ? `<span class="rank" aria-hidden="true">${rank + 1}</span>` : ''}<span class="poster${it.poster_path ? ' skel' : ''}">${img}${b}${flag ? `<span class="flag">${esc(flag)}</span>` : ''}${MARKS}</span>${cap ? `<span class="cap"><b>${esc(t)}</b>${esc(cap)}</span>` : ''}</button>`;
}
export const kind = (it, T) => [T === 'tv' ? 'Serie' : 'Film', dateOf(it).slice(0, 4)].filter(Boolean).join(' · ');
export function wcard(it, T, { flag } = {}) {
  const k = remember(it, T), t = title(it), y = dateOf(it).slice(0, 4);
  return `<button class="card wide${state(k)}" data-id="${esc(it.id)}" data-type="${esc(T)}" data-k="${esc(k)}" data-art="${esc(k)}" data-fb="${esc(it.backdrop_path || '')}" aria-label="${esc(t)}"><span class="poster skel"><img class="art" alt=""><span class="wl"><span class="wt">${esc(t)}</span></span>${flag ? `<span class="flag">${esc(flag)}</span>` : ''}${MARKS}</span><span class="cap">${esc([...genresOf(it, T, 2), y].filter(Boolean).join(' · '))}</span></button>`;
}
export const skelCards = (kd, n = 8) => Array.from({ length: n }, () => `<span class="card${kd === 'top' ? ' top' : kd === 'wide' ? ' wide' : ''}"><span class="poster skel"></span></span>`).join('');
/** Karteneintrag aus Bibliothek oder Merkliste */
export const asItem = x => ({ id: x.id, title: x.title, poster_path: x.poster, backdrop_path: x.backdrop, release_date: x.year ? x.year + '-01-01' : '', genre_ids: x.genres || [], vote_average: x.vote || 0 });
export const visible = items => S.hideSeen ? items.filter(x => !isSeen(keyOf(x.media_type, x.id))) : items;

/* ---------- Merken und Gesehen, mit Rückgängig ---------- */
export const listBtn = (k, label = true) => ico(inList(k) ? 'check' : 'plus') + (label ? (inList(k) ? 'Gemerkt' : 'Merken') : '');
export function toggleList(k) {
  const on = !inList(k), old = setList(k, on);
  if (on) toast('Auf deiner Merkliste');
  else toast('Von der Merkliste entfernt', 'Rückgängig', () => setList(k, true, old));
}
export async function toggleSeen(k) {
  const on = !isSeen(k), before = snapshot(k), tv = k.startsWith('tv');
  try {
    if (tv) { if (on) toast('Folgen werden abgehakt …'); await markSeries(k, on); }
    else { setSeen(k, on); if (on) setList(k, false); }
  } catch (e) { return fail(e); }
  if (on) enrich(k);
  toast(on ? (before.entry && !tv ? 'Gesehen und von der Merkliste genommen' : 'Als gesehen markiert') : 'Nicht mehr als gesehen markiert', 'Rückgängig', () => restore(k, before));
}
onChange(k => {
  const sel = k ? `[data-k="${CSS.escape(k)}"]` : '[data-k]';
  for (const c of $$('.card' + sel)) { c.classList.toggle('is-seen', isSeen(c.dataset.k)); c.classList.toggle('is-list', inList(c.dataset.k)); }
  for (const b of $$(k ? `[data-add="${CSS.escape(k)}"]` : '[data-add]')) if (!b.closest('.acts')) b.innerHTML = listBtn(b.dataset.add, b.dataset.lab !== '0');
});

/* ---------- Schnellmenü: Karte gedrückt halten ---------- */
let hold = 0, held = false, px = 0, py = 0;
export const wasHeld = () => { const h = held; held = false; return h; };
export function initHold(openQuick) {
  document.addEventListener('pointerdown', e => {
    held = false;
    const c = e.target.closest('.card[data-k]');
    if (!c || e.button) return;
    px = e.clientX; py = e.clientY;
    hold = setTimeout(() => { held = true; navigator.vibrate?.(12); openQuick(c.dataset.k, c.closest('.cont') != null); }, 480);
  });
  const stop = () => clearTimeout(hold);
  document.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - px, e.clientY - py) > 9) stop(); }, { passive: true });
  for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, stop);
  document.addEventListener('scroll', stop, { passive: true, capture: true });
  document.addEventListener('contextmenu', e => {
    const c = e.target.closest('.card[data-k]');
    if (!c) return;
    e.preventDefault();
    stop();
    if (held) return;
    held = e.pointerType === 'touch';
    openQuick(c.dataset.k, c.closest('.cont') != null);
  });
}
export function quickHTML(k, cont) {
  const x = known(k);
  const row = (attr, icon, text) => `<button class="qrow" ${attr}>${ico(icon)}<span>${text}</span></button>`;
  return `<div class="qhead">${x.poster ? `<img src="${IMG}w185${esc(x.poster)}" alt="">` : ''}<div><b>${esc(x.title)}</b><small>${esc([x.type === 'tv' ? 'Serie' : 'Film', x.year, ...genresOf(x, x.type, 2)].filter(Boolean).join(' · '))}</small></div></div>
    ${row(`data-q="add"`, inList(k) ? 'check' : 'mark', inList(k) ? 'Von der Merkliste nehmen' : 'Auf die Merkliste')}
    ${row(`data-q="seen"`, 'eye', isSeen(k) ? 'Doch nicht gesehen' : x.type === 'tv' ? 'Ganze Serie gesehen' : 'Schon gesehen')}
    ${cont ? row('data-q="drop"', 'close', 'Aus „Weiterschauen“ entfernen') : ''}
    ${row('data-q="play"', 'play', 'Trailer ansehen')}
    ${row('data-q="info"', 'info', 'Alle Infos')}`;
}
export const drop = k => { setDrop(k, true); toast('Aus „Weiterschauen“ entfernt', 'Rückgängig', () => setDrop(k, false)); };
