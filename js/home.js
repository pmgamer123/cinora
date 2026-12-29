/* Startseite: Bildershow, persönliche Reihen, Stimmungen, Dienste */
import { $, $$, esc, IMG, S, ico, title, dateOf, de1, keyOf, big, calm, timeout, fail, splitKey, srcB, retryBox, plural } from './core.js';
import { remember, running, nextEpisode, checkList, watchlist, availOf, isNew, liked, topGenres, onChange, rec } from './lib.js';
import { groups, genresOf } from './providers.js';
import { fetchPage } from './query.js';
import { card, wcard, skelCards, watchArt, getArt, getTrailer, player, asItem, visible, listBtn } from './parts.js';
import { isOpen } from './layers.js';
import { MOODS } from './tonight.js';

export const presets = new Map();
let hgen = 0;
export let lastRender = 0;

function rowsFor() {
  const type = S.type, all = groups(), src = S.filter === 'all' ? 'mine' : S.filter;
  const f = o => ({ type, src, ...o });
  const kauf = S.mode === 'kauf', own = S.filter === 'all';
  const where = !own ? `${kauf ? 'bei' : 'auf'} ${S.filter}` : !all.length ? 'überall' : { abo: 'in deinen Abos', kauf: 'zum Leihen & Kaufen', alle: 'bei deinen Diensten' }[S.mode];
  const G = {
    movie: [['Action & Abenteuer', 'action'], ['Komödien', 'comedy'], ['Thriller', 'thriller', 1], ['Animation', 'animation'], ['Horror', 'horror'], ['Liebesfilme', 'liebe'], ['Sci-Fi & Fantasy', 'scifi', 1], ['Dokumentationen', 'doku']],
    tv: [['Action & Abenteuer', 'action'], ['Comedy', 'comedy'], ['Krimi', 'krimi', 1], ['Drama', 'drama'], ['Sci-Fi & Fantasy', 'scifi', 1], ['Animation', 'animation'], ['Mystery', 'mystery', 1], ['Dokus', 'doku']],
    all: [['Action & Abenteuer', 'action'], ['Komödien', 'comedy'], ['Krimi', 'krimi', 1], ['Drama', 'drama'], ['Sci-Fi & Fantasy', 'scifi', 1], ['Animation', 'animation'], ['Mystery', 'mystery', 1], ['Dokus', 'doku']]
  }[type];
  const fits = r => type === 'all' || r.type === type;
  const fav = liked().find(([, r]) => fits(r)), favs = fav ? splitKey(fav[0]) : null;
  const gids = { movie: topGenres('movie').join('|'), tv: topGenres('tv').join('|') };
  const taste = liked().filter(([, r]) => fits(r)).length >= 3 && (type === 'all' ? gids.movie || gids.tv : gids[type]);
  return [
    own && { t: 'Weiterschauen', kind: 'cont' },
    { t: `Top 10 ${where}`, kind: 'top', f: f({ sort: 'pop' }) },
    own && { kind: 'moods' },
    own && S.mode !== 'kauf' && { t: 'Von deiner Merkliste, jetzt im Abo', kind: 'ready' },
    { t: `Neu ${where}`, kind: 'wide', f: f({ sort: 'neu' }) },
    ...(own && all.length > 1 ? all.map(g => ({ t: kauf ? `Bei ${g.label} leihen & kaufen` : `Beliebt auf ${g.label}`, badge: g, f: f({ sort: 'pop', src: g.label }) })) : []),
    own && favs && { t: `Weil dir ${rec(fav[0]).title} gefällt`, f: { path: `/${favs.T}/${favs.id}/recommendations`, params: {}, T: favs.T, type: favs.T } },
    own && taste && { t: 'Passt zu deinem Geschmack', kind: 'wide', f: f({ gids, rate: 7, sort: 'pop' }) },
    { t: 'Überall im Trend', kind: 'wide', f: { path: `/trending/${type}/week`, params: {}, type } },
    { t: `Hoch bewertet ${where}`, f: f({ sort: 'best' }) },
    ...G.map(([t, genre, w]) => ({ t, kind: w ? 'wide' : '', f: f({ genre, sort: 'pop' }) }))
  ].filter(Boolean);
}

const rowObs = new IntersectionObserver(es => {
  for (const e of es) if (e.isIntersecting) { rowObs.unobserve(e.target); e.target.fill(); }
}, { rootMargin: '900px 0px' });

