/* Einstellungen: Dienste, Land, Schlüssel, Sicherung */
import { $, esc, IMG, S, store, fail, toast, checkKey, clearCache, today, plural } from './core.js';
import { loadProviders, loadGenres, brand, slim } from './providers.js';
import { exportData, importData, resetAvail } from './lib.js';
import { openLayer } from './layers.js';

let subs = new Set(), shops = new Set(), region = 'DE', provs = [];
let reload = () => {};
export const onReload = fn => { reload = fn; };
const brandsOf = a => new Set((a || []).map(p => brand(p.name)));
export function openSettings() {
  subs = brandsOf(S.subs); shops = brandsOf(S.shops); region = S.region;
  return openLayer('#settings', async () => {
    $('#key').value = S.key;
    $('#region').value = region;
    $('#auto').checked = S.auto;
    $('#hideSeen').checked = S.hideSeen;
    $('#keyErr').textContent = '';
    $('#pf').value = $('#sf').value = '';
    await loadBoxes();
  });
}
async function loadBoxes() {
  if (!S.key) { $('#provs').innerHTML = $('#shops').innerHTML = '<p class="mute">Zuerst einen TMDB-Schlüssel eintragen.</p>'; return; }
  try { provs = await loadProviders(region); box('#provs', subs, '#pf', true); box('#shops', shops, '#sf', true); }
  catch (e) { $('#provs').innerHTML = $('#shops').innerHTML = '<p class="mute">Dienste konnten nicht geladen werden.</p>'; fail(e); }
}
function box(sel, set, fsel, sort) {
  const f = $(fsel).value.trim().toLowerCase(), m = new Map();
  for (const p of provs) { const b = brand(p.provider_name); if (!m.has(b)) m.set(b, p.logo_path); }
  let xs = [...m].filter(([b]) => !f || b.toLowerCase().includes(f));
  if (sort) xs.sort((a, b) => set.has(b[0]) - set.has(a[0]));
  $(sel).innerHTML = xs.map(([b, l]) => `<label class="prov"><input type="checkbox" value="${esc(b)}"${set.has(b) ? ' checked' : ''}><img src="${IMG}w92${esc(l)}" alt="" loading="lazy"><span>${esc(b)}</span></label>`).join('') || '<p class="mute">Kein Dienst gefunden.</p>';
}
$('#pf').addEventListener('input', () => box('#provs', subs, '#pf', true));
$('#sf').addEventListener('input', () => box('#shops', shops, '#sf', true));
for (const [sel, get] of [['#provs', () => subs], ['#shops', () => shops]]) $(sel).addEventListener('change', e => { const v = e.target.value; e.target.checked ? get().add(v) : get().delete(v); });
$('#region').addEventListener('change', () => { region = $('#region').value; loadBoxes(); });

/** Wird beim Schließen aufgerufen: übernimmt alles, was sich geändert hat. */
export function applySettings() {
  const same = (a, b) => a.size === b.size && [...a].every(x => b.has(x));
  const moved = region !== S.region || !same(subs, brandsOf(S.subs)) || !same(shops, brandsOf(S.shops)), dirty = moved || $('#hideSeen').checked !== S.hideSeen;
  S.auto = $('#auto').checked; store.set('auto', S.auto);
  S.hideSeen = $('#hideSeen').checked; store.set('hideSeen', S.hideSeen);
  if (!dirty) return;
  if (moved && provs.length) {
    const pick = (set, old) => { const now = provs.filter(p => set.has(brand(p.provider_name))).map(slim); return now.length || !set.size ? now : old; };
    S.region = region; store.set('region', region);
    S.subs = pick(subs, S.subs); store.set('subs', S.subs);
    S.shops = pick(shops, S.shops); store.set('shops', S.shops);
    resetAvail();
  }
  reload();
  toast('Einstellungen übernommen');
}
$('#saveKey').addEventListener('click', async () => {
  const k = $('#key').value.trim(), out = $('#keyErr');
  out.textContent = 'Prüfe …';
  try {
    await checkKey(k);
    S.key = k; store.set('key', k);
    out.textContent = 'Schlüssel funktioniert.';
    await loadGenres();
    await loadBoxes();
    reload();
  } catch { out.textContent = navigator.onLine ? 'Dieser Schlüssel funktioniert nicht.' : 'Dafür brauchst du Internet.'; }
});
$('#export').addEventListener('click', async () => {
  const name = `cinora-sicherung-${today()}.json`, file = new File([exportData()], name, { type: 'application/json' });
  try { if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer:coarse)').matches) return await navigator.share({ files: [file], title: name }); }
  catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});
$('#import').addEventListener('change', async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try { const n = importData(await f.text()); toast(n ? `${plural(n, 'Eintrag', 'Einträge')} übernommen` : 'Alles davon war schon da'); }
  catch { toast('Das ist keine Cinora-Sicherung.'); }
});
$('#wipe').addEventListener('click', async () => { await clearCache(); reload(); toast('Alles frisch geladen'); });
