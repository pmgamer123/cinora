/* Fenster: Stapel mit echter Zurück-Funktion (Wischgeste, Browser, Android) */
import { $, $$ } from './core.js';

const stack = [];
const hooks = { open() {}, close() {} };
let lastFocus = null, closing = 0;
export const onLayers = h => Object.assign(hooks, h);
export const isOpen = sel => sel ? stack.some(l => '#' + l.el.id === sel) : stack.length > 0;
export const top = () => stack.at(-1);
/** Liegt unter dem obersten Fenster noch ein Inhalt im selben Fenster? */
export const canGoBack = () => stack.length > 1 && stack.at(-2).el === stack.at(-1).el;

function paint() {
  const seen = new Set();
  for (let i = stack.length - 1; i >= 0; i--) {
    const { el } = stack[i];
    if (seen.has(el)) continue;
    seen.add(el);
    el.style.zIndex = 50 + i;
    el.inert = i !== stack.length - 1;
  }
  for (const el of $$('.modal')) el.classList.toggle('open', seen.has(el));
  for (const el of $$('#top,main,#tabbar')) el.inert = stack.length > 0;
  document.documentElement.classList.toggle('lock', stack.length > 0);
}
const panel = el => $('.panel', el);
/** draw() zeichnet den Inhalt neu und wird auch beim Zurückgehen aufgerufen. */
export function openLayer(sel, draw) {
  const el = $(sel), prev = top();
  if (!prev) lastFocus = document.activeElement;
  else prev.y = panel(prev.el)?.scrollTop || 0;
  stack.push({ el, draw, y: 0 });
  history.pushState({ d: stack.length }, '');
  paint();
  hooks.open();
  const p = panel(el);
  if (p) { p.style.transform = ''; p.scrollTop = 0; p.focus({ preventScroll: true }); }
  return draw?.();
}
async function unwind(depth) {
  closing = 0;
  if (stack.length <= depth) return;
  const gone = new Set();
  while (stack.length > depth) gone.add(stack.pop().el);
  paint();
  for (const el of gone) {
    const below = stack.findLast ? stack.findLast(l => l.el === el) : [...stack].reverse().find(l => l.el === el);
    if (!below) { hooks.close(el); continue; }
    await below.draw?.();
    const p = panel(el);
    if (p && top() === below) p.scrollTop = below.y;
  }
  if (!stack.length) { lastFocus?.focus?.({ preventScroll: true }); hooks.close(null); }
}
addEventListener('popstate', e => unwind(e.state?.d || 0));
function leave(n) {
  if (!n || Date.now() - closing < 500) return;
  closing = Date.now();
  history.go(-n);
}
export const goBack = () => leave(stack.length ? 1 : 0);
/** Schließt das oberste Fenster samt allem, was darin nacheinander geöffnet wurde. */
export function closeTop() {
  let n = 0;
  while (n < stack.length && stack.at(-1 - n).el === stack.at(-1).el) n++;
  leave(n);
}
export const closeAll = () => leave(stack.length);

/* Nach unten wischen schließt das Fenster */
for (const p of $$('.panel')) {
  let y0 = null, dy = 0, t0 = 0;
  p.addEventListener('touchstart', e => {
    const own = e.target.closest('.rail,.chips,input,select,.provs,.deck');
    y0 = p.scrollTop <= 0 && !own && e.touches.length === 1 ? e.touches[0].clientY : null;
    dy = 0; t0 = Date.now();
  }, { passive: true });
  p.addEventListener('touchmove', e => {
    if (y0 == null) return;
    dy = e.touches[0].clientY - y0;
    if (dy <= 0 || p.scrollTop > 0) { if (dy < -6) y0 = null; p.style.transform = ''; return; }
    if (e.cancelable) e.preventDefault();
    p.style.transition = 'none';
    p.style.transform = `translateY(${dy}px)`;
  }, { passive: false });
  const end = () => {
    if (y0 == null || dy <= 0) { y0 = null; return; }
    y0 = null;
    p.style.transition = 'transform .25s cubic-bezier(.2,.8,.3,1)';
    const quick = dy / (Date.now() - t0) > .6 && dy > 40;
    if (dy > 140 || quick) { p.style.transform = 'translateY(100%)'; setTimeout(closeTop, 160); }
    else p.style.transform = '';
  };
  p.addEventListener('touchend', end);
  p.addEventListener('touchcancel', end);
}
