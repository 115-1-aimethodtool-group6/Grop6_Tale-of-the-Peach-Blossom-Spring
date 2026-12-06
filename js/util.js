export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2).toLowerCase(), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const ABORT = Symbol('abort');
/** 場景範疇：集中管理 RAF / timer / 事件監聽，切換場景時一次清除。 */
export class Scope {
  constructor(getPaused) { this.items = []; this.dead = false; this.getPaused = getPaused || (() => false); this.cbs = []; }
  raf(fn) { // fn(dt秒)；暫停或失焦時 dt=0 且不累計時間
    let last = performance.now(), id = 0;
    const loop = (t) => {
      if (this.dead) return;
      let dt = (t - last) / 1000; last = t;
      if (this.getPaused() || document.hidden) dt = 0;
      dt = Math.min(dt, 0.05);
      fn(dt);
      if (!this.dead) id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    const stop = () => cancelAnimationFrame(id);
    this.items.push(stop); return stop;
  }
  timeout(fn, ms) { const id = setTimeout(() => { if (!this.dead) fn(); }, ms); this.items.push(() => clearTimeout(id)); return id; }
  interval(fn, ms) { const id = setInterval(() => { if (!this.dead) fn(); }, ms); this.items.push(() => clearInterval(id)); return id; }
  on(target, ev, fn, opt) { target.addEventListener(ev, fn, opt); this.items.push(() => target.removeEventListener(ev, fn, opt)); }
  onDispose(fn) { this.cbs.push(fn); }
  dispose() { if (this.dead) return; this.dead = true; this.items.forEach((f) => { try { f(); } catch {} }); this.cbs.forEach((f) => { try { f(); } catch {} }); this.items = []; }
}
