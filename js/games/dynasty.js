// 節點4：朝代時間軸拼圖（拖曳／點選／移除／重排；秦→漢→魏→晉）
import { CFG } from '../config.js';
import { h, shuffle, esc } from '../util.js';
import { A, loadImg } from '../assets.js';
import { audio } from '../audio.js';
import { stage } from '../stage.js';
import { DYN, BG } from '../data.js';

export const dynTest = {};
export async function play(ctx) {
  const scope = ctx.scope; const P = CFG.dynasty; const ids = ['qin', 'han', 'wei', 'jin'];
  await Promise.all(ids.map((i) => loadImg(DYN.img[i]))); await loadImg(BG.dynasty);
  if (ctx.scope.dead) return;
  const root = stage.mountGame({ tall: true });
  return stage.wait((resolve) => {
    const field = h('div', { class: 'dyn' }); root.append(field);
    field.append(h('div', { class: 'dyn-bgfill', style: { backgroundImage: `url("${A(BG.dynasty)}")` } }));
    // 初始位置：打亂且不等於正解
    let order; do { order = shuffle(ids); } while (order.join() === P.correct.join());
    const loc = {}; order.forEach((id, i) => (loc[id] = { t: 'pool', i }));
    const num = ['一', '二', '三', '四'];
    const slots = [], phs = [], cards = {};
    const lay = () => {
      const tall = stage.isTall();
      if (tall) { const w = 44, gx = [4, 52]; return { w, slot: (i) => ({ l: gx[i % 2], t: 12 + Math.floor(i / 2) * 17 }), pool: (i) => ({ l: gx[i % 2], t: 55 + Math.floor(i / 2) * 17 }) }; }
      const w = 22.5; return { w, slot: (i) => ({ l: 2.6 + i * 23.8, t: 30 }), pool: (i) => ({ l: 2.6 + i * 23.8, t: 64 }) };
    };
    for (let i = 0; i < 4; i++) {
      const s = h('button', { class: 'dyn-slot', type: 'button', 'aria-label': `第${num[i]}格（時間順序第${i + 1}）` }, num[i]); s.addEventListener('click', () => slotClick(i)); field.append(s); slots.push(s);
      const p = h('button', { class: 'dyn-slot pool-ph', type: 'button', 'aria-label': '放回卷軸區', style: { opacity: 0.35, borderStyle: 'dotted' } }, ''); p.addEventListener('click', () => poolClick(i)); field.append(p); phs.push(p);
    }
    const axis = h('div', { class: 'dyn-axis' }, '時間：先　→　後'); field.append(axis);
    ids.forEach((id) => {
      const b = h('button', { class: 'dyn-card', type: 'button', 'aria-label': `朝代卷軸：${DYN.names[id]}` }, h('img', { src: A(DYN.img[id]), alt: DYN.names[id] }));
      const x = h('button', { class: 'dyn-x', type: 'button', 'aria-label': `移除${DYN.names[id]}`, style: { display: 'none' } }, '×'); x.addEventListener('click', (e) => { e.stopPropagation(); toPool(id); audio.sfx('place'); });
      x.addEventListener('pointerdown', (e) => e.stopPropagation()); b.append(x); b._x = x; cards[id] = b; field.append(b); bindDrag(b, id);
    });
    let sel = null, locked = false, active = 0, hinted = false, wrongN = 0;
    const toPool = (id) => { const used = new Set(Object.values(loc).filter((l) => l.t === 'pool').map((l) => l.i)); let i = 0; while (used.has(i)) i++; loc[id] = { t: 'pool', i }; sel = null; clearBad(); render(); };
    const slotOcc = (i) => ids.find((id) => loc[id].t === 'slot' && loc[id].i === i);
    const poolOcc = (i) => ids.find((id) => loc[id].t === 'pool' && loc[id].i === i);
    const put = (id, t, i) => { // 放置；若目標有人則交換
      if (locked) return; const from = { ...loc[id] }; const other = t === 'slot' ? slotOcc(i) : poolOcc(i);
      if (other && other !== id) loc[other] = from; loc[id] = { t, i }; sel = null; clearBad(); audio.sfx('place'); render();
    };
    function slotClick(i) { if (locked) return; if (sel) put(sel, 'slot', i); else { const o = slotOcc(i); if (o) { sel = o; audio.sfx('tap'); render(); } } }
    function poolClick(i) { if (locked) return; if (sel) { if (loc[sel].t === 'pool' && loc[sel].i === i) return; put(sel, 'pool', i); } else { const o = poolOcc(i); if (o) { sel = o; render(); } } }
    function cardClick(id) {
      if (locked) return; audio.sfx('tap');
      if (!sel) { sel = id; render(); return; } if (sel === id) { sel = null; render(); return; }
      const a = { ...loc[sel] }, b = { ...loc[id] }; loc[sel] = b; loc[id] = a; sel = null; audio.sfx('place'); clearBad(); render();
    }
    function clearBad() { ids.forEach((i) => cards[i].classList.remove('bad')); }
    function render() {
      const L = lay(); const css = (n, p, w) => { n.style.left = p.l + '%'; n.style.top = p.t + '%'; n.style.width = w + '%'; n.style.aspectRatio = '1983/793'; };
      slots.forEach((s, i) => { css(s, L.slot(i), L.w); s.classList.toggle('target', !!sel && !slotOcc(i)); s.style.color = slotOcc(i) ? 'transparent' : ''; });
      phs.forEach((p, i) => { css(p, L.pool(i), L.w); p.style.display = poolOcc(i) ? 'none' : ''; });
      ids.forEach((id) => { const l = loc[id]; const p = l.t === 'slot' ? L.slot(l.i) : L.pool(l.i); const c = cards[id]; if (!c.classList.contains('drag')) css(c, p, L.w); c.classList.toggle('sel', sel === id); c._x.style.display = l.t === 'slot' && !locked ? '' : 'none'; });
      const ax = stage.isTall() ? { l: 4, t: 47.5, w: 92 } : { l: 2.6, t: 52, w: 94.8 }; axis.style.left = ax.l + '%'; axis.style.top = ax.t + '%'; axis.style.width = ax.w + '%'; axis.style.display = stage.isTall() ? '' : '';
      ok.disabled = !slots.every((_, i) => slotOcc(i)) || locked;
    }
    // ---- 拖曳 ----
    function bindDrag(b, id) {
      let st = null;
      b.addEventListener('pointerdown', (e) => { if (locked || e.target === b._x) return; b.setPointerCapture(e.pointerId); const r = field.getBoundingClientRect(), br = b.getBoundingClientRect(); st = { x: e.clientX, y: e.clientY, ox: e.clientX - br.left, oy: e.clientY - br.top, drag: false, r }; });
      b.addEventListener('pointermove', (e) => {
        if (!st) return; if (!st.drag && Math.hypot(e.clientX - st.x, e.clientY - st.y) > 8) { st.drag = true; b.classList.add('drag'); sel = null; audio.sfx('scroll'); }
        if (st.drag) { const r = field.getBoundingClientRect(); b.style.left = ((e.clientX - st.ox - r.left) / r.width * 100) + '%'; b.style.top = ((e.clientY - st.oy - r.top) / r.height * 100) + '%'; slots.forEach((s, i) => { const sr = s.getBoundingClientRect(); s.classList.toggle('over', e.clientX > sr.left && e.clientX < sr.right && e.clientY > sr.top && e.clientY < sr.bottom); }); }
      });
      const end = (e) => {
        if (!st) return; const s0 = st; st = null; slots.forEach((s) => s.classList.remove('over'));
        if (!s0.drag) { if (e.type === 'pointerup') cardClick(id); return; }
        b.classList.remove('drag');
        let dropped = false;
        slots.forEach((s, i) => { const sr = s.getBoundingClientRect(); if (!dropped && e.clientX > sr.left && e.clientX < sr.right && e.clientY > sr.top && e.clientY < sr.bottom) { dropped = true; put(id, 'slot', i); } });
        if (!dropped) phs.forEach((p, i) => { const pr = cards[id].getBoundingClientRect(); });
        if (!dropped) { const r = field.getBoundingClientRect(); const yy = (e.clientY - r.top) / r.height; const L = lay(); const poolTop = L.pool(0).t / 100; if (loc[id].t === 'slot' && yy > poolTop - 0.05) toPool(id); else render(); }
      };
      b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
      b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cardClick(id); } });
    }
    // ---- HUD、確認 ----
    const hintEl = h('div', { class: 'dyn-hint' }); const tip = h('div', { class: 'dyn-tip', style: { display: 'none' } }, '提示：留意原文中的朝代順序');
    const fb = h('div', { class: 'hint-note', style: { display: 'none' } });
    const renderHint = () => {
      let s = esc('「' + DYN.hint + '」');
      if (hinted) ['秦', '漢', '魏', '晉'].forEach((c) => { s = s.split(c).join(`<mark>${c}</mark>`); });
      hintEl.innerHTML = s; tip.style.display = hinted ? '' : 'none';
    };
    renderHint(); stage.hud(h('div', { class: 'panel' }, hintEl, tip, fb));
    const ok = h('button', { class: 'btn primary', type: 'button', disabled: true }, '確認順序');
    const reset = h('button', { class: 'btn', type: 'button' }, '全部收回');
    reset.addEventListener('click', () => { if (locked) return; ids.forEach((id, n) => (loc[id] = { t: 'pool', i: n })); sel = null; clearBad(); audio.sfx('page'); render(); });
    stage.el.controls.append(reset, ok);
    ok.addEventListener('click', () => {
      if (locked) return; const got = slots.map((_, i) => slotOcc(i));
      if (got.join() === P.correct.join()) {
        locked = true; audio.sfx('ok'); setTimeout(() => audio.sfx('success'), 250); ids.forEach((id) => cards[id].classList.add('sel')); render();
        fb.style.display = ''; fb.style.background = '#e2f1e0'; fb.style.borderColor = '#6aa56d'; fb.textContent = '正確！秦 → 漢 → 魏 → 晉。村民們這才明白，外頭已經過了好幾百年。（課文所提朝代的簡化排序）';
        scope.timeout(() => { stage.clearGame(); resolve({ done: true }); }, 2400); return;
      }
      wrongN++; audio.sfx('wrong'); got.forEach((id, i) => { if (id !== P.correct[i]) cards[id].classList.add('bad'); });
      fb.style.display = ''; fb.style.background = ''; fb.style.borderColor = ''; fb.textContent = wrongN >= 2 ? '再想想：「避秦時亂」→「不知有漢」→「無論魏晉」，朝代是依這個先後被提到的。調整後再按一次確認！' : '順序還不太對，再看看上方課文，調整看看吧！（不扣分，可以一直試）';
    });
    // ---- 約20秒突出朝代字詞（累計有效停留；暫停/失焦不計）----
    scope.raf((dt) => { if (locked || hinted) return; active += dt; if (active >= P.highlightAfterSec) { hinted = true; renderHint(); } });
    scope.on(window, 'resize', render); render();
    dynTest.state = () => ({ loc: JSON.parse(JSON.stringify(loc)), active, hinted, locked });
  });
}
