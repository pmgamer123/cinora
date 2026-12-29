/* Suche und Entdecken mit Filtern */
import { $, $$, esc, IMG, S, store, api, ico, fail, retryBox, keyOf } from './core.js';
import { groups, active, GENRES } from './providers.js';
import { fetchPage, SORT, YEARS, typesOf } from './query.js';
import { card, kind, skelCards, visible } from './parts.js';
import { openLayer } from './layers.js';

/* ---------- Suche ---------- */
let gen = 0, tab = 'all', page = 1, more = false, last = '';
const recents = () => store.get('recent', []);
export function addRecent(q) { if (q.length > 1) store.set('recent', [q, ...recents().filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 8)); }
export const person = p => `<button class="person" data-person="${esc(p.id)}"><span class="ph2">${p.profile_path ? `<img class="fade" loading="lazy" src="${IMG}w185${esc(p.profile_path)}" alt="">` : esc(initials(p.name))}</span><b>${esc(p.name)}</b><small>${esc(p.character ?? ({ Acting: 'Schauspiel', Directing: 'Regie', Writing: 'Drehbuch', Production: 'Produktion' }[p.known_for_department] || ''))}</small></button>`;
const initials = n => String(n).split(/\s+/).map(w => w[0]).slice(0, 2).join('');

export async function renderSearch() {
  const q = $('#q').value.trim(), g = ++gen, R = $('#results');
  $('#qclear').hidden = !q;
  $('#sidle').hidden = !!q;
  $('#stabs').hidden = !q;
  $('#speople').innerHTML = '';
  $('#shead').textContent = q ? `Ergebnisse für „${q}“` : 'Gerade gefragt';
  if (!q) { idle(); tab = 'all'; }
  if (q !== last) { last = q; page = 1; }
  for (const b of $$('#stabs button')) b.classList.toggle('on', b.dataset.st === tab);
  R.innerHTML = skelCards('', 9);
  page = 1; more = false;
  try {
    const items = await pull(q);
    if (g !== gen) return;
    R.innerHTML = items || `<div class="empty wide">${ico('info')}<b>Keine Treffer</b>Prüfe die Schreibweise oder versuche den Originaltitel.</div>`;
  } catch (e) { if (g === gen) { R.innerHTML = retryBox('Suche fehlgeschlagen').replace('empty', 'empty wide'); $('[data-retry]', R).onclick = renderSearch; fail(e); } }
}
async function pull(q) {
  if (!q) return (await fetchPage({ path: '/trending/all/day', params: {} })).items.filter(x => x.poster_path).map(x => card(x, x.media_type, { cap: kind(x, x.media_type) })).join('');
  const d = await api('/search/' + (tab === 'all' ? 'multi' : tab), { query: q, include_adult: 'false', page });
  more = page < (d.total_pages || 1);
  const items = d.results.map(x => ({ ...x, media_type: x.media_type || tab }));
  const ppl = items.filter(x => x.media_type === 'person');
  if (tab === 'person') return ppl.length ? ppl.map(person).join('') : '';
  if (page === 1 && ppl.length && tab === 'all') $('#speople').innerHTML = `<div class="rail">${ppl.slice(0, 12).map(person).join('')}</div>`;
  const seen = new Set($$('#results .card[data-k]').map(c => c.dataset.k));
  const ok = items.filter(x => /^(movie|tv)$/.test(x.media_type) && (page === 1 || !seen.has(keyOf(x.media_type, x.id))));
  if (page === 1) ok.sort((a, b) => !!b.poster_path - !!a.poster_path);
  return ok.map(x => card(x, x.media_type, { cap: kind(x, x.media_type) })).join('') || (page === 1 && ppl.length ? ' ' : '');
}
function idle() {
  const r = recents();
  $('#srecent').innerHTML = r.length ? `<h2 class="sub">Zuletzt gesucht<button class="link" data-clearrecent>Löschen</button></h2><div class="chips inpad">${r.map(q => `<button class="chip txt" data-q0="${esc(q)}">${esc(q)}</button>`).join('')}</div>` : '';
}
$('#gtiles').innerHTML = Object.entries(GENRES).map(([k, x]) => `<button class="gtile" data-genre="${k}" style="--c:${x.c}">${esc(x.n)}</button>`).join('');
let st;
$('#q').addEventListener('input', () => { clearTimeout(st); st = setTimeout(renderSearch, 320); });
$('#sform').addEventListener('submit', e => { e.preventDefault(); clearTimeout(st); addRecent($('#q').value.trim()); $('#q').blur(); renderSearch(); });
$('#qclear').addEventListener('click', () => { $('#q').value = ''; renderSearch(); $('#q').focus(); });
$('#stabs').addEventListener('click', e => { const b = e.target.closest('[data-st]'); if (b) { tab = b.dataset.st; renderSearch(); } });
$('#sidle').addEventListener('click', e => {
  const b = e.target.closest('[data-q0],[data-clearrecent]');
  if (!b) return;
  if (b.dataset.q0) { $('#q').value = b.dataset.q0; renderSearch(); } else { store.set('recent', []); idle(); }
});
/* Wer aus der Suche etwas öffnet, hat gefunden, was er suchte. */
$('#v-search').addEventListener('click', e => { if (e.target.closest('#results .card,.person')) addRecent($('#q').value.trim()); }, true);
let loading = false;
const endObs = new IntersectionObserver(async ([e]) => {
  if (!e.isIntersecting || !more || loading || S.view !== 'search') return;
  loading = true;
  const g = gen;
  page++;
  try { const h = await pull($('#q').value.trim()); if (g === gen) $('#results').insertAdjacentHTML('beforeend', h); } catch { more = false; }
  loading = false;
  endObs.unobserve(e.target); endObs.observe(e.target);
}, { rootMargin: '900px' });
endObs.observe($('#send'));

