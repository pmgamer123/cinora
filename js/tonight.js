/* „Was schauen wir?“: Stimmung wählen, Karten durchwischen */
import { $, esc, IMG, S, api, ico, title, dateOf, de1, fmtRun, keyOf, fail, toast } from './core.js';
import { remember, isSeen, inList, setList } from './lib.js';
import { brand, ownBrands, genresOf } from './providers.js';
import { fetchPage } from './query.js';
import { openLayer, isOpen } from './layers.js';

const g = p => `<svg class="mi" viewBox="0 0 64 64" aria-hidden="true">${p}</svg>`;
export const MOODS = {
  lachen: { n: 'Lachen', c: '#c27a0c', m: '35', t: '35', i: g('<circle cx="32" cy="32" r="26"/><path class="k" d="M18 34h28a14 14 0 0 1-28 0z"/><circle class="k" cx="23" cy="24" r="3.4"/><circle class="k" cx="41" cy="24" r="3.4"/>') },
  spannung: { n: 'Spannung', c: '#27557a', m: '53|80|9648', t: '80|9648', i: g('<path d="M37 4 12 37h16l-4 23 28-35H35z"/>') },
  gefuehl: { n: 'Gefühl', c: '#a92f55', m: '10749', t: '18', i: g('<path d="M32 57S6 41 6 22.5A14 14 0 0 1 32 15a14 14 0 0 1 26 7.5C58 41 32 57 32 57z"/>') },
  staunen: { n: 'Staunen', c: '#3848ad', m: '878|14|12', t: '10765', i: g('<circle cx="32" cy="32" r="17"/><path class="s" d="M12.5 42C5 48 3 53 6 55c5 3 21-5 35-17S62 12 58 9c-3-2-8 0-14 4"/>') },
  grusel: { n: 'Grusel', c: '#5a2173', m: '27', i: g('<path d="M10 58V30a22 22 0 0 1 44 0v28l-7.3-6-7.3 6-7.4-6-7.3 6-7.4-6z"/><circle class="k" cx="24" cy="29" r="4"/><circle class="k" cx="40" cy="29" r="4"/>') },
  familie: { n: 'Mit Kindern', c: '#3f7d2c', m: '10751|16', t: '10762|10751', fsk: '6', i: g('<path d="M23 6c9 0 15 7 15 16S30 39 23 39 8 31 8 22 14 6 23 6zM46 18c7 0 11 5 11 12s-6 13-11 13c-3 0-5-1-7-3 3-5 4-11 3-18 1-3 2-4 4-4z"/><path class="s" d="M23 39c0 9 7 9 7 19M46 43c0 7-12 7-14 15"/>') },
  echt: { n: 'Echte Welt', c: '#7a6238', m: '99', t: '99', i: g('<circle cx="32" cy="32" r="26"/><path class="k2" d="M6 32h52M32 6c-16 16-16 36 0 52M32 6c16 16 16 36 0 52"/>') }
};
const T = { mood: '', type: 'movie', run: '', deck: [], gen: 0 };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function openTonight(mood) {
  if (mood !== undefined) T.mood = mood;
  if (S.type !== 'all') T.type = S.type;
  if (MOODS[T.mood] && !MOODS[T.mood].t) T.type = 'movie';
  openLayer('#tonight', () => { draw(); deal(); });
}
function draw() {
  const film = T.type === 'movie';
  $('#tbody').innerHTML = `<h2>Was schauen wir?</h2>
    <div class="chips tmoods">${Object.entries(MOODS).map(([k, m]) => `<button class="chip txt${T.mood === k ? ' on' : ''}" data-tm="${k}" aria-pressed="${T.mood === k}">${esc(m.n)}</button>`).join('')}</div>
    <div class="topts"><div class="seg">${[['movie', 'Film'], ['tv', 'Serie']].map(([v, l]) => `<button data-tt="${v}" class="${T.type === v ? 'on' : ''}" aria-pressed="${T.type === v}">${l}</button>`).join('')}</div>
    ${film ? `<div class="seg">${[['-95', '90 Min.', 'Höchstens 90 Minuten'], ['-125', '2 Std.', 'Höchstens 2 Stunden'], ['', 'Egal', 'Jede Länge']].map(([v, l, a]) => `<button aria-label="${a}" data-tr="${v}" class="${T.run === v ? 'on' : ''}" aria-pressed="${T.run === v}">${l}</button>`).join('')}</div>` : ''}</div>
    <div class="deck" id="deck"><div class="dcard skel"></div></div>
    <div class="dacts"><button class="ibtn big glass" data-tx="no" aria-label="Nächster Vorschlag">${ico('close')}</button><button class="btn red" data-tx="go">Den nehmen wir</button><button class="ibtn big glass" data-tx="add" aria-label="Merken und weiter">${ico('mark')}</button></div>
    <p class="note center">Nach links wischen: weiter. Nach rechts: auf die Merkliste.</p>`;
}
async function deal() {
  const gen = ++T.gen, m = MOODS[T.mood];
  T.deck = [];
  const f = { type: T.type, src: 'mine', mode: 'abo', sort: 'pop', rate: 6.3, votes: T.type === 'movie' ? 250 : 80, mood: m, run: T.type === 'movie' ? T.run : '', fsk: T.type === 'movie' ? m?.fsk : '' };
  try {
    const first = await fetchPage(f), max = Math.min(first.pages, 10);
    const pages = shuffle(Array.from({ length: Math.max(0, max - 1) }, (_, i) => i + 2)).slice(0, 2);
    const rest = await Promise.all(pages.map(p => fetchPage(f, p)));
    if (gen !== T.gen) return;
    T.deck = shuffle([first, ...rest].flatMap(r => r.items).filter(x => x.poster_path && !isSeen(keyOf(x.media_type, x.id))));
    show();
  } catch (e) { if (gen === T.gen) { $('#deck').innerHTML = '<div class="empty"><b>Keine Vorschläge geladen</b>Prüfe deine Verbindung.</div>'; fail(e); } }
}
const face = (it, cls) => {
  remember(it, it.media_type);
  return `<div class="dcard ${cls}" data-dk="${it.media_type}:${it.id}"><img src="${IMG}w500${esc(it.poster_path)}" alt="" draggable="false"><span class="stamp yes">Merken</span><span class="stamp nope">Weiter</span><div class="dinfo"><b>${esc(title(it))}</b><small>${[it.vote_average ? '★ ' + de1(it.vote_average) : '', dateOf(it).slice(0, 4), ...genresOf(it, it.media_type, 2)].filter(Boolean).map(esc).join(' · ')}</small><small class="dwhere"></small></div></div>`;
};
async function show() {
  const [a, b] = T.deck, box = $('#deck');
  if (!box) return;
  if (!a) { box.innerHTML = '<div class="empty"><b>Alles durch</b>Wähle eine andere Stimmung oder Länge.</div>'; return; }
  box.innerHTML = (b ? face(b, 'under') : '') + face(a, 'over');
  drag($('.over', box));
  const el = $('.over .dwhere', box);
  try {
    const d = await api(`/${a.media_type}/${a.id}`), w = await api(`/${a.media_type}/${a.id}/watch/providers`, { language: '' });
    const r = w.results?.[S.region] || {}, own = ownBrands();
    const on = [...new Set([...(r.flatrate || []), ...(r.free || []), ...(r.ads || [])].map(p => brand(p.provider_name)).filter(x => own.has(x)))];
    const run = a.media_type === 'movie' && d.runtime ? `${fmtRun(d.runtime)}, läuft bis ${endAt(d.runtime)}` : d.number_of_seasons ? `${d.number_of_seasons} Staffel${d.number_of_seasons > 1 ? 'n' : ''}` : '';
    el.textContent = [on.join(', '), run].filter(Boolean).join(' · ');
  } catch {}
}
export const endAt = min => new Date(Date.now() + min * 6e4).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
function swipe(dir) {
  const a = T.deck[0], c = $('#deck .over');
  if (!a || !c || c.dataset.gone) return;
  c.dataset.gone = 1;
  const k = keyOf(a.media_type, a.id);
  if (dir > 0 && !inList(k)) { setList(k, true); toast('Auf deiner Merkliste'); }
  c.style.transition = 'transform .28s ease-in, opacity .28s';
  c.style.transform = `translate(${dir * 130}%,20px) rotate(${dir * 14}deg)`;
  c.style.opacity = 0;
  T.deck.shift();
  setTimeout(show, 240);
}
function drag(c) {
  let x0 = null, dx = 0;
  c.addEventListener('pointerdown', e => { x0 = e.clientX; dx = 0; c.setPointerCapture(e.pointerId); c.style.transition = 'none'; });
  c.addEventListener('pointermove', e => {
    if (x0 == null) return;
    dx = e.clientX - x0;
    c.style.transform = `translate(${dx}px,${Math.abs(dx) * .06}px) rotate(${dx * .05}deg)`;
    c.style.setProperty('--yes', Math.max(0, Math.min(1, dx / 90)));
    c.style.setProperty('--no', Math.max(0, Math.min(1, -dx / 90)));
  });
  const end = e => {
    if (x0 == null) return;
    x0 = null;
    if (Math.abs(dx) > 90) return swipe(Math.sign(dx));
    c.style.transition = 'transform .25s';
    c.style.transform = '';
    c.style.setProperty('--yes', 0); c.style.setProperty('--no', 0);
    if (Math.abs(dx) < 6 && e.type === 'pointerup') pick();
  };
  c.addEventListener('pointerup', end);
  c.addEventListener('pointercancel', end);
}
let onPick = () => {};
export const whenPicked = fn => { onPick = fn; };
const pick = () => { const a = T.deck[0]; if (a) onPick(a.id, a.media_type); };
$('#tonight').addEventListener('click', e => {
  const b = e.target.closest('[data-tm],[data-tt],[data-tr],[data-tx]');
  if (!b) return;
  const d = b.dataset;
  if (d.tx) return d.tx === 'go' ? pick() : swipe(d.tx === 'add' ? 1 : -1);
  if (d.tm !== undefined) { T.mood = T.mood === d.tm ? '' : d.tm; if (MOODS[T.mood] && !MOODS[T.mood].t) T.type = 'movie'; }
  if (d.tt) { T.type = d.tt; if (d.tt === 'tv' && MOODS[T.mood] && !MOODS[T.mood].t) T.mood = ''; }
  if (d.tr !== undefined) T.run = d.tr;
  const y = $('.tmoods').scrollLeft;
  draw();
  $('.tmoods').scrollLeft = y;
  deal();
});
addEventListener('keydown', e => {
  if (!isOpen('#tonight') || $('#detail').classList.contains('open')) return;
  if (e.key === 'ArrowLeft') swipe(-1);
  if (e.key === 'ArrowRight') swipe(1);
});