export function renderHome() {
  const g = ++hgen, rows = rowsFor();
  lastRender = Date.now();
  presets.clear();
  buildHero(g);
  rowObs.disconnect();
  $('#rows').innerHTML = rows.map((r, i) => {
    if (r.kind === 'moods') return `<section class="row moods" id="r${i}"><h2>Worauf hast du Lust?</h2><div class="rail">${Object.entries(MOODS).map(([k, m]) => `<button class="mood" data-mood="${k}" style="--c:${m.c}">${m.i}<b>${esc(m.n)}</b></button>`).join('')}</div></section>`;
    const lazy = r.kind === 'cont' || r.kind === 'ready';
    if (r.f) presets.set('r' + i, { t: r.t, f: r.f });
    const h = `${r.badge?.logo ? `<img src="${IMG}w92${esc(r.badge.logo)}" alt="">` : ''}<span>${esc(r.t)}</span>`;
    return `<section class="row" id="r${i}"${lazy ? ' hidden' : ''}><h2>${r.f ? `<button class="more" data-more="r${i}">${h}${ico('next')}</button>` : h}</h2><div class="rail">${lazy ? '' : skelCards(r.kind)}</div></section>`;
  }).join('');
  rows.forEach((r, i) => {
    const el = $('#r' + i);
    if (r.kind === 'moods') return;
    if (r.kind === 'cont') { el.id = 'cont'; return fillCont(); }
    if (r.kind === 'ready') { el.id = 'ready'; return fillReady(); }
    el.fill = () => fillRow(el, r, g);
    rowObs.observe(el);
  });
}
async function fillRow(el, r, g) {
  const rail = $('.rail', el), wide = r.kind === 'wide';
  try {
    let { items } = await fetchPage(r.f);
    if (g !== hgen) return;
    items = items.filter(x => wide ? x.backdrop_path : x.poster_path);
    items = r.kind === 'top' ? items.slice(0, 10) : visible(items);
    if (!items.length) return el.remove();
    rail.innerHTML = items.map((it, k) => wide ? wcard(it, it.media_type) : card(it, it.media_type, { rank: r.kind === 'top' ? k : null, badge: r.badge })).join('');
    watchArt(rail);
    arrows(rail);
  } catch (e) {
    if (g !== hgen) return;
    if (r.kind === 'top') { rail.outerHTML = retryBox('Reihe konnte nicht geladen werden'); $('[data-retry]', el).onclick = renderHome; fail(e); }
    else el.remove();
  }
}
/** Blätterknöpfe für Maus und Trackpad */
export function arrows(rail) {
  if (!matchMedia('(hover:hover)').matches || rail.parentElement.querySelector('.ra')) return;
  rail.parentElement.classList.add('hasra');
  rail.insertAdjacentHTML('afterend', `<button class="ra l ibtn glass" tabindex="-1" aria-hidden="true">${ico('back')}</button><button class="ra r ibtn glass" tabindex="-1" aria-hidden="true">${ico('next')}</button>`);
  const [l, r] = $$('.ra', rail.parentElement);
  const by = n => rail.scrollBy({ left: n * rail.clientWidth * .8, behavior: calm() ? 'auto' : 'smooth' });
  l.onclick = () => by(-1); r.onclick = () => by(1);
  const upd = () => { l.hidden = rail.scrollLeft < 8; r.hidden = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 8; };
  rail.addEventListener('scroll', upd, { passive: true });
  upd();
}

/* ---------- Weiterschauen ---------- */
let cgen = 0;
export async function fillCont() {
  const g = ++cgen, ks = running().slice(0, 12);
  if (!$('#cont')) return;
  const res = (await Promise.all(ks.map(k => nextEpisode(k).then(n => n.ep && { k, ...n }).catch(() => null)))).filter(Boolean);
  const el = $('#cont');
  if (g !== cgen || !el) return;
  el.hidden = !res.length;
  $('.rail', el).innerHTML = res.map(({ k, d, ep, s, done, total }) => {
    remember(d, 'tv');
    const left = total - done;
    return `<div class="cont"><button class="card wide" data-id="${d.id}" data-type="tv" data-k="${k}" data-art="${k}" data-still="${esc(ep.still_path || '')}" data-fb="${esc(d.backdrop_path || '')}" aria-label="${esc(title(d))}, Staffel ${s} Folge ${ep.episode_number}"><span class="poster skel"><img class="art" alt=""><span class="wl"><span class="wt">${esc(title(d))}</span></span><span class="bar"><i style="width:${Math.round(done / total * 100)}%"></i></span></span><span class="cap"><b>S${s} F${ep.episode_number} · ${esc(ep.name || 'Folge ' + ep.episode_number)}</b>Noch ${plural(left, 'Folge', 'Folgen')}${ep.runtime ? ` · ${ep.runtime} Min.` : ''}</span></button><button class="tick" data-ep="${k}:${s}:${ep.episode_number}" aria-label="Folge ${ep.episode_number} als gesehen abhaken">${ico('check')}</button></div>`;
  }).join('');
  watchArt(el);
  arrows($('.rail', el));
}
/* ---------- Merkliste, die gerade im Abo läuft ---------- */
export async function fillReady() {
  if (!$('#ready')) return;
  await checkList();
  const el = $('#ready');
  if (!el) return;
  const xs = watchlist().filter(x => (S.type === 'all' || x.type === S.type) && availOf(keyOf(x.type, x.id))?.on.length)
    .sort((a, b) => isNew(keyOf(b.type, b.id)) - isNew(keyOf(a.type, a.id)));
  el.hidden = !xs.length;
  $('.rail', el).innerHTML = xs.slice(0, 30).map(x => { const k = keyOf(x.type, x.id); return card(asItem(x), x.type, { badge: { logo: availOf(k).on[0].logo }, flag: isNew(k) ? 'Neu im Abo' : '' }); }).join('');
  arrows($('.rail', el));
  dispatchEvent(new Event('news'));
}
let soon;
onChange(() => { clearTimeout(soon); soon = setTimeout(() => { fillCont(); fillReady(); }, 250); });

