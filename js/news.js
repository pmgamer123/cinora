/* Neu: Trailer-Feed, Kinostarts und Kalender für deine Serien */
import { $, $$, esc, IMG, S, api, ico, title, dateOf, today, daysTo, relDay, fmtDay, parseD, MON, keyOf, fail, retryBox } from './core.js';
import { remember, records, watchlist, epsOf } from './lib.js';
import { genresOf } from './providers.js';
import { fetchPage } from './query.js';
import { listBtn, watchArt, stopInline, visible } from './parts.js';

let mode = 'abos', gen = 0;
export const setMode = m => { mode = m; };
export async function renderNew() {
  const g = ++gen, L = $('#nlist');
  stopInline();
  $('#newSeg [data-n="abos"]').textContent = { abo: 'Abos', kauf: 'Kaufen', alle: 'Alles' }[S.mode];
  for (const b of $$('#newSeg button')) { b.classList.toggle('on', b.dataset.n === mode); b.setAttribute('aria-pressed', b.dataset.n === mode); }
  L.innerHTML = Array.from({ length: 3 }, () => `<div class="nitem"><span></span><div><div class="nimg skel"></div></div></div>`).join('');
  try {
    if (mode === 'series') return await renderSeries(g);
    let items;
    if (mode === 'abos') items = visible((await fetchPage({ type: 'all', src: 'mine', sort: 'neu' })).items);
    else {
      const soon = mode === 'soon', ps = await Promise.all((soon ? [1, 2, 3] : [1, 2]).map(p => fetchPage({ path: soon ? '/movie/upcoming' : '/movie/now_playing', params: { region: S.region }, T: 'movie' }, p)));
      const seen = new Set();
      items = ps.flatMap(p => p.items).filter(x => !seen.has(x.id) && seen.add(x.id) && (!soon || x.release_date >= today()));
      items.sort(soon ? (a, b) => a.release_date.localeCompare(b.release_date) : (a, b) => b.popularity - a.popularity);
    }
    if (g !== gen) return;
    items = items.filter(x => x.backdrop_path).slice(0, 40);
    if (!items.length) { L.innerHTML = '<div class="empty"><b>Nichts gefunden</b>Gerade gibt es hier keine Einträge.</div>'; return; }
    let head = '';
    L.innerHTML = items.map(it => {
      const h = mode === 'soon' ? week(it.release_date) : '';
      const out = h && h !== head ? `<h2 class="when-h">${h}</h2>` : '';
      head = h;
      return out + item(it);
    }).join('');
    watchArt(L);
  } catch (e) {
    if (g !== gen) return;
    L.innerHTML = retryBox();
    $('[data-retry]', L).onclick = renderNew;
    fail(e);
  }
}
function week(ds) {
  const n = daysTo(ds), wd = (new Date().getDay() + 6) % 7;
  if (n <= 6 - wd) return 'Diese Woche';
  if (n <= 13 - wd) return 'Nächste Woche';
  const { y, m } = parseD(ds);
  return new Date(y, m - 1, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
}
function item(it) {
  const T = it.media_type, k = remember(it, T), ds = dateOf(it), t = title(it), { m, d } = ds ? parseD(ds) : {};
  const when = !ds ? '' : mode === 'soon' ? `${relDay(ds)} im Kino` : mode === 'cinema' ? 'Jetzt im Kino' : `${T === 'tv' ? 'Serie' : 'Film'}, erschienen am ${fmtDay(ds)}`;
  return `<article class="nitem">
    <div class="nd">${ds ? `<b>${d}</b><small>${MON[m - 1]}</small>` : ''}</div>
    <div>
      <div class="nimg skel" data-art="${T}:${esc(it.id)}" data-fb="${esc(it.backdrop_path)}">
        <img class="art" alt=""><span class="wl"><span class="wt">${esc(t)}</span></span>
        <button class="pbtn glass" data-inline="${T}:${esc(it.id)}" aria-label="Trailer von ${esc(t)} abspielen">${ico('play')}</button>
      </div>
      <h3>${esc(t)}</h3>
      <p class="when">${esc([when, ...genresOf(it, T, 2)].filter(Boolean).join(' · '))}</p>
      <p>${esc(it.overview || 'Noch keine Beschreibung vorhanden.')}</p>
      <div class="btns"><button class="btn white" data-info="${esc(it.id)}" data-type="${T}">Mehr dazu</button><button class="btn glass" data-add="${esc(k)}">${listBtn(k)}</button></div>
    </div>
  </article>`;
}
async function renderSeries(g) {
  const L = $('#nlist');
  const ids = [...new Set([...records().filter(([, r]) => r.type === 'tv' && !r.drop && r.rate !== 1).map(([, r]) => r.id), ...watchlist().filter(x => x.type === 'tv').map(x => x.id)])];
  const ds = (await Promise.all(ids.map(id => api(`/tv/${id}`).catch(() => null)))).filter(Boolean);
  if (g !== gen) return;
  const row = (d, e, neu) => {
    const k = remember(d, 'tv');
    return { at: e.air_date, html: `<button class="srow" data-info="${d.id}" data-type="tv"><span class="sposter">${d.poster_path ? `<img class="fade" loading="lazy" src="${IMG}w185${esc(d.poster_path)}" alt="">` : ''}</span><span class="stext"><b>${esc(title(d))}</b><span>S${e.season_number} F${e.episode_number}${e.name ? ' · ' + esc(e.name) : ''}</span><small${neu ? ' class="hot"' : ''}>${neu ? (daysTo(e.air_date) > -2 ? relDay(e.air_date) + ' erschienen' : 'Seit ' + fmtDay(e.air_date, false)) : `${relDay(e.air_date)}, ${fmtDay(e.air_date, false)}`}</small></span>${ico('next')}</button>`, k };
  };
  const now = [], next = [], off = [];
  for (const d of ds) {
    const l = d.last_episode_to_air, n = d.next_episode_to_air, k = keyOf('tv', d.id);
    const fresh = l?.air_date && daysTo(l.air_date) >= -10 && !epsOf(k, l.season_number).has(l.episode_number);
    if (fresh) now.push(row(d, l, true));
    if (n?.air_date && daysTo(n.air_date) >= 0) next.push(row(d, n));
    else if (!fresh && !/ended|canceled/i.test(d.status || '')) off.push(d);
  }
  const by = (a, b) => a.at.localeCompare(b.at);
  const sec = (h, a) => a.length ? `<h2 class="when-h">${h}</h2>${a.map(x => x.html).join('')}` : '';
  L.innerHTML = sec('Neue Folgen', now.sort(by).reverse()) + sec('Kommt als Nächstes', next.sort(by)) +
    (off.length ? `<h2 class="when-h">Noch ohne Termin</h2><p class="mute">${off.map(d => esc(title(d))).join(', ')}</p>` : '') ||
    `<div class="empty">${ico('clock')}<b>${ids.length ? 'Gerade keine Termine' : 'Dein Serienkalender'}</b>${ids.length ? 'Für deine Serien sind keine neuen Folgen angekündigt.' : 'Merke dir Serien oder hake Folgen ab. Dann steht hier, wann es weitergeht.'}</div>`;
}