/* ---------- Alle Titel einer Reihe, mit Filtern ---------- */
let B = null, bgen = 0;
export function browse(t, f) {
  const own = { t, f: { ...f }, base: { ...f } };
  return openLayer('#browse', () => { B = own; drawBrowse(); });
}
export const discover = () => browse('Entdecken', { type: S.type, src: 'mine', mode: S.mode, sort: 'pop' });
const opt = (v, l, cur) => `<option value="${esc(v)}"${String(cur ?? '') === String(v) ? ' selected' : ''}>${esc(l)}</option>`;
function bar(f) {
  if (f.path) return '';
  const mode = f.mode || S.mode, movie = f.type === 'movie';
  const has = k => f.type === 'all' || GENRES[k][movie ? 'm' : 't'];
  const sel = (name, label, cur, opts) => `<label class="fsel${cur ? ' on' : ''}"><span class="sr">${label}</span><select data-ff="${name}">${opts}</select>${ico('next')}</label>`;
  const srcs = [['abo|mine', 'In meinen Abos'], ...groups(active('abo')).map(g => ['abo|' + g.label, 'Auf ' + g.label]), ['kauf|mine', 'Leihen & Kaufen'], ...groups(active('kauf')).map(g => ['kauf|' + g.label, 'Kaufen bei ' + g.label]), ['alle|any', 'Überall']];
  const src = f.src === 'any' ? 'alle|any' : `${mode}|${f.src || 'mine'}`;
  if (!srcs.some(([v]) => v === src)) srcs.unshift([src, 'Bei meinen Diensten']);
  const dirty = JSON.stringify(f) !== JSON.stringify(B.base);
  return `<div class="chips inpad">
    ${sel('type', 'Art', f.type !== B.base.type, [['all', 'Filme & Serien'], ['movie', 'Filme'], ['tv', 'Serien']].map(([v, l]) => opt(v, l, f.type)).join(''))}
    ${sel('genre', 'Genre', f.genre || f.gids, opt('', f.gids ? 'Deine Genres' : 'Alle Genres', f.genre) + Object.entries(GENRES).filter(([k]) => has(k)).map(([k, x]) => opt(k, x.n, f.genre)).join(''))}
    ${sel('sort', 'Sortierung', f.sort !== B.base.sort, Object.entries(SORT).map(([v, l]) => opt(v, l, f.sort)).join(''))}
    ${sel('from', 'Anbieter', f.src !== B.base.src || f.mode !== B.base.mode, srcs.map(([v, l]) => opt(v, l, src)).join(''))}
    ${sel('rate', 'Bewertung', f.rate, opt('', 'Jede Bewertung', f.rate) + [6, 7, 8].map(n => opt(n, `Ab ★ ${n}`, f.rate)).join(''))}
    ${sel('year', 'Jahr', f.year, opt('', 'Jedes Jahr', f.year) + Object.entries(YEARS()).sort((a, b) => b[0].localeCompare(a[0])).map(([v, l]) => opt(v, l, f.year)).join(''))}
    ${movie ? sel('run', 'Länge', f.run, opt('', 'Jede Länge', f.run) + [['-90', 'Bis 90 Min.'], ['90-120', '90 bis 120 Min.'], ['120-', 'Über 2 Std.']].map(([v, l]) => opt(v, l, f.run)).join('')) + sel('fsk', 'Altersfreigabe', f.fsk, opt('', 'Jede FSK', f.fsk) + ['0', '6', '12', '16'].map(n => opt(n, `Bis FSK ${n}`, f.fsk)).join('')) : ''}
    ${dirty ? `<button class="chip txt" data-freset>${ico('close')}Zurücksetzen</button>` : ''}
  </div>`;
}
function drawBrowse() {
  const x = $('#bfilter .chips')?.scrollLeft || 0;
  $('#btitle').textContent = B.t;
  $('#bfilter').innerHTML = bar(B.f);
  if ($('#bfilter .chips')) $('#bfilter .chips').scrollLeft = x;
  $('#bgrid').innerHTML = skelCards('', 12);
  B.page = 0; B.more = true; B.keys = new Set(); B.busy = false;
  const g = ++bgen;
  return nextPage(g);
}
async function nextPage(g) {
  const b = B, G = $('#bgrid');
  if (!b || !b.more || b.busy) return;
  b.busy = true;
  try {
    let html = '', n = 0;
    while (n < 12 && b.more && b.page < 500) {
      if (!b.f.path && !typesOf(b.f).length) { b.more = false; break; }
      const r = await fetchPage(b.f, ++b.page);
      if (g !== bgen) return;
      b.more = r.more;
      for (const x of visible(r.items)) {
        const k = keyOf(x.media_type, x.id);
        if (!x.poster_path || b.keys.has(k)) continue;
        b.keys.add(k); n++;
        html += card(x, x.media_type, { cap: kind(x, x.media_type) });
      }
    }
    if (b.first !== g) { G.innerHTML = ''; b.first = g; }
    G.insertAdjacentHTML('beforeend', html);
    if (!G.children.length) G.innerHTML = `<div class="empty wide"><b>Nichts gefunden</b>Lockere die Filter, zum Beispiel bei Bewertung oder Anbieter.</div>`;
  } catch (e) {
    if (g !== bgen) return;
    b.more = false;
    if (b.first !== g) { G.innerHTML = retryBox().replace('empty', 'empty wide'); $('[data-retry]', G).onclick = drawBrowse; }
    fail(e);
  } finally { b.busy = false; }
  bObs.unobserve($('#bend')); bObs.observe($('#bend'));
}
const bObs = new IntersectionObserver(([e]) => { if (e.isIntersecting && B?.page) nextPage(bgen); }, { root: $('#browse .panel'), rootMargin: '1200px' });
$('#bfilter').addEventListener('change', e => {
  const n = e.target.dataset.ff, v = e.target.value, f = B.f;
  if (n === 'from') [f.mode, f.src] = v.split('|');
  else if (v) f[n] = v; else delete f[n];
  if (n === 'genre') delete f.gids;
  if (n === 'type') {
    if (v !== 'movie') { delete f.run; delete f.fsk; }
    if (f.genre && v !== 'all' && !GENRES[f.genre][v === 'movie' ? 'm' : 't']) delete f.genre;
  }
  drawBrowse();
});
$('#bfilter').addEventListener('click', e => { if (e.target.closest('[data-freset]')) { B.f = { ...B.base }; drawBrowse(); } });
