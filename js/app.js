/* Start, Navigation und Klicks */
import { $, $$, S, store, DAY, fail, toast, checkKey, pruneCache } from './core.js';
import { ensureSubs, loadGenres, GENRES } from './providers.js';
import { onLayers, isOpen, closeTop, goBack, openLayer } from './layers.js';
import { toggleList, toggleSeen, playInline, stopInline, initHold, quickHTML, wasHeld, drop } from './parts.js';
import { renderHome, renderChips, stopHero, armHero, resumeHero, stepSlide, pickSlide, presets, lastRender } from './home.js';
import { openTonight, whenPicked } from './tonight.js';
import { renderNew, setMode } from './news.js';
import { renderSearch, browse, discover } from './search.js';
import { renderMine, badge } from './mine.js';
import { openDetail, clearDetail, playDetail, shareTitle, rateTitle, loadSeason, toggleEp, toggleSeason, openLightbox } from './detail.js';
import { openSettings, applySettings, onReload } from './settings.js';

const fresh = { new: false, search: false };
const slim = () => $('#top').classList.remove('slim');

function moveLens() {
  const b = $('#tabbar button.on'), l = $('#lens');
  l.style.width = b.offsetWidth + 'px';
  l.style.transform = `translateX(${b.offsetLeft}px)`;
}
function go(v) {
  if (v === S.view) { scrollTo({ top: 0, behavior: 'smooth' }); return; }
  S.view = v;
  stopInline();
  for (const s of $$('.view')) s.classList.toggle('on', s.id === 'v-' + v);
  for (const b of $$('#tabbar button')) { b.classList.toggle('on', b.dataset.v === v); b.toggleAttribute('aria-current', b.dataset.v === v); }
  document.body.classList.toggle('home', v === 'home');
  moveLens();
  scrollTo(0, 0);
  slim(); onScroll();
  if (v === 'home') resumeHero(); else stopHero();
  if (v === 'new' && !fresh.new) { fresh.new = true; renderNew(); }
  if (v === 'search' && !fresh.search) { fresh.search = true; renderSearch(); }
  if (v === 'list') renderMine();
}
function reloadAll() {
  renderChips();
  renderHome();
  fresh.new = S.view === 'new'; if (fresh.new) renderNew();
  fresh.search = S.view === 'search'; if (fresh.search) renderSearch();
  if (S.view === 'list') renderMine();
}
onReload(reloadAll);
let y0 = 0;
function onScroll() {
  const y = Math.max(0, scrollY), t = $('#top');
  t.classList.toggle('solid', y > 30 || S.view !== 'home');
  if (Math.abs(y - y0) > 12) { t.classList.toggle('slim', y > y0 && y > 260); y0 = y; }
}

/* Schnellmenü */
let quick = null;
function openQuick(k, cont) { quick = k; stopHero(); openLayer('#quick', () => { $('#qbody').innerHTML = quickHTML(k, cont); }); }
initHold(openQuick);
$('#qbody').addEventListener('click', e => {
  const b = e.target.closest('[data-q]');
  if (!b) return;
  const k = quick, [T, id] = k.split(':'), q = b.dataset.q;
  addEventListener('popstate', () => setTimeout(() => {
    if (q === 'add') toggleList(k);
    if (q === 'seen') toggleSeen(k);
    if (q === 'drop') drop(k);
    if (q === 'info' || q === 'play') openDetail(id, T, q === 'play');
  }), { once: true });
  goBack();
});
onLayers({
  open() { stopHero(); stopInline(); $('#toast').classList.remove('show'); },
  close(el) {
    if (!el) { if (S.view === 'home') armHero(); return; }
    if (el.id === 'detail') clearDetail();
    if (el.id === 'settings') applySettings();
    if (el.id === 'lb') $('#lbs').innerHTML = '';
  }
});
whenPicked((id, T) => openDetail(id, T));

for (const [ev, cls] of [['load', 'ok'], ['error', 'bad']]) document.addEventListener(ev, e => {
  const t = e.target;
  if (t.tagName !== 'IMG') return;
  t.classList.add(cls);
  if (cls === 'bad' && t.classList.contains('wlogo')) t.outerHTML = `<span class="wt">${t.alt.replace(/[&<>]/g, '')}</span>`;
  t.closest('.skel')?.classList.remove('skel');
}, true);

