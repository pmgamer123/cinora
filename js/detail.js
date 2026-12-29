/* Detailansicht für Filme, Serien und Personen, dazu der Bildbetrachter */
import { $, $$, esc, IMG, S, api, ico, title, dateOf, de1, fmtRun, fmtDay, relDay, today, keyOf, plural, srcB, fail, toast, calm, parseD } from './core.js';
import { remember, isSeen, inList, rateOf, setRate, setSeen, setList, epsOf, setEps, epCount, airedEps, enrich, onChange, nextEpisode } from './lib.js';
import { brand, ownBrands, shopBrands, deepLink, GENRES } from './providers.js';
import { card, kind, pickLogo, pickTrailer, player } from './parts.js';
import { openLayer, canGoBack, isOpen, closeTop } from './layers.js';
import { person } from './search.js';
import { endAt } from './tonight.js';

let gen = 0, D = null;
const VT = { Trailer: 'Trailer', Teaser: 'Teaser', Clip: 'Szene', Featurette: 'Hinter den Kulissen', 'Behind the Scenes': 'Hinter den Kulissen', Bloopers: 'Outtakes', 'Opening Credits': 'Vorspann' };
const nav = () => `<div class="dnav">${canGoBack() ? `<button class="ibtn glass" data-back aria-label="Zurück">${ico('back')}</button>` : ''}<button class="ibtn glass close" data-close aria-label="Schließen">${ico('close')}</button></div>`;
const skeleton = () => nav() + `<div class="dhero skel"></div><div class="dbody"><div class="skel ln" style="height:34px;width:60%"></div><div class="skel ln" style="height:52px"></div><div class="skel ln" style="height:110px"></div></div>`;
export function clearDetail() { $('#dpanel').innerHTML = ''; gen++; D = null; }
export function openDetail(id, T, play) {
  let first = play;
  return openLayer('#detail', () => { const p = first; first = false; return T === 'person' ? drawPerson(id) : draw(Number(id), T, p); });
}
const uniqBy = (a, f) => { const s = new Set(); return a.filter(x => !s.has(f(x)) && s.add(f(x))); };

