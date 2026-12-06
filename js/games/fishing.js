// 節點0：武陵溪划舟捕魚（三軌道、自動捕魚；約20秒，無倒數／扣分／門檻）
import { CFG } from '../config.js';
import { h, clamp, rand, pick, Scope } from '../util.js';
import { loadImg } from '../assets.js';
import { audio } from '../audio.js';
import { stage } from '../stage.js';

const F = 'assets/minigames/fishing/';
const FILES = { river: 'backgrounds/river_loop.png', boat: 'characters/fisherman_boat.png', fish1: 'objects/fish_01.png', fish2: 'objects/fish_02.png', fish3: 'objects/fish_03.png', net: 'objects/fishing_net.png', p1: 'objects/petal_01.png', p2: 'objects/petal_02.png', p3: 'objects/petal_03.png', r1: 'effects/ripple_01.png', r2: 'effects/ripple_02.png', s1: 'effects/splash_01.png', s2: 'effects/splash_02.png' };

export async function play(ctx) {
  const P = CFG.fishing;
  const img = {}; await Promise.all(Object.entries(FILES).map(async ([k, f]) => (img[k] = await loadImg(F + f))));
  if (ctx.scope.dead) return;
  const root = stage.mountGame({ tall: true });
  const scope = ctx.scope;
  return stage.wait((resolve) => {
    const wrap = h('div', { class: 'gl' }); const cv = h('canvas'); wrap.append(cv); root.append(wrap);
    const g = cv.getContext('2d');
    const hud = h('div', { class: 'fish-hud', 'aria-live': 'polite' }, '捕魚 × 0'); root.append(hud);
    let W = 960, H = 540, k = 1;
    const resize = () => {
      const r = cv.getBoundingClientRect(); const dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = Math.max(2, Math.round(r.width * dpr)); cv.height = Math.max(2, Math.round(r.height * dpr));
      W = 960; H = W * r.height / Math.max(1, r.width); k = cv.width / W;
    };
    resize(); scope.on(window, 'resize', resize);
    // ---- 狀態 ----
    const S = { mode: 'ready', t: 0, off: 0, lane: 1, x: 0, count: 0, fish: [], fx: [], petals: [], spawn: 0.4, lastLane: -1, repeat: 0, wake: 0, endT: 0 };
    const lanesX = () => P.laneRatios.map((r) => r * W);
    S.x = lanesX()[1];
    const boatW = () => W * P.boatWidthRatio, boatH = () => boatW() * (img.boat ? img.boat.height / img.boat.width : 1.35);
    const boatY = () => H - boatH() / 2 - 14;
    // ---- 輸入 ----
    const move = (d) => { const n = clamp(S.lane + d, 0, 2); if (n !== S.lane) { S.lane = n; audio.sfx('place'); } };
    const keys = (e) => { if (S.mode === 'ready' || stage.inputBlocked()) return; if (['ArrowLeft', 'a', 'A'].includes(e.key)) { e.preventDefault(); move(-1); } if (['ArrowRight', 'd', 'D'].includes(e.key)) { e.preventDefault(); move(1); } };
    scope.on(document, 'keydown', keys);
    scope.on(cv, 'pointerdown', (e) => { if (S.mode !== 'play') return; const r = cv.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width * W; const lx = lanesX(); let b = 0; lx.forEach((v, i) => { if (Math.abs(v - x) < Math.abs(lx[b] - x)) b = i; }); if (b !== S.lane) { S.lane = b; audio.sfx('place'); } });
    const bl = h('button', { class: 'ctl-btn', type: 'button', 'aria-label': '向左切換軌道' }, '◀ 左');
    const br = h('button', { class: 'ctl-btn', type: 'button', 'aria-label': '向右切換軌道' }, '右 ▶');
    bl.addEventListener('pointerdown', (e) => { e.preventDefault(); move(-1); }); br.addEventListener('pointerdown', (e) => { e.preventDefault(); move(1); });
    stage.el.controls.append(bl, br);
    // ---- 開始卡 ----
    const card = h('div', { class: 'overlay-card' }, h('div', { class: 'card' },
      h('h3', {}, '武陵溪・划舟捕魚'),
      h('p', {}, '用「左右方向鍵」（手機請按下方「左／右」，或直接點水面）切換三條水道。'),
      h('p', {}, '小船碰到魚群，就會自動撒網捕魚。沒有倒數、不扣分，悠閒地划就好。'),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => { audio.sfx('confirm'); card.remove(); S.mode = 'play'; } }, '開始划舟'))));
    root.append(card); card.querySelector('button').focus();
    // ---- 工具 ----
    const spawnFish = (lane) => {
      const kind = pick(['fish1', 'fish2', 'fish3']);
      S.fish.push({ lane, x: lanesX()[lane] + rand(-6, 6), y: -80, vy: P.riverSpeed + P.fishSpeedExtra + rand(-10, 15), img: kind, caught: false, ph: rand(0, 6), ct: 0 });
    };
    const addFx = (type, x, y, dur, extra = {}) => S.fx.push({ type, x, y, t: 0, dur, ...extra });
    const spawnPetal = () => S.petals.push({ x: rand(0.18, 0.84) * W, y: -30, vy: rand(30, 60), vx: rand(-15, 15), r: rand(0, 6), vr: rand(-1.2, 1.2), img: pick(['p1', 'p2', 'p3']), s: rand(0.1, 0.17), ph: rand(0, 6) });
    // ---- 更新 ----
    const update = (dt) => {
      if (S.mode === 'ready') { S.off += P.riverSpeed * 0.4 * dt; return; }
      S.off += P.riverSpeed * dt;
      const lx = lanesX(); S.x += (lx[S.lane] - S.x) * Math.min(1, dt * P.boatMoveRate);
      S.wake -= dt; if (S.wake <= 0) { S.wake = 0.55; addFx('ripple', S.x, boatY() + boatH() * 0.42, 1.1, { img: pick(['r1', 'r2']), s: 0.6, alpha: 0.5 }); }
      if (S.mode === 'play') {
        S.t += dt;
        if (S.t >= P.durationSec) { S.mode = 'end'; S.endT = 0; }
        S.spawn -= dt;
        if (S.spawn <= 0) {
          const fading = S.t > P.reduceFishFromSec; const cut = S.t > P.durationSec - 2.5;
          if (!cut) {
            let lane = Math.floor(Math.random() * 3); if (lane === S.lastLane && ++S.repeat >= 2) { lane = (lane + 1 + Math.floor(Math.random() * 2)) % 3; S.repeat = 0; }
            if (lane !== S.lastLane) S.repeat = 0; S.lastLane = lane; spawnFish(lane);
            if (!fading && Math.random() < 0.3) spawnFish((lane + 1 + Math.floor(Math.random() * 2)) % 3);
          }
          S.spawn = P.spawnEverySec * (fading ? 2.4 : 1) * rand(0.8, 1.2);
        }
        if (S.t > P.petalsFromSec && Math.random() < dt * (1.5 + (S.t - P.petalsFromSec) * 0.6)) spawnPetal();
      } else { S.endT += dt; if (Math.random() < dt * 4) spawnPetal(); }
      const by = boatY();
      S.fish.forEach((f) => {
        f.y += f.vy * dt; f.ph += dt * 3;
        if (f.caught) { f.ct += dt; f.x += (S.x - f.x) * Math.min(1, dt * 6); f.y += (by - f.y) * Math.min(1, dt * 3); return; }
        if (Math.abs(f.x - S.x) < P.catchHalfWidth && f.y > by - P.catchTop && f.y < by + P.catchBottom) {
          f.caught = true; S.count++; hud.textContent = `捕魚 × ${S.count}`;
          addFx('net', S.x, by - boatH() * 0.45, 0.7); addFx('splash', f.x, f.y, 0.6, { img: pick(['s1', 's2']), s: 0.9 }); addFx('ripple', f.x, f.y, 0.9, { img: 'r1', s: 1.1, alpha: 0.7 });
          audio.sfx('catch');
        }
      });
      S.fish = S.fish.filter((f) => f.y < H + 100 && f.ct < 0.35);
      S.petals.forEach((p) => { p.y += p.vy * dt + P.riverSpeed * dt * 0.3; p.x += p.vx * dt + Math.sin(p.ph += dt) * 10 * dt; p.r += p.vr * dt; });
      S.petals = S.petals.filter((p) => p.y < H + 40);
      S.fx.forEach((e) => (e.t += dt)); S.fx = S.fx.filter((e) => e.t < e.dur);
      if (S.mode === 'end' && !S.done && S.endT > P.endHoldMs / 1000) { S.done = true; finish(); }
    };
    const finish = () => {
      audio.sfx('success');
      const c = h('div', { class: 'overlay-card' }, h('div', { class: 'card' },
        h('h3', {}, '今日捕魚'), h('p', {}, `你一共捕到了 ${S.count} 組魚。`), h('p', {}, '溪水潺潺，不知不覺，竟已划了這麼遠……'),
        h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => { audio.sfx('confirm'); stage.clearGame(); resolve({ fish: S.count }); } }, '繼續前行'))));
      root.append(c); c.querySelector('button').focus();
    };
    // ---- 繪製 ----
    const draw = () => {
      g.setTransform(k, 0, 0, k, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.clearRect(0, 0, W, H);
      if (img.river) { const th = W * img.river.height / img.river.width; const o = S.off % th; for (let y = o - th; y < H; y += th) g.drawImage(img.river, 0, Math.round(y), W, Math.ceil(th) + 1); } else { g.fillStyle = '#5aa5a3'; g.fillRect(0, 0, W, H); }
      S.fx.filter((e) => e.type === 'ripple').forEach((e) => { const im = img[e.img]; if (!im) return; const p = e.t / e.dur, w = im.width * e.s * (0.7 + p * 0.8); g.globalAlpha = (e.alpha || 0.8) * (1 - p); g.drawImage(im, e.x - w / 2, e.y - w * im.height / im.width / 2, w, w * im.height / im.width); });
      g.globalAlpha = 1;
      const long = P.fishLongSide;
      S.fish.forEach((f) => {
        const im = img[f.img]; if (!im) return; const sc = long / im.width * (f.caught ? Math.max(0, 1 - f.ct / 0.35) : 1);
        g.save(); g.translate(f.x + Math.sin(f.ph) * 3, f.y); g.rotate(-Math.PI / 2 + Math.sin(f.ph * 1.2) * 0.06); g.globalAlpha = f.caught ? Math.max(0, 1 - f.ct / 0.35) : 1; g.drawImage(im, -im.width * sc / 2, -im.height * sc / 2, im.width * sc, im.height * sc); g.restore();
      });
      g.globalAlpha = 1;
      if (img.boat) { const bw = boatW(), bh = boatH(), bob = Math.sin(S.off * 0.05) * 1.5, tilt = (lanesX()[S.lane] - S.x) / W * 0.5; g.save(); g.translate(S.x, boatY() + bob); g.rotate(tilt); g.drawImage(img.boat, -bw / 2, -bh / 2, bw, bh); g.restore(); }
      S.fx.filter((e) => e.type !== 'ripple').forEach((e) => {
        const p = e.t / e.dur;
        if (e.type === 'net' && img.net) { const w = W * 0.2 * (0.4 + p * 0.9); g.globalAlpha = 1 - p * p; g.drawImage(img.net, e.x - w / 2, e.y - w / 2, w, w * img.net.height / img.net.width); g.globalAlpha = 1; }
        if (e.type === 'splash') { const im = img[e.img]; if (im) { const w = im.width * 0.55 * (0.7 + p * 0.6); g.globalAlpha = 1 - p; g.drawImage(im, e.x - w / 2, e.y - w * im.height / im.width * 0.8, w, w * im.height / im.width); g.globalAlpha = 1; } }
      });
      S.petals.forEach((p) => { const im = img[p.img]; if (!im) return; const w = im.width * p.s, hh = im.height * p.s; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = 0.95; g.drawImage(im, -w / 2, -hh / 2, w, hh); g.restore(); });
    };
    scope.raf((dt) => { update(dt); draw(); });
  });
}
