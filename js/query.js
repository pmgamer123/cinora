/* Eine Filterbeschreibung f wird zu TMDB-Abfragen. Startseite, „Alle“-Ansicht,
   Entdecken und der Heute-Abend-Helfer nutzen dieselbe Logik.
   f: { type, genre, sort, rate, year, run, fsk, src, mode, since, votes, mood } oder { path, params, T } */
import { S, api, today, shiftDay, dateOf, keyOf } from './core.js';
import { active, groups, MT, GENRES } from './providers.js';

export const SORT = { pop: 'Beliebt', neu: 'Neueste zuerst', best: 'Beste Bewertung', viel: 'Bekannteste' };
export const YEARS = () => {
  const y = new Date().getFullYear();
  return { [y]: String(y), [y - 1]: String(y - 1), '2020-2029': '2020er', '2010-2019': '2010er', '2000-2009': '2000er', '1990-1999': '90er', '1980-1989': '80er', '1900-1979': 'Vor 1980' };
};
const cmp = {
  pop: (a, b) => b.popularity - a.popularity,
  neu: (a, b) => dateOf(b).localeCompare(dateOf(a)),
  best: (a, b) => b.vote_average - a.vote_average,
  viel: (a, b) => b.vote_count - a.vote_count
};
const genreFor = (f, T) => {
  if (f.mood) return f.mood[T === 'movie' ? 'm' : 't'];
  if (f.gids) return f.gids[T];
  return f.genre ? GENRES[f.genre]?.[T === 'movie' ? 'm' : 't'] : undefined;
};
export const typesOf = f => {
  let Ts = f.type === 'all' ? ['movie', 'tv'] : [f.type];
  if (f.fsk || f.run) Ts = Ts.filter(T => T === 'movie');
  if (f.genre || f.mood || f.gids) Ts = Ts.filter(T => genreFor(f, T));
  return Ts;
};
function params(f, T, page) {
  const movie = T === 'movie', dk = movie ? 'primary_release_date' : 'first_air_date', sort = f.sort || 'pop', mode = f.mode || S.mode;
  const p = { page, sort_by: { pop: 'popularity.desc', neu: dk + '.desc', best: 'vote_average.desc', viel: 'vote_count.desc' }[sort], with_genres: genreFor(f, T) };
  if (f.src !== 'any') {
    const gs = groups(active(mode)), pick = f.src && f.src !== 'mine' ? gs.filter(g => g.label === f.src) : gs;
    p.watch_region = S.region;
    p.with_watch_monetization_types = MT[mode];
    p.with_watch_providers = pick.flatMap(g => g.ids).join('|');
  }
  let votes = f.votes || 0;
  if (sort === 'neu') { p[dk + '.lte'] = today(); votes = Math.max(votes, movie ? 15 : 5); }
  if (sort === 'best') votes = Math.max(votes, movie ? 1000 : 300);
  if (f.rate) { p['vote_average.gte'] = f.rate; votes = Math.max(votes, 100); }
  if (f.since) { p[dk + '.gte'] = shiftDay(-f.since); p[dk + '.lte'] = today(); }
  if (f.year) { const [a, b = a] = String(f.year).split('-'); p[dk + '.gte'] = a + '-01-01'; const end = b + '-12-31'; p[dk + '.lte'] = sort === 'neu' && end > today() ? today() : end; }
  if (votes) p['vote_count.gte'] = votes;
  if (f.run) { const [a, b] = f.run.split('-'); p['with_runtime.gte'] = a || 40; p['with_runtime.lte'] = b; }
  if (f.fsk) { p.certification_country = 'DE'; p['certification.lte'] = f.fsk; }
  return p;
}
export async function fetchPage(f, page = 1) {
  if (f.path) {
    const d = await api(f.path, { ...f.params, page });
    return { items: tidy((d.results || []).map(x => ({ ...x, media_type: x.media_type || f.T }))), more: page < Math.min(d.total_pages || 1, 500), pages: d.total_pages || 1 };
  }
  const res = await Promise.all(typesOf(f).map(async T => {
    const d = await api('/discover/' + T, params(f, T, page));
    return { items: (d.results || []).map(x => ({ ...x, media_type: T })), pages: d.total_pages || 1 };
  }));
  const items = res.flatMap(r => r.items), pages = Math.min(Math.max(0, ...res.map(r => r.pages)), 500);
  if (res.length > 1) items.sort(cmp[f.sort || 'pop']);
  return { items: tidy(items), more: page < pages, pages };
}
const tidy = a => {
  const s = new Set();
  return a.filter(x => (x.media_type === 'movie' || x.media_type === 'tv') && !s.has(keyOf(x.media_type, x.id)) && s.add(keyOf(x.media_type, x.id)));
};