/* ---------- Bildershow ---------- */
const H = { items: [], arts: [], i: 0, vt: 0, adv: 0, user: false, vis: true, muted: true };
const heroOn = () => S.view === 'home' && !isOpen() && H.vis && !document.hidden;
async function buildHero(g) {
  stopHero();
  H.items = [];
  $('#slides').innerHTML = '<div class="slide skel"></div>';
  $('#dots').innerHTML = '';
  const f = { type: S.type, src: S.filter === 'all' ? 'mine' : S.filter, sort: 'pop' };
  let items = [];
  try {
    const good = r => r.items.filter(x => x.backdrop_path && x.poster_path);
    items = good(await fetchPage({ ...f, since: 150, votes: 20 }));
    if (items.length < 4) items = [...items, ...good(await fetchPage(f)).filter(x => !items.some(y => y.id === x.id))];
  } catch {}
  if (g !== hgen) return;
  items = visible(items).slice(0, 6);
  if (!items.length) { $('#hero').classList.add('none'); return; }
  $('#hero').classList.remove('none');
  const arts = await Promise.all(items.map(it => timeout(getArt(it.media_type, it.id), 2500).then(a => a || {})));
  if (g !== hgen) return;
  Object.assign(H, { items, arts, i: 0, user: false });
  $('#slides').innerHTML = items.map((it, k) => slide(it, arts[k], k)).join('');
  $('#slides').scrollLeft = 0;
  $('#dots').innerHTML = items.map((_, k) => `<button data-dot="${k}" aria-label="Titel ${k + 1}"></button>`).join('');
  setSlide(0);
}
function slide(it, a, k) {
  const T = it.media_type, t = title(it), key = remember(it, T);
  const bd = a.backdrop || it.backdrop_path, ps = a.poster || it.poster_path, lazy = k ? ' loading="lazy"' : '';
  const meta = [T === 'tv' ? 'Serie' : 'Film', ...genresOf(it, T, 1), dateOf(it).slice(0, 4)].filter(Boolean).map(esc).join(' · ');
  return `<div class="slide">
    <img class="bg fade"${lazy} ${srcB(bd, '100vw')} alt="">
    <div class="vid"></div>
    <div class="hcard${a.poster ? '' : ' txt'}" data-info="${esc(it.id)}" data-type="${T}">
      <img class="hposter fade"${lazy} src="${IMG}w780${esc(ps)}" srcset="${IMG}w500${esc(ps)} 500w, ${IMG}w780${esc(ps)} 780w" sizes="90vw" alt="">
      <div class="hc">
        <div class="hl">${a.logo ? `<img class="hlogo" src="${IMG}w500${esc(a.logo)}" alt="${esc(t)}">` : `<h2 class="htitle">${esc(t)}</h2>`}</div>
        <p class="hmeta">${it.vote_average ? `<span class="star">★ ${de1(it.vote_average)}</span>` : ''}<span>${meta}</span></p>
        <p class="hdesc">${esc(it.overview)}</p>
        <div class="btns">
          <button class="btn white" data-info="${esc(it.id)}" data-type="${T}">${ico('info')}Infos</button>
          <button class="btn glass" data-play="${esc(it.id)}" data-type="${T}">${ico('play')}Trailer</button>
          <button class="ibtn glass" data-add="${esc(key)}" data-lab="0" aria-label="Merken">${listBtn(key, false)}</button>
        </div>
      </div>
    </div>
  </div>`;
}
export function setSlide(i, scroll) {
  if (!H.items.length) return;
  H.i = i;
  $$('#dots button').forEach((b, k) => b.classList.toggle('on', k === i));
  $('#amb').src = `${IMG}w185${H.arts[i]?.poster || H.items[i].poster_path}`;
  const sl = $('#slides');
  if (scroll) sl.scrollTo({ left: i * sl.clientWidth, behavior: calm() ? 'auto' : 'smooth' });
  stopHero();
  armHero();
  clearTimeout(H.adv);
  if (!H.user && !(big() && S.auto) && !calm()) H.adv = setTimeout(() => heroOn() ? setSlide((H.i + 1) % H.items.length, true) : setSlide(H.i), 7000);
}
export function stepSlide(n) { H.user = true; const c = H.items.length; if (c) setSlide((H.i + n + c) % c, true); }
export function pickSlide(n) { H.user = true; setSlide(n, true); }
export const resumeHero = () => setSlide(H.i);
export function armHero() {
  clearTimeout(H.vt);
  if (big() && S.auto && !calm() && H.items.length && heroOn()) { const i = H.i; H.vt = setTimeout(() => startVid(i), 2200); }
}
async function startVid(i) {
  const it = H.items[i];
  if (!it) return;
  const key = await getTrailer(it.media_type, it.id);
  if (!key || H.i !== i || !heroOn()) return;
  const v = $$('.slide')[i]?.querySelector('.vid');
  if (!v) return;
  H.muted = true;
  v.innerHTML = player(key, true);
  v.firstChild.addEventListener('load', () => setTimeout(() => {
    if (H.i !== i || !v.firstChild) return;
    v.classList.add('on');
    $('#snd').classList.add('show');
    sound();
  }, 1800));
}
export function stopHero() {
  clearTimeout(H.vt);
  for (const v of $$('.vid')) { v.classList.remove('on'); v.innerHTML = ''; }
  $('#snd').classList.remove('show');
}
function sound() { $('#snd').innerHTML = ico(H.muted ? 'muted' : 'sound'); $('#snd').setAttribute('aria-label', H.muted ? 'Ton an' : 'Ton aus'); }
$('#snd').addEventListener('click', () => {
  H.muted = !H.muted;
  $('.vid iframe')?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: H.muted ? 'mute' : 'unMute', args: [] }), '*');
  sound();
});
let hs;
$('#slides').addEventListener('scroll', () => {
  clearTimeout(hs);
  hs = setTimeout(() => { const sl = $('#slides'), i = Math.round(sl.scrollLeft / sl.clientWidth); if (H.items.length && i !== H.i) setSlide(i); }, 120);
}, { passive: true });
for (const ev of ['pointerdown', 'touchstart', 'wheel']) $('#slides').addEventListener(ev, () => { H.user = true; clearTimeout(H.adv); }, { passive: true });
const heroVis = new IntersectionObserver(([e]) => { H.vis = e.isIntersecting; if (!H.vis) stopHero(); else armHero(); }, { threshold: .4 });
heroVis.observe($('#hero'));
const heroSize = new ResizeObserver(() => $('#hero').style.setProperty('--hh', $('#hero').clientHeight + 'px'));
heroSize.observe($('#hero'));