/* Alle Klicks laufen hier zusammen. Reihenfolge = Vorrang. */
const ACT = {
  close: () => closeTop(),
  back: () => goBack(),
  add: v => toggleList(v),
  seen: v => toggleSeen(v),
  rate: v => rateTitle(Number(v)),
  share: () => shareTitle(),
  ep: v => toggleEp(v),
  sall: v => toggleSeason(v === '1'),
  bio: (v, el) => { $('#bio').classList.remove('clamp'); el.remove(); },
  play: (v, el) => openDetail(v, el.dataset.type, true),
  info: (v, el) => openDetail(v, el.dataset.type),
  inline: (v, el) => playInline(el),
  vid: v => playDetail(v),
  lb: v => openLightbox(Number(v)),
  season: v => loadSeason(Number(v)),
  person: v => openDetail(v, 'person'),
  dot: v => pickSlide(Number(v)),
  go: v => stepSlide(Number(v)),
  more: v => { const p = presets.get(v); if (p) browse(p.t, p.f); },
  genre: (v, el) => { const T = el.dataset.gt || (GENRES[v].m && GENRES[v].t ? 'all' : GENRES[v].m ? 'movie' : 'tv'); browse(GENRES[v].n, { type: T, genre: v, src: 'mine', mode: S.mode, sort: 'pop' }); },
  mood: v => openTonight(v),
  tonight: () => openTonight(''),
  discover: () => discover(),
  id: (v, el) => openDetail(v, el.dataset.type),
  m: v => { S.mode = v; store.set('mode', v); fresh.new = false; renderChips(); renderHome(); scrollTo(0, 0); },
  f: v => { S.filter = v; renderChips(); renderHome(); scrollTo(0, 0); },
  t: v => { S.type = v; store.set('type', v); renderChips(); renderHome(); scrollTo(0, 0); },
  v: v => go(v),
  n: v => { setMode(v); renderNew(); },
  open: () => openSettings()
};
const names = Object.keys(ACT), SEL = names.map(n => `[data-${n}]`).join(',');
document.addEventListener('click', e => {
  if (wasHeld()) { e.preventDefault(); e.stopPropagation(); return; }
  const el = e.target.closest(SEL);
  if (!el) return;
  const n = names.find(x => el.dataset[x] !== undefined);
  ACT[n](el.dataset[n], el);
}, true);
addEventListener('keydown', e => {
  if (e.key === 'Escape' && isOpen()) closeTop();
  if (e.key === '/' && !isOpen() && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) { e.preventDefault(); go('search'); $('#q').focus(); }
});
addEventListener('scroll', onScroll, { passive: true });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return stopHero();
  /* Die App bleibt auf dem Handy tagelang offen: nach 4 Stunden neu aufbauen. */
  if (S.key && lastRender && Date.now() - lastRender > DAY / 6 && !isOpen()) { fresh.new = fresh.search = false; reloadAll(); }
  else if (S.view === 'home') armHero();
});
addEventListener('offline', () => toast('Offline. Du siehst den letzten gespeicherten Stand.'));
addEventListener('online', () => { if (S.key) { toast('Wieder online'); if (!isOpen()) reloadAll(); } });
const lensObs = new ResizeObserver(moveLens);
lensObs.observe($('#tabbar'));

$('#oform').addEventListener('submit', async e => {
  e.preventDefault();
  const k = $('#okey').value.trim();
  $('#oerr').textContent = 'Prüfe …';
  try {
    await checkKey(k);
    S.key = k; store.set('key', k);
    $('#onboard').classList.remove('open');
    await start();
    openSettings();
  } catch { $('#oerr').textContent = 'Das hat nicht geklappt. Prüfe, ob der Schlüssel vollständig ist.'; }
});
async function start() {
  if (!S.key) { $('#onboard').classList.add('open'); return; }
  await loadGenres();
  try { await ensureSubs(); } catch (e) { fail(e); }
  renderChips();
  renderHome();
  badge();
  pruneCache();
}
const want = { neu: 'new', suche: 'search', liste: 'list' }[new URLSearchParams(location.search).get('zeig')];
history.replaceState({ d: 0 }, '', location.pathname);
moveLens();
onScroll();
start().then(() => { if (want && S.key) go(want); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
navigator.storage?.persist?.().catch(() => {});