async function draw(id, T, play) {
  const g = ++gen, P = $('#dpanel'), movie = T === 'movie';
  P.innerHTML = skeleton();
  let d;
  try {
    d = await api(`/${T}/${id}`, { append_to_response: `videos,images,credits,recommendations,watch/providers,${movie ? 'release_dates' : 'content_ratings'}`, include_video_language: 'de,en,null', include_image_language: 'de,en,null' });
  } catch (e) { if (g === gen) { closeTop(); fail(e); } return; }
  if (g !== gen) return;
  const t = title(d), k = remember(d, T), rel = dateOf(d), coming = rel && rel > today();
  const run = movie ? fmtRun(d.runtime) : d.number_of_seasons ? plural(d.number_of_seasons, 'Staffel', 'Staffeln') : '';
  const cert = r => movie ? d.release_dates?.results?.find(x => x.iso_3166_1 === r)?.release_dates?.find(x => x.certification)?.certification : d.content_ratings?.results?.find(x => x.iso_3166_1 === r)?.rating;
  const fsk = cert('DE') ? 'FSK ' + cert('DE') : S.region !== 'DE' && cert(S.region) ? 'Ab ' + cert(S.region) : '';
  const vids = (d.videos?.results || []).filter(v => v.site === 'YouTube').sort((a, b) => (b.type === 'Trailer') - (a.type === 'Trailer') || (b.iso_639_1 === 'de') - (a.iso_639_1 === 'de'));
  const tr = pickTrailer(vids), logo = pickLogo(d.images?.logos);
  const bds = (d.images?.backdrops || []).slice().sort((a, b) => (a.iso_639_1 != null) - (b.iso_639_1 != null) || b.vote_average - a.vote_average);
  const heroBd = bds.find(b => b.iso_639_1 == null)?.file_path || d.backdrop_path;
  const gallery = bds.slice(0, 16).map(b => b.file_path);
  D = { T, id: d.id, k, t, gallery, d, tr: tr?.key };

  /* Verfügbarkeit: Varianten eines Dienstes (z. B. mit Werbung) zählen als einer */
  const wp = d['watch/providers']?.results?.[S.region] || {}, own = ownBrands(), shops = shopBrands();
  const nm = p => brand(p.provider_name);
  const incl = uniqBy([...(wp.flatrate || []), ...(wp.free || []), ...(wp.ads || [])], nm);
  const mine = incl.filter(p => own.has(nm(p))), others = incl.filter(p => !own.has(nm(p)));
  const rent = new Set((wp.rent || []).map(nm)), buy = new Set((wp.buy || []).map(nm));
  const paid = uniqBy([...(wp.rent || []), ...(wp.buy || [])], nm);
  const isMine = p => shops.has(nm(p)) || own.has(nm(p));
  const myShops = paid.filter(isMine), otherShops = paid.filter(p => !isMine(p));
  const how = p => [rent.has(nm(p)) && 'leihen', buy.has(nm(p)) && 'kaufen'].filter(Boolean).join(' oder ');
  const href = p => esc(deepLink(p.provider_name, t, T) || wp.link);
  const watch = (p, label, sub, cls) => `<a class="watch" href="${href(p)}" target="_blank" rel="noopener"><img src="${IMG}w92${esc(p.logo_path)}" alt=""><span><b>${esc(label)}</b><small class="${cls}">${sub}</small></span>${ico('out')}</a>`;
  const logos = a => `<div class="logos">${a.map(p => `<img src="${IMG}w92${esc(p.logo_path)}" alt="${esc(p.provider_name)}" title="${esc(p.provider_name)}">`).join('')}</div>`;
  const main = S.mode === 'kauf' ? myShops[0] || mine[0] : mine[0] || (S.mode === 'alle' ? myShops[0] : null);
  const cta = main
    ? `<a class="btn white cta" href="${href(main)}" target="_blank" rel="noopener"><img src="${IMG}w92${esc(main.logo_path)}" alt="">${mine.includes(main) && !(S.mode === 'kauf' && myShops[0]) ? `Auf ${esc(nm(main))} ansehen` : `Bei ${esc(nm(main))} ${how(main)}`}</a>`
    : tr ? `<button class="btn white cta" data-vid="${esc(tr.key)}">${ico('play')}Trailer ansehen</button>` : '';
  const status = coming ? '' : mine.length ? '<span class="pill ok">Im Abo</span>' : paid.length ? '<span class="pill pay">Nur leihen oder kaufen</span>' : incl.length ? '<span class="pill">In anderen Abos</span>' : '';
  const restMine = mine.filter(p => p !== main), restShops = myShops.filter(p => p !== main);
  const aboSec = incl.length ? `<section class="avail"><h3>Im Abo</h3>${restMine.map(p => watch(p, `Auf ${nm(p)} ansehen`, 'In deinem Abo enthalten', 'ok')).join('')}${!mine.length ? '<p class="facts mute">In keinem deiner Abos, aber hier:</p>' : others.length ? '<p class="facts mute">Außerdem im Abo bei</p>' : restMine.length ? '' : `<p class="facts mute">Bei ${esc(nm(mine[0]))} ohne Extrakosten.</p>`}${others.length ? logos(others) : ''}</section>` : '';
  const buySec = paid.length ? `<section class="avail"><h3>Leihen oder kaufen</h3>${restShops.map(p => watch(p, `Bei ${nm(p)} ${how(p)}`, 'Kostet extra, einzeln bezahlen', 'pay')).join('')}${otherShops.length ? `<p class="facts mute">${myShops.length ? 'Auch bei' : 'Erhältlich bei'}</p>${logos(otherShops)}` : ''}</section>` : '';
  const none = !incl.length && !paid.length ? `<p class="facts mute avail">${coming ? `${movie ? 'Kommt' : 'Startet'} am ${fmtDay(rel)}${movie ? ' ins Kino' : ''}.` : 'Gerade bei keinem Dienst in deinem Land verfügbar.'} Merke dir den Titel, dann siehst du beim Öffnen von Cinora, sobald er in deinem Abo läuft.</p>` : '';

  const cast = (d.credits?.cast || []).slice(0, 18);
  const crew = movie ? (d.credits?.crew || []).filter(c => c.job === 'Director') : (d.created_by || []);
  const recs = (d.recommendations?.results || []).filter(x => x.poster_path).slice(0, 18);
  const seasons = movie ? [] : (d.seasons || []).filter(s => s.season_number > 0 && s.episode_count);
  const gtag = x => { const e = Object.entries(GENRES).find(([, v]) => v[movie ? 'm' : 't']?.split('|').includes(String(x.id))); return e ? `<button class="chip txt" data-genre="${e[0]}" data-gt="${T}">${esc(x.name)}</button>` : ''; };
  const fact = (l, v) => v ? `<div><dt>${l}</dt><dd>${v}</dd></div>` : '';
  const act = (attr, icon, text, on) => `<button class="act${on ? ' on' : ''}" ${attr}>${ico(icon)}<span>${text}</span></button>`;
  P.innerHTML = nav() + `
    ${d.poster_path ? `<img class="damb" src="${IMG}w92${esc(d.poster_path)}" alt="">` : ''}
    <div class="dhero" id="dh">
      ${heroBd ? `<img class="fade" ${srcB(heroBd, '(max-width:900px) 100vw, 900px')} alt="">` : ''}
      ${tr ? `<button class="pbtn glass" data-vid="${esc(tr.key)}" aria-label="Trailer abspielen">${ico('play')}</button>` : ''}
    </div>
    <div class="dbody">
      ${logo ? `<img class="dlogo" src="${IMG}w500${esc(logo)}" alt="">` : ''}
      <h2 class="dt${logo ? ' sr' : ''}">${esc(t)}</h2>
      <div class="meta">
        ${status}
        ${coming ? `<span class="pill hot">${movie ? 'Im Kino' : 'Ab'} ${fmtDay(rel)}</span>` : ''}
        ${d.vote_average && d.vote_count > 4 ? `<span class="star">★ ${de1(d.vote_average)}</span>` : ''}
        ${rel ? `<span>${rel.slice(0, 4)}</span>` : ''}
        ${run ? `<span>${esc(run)}</span>` : ''}
        ${fsk ? `<span class="fsk">${esc(fsk)}</span>` : ''}
      </div>
      ${cta}
      <div class="acts" id="acts"></div>
      <div id="rate"></div>
      ${movie && d.runtime && !coming ? `<p class="endat">${ico('clock')}Jetzt gestartet, läuft er bis ${endAt(d.runtime)} Uhr.</p>` : ''}
      ${d.tagline ? `<p class="tag">${esc(d.tagline)}</p>` : ''}
      <p class="ov" id="ov">${esc(d.overview || '')}</p>
      <div class="gtags">${(d.genres || []).map(gtag).join('')}</div>
      ${none || (S.mode === 'kauf' ? buySec + aboSec : aboSec + buySec)}
      ${seasons.length ? `<div class="hrow2"><h3>Folgen</h3><button class="link" id="sall"></button></div><div class="bar lg"><i id="sbar"></i></div><div class="chips seasons" id="seasons">${seasons.map(s => `<button class="chip txt" data-season="${esc(s.season_number)}">${esc(s.name || 'Staffel ' + s.season_number)}</button>`).join('')}</div><div id="eps"></div>` : ''}
      ${cast.length ? `<h3>Besetzung</h3><div class="rail">${cast.map(person).join('')}</div>` : ''}
      ${vids.length ? `<h3>Trailer &amp; Videos</h3><div class="rail">${vids.slice(0, 14).map(v => `<button class="vcard" data-vid="${esc(v.key)}"><span class="vthumb"><img class="fade" loading="lazy" src="https://i.ytimg.com/vi/${encodeURIComponent(v.key)}/mqdefault.jpg" alt=""><span class="pbtn glass">${ico('play')}</span></span><b>${esc(v.name)}</b><small>${esc(VT[v.type] || v.type)}${v.iso_639_1 === 'de' ? ' · Deutsch' : v.iso_639_1 === 'en' ? ' · Englisch' : ''}</small></button>`).join('')}</div>` : ''}
      ${gallery.length > 1 ? `<h3>Bilder</h3><div class="rail">${gallery.map((p, i) => `<button class="gimg" data-lb="${i}" aria-label="Bild ${i + 1} vergrößern"><img class="fade" loading="lazy" src="${IMG}w780${esc(p)}" alt=""></button>`).join('')}</div>` : ''}
      <div id="coll"></div>
      ${recs.length ? `<h3>Ähnliche Titel</h3><div class="rail">${recs.map(r => card(r, r.media_type || T)).join('')}</div>` : ''}
      <h3>Auf einen Blick</h3>
      <dl class="dl">
        ${fact(movie ? 'Regie' : 'Idee', crew.map(c => `<button class="link" data-person="${c.id}">${esc(c.name)}</button>`).join(', '))}
        ${fact('Originaltitel', esc(d.original_title || d.original_name) !== esc(t) ? esc(d.original_title || d.original_name) : '')}
        ${fact(movie ? 'Erschienen' : 'Erste Folge', rel ? fmtDay(rel) : '')}
        ${fact('Nächste Folge', d.next_episode_to_air ? `S${d.next_episode_to_air.season_number} F${d.next_episode_to_air.episode_number}, ${fmtDay(d.next_episode_to_air.air_date)}` : '')}
        ${fact('Status', movie ? '' : { 'Returning Series': 'Wird fortgesetzt', Ended: 'Abgeschlossen', Canceled: 'Abgesetzt', 'In Production': 'In Produktion' }[d.status] || '')}
        ${fact('Studio', esc((d.networks?.length ? d.networks : d.production_companies || []).slice(0, 2).map(c => c.name).join(', ')))}
      </dl>
      <p class="note">Verfügbarkeit: JustWatch über TMDB. Die Knöpfe öffnen die Suche des jeweiligen Dienstes. Trailer über YouTube.</p>
    </div>`;
  D.act = act;
  paintActs();
  if (!d.overview) english(T, id, g);
  if (seasons.length) startSeason(k, seasons, g);
  if (d.belongs_to_collection) collection(d.belongs_to_collection.id, g);
  if (play) { if (tr) playDetail(tr.key); else toast('Für diesen Titel gibt es noch keinen Trailer.'); }
}
function paintActs() {
  if (!D?.act || !$('#acts')) return;
  const { k, act, T } = D, seen = isSeen(k), r = rateOf(k);
  $('#acts').innerHTML = (D.tr ? act(`data-vid="${esc(D.tr)}"`, 'play', 'Trailer') : '') + act(`data-add="${esc(k)}" aria-pressed="${inList(k)}"`, inList(k) ? 'check' : 'plus', inList(k) ? 'Gemerkt' : 'Merken', inList(k)) + act(`data-seen="${esc(k)}" aria-pressed="${seen}"`, 'eye', 'Gesehen', seen) + act('data-share', 'share', 'Teilen');
  const ask = seen || r || (T === 'tv' && epCount(k));
  $('#rate').innerHTML = ask ? `<div class="rate"><span>${r ? 'Dein Urteil' : 'Wie fandest du es?'}</span>${[[1, 'down', 'Nicht meins'], [2, 'up', 'Gut'], [3, 'heart', 'Liebling']].map(([n, i, l]) => `<button class="${r === n ? 'on' : ''}" data-rate="${n}" aria-pressed="${r === n}" aria-label="${l}">${ico(i)}<small>${l}</small></button>`).join('')}</div>` : '';
}
async function english(T, id, g) {
  let o = '';
  try { o = (await api(`/${T}/${id}`, { language: 'en-US' })).overview; } catch {}
  if (g === gen && $('#ov')) $('#ov').textContent = o ? `${o} (Nur auf Englisch verfügbar)` : 'Noch keine Beschreibung vorhanden.';
}
export function playDetail(key) {
  const h = $('#dh');
  if (!h) return;
  $('iframe', h)?.remove();
  h.classList.add('playing');
  h.insertAdjacentHTML('beforeend', player(key));
  $('#dpanel').scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
}
export async function shareTitle() {
  if (!D) return;
  const data = { title: D.t, text: `${D.t}: schau dir das mal an.`, url: `https://www.themoviedb.org/${D.T}/${D.id}?language=de-DE` };
  try {
    if (navigator.share) await navigator.share(data);
    else { await navigator.clipboard.writeText(data.url); toast('Link kopiert'); }
  } catch (e) { if (e.name !== 'AbortError') toast('Teilen hat nicht geklappt.'); }
}
export async function rateTitle(n) {
  if (!D) return;
  const { k, T } = D;
  if (T === 'movie' && !isSeen(k)) { setSeen(k, true); setList(k, false); }
  setRate(k, n);
  enrich(k);
}

