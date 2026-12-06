// 節點3：桃源景物尋寶圖（不限時、不扣分；四組依序；可提示、可縮放平移）
import { CFG } from '../config.js';
import { h, clamp, esc } from '../util.js';
import { A } from '../assets.js';
import { audio } from '../audio.js';
import { stage } from '../stage.js';
import { HUNT, HUNT_SIZE, HUNT_TEXT, BG } from '../data.js';

const [IW0, IH0] = HUNT_SIZE;
const inPoly = (x, y, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const centroid = (poly) => { const n = poly.length; return [poly.reduce((a, p) => a + p[0], 0) / n, poly.reduce((a, p) => a + p[1], 0) / n]; };
export const huntTest = {};

export async function play(ctx) {
  const scope = ctx.scope; const vars = ctx.vars;
  if (ctx.scope.dead) return;
  const root = stage.mountGame({ tall: true });
  return stage.wait((resolve) => {
    const view = h('div', { class: 'hunt-view' }); const inner = h('div', { class: 'hunt-inner' });
    const im = h('img', { src: A(BG.node3), alt: '桃花源田園全景：有良田、美池、阡陌、耕作村民與樹下的老人孩童', draggable: 'false' });
    const NS = 'http://www.w3.org/2000/svg'; const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${IW0} ${IH0}`);
    const badges = h('div', { style: { position: 'absolute', inset: 0, pointerEvents: 'none' } });
    inner.append(im, svg, badges); view.append(inner); root.append(view);
    const found = new Set(vars.hunt || []); let cur = HUNT.findIndex((t) => !found.has(t.id)); if (cur < 0) cur = 0;
    let locked = false, wrong = 0, hintLv = 0, hintTimer = null;
    // ---- 縮放平移 ----
    const V = { s: 1, tx: 0, ty: 0, iw: 0, ih: 0, cw: 0, ch: 0 };
    const clampPan = () => { const w = V.iw * V.s, hh = V.ih * V.s; V.tx = w <= V.cw ? (V.cw - w) / 2 : clamp(V.tx, V.cw - w, 0); V.ty = hh <= V.ch ? (V.ch - hh) / 2 : clamp(V.ty, V.ch - hh, 0); };
    const apply = () => { clampPan(); inner.style.transform = `translate(${V.tx}px,${V.ty}px) scale(${V.s})`; };
    const fit = () => { const r = view.getBoundingClientRect(); V.cw = r.width; V.ch = r.height; V.iw = Math.min(r.width, r.height * IW0 / IH0); V.ih = V.iw * IH0 / IW0; inner.style.width = V.iw + 'px'; inner.style.height = V.ih + 'px'; apply(); };
    fit(); scope.on(window, 'resize', fit);
    const zoomAt = (ns, cx, cy) => { ns = clamp(ns, 1, 3.5); const px = (cx - V.tx) / V.s, py = (cy - V.ty) / V.s; V.s = ns; V.tx = cx - px * ns; V.ty = cy - py * ns; apply(); };
    const zoomBtn = (f) => zoomAt(V.s * f, V.cw / 2, V.ch / 2);
    scope.on(view, 'wheel', (e) => { e.preventDefault(); const r = view.getBoundingClientRect(); zoomAt(V.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    // 指標：單指/滑鼠拖曳平移、雙指縮放、點擊判定
    const ptrs = new Map(); let down = null, pinch0 = null;
    view.addEventListener('pointerdown', (e) => { view.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptrs.size === 1) down = { x: e.clientX, y: e.clientY, tx: V.tx, ty: V.ty, moved: false, t: performance.now() }; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), s: V.s }; down && (down.moved = true); } });
    view.addEventListener('pointermove', (e) => {
      if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 2 && pinch0) { const [a, b] = [...ptrs.values()]; const r = view.getBoundingClientRect(); zoomAt(pinch0.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch0.d, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top); return; }
      if (down && ptrs.size === 1) { const dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.hypot(dx, dy) > 7) down.moved = true; if (down.moved && V.s > 1) { V.tx = down.tx + dx; V.ty = down.ty + dy; apply(); } }
    });
    const up = (e) => {
      const wasDown = down; ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = null;
      if (wasDown && !wasDown.moved && ptrs.size === 0 && e.type === 'pointerup') { down = null; click(e.clientX, e.clientY); } else if (ptrs.size === 0) down = null;
    };
    view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
    // ---- HUD ----
    const msg = h('div', { class: 'hint-note', style: { display: 'none' } });
    const target = h('b', {}), dots = h('span', { class: 'dots', 'aria-label': '進度' }); const prog = h('b', {});
    const textEl = h('div', { class: 'hunt-text' });
    const renderText = () => {
      const t = HUNT[cur]; let s = esc(HUNT_TEXT); const key = esc(t.key);
      // 只標示目前目標對應的詞句（課文提示）
      const parts = t.id === 'field' ? ['良田', '美池'] : t.id === 'folk' ? ['男女衣著'] : [t.key];
      parts.forEach((p) => { s = s.replace(p, `<u>${p}</u>`); });
      textEl.innerHTML = s;
    };
    const hud = h('div', { class: 'panel hunt-bar', style: { flexDirection: 'column', alignItems: 'stretch', gap: '.25em' } }, textEl,
      h('div', { class: 'hunt-bar' }, h('span', {}, '請找出：', target), h('span', { style: { marginLeft: 'auto' } }, '已找到 ', prog, ' ', dots)), msg);
    stage.hud(hud);
    for (let i = 0; i < 4; i++) dots.append(h('i'));
    const refresh = () => {
      const all = found.size >= 4; target.textContent = all ? '全部完成！' : HUNT[cur].label; prog.textContent = `${found.size}/4`;
      [...dots.children].forEach((d, i) => d.classList.toggle('on', i < found.size)); renderText();
      hintBtn.textContent = '給我提示' + (hintLv ? `（${hintLv}/3）` : ''); revealBtn.style.display = hintLv >= 3 ? '' : 'none';
    };
    const say = (t) => { msg.style.display = ''; msg.textContent = t; msg.classList.remove('toast-in'); void msg.offsetWidth; msg.classList.add('toast-in'); };
    // ---- 控制鈕 ----
    const mk = (label, fn, al) => { const b = h('button', { class: 'ctl-btn', type: 'button', 'aria-label': al || label, style: { minWidth: '52px' } }, label); b.addEventListener('click', () => { audio.sfx('tap'); fn(); }); return b; };
    const hintBtn = mk('給我提示', () => hint()); const revealBtn = mk('直接標示', () => { const t = HUNT[cur]; if (t && !locked) foundTarget(t, t.polys[0]); }); revealBtn.style.display = 'none';
    stage.el.controls.append(h('div', { class: 'ctl-group' }, mk('－', () => zoomBtn(1 / 1.4), '縮小'), mk('＋', () => zoomBtn(1.4), '放大'), mk('重設', () => { V.s = 1; apply(); }, '重設縮放')), h('div', { class: 'ctl-group' }, revealBtn, hintBtn));
    const clearHint = () => { svg.querySelectorAll('.hint2').forEach((n) => n.remove()); clearTimeout(hintTimer); };
    const hint = () => {
      if (locked || found.size >= 4) return; const t = HUNT[cur]; hintLv = Math.min(3, hintLv + 1);
      if (hintLv <= 2) say('提示：' + t.hints[hintLv - 1]);
      else { say('看看發光的虛線框，目標就在裡面喔！'); clearHint(); t.polys.forEach((p) => addPoly(p, 'hunt-poly hint2')); hintTimer = setTimeout(clearHint, 5000); }
      refresh();
    };
    const addPoly = (poly, cls) => { const p = document.createElementNS(NS, 'polygon'); p.setAttribute('points', poly.map((q) => q.join(',')).join(' ')); p.setAttribute('class', cls); svg.append(p); return p; };
    const addBadge = (poly) => { const [cx, cy] = centroid(poly); badges.append(h('div', { class: 'hunt-check', style: { left: cx / IW0 * 100 + '%', top: cy / IH0 * 100 + '%'} }, '✓')); };
    // 重建已找到
    found.forEach((id) => { const t = HUNT.find((x) => x.id === id); t.polys.forEach((p) => addPoly(p, 'hunt-poly found')); addBadge(t.polys[0]); });
    // ---- 判定 ----
    function click(cx, cy) {
      if (locked) return; const r = view.getBoundingClientRect();
      const x = ((cx - r.left - V.tx) / V.s) / V.iw * IW0, y = ((cy - r.top - V.ty) / V.s) / V.ih * IH0;
      if (x < 0 || y < 0 || x > IW0 || y > IH0) return;
      if (found.size >= 4) return;
      const hits = HUNT.map((t, i) => ({ t, i, p: t.polys.find((p) => inPoly(x, y, p)) })).filter((o) => o.p);
      const ok = hits.find((o) => o.i === cur);
      if (ok) return foundTarget(ok.t, ok.p);
      // 錯點：友善提示
      const rip = h('div', { class: 'hunt-ripple', style: { left: cx - r.left + 'px', top: cy - r.top + 'px' } }); view.append(rip); setTimeout(() => rip.remove(), 800);
      audio.sfx('tap');
      if (hits.length) { const o = hits[0]; if (found.has(o.t.id)) say('這一組你已經找到囉！繼續找下一組吧。'); else say(`這裡是「${o.t.label}」沒錯，不過課文還沒提示到它，先找「${HUNT[cur].label}」吧！`); }
      else { wrong++; say(wrong >= CFG.hunt.hintTextAfterWrong ? `再仔細看看～要找的是「${HUNT[cur].label}」。需要的話可以按「給我提示」。` : '沒有喔，再仔細看看畫面～'); }
    }
    function foundTarget(t, p) {
      locked = true; clearHint(); found.add(t.id); vars.hunt = [...found]; ctx.save(); audio.sfx('collect');
      t.polys.forEach((q) => addPoly(q, 'hunt-poly found')); addBadge(p); wrong = 0; hintLv = 0; msg.style.display = 'none';
      const last = found.size >= 4;
      const card = h('div', { class: 'overlay-card', style: { zIndex: 8 } }, h('div', { class: 'card' },
        h('h3', {}, '找到了！' + t.card.title), h('p', {}, t.card.body), h('p', { class: 'src' }, '課文：' + t.card.src),
        h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => {
          audio.sfx('confirm'); card.remove(); locked = false;
          if (last) { audio.sfx('success'); stage.clearGame(); resolve({ hunt: [...found] }); return; }
          cur = HUNT.findIndex((x) => !found.has(x.id)); refresh();
        } }, last ? '四組都找到了！繼續' : '繼續找下一組'))));
      root.append(card); card.querySelector('button').focus(); refresh();
    }
    huntTest.state = () => ({ cur, found: [...found], V });
    huntTest.polys = HUNT;
    refresh();
    say('依照上方課文的提示，在畫面中依序找出四組景物。可以用「＋」放大、拖曳畫面移動。');
  });
}