/* ---------- Filterleiste ---------- */
export function renderChips() {
  const gs = groups();
  if (S.filter !== 'all' && !gs.some(g => g.label === S.filter)) S.filter = 'all';
  const allLab = { abo: 'Alle Abos', kauf: 'Alle Shops', alle: 'Alle Dienste' }[S.mode];
  $('#chips').innerHTML =
    `<div class="seg mseg" role="group" aria-label="Was angezeigt wird">${[['abo', 'Im Abo'], ['kauf', 'Kaufen'], ['alle', 'Alles']].map(([m, l]) => `<button data-m="${m}" class="${S.mode === m ? 'on' : ''}" aria-pressed="${S.mode === m}">${l}</button>`).join('')}</div><span class="vsep"></span>` +
    `<button class="chip txt${S.filter === 'all' ? ' on' : ''}" data-f="all">${allLab}</button>` +
    gs.map(g => `<button class="chip${S.filter === g.label ? ' on' : ''}" data-f="${esc(g.label)}">${g.logo ? `<img src="${IMG}w92${esc(g.logo)}" alt="">` : ''}${esc(g.label)}</button>`).join('') +
    `<button class="chip txt" data-open="settings">${ico('plus')}${S.mode === 'kauf' ? 'Shops' : 'Dienste'}</button>`;
  for (const b of $$('#typeSeg button')) { b.classList.toggle('on', b.dataset.t === S.type); b.setAttribute('aria-pressed', b.dataset.t === S.type); }
}
