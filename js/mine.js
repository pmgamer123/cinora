/* Meine Sammlung: Merkliste, laufende Serien, Gesehenes */
import { $, esc, IMG, S, store, ico, plural, keyOf, title } from './core.js';
import { watchlist, records, stats, availOf, isNew, checkList, newsSeen, unseenNews, running, nextEpisode, remember, onChange, epCount } from './lib.js';
import { asItem, card, kind } from './parts.js';

let tab = 'list', type = 'all', onlyAbo = false, sort = store.get('mineSort', 'neu'), gen = 0;
export const badge = () => { const n = unseenNews(), b = $('#tabbar [data-v="list"] .dot'); b.hidden = !n; b.textContent = n; };
addEventListener('news', badge);

export async function renderMine() {
  const g = ++gen, s = stats(), hrs = Math.round(s.min / 60);
  const seen = records().filter(([, r]) => r.seen || r.rate);
  $('#mstats').innerHTML = s.films || s.eps ? [[s.films, s.films === 1 ? 'Film' : 'Filme'], [s.eps, s.eps === 1 ? 'Folge' : 'Folgen'], [hrs, hrs === 1 ? 'Stunde' : 'Stunden']].filter(([n]) => n).map(([n, l]) => `<div><b>${n.toLocaleString('de-DE')}</b><span>${l}</span></div>`).join('') : '';
  $('#mstats').hidden = !(s.films || s.eps);
  $('#mtabs').innerHTML = [['list', 'Merkliste', watchlist().length], ['run', 'Serien', running().length], ['seen', 'Gesehen', seen.length]].map(([v, l, n]) => `<button data-mt="${v}" class="${tab === v ? 'on' : ''}" aria-pressed="${tab === v}">${l}${n ? ` <i>${n}</i>` : ''}</button>`).join('');
  if (tab === 'run') return renderRun(g);
  const L = $('#mylist');
  L.className = 'grid';
  const chip = (attr, on, text) => `<button class="chip txt${on ? ' on' : ''}" ${attr} aria-pressed="${on}">${text}</button>`;
  $('#mfilter').innerHTML = (tab === 'list' ? chip('data-mabo', onlyAbo, 'Jetzt im Abo') : '') + [['movie', 'Filme'], ['tv', 'Serien']].map(([v, l]) => chip(`data-my="${v}"`, type === v, l)).join('') +
    `<label class="fsel${sort === 'neu' ? '' : ' on'}"><span class="sr">Sortierung</span><select id="msort">${[['neu', tab === 'list' ? 'Zuletzt gemerkt' : 'Zuletzt gesehen'], ['titel', 'Titel A bis Z'], ['wert', tab === 'list' ? 'Beste Bewertung' : 'Deine Lieblinge'], ['jahr', 'Neueste Titel']].map(([v, l]) => `<option value="${v}"${sort === v ? ' selected' : ''}>${l}</option>`).join('')}</select>${ico('next')}</label>`;
  const paint = () => {
    let xs = tab === 'list' ? watchlist().map((x, i) => ({ ...x, at: x.added || -i })) : seen.map(([, r]) => ({ ...r, at: r.seen || r.upd }));
    const all = xs.length;
    if (type !== 'all') xs = xs.filter(x => x.type === type);
    if (tab === 'list' && onlyAbo) xs = xs.filter(x => availOf(keyOf(x.type, x.id))?.on.length);
    xs.sort({ neu: (a, b) => b.at - a.at, titel: (a, b) => a.title.localeCompare(b.title, 'de'), wert: (a, b) => (b.rate || 0) - (a.rate || 0) || (b.vote || 0) - (a.vote || 0), jahr: (a, b) => String(b.year || '').localeCompare(String(a.year || '')) }[sort]);
    L.innerHTML = xs.map(x => {
      const k = keyOf(x.type, x.id), a = tab === 'list' && availOf(k), it = asItem(x);
      const rate = { 1: 'Nicht meins', 2: 'Gut', 3: 'Liebling' }[x.rate];
      return card(it, x.type, { badge: a?.on?.length ? { logo: a.on[0].logo } : null, flag: a?.on?.length && isNew(k) ? 'Neu im Abo' : '', cap: tab === 'seen' ? [rate, x.type === 'tv' && epCount(k) ? plural(epCount(k), 'Folge', 'Folgen') : x.year].filter(Boolean).join(' · ') || 'Gesehen' : kind(it, x.type) });
    }).join('') || (all ? '<div class="empty wide"><b>Nichts dabei</b>Mit diesen Filtern bleibt nichts übrig.</div>'
      : tab === 'list' ? `<div class="empty wide">${ico('mark')}<b>Deine Merkliste ist leer</b>Halte ein Cover gedrückt oder tippe auf „Merken“. Beim Öffnen siehst du dann, was davon neu in deinen Abos läuft.<br><button class="btn glass" data-tonight>Vorschläge ansehen</button></div>`
      : `<div class="empty wide">${ico('eye')}<b>Noch nichts abgehakt</b>Markiere Filme und Serien als gesehen und bewerte sie. Daraus entstehen Vorschläge, die zu dir passen.</div>`);
  };
  paint();
  if (tab === 'list' && watchlist().length) { await checkList(); if (g === gen && tab === 'list') { paint(); newsSeen(); badge(); } }
}
async function renderRun(g) {
  const L = $('#mylist'), ks = running();
  $('#mfilter').innerHTML = '';
  L.className = 'nlist';
  if (!ks.length) { L.innerHTML = `<div class="empty">${ico('eye')}<b>Keine angefangene Serie</b>Hake in einer Serie die Folgen ab, die du kennst. Hier siehst du dann, wo du stehst.</div>`; return; }
  if (!$('.srow', L)) L.innerHTML = ks.map(() => '<div class="srow skel"></div>').join('');
  const res = (await Promise.all(ks.map(k => nextEpisode(k).then(n => ({ k, ...n })).catch(() => null)))).filter(Boolean);
  if (g !== gen) return;
  L.innerHTML = res.map(({ k, d, ep, s, done, total }) => {
    remember(d, 'tv');
    return `<div class="srow"><button class="sopen" data-info="${d.id}" data-type="tv"><span class="sposter">${d.poster_path ? `<img class="fade" loading="lazy" src="${IMG}w185${esc(d.poster_path)}" alt="">` : ''}</span><span class="stext"><b>${esc(title(d))}</b><span>${ep ? `Weiter mit S${s} F${ep.episode_number}${ep.name ? ' · ' + esc(ep.name) : ''}` : 'Du bist auf dem neuesten Stand'}</span><span class="bar"><i style="width:${Math.round(done / total * 100)}%"></i></span><small>${done} von ${plural(total, 'Folge', 'Folgen')}</small></span></button>${ep ? `<button class="tick" data-ep="${k}:${s}:${ep.episode_number}" aria-label="Folge ${ep.episode_number} als gesehen abhaken">${ico('check')}</button>` : ''}</div>`;
  }).join('') || '<div class="empty"><b>Fortschritt nicht geladen</b>Prüfe deine Verbindung.</div>';
}
$('#v-list').addEventListener('click', e => {
  const b = e.target.closest('[data-mt],[data-my],[data-mabo]');
  if (!b) return;
  if (b.dataset.mt) { tab = b.dataset.mt; $('#mylist').innerHTML = ''; }
  if (b.dataset.my) type = type === b.dataset.my ? 'all' : b.dataset.my;
  if (b.dataset.mabo !== undefined) onlyAbo = !onlyAbo;
  renderMine();
});
$('#mfilter').addEventListener('change', e => { sort = e.target.value; store.set('mineSort', sort); renderMine(); });
let t;
onChange(() => { clearTimeout(t); t = setTimeout(() => { badge(); if (S.view === 'list') renderMine(); }, 60); });