/* ---------- Folgen ---------- */
let season = null;
async function startSeason(k, seasons, g) {
  let n = seasons[0].season_number;
  if (epCount(k)) { try { const x = await nextEpisode(k); n = x.s || seasons.at(-1).season_number; } catch {} }
  if (g !== gen) return;
  progress();
  loadSeason(n);
}
function progress() {
  if (!D || !$('#sbar')) return;
  const { d, k } = D, l = d.last_episode_to_air;
  const total = (d.seasons || []).filter(s => s.season_number > 0).reduce((n, s) => n + (!l || s.season_number > l.season_number ? 0 : s.season_number === l.season_number ? Math.min(l.episode_number, s.episode_count) : s.episode_count), 0);
  const done = epCount(k);
  $('#sbar').style.width = total ? Math.min(100, done / total * 100) + '%' : 0;
  $('#sall').textContent = done ? `${done} von ${total} gesehen` : '';
  for (const b of $$('#seasons button')) {
    const s = (d.seasons || []).find(x => String(x.season_number) === b.dataset.season);
    b.classList.toggle('done', !!s && epsOf(k, s.season_number).size >= s.episode_count);
  }
}
export async function loadSeason(n) {
  if (!D) return;
  const g = gen, box = $('#eps');
  for (const b of $$('#seasons button')) {
    const on = b.dataset.season === String(n);
    b.classList.toggle('on', on);
    if (on) b.parentElement.scrollLeft = b.offsetLeft - 60;
  }
  box.innerHTML = '<div class="skel ln" style="height:120px"></div>';
  try {
    const s = await api(`/tv/${D.id}/season/${n}`);
    if (g !== gen) return;
    season = { n, s };
    paintSeason();
  } catch { if (g === gen) box.innerHTML = '<p class="facts mute">Folgen konnten nicht geladen werden.</p>'; }
}
function paintSeason() {
  if (!season || !D || !$('#eps')) return;
  const { n, s } = season, seen = epsOf(D.k, n), aired = airedEps(s), all = aired.length && aired.every(e => seen.has(e.episode_number));
  $('#eps').innerHTML = (aired.length ? `<button class="btn glass sm" data-sall="${all ? 0 : 1}">${ico(all ? 'close' : 'check')}${all ? 'Staffel wieder öffnen' : 'Ganze Staffel gesehen'}</button>` : '') + ((s.episodes || []).map(e => {
    const out = e.air_date && e.air_date <= today(), on = seen.has(e.episode_number);
    return `<div class="ep${on ? ' on' : ''}">
      <div class="still">${e.still_path ? `<img class="fade" loading="lazy" src="${IMG}w300${esc(e.still_path)}" alt="">` : ''}</div>
      <div><b>${esc(e.episode_number)}. ${esc(e.name)}</b><small>${esc([e.runtime ? e.runtime + ' Min.' : '', e.air_date ? (out ? fmtDay(e.air_date) : relDay(e.air_date)) : 'Noch ohne Termin'].filter(Boolean).join(' · '))}</small></div>
      ${out ? `<button class="tick${on ? ' on' : ''}" data-ep="${D.k}:${n}:${e.episode_number}" aria-pressed="${on}" aria-label="Folge ${e.episode_number} gesehen">${ico('check')}</button>` : '<span></span>'}
      ${e.overview ? `<p>${esc(e.overview)}</p>` : ''}
    </div>`;
  }).join('') || '<p class="facts mute">Keine Folgen gefunden.</p>');
}
export function toggleEp(ref) {
  const [T, id, s, e] = ref.split(':'), k = keyOf(T, id), n = Number(e), sn = Number(s), on = !epsOf(k, sn).has(n);
  setEps(k, sn, [n], on);
  enrich(k);
  const inSeason = D?.k === k && season?.n === sn;
  if (!inSeason) { toast(`S${s} F${e} abgehakt`, 'Rückgängig', () => setEps(k, sn, [n], !on)); return; }
  const missing = airedEps(season.s).map(x => x.episode_number).filter(x => x < n && !epsOf(k, sn).has(x));
  if (on && missing.length) toast(`Folge ${e} abgehakt`, 'Alle davor auch', () => setEps(k, sn, missing, true));
}
export function toggleSeason(on) { if (season && D) { setEps(D.k, season.n, airedEps(season.s).map(e => e.episode_number), on); enrich(D.k); } }
onChange(k => { if (D && (k === D.k || k == null)) { paintActs(); paintSeason(); progress(); } });

