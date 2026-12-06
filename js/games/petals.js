// 節點1：點擊發光花瓣，解鎖「落英／異／窮」詞義（穩定的點擊目標，不需追逐）
import { h, rand, pick } from '../util.js';
import { loadImg } from '../assets.js';
import { audio } from '../audio.js';
import { stage } from '../stage.js';
import { PETAL_WORDS } from '../data.js';

const F = 'assets/minigames/fishing/objects/';
export async function play(ctx) {
  const ims = await Promise.all(['petal_01', 'petal_02', 'petal_03'].map((n) => loadImg(F + n + '.png')));
  if (ctx.scope.dead) return;
  const root = stage.mountGame(); const scope = ctx.scope; const vars = ctx.vars;
  return stage.wait((resolve) => {
    // 飄落花瓣（僅裝飾）
    const cv = h('canvas', { style: { pointerEvents: 'none' } }); root.append(cv); const g = cv.getContext('2d');
    let petals = []; let W = 960, H = 540;
    const resize = () => { const r = cv.getBoundingClientRect(); cv.width = r.width; cv.height = r.height; W = r.width; H = r.height; }; resize(); scope.on(window, 'resize', resize);
    const mk = (y) => petals.push({ x: rand(0, W), y: y ?? -20, vy: rand(25, 55), vx: rand(-14, 4), r: rand(0, 6), vr: rand(-1, 1), im: pick(ims), s: rand(0.1, 0.2) * (W / 960), ph: rand(0, 6) });
    for (let i = 0; i < 16; i++) mk(rand(0, H));
    scope.raf((dt) => {
      if (Math.random() < dt * 3) mk();
      g.clearRect(0, 0, W, H);
      petals.forEach((p) => { p.y += p.vy * dt; p.ph += dt; p.x += (p.vx + Math.sin(p.ph) * 14) * dt; p.r += p.vr * dt; if (!p.im) return; const w = p.im.width * p.s, hh = p.im.height * p.s; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = 0.85; g.drawImage(p.im, -w / 2, -hh / 2, w, hh); g.restore(); });
      petals = petals.filter((p) => p.y < H + 30 && p.x > -40);
    });
    const found = new Set(vars.petals || []); const cardHost = h('div'); root.append(cardHost);
    const prog = h('span', {}, ''); const hud = h('div', { class: 'panel' }, '請輕點發光的花瓣，看看它們藏著什麼詞義　', h('b', {}, prog));
    stage.hud(hud);
    const upd = () => { prog.textContent = `${found.size}/3`; };
    const btns = {};
    const show = (w, first) => {
      const all = found.size >= 3;
      cardHost.innerHTML = '';
      cardHost.append(h('div', { class: 'word-card card' },
        h('div', { class: 'w' }, w.word), h('p', {}, w.mean), h('p', { class: 'src' }, `課文：${w.line}`),
        h('div', { class: 'row' }, all
          ? h('button', { class: 'btn primary', type: 'button', onclick: () => { audio.sfx('confirm'); stage.clearGame(); resolve({ petals: [...found] }); } }, '三個詞義都收齊了，繼續前行')
          : h('button', { class: 'btn small', type: 'button', onclick: () => { cardHost.innerHTML = ''; audio.sfx('tap'); } }, '知道了'))));
      if (all) cardHost.querySelector('button').focus();
    };
    PETAL_WORDS.forEach((w, i) => {
      const im = ims[i];
      const b = h('button', { class: 'petal-btn' + (found.has(w.id) ? ' done' : ''), type: 'button', 'aria-label': `花瓣：${found.has(w.id) ? w.word : '點擊看詞義'}`, style: { left: w.pos[0] + '%', top: w.pos[1] + '%', animationDelay: -i * 1.3 + 's' } }, h('img', { src: im ? im.src : '', alt: '' }));
      b.addEventListener('click', () => {
        const first = !found.has(w.id); found.add(w.id); b.classList.add('done'); b.setAttribute('aria-label', `花瓣：${w.word}`);
        audio.sfx(first ? 'petal' : 'tap'); upd();
        if (first) { vars.petals = [...found]; ctx.save(); }
        show(w, first);
        if (found.size >= 3 && first) setTimeout(() => audio.sfx('success'), 350);
      });
      btns[i + 1] = b; root.append(b);
    });
    upd(); if (found.size >= 3) show(PETAL_WORDS[2]);
    scope.on(document, 'keydown', (e) => { if (stage.inputBlocked()) return; if (['1', '2', '3'].includes(e.key) && btns[e.key]) btns[e.key].click(); });
    root.append(h('div', { class: 'sr-only' }, '也可按數字鍵 1、2、3 觸發三個花瓣。'));
  });
}