async function collection(cid, g) {
  try {
    const c = await api(`/collection/${cid}`);
    if (g !== gen) return;
    const parts = (c.parts || []).filter(p => p.poster_path).sort((a, b) => (a.release_date || '9').localeCompare(b.release_date || '9'));
    if (parts.length > 1) $('#coll').innerHTML = `<h3>${esc(c.name || 'Filmreihe')}</h3><div class="rail">${parts.map(p => card(p, 'movie', { cap: (p.release_date || '').slice(0, 4) || 'Angekündigt' })).join('')}</div>`;
  } catch {}
}

/* ---------- Personen ---------- */
async function drawPerson(id) {
  const g = ++gen, P = $('#dpanel');
  D = null;
  P.innerHTML = nav() + '<div class="phead"><span class="pface skel"></span><div><div class="skel ln" style="height:32px;width:180px"></div></div></div>';
  try {
    const p = await api(`/person/${id}`, { append_to_response: 'combined_credits' });
    if (g !== gen) return;
    const age = p.birthday && !p.deathday ? years(p.birthday, today()) : p.birthday && p.deathday ? years(p.birthday, p.deathday) : 0;
    const talk = x => x.media_type === 'tv' && (x.genre_ids || []).some(i => i === 10767 || i === 10763);
    const self = x => /^(self|selbst|himself|herself)/i.test(x.character || '');
    const work = uniqBy([...(p.combined_credits?.cast || []).filter(x => !self(x)), ...(p.combined_credits?.crew || []).filter(x => /^(Director|Writer|Screenplay|Creator)$/.test(x.job))].filter(x => x.poster_path && !talk(x)), x => x.media_type + x.id);
    const best = work.slice().sort((a, b) => b.vote_count - a.vote_count).slice(0, 12), bs = new Set(best);
    const rest = work.filter(x => !bs.has(x) && dateOf(x)).sort((a, b) => dateOf(b).localeCompare(dateOf(a))).slice(0, 60);
    P.innerHTML = nav() + `<div class="phead"><span class="pface">${p.profile_path ? `<img class="fade" src="${IMG}h632${esc(p.profile_path)}" alt="">` : ''}</span><div><h2 class="dt">${esc(p.name)}</h2><p class="facts">${[p.birthday ? `${p.deathday ? `${p.birthday.slice(0, 4)} bis ${p.deathday.slice(0, 4)}, wurde ${age}` : `${age} Jahre`}` : '', p.place_of_birth].filter(Boolean).map(esc).join(' · ')}</p></div></div>
      <div class="dbody">
        ${p.biography ? `<p class="ov clamp" id="bio">${esc(p.biography)}</p><button class="link" data-bio>Weiterlesen</button>` : ''}
        ${best.length ? `<h3>Bekannt aus</h3><div class="grid flush">${best.map(x => card(x, x.media_type, { cap: kind(x, x.media_type) })).join('')}</div>` : '<p class="facts mute">Keine Titel gefunden.</p>'}
        ${rest.length ? `<h3>Weitere Titel</h3><div class="grid flush">${rest.map(x => card(x, x.media_type, { cap: kind(x, x.media_type) })).join('')}</div>` : ''}
      </div>`;
    const bio = $('#bio');
    if (bio && bio.scrollHeight <= bio.clientHeight + 2) $('[data-bio]').remove();
  } catch (e) { if (g === gen) { closeTop(); fail(e); } }
}
const years = (a, b) => { const x = parseD(a), y = parseD(b); return y.y - x.y - (y.m < x.m || (y.m === x.m && y.d < x.d) ? 1 : 0); };

/* ---------- Bildbetrachter ---------- */
export function openLightbox(i) {
  if (!D) return;
  const L = $('#lbs');
  L.innerHTML = D.gallery.map(p => `<figure><img src="${IMG}w1280${esc(p)}" alt="" loading="lazy"></figure>`).join('');
  openLayer('#lb');
  L.scrollLeft = i * L.clientWidth;
  count();
}
const count = () => { const L = $('#lbs'); $('#lbn').textContent = `${Math.round(L.scrollLeft / (L.clientWidth || 1)) + 1} / ${L.children.length}`; };
$('#lbs').addEventListener('scroll', count, { passive: true });
addEventListener('keydown', e => {
  if (!isOpen('#lb') || !/^Arrow(Left|Right)$/.test(e.key)) return;
  const L = $('#lbs');
  L.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * L.clientWidth, behavior: calm() ? 'auto' : 'smooth' });
});
