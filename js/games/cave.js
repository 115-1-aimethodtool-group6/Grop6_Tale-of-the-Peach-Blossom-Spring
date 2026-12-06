// 節點2：側身穿洞（橫向像素跑酷；空白鍵跳、↓蹲；三顆愛心；約25秒）
import { CFG } from '../config.js';
import { h, rand, clamp } from '../util.js';
import { loadImg } from '../assets.js';
import { audio } from '../audio.js';
import { stage } from '../stage.js';

const D = 'assets/minigames/cave/';
const FILES = {
  idle: '01_character/idle.png', run1: '01_character/run_01.png', run2: '01_character/run_02.png', run3: '01_character/run_03.png', run4: '01_character/run_04.png',
  jump1: '01_character/jump_01.png', jump2: '01_character/jump_02.png', crouch1: '01_character/crouch_01.png', crouch2: '01_character/crouch_02.png', hit: '01_character/hit.png', defeat: '01_character/defeat.png',
  bg: '02_scene/cave_background.png', ceil: '02_scene/cave_ceiling.png', ground: '02_scene/cave_ground.png', exit: '02_scene/cave_exit.png',
  r1: '03_obstacles/ground_rock_01.png', r2: '03_obstacles/ground_rock_02.png', r3: '03_obstacles/ground_rock_03.png',
  s1: '03_obstacles/stalactite_01.png', s2: '03_obstacles/stalactite_02.png', s3: '03_obstacles/stalactite_03.png',
  heartF: '04_ui/heart_full.png', heartE: '04_ui/heart_empty.png',
};
// 障礙尺寸（邏輯像素）：岩石以高度為準；鐘乳石由天花板下垂到固定尖端高度
const ROCK_H = { r1: 50, r2: 66, r3: 80 };
const STAL_TIP = 312, STAL_TOP = 36;

export const caveTest = {}; // 供自動化測試讀取狀態

export async function play(ctx) {
  const C = CFG.cave; const scope = ctx.scope;
  const img = {}; await Promise.all(Object.entries(FILES).map(async ([k, f]) => (img[k] = await loadImg(D + f))));
  const ui = {}; await Promise.all([['hintJ', '04_ui/hint_jump_space.png'], ['hintC', '04_ui/hint_crouch_down.png'], ['start', '04_ui/button_start.png'], ['restart', '04_ui/button_restart.png'], ['banner', '04_ui/clear_banner.png']].map(async ([k, f]) => (ui[k] = D + f, await loadImg(D + f))));
  if (ctx.scope.dead) return;
  const root = stage.mountGame();
  return stage.wait((resolve) => {
    const wrap = h('div', { class: 'gl' }); const cv = h('canvas', { class: 'pix' }); wrap.append(cv); root.append(wrap);
    const g = cv.getContext('2d');
    const resize = () => { const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2); cv.width = Math.max(2, Math.round(r.width * dpr)); cv.height = Math.max(2, Math.round(r.height * dpr)); };
    resize(); scope.on(window, 'resize', resize);
    const S = { mode: 'ready', scroll: 0, t: 0, anim: 0, jy: 0, vy: 0, air: false, crouch: false, crouchT: 0, jumpT: 0, hearts: C.hearts, inv: 0, hurt: 0, obs: [], dist: 0, speed: C.speed, easy: false, fails: 0, shake: 0, keyDown: false, wantJump: false, runs: 0 };
    caveTest.S = S; caveTest.C = C;
    const SC = C.spriteScale, FOOT = C.groundY + 4;
    const g0 = (8 * C.jumpApex) / (C.jumpTimeSec ** 2), v0 = (4 * C.jumpApex) / C.jumpTimeSec;
    // ---- 關卡生成（時間間距恆定，保證可通過）----
    function build() {
      S.speed = C.speed * (S.easy ? C.easySpeedMul : 1); S.dist = S.speed * C.lengthSec; S.obs = [];
      const sp = S.speed; let x = sp * 2.4, last = '', run = 0, n = 0;
      while (x < S.dist - sp * 3.4) {
        let type = Math.random() < 0.5 ? 'r' : 's'; if (type === last) { if (++run >= 2) { type = type === 'r' ? 's' : 'r'; run = 0; } } else run = 0; last = type;
        if (S.easy && n % 4 === 3) { n++; x += sp * 1.6; continue; }
        const sz = 1 + Math.floor(Math.random() * 3), key = type + sz, im = img[key];
        const ow = type === 'r' ? ROCK_H[key] * (im ? im.width / im.height : 1.5) : (STAL_TIP - STAL_TOP) * (im ? im.width / im.height : 0.9) * (S.easy ? 0.85 : 1);
        S.obs.push({ d: x, type, key, w: ow, passed: false });
        x += ow + sp * rand(1.45, 1.85) * (S.easy ? 1.25 : 1); n++;
      }
    }
    // ---- 輸入 ----
    const doJump = () => { if (S.mode !== 'run' || stage.inputBlocked()) return; if (!S.air) { S.air = true; S.vy = v0; S.jumpT = 0; S.buf = 0; audio.sfx('jump'); } else S.buf = C.jumpBufferSec; };
    const keyHandler = (down) => (e) => {
      if (stage.inputBlocked()) { if (!down) S.keyDown = false; return; }
      if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code) || e.code === 'KeyW' || e.code === 'KeyS') { if (S.mode === 'run' || S.mode === 'ready') e.preventDefault(); }
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') { if (down && !e.repeat) { if (S.mode === 'run') doJump(); } }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') S.keyDown = down;
    };
    scope.on(document, 'keydown', keyHandler(true)); scope.on(document, 'keyup', keyHandler(false));
    const clearKeys = () => { S.keyDown = false; btnDown = false; cb.classList.remove('down'); };
    scope.on(window, 'blur', clearKeys); scope.on(document, 'visibilitychange', clearKeys);
    let btnDown = false;
    const jb = h('button', { class: 'ctl-btn', type: 'button', 'aria-label': '跳躍（空白鍵）' }, '▲ 跳');
    const cb = h('button', { class: 'ctl-btn', type: 'button', 'aria-label': '蹲下（向下鍵）' }, '▼ 蹲');
    jb.addEventListener('pointerdown', (e) => { e.preventDefault(); doJump(); jb.classList.add('down'); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => { jb.addEventListener(ev, () => jb.classList.remove('down')); cb.addEventListener(ev, () => { btnDown = false; cb.classList.remove('down'); }); });
    cb.addEventListener('pointerdown', (e) => { e.preventDefault(); btnDown = true; cb.classList.add('down'); });
    cb.addEventListener('contextmenu', (e) => e.preventDefault()); jb.addEventListener('contextmenu', (e) => e.preventDefault());
    stage.el.controls.append(cb, jb); // 左：蹲，右：跳
    // ---- 介面 ----
    const overlay = h('div'); root.append(overlay);
    const imgBtn = (key, label, fn) => { const b = h('button', { type: 'button', class: 'img-btn', 'aria-label': label, style: { background: 'none', border: 0, padding: 0, cursor: 'pointer', width: 'clamp(110px,22%,190px)' } }, h('img', { src: ui[key], class: 'pix', alt: label, style: { width: '100%', display: 'block' } })); b.addEventListener('click', () => { audio.sfx('confirm'); fn(); }); return b; };
    const easyChk = () => { const c = h('input', { type: 'checkbox' }); c.checked = S.easy; c.addEventListener('change', () => { S.easy = c.checked; }); return h('label', { class: 'chk', style: { justifyContent: 'center' } }, c, '簡易速度模式（較慢、障礙較少，不影響結局）'); };
    function showStart() {
      S.mode = 'ready'; overlay.innerHTML = '';
      const c = h('div', { class: 'overlay-card' }, h('div', { class: 'card', style: { maxWidth: '40em' } },
        h('h3', {}, '側身穿洞'), h('p', {}, '漁人會自動向前跑。碰到「地面岩石」要跳，碰到「上方鐘乳石」要蹲！三顆愛心用完，就從起點再試一次。'),
        h('div', { style: { display: 'flex', gap: '.6em', justifyContent: 'center', alignItems: 'center' } },
          h('img', { src: ui.hintJ, class: 'pix', alt: '空白鍵：跳躍', style: { width: '38%' } }), h('img', { src: ui.hintC, class: 'pix', alt: '向下鍵：蹲下', style: { width: '38%' } })),
        h('p', { style: { fontSize: '.88em', color: '#7a6553' } }, '手機：使用下方「跳」「蹲」按鈕（蹲要按住）。'),
        easyChk(), h('div', { class: 'row' }, imgBtn('start', '開始', startRun))));
      overlay.append(c); c.querySelector('button').focus();
    }
    function startRun() { overlay.innerHTML = ''; S.scroll = 0; S.t = 0; S.hearts = C.hearts; S.inv = 0; S.jy = 0; S.vy = 0; S.air = false; S.hurt = 0; S.crouch = false; S.mode = 'run'; S.runs++; build(); }
    function die() {
      S.mode = 'dead'; S.fails++; audio.sfx('defeat'); overlay.innerHTML = '';
      const c = h('div', { class: 'overlay-card' }, h('div', { class: 'card' }, h('h3', {}, '別氣餒，再試一次！'), h('p', {}, '洞裡又暗又窄，撞到很正常。從起點重新出發吧。'),
        S.fails >= C.failsForEasy ? easyChk() : null, h('div', { class: 'row' }, imgBtn('restart', '重試', startRun))));
      setTimeout(() => { if (S.mode === 'dead') { overlay.append(c); c.querySelector('button').focus(); } }, 900);
    }
    function win() {
      S.mode = 'win'; S.winT = 0; audio.sfx('success');
    }
    // ---- 更新 ----
    const hitRects = (o) => {
      const left = C.playerX + (o.d - S.scroll);
      if (o.type === 'r') { const im = img[o.key], hh = ROCK_H[o.key]; const top = FOOT - 6 - hh; return [{ x1: left + o.w * 0.16, x2: left + o.w * 0.84, y1: top + hh * 0.22, y2: FOOT }]; }
      const wd = o.w, cx = left + wd / 2; return [{ x1: cx - wd * 0.36, x2: cx + wd * 0.36, y1: STAL_TOP, y2: STAL_TOP + (STAL_TIP - STAL_TOP) * 0.42 }, { x1: cx - wd * 0.15, x2: cx + wd * 0.15, y1: STAL_TOP, y2: STAL_TIP - 6 }];
    };
    const playerRect = () => { const px = C.playerX + 100 * SC * 0 + 0; const cx = C.playerX + 36; const foot = FOOT - S.jy; const hgt = S.crouch ? 100 : 170; return { x1: cx - 26, x2: cx + 26, y1: foot - hgt, y2: foot - 6 }; };
    caveTest.hitRects = hitRects; caveTest.playerRect = playerRect;
    const update = (dt) => {
      S.anim += dt;
      if (S.mode === 'win') { S.winT += dt; S.scroll += S.speed * dt * Math.max(0.15, 1 - S.winT * 0.8); if (S.winT > 2.2 && !S.fin) { S.fin = true; finish(); } return; }
      if (S.mode !== 'run') { return; }
      S.t += dt; S.scroll += S.speed * dt;
      const wantCrouch = (S.keyDown || btnDown) && !S.air;
      if (wantCrouch && !S.crouch) { S.crouch = true; S.crouchT = 0; audio.sfx('crouch'); } else if (!wantCrouch) S.crouch = false;
      if (S.crouch) S.crouchT += dt;
      if (S.air) { S.jumpT += dt; S.vy -= g0 * dt; S.jy += S.vy * dt; if (S.jy <= 0) { S.jy = 0; S.air = false; S.vy = 0; audio.sfx('land'); if (S.buf > 0) { S.buf = 0; S.air = true; S.vy = v0; S.jumpT = 0; audio.sfx('jump'); } } if (S.buf > 0) S.buf -= dt; }
      if (S.inv > 0) S.inv -= dt; if (S.hurt > 0) S.hurt -= dt; if (S.shake > 0) S.shake -= dt;
      if (S.inv <= 0) {
        const p = playerRect();
        for (const o of S.obs) {
          const left = C.playerX + (o.d - S.scroll); if (left > C.playerX + 200 || left + o.w < C.playerX - 100) continue;
          if (hitRects(o).some((r) => p.x1 < r.x2 && p.x2 > r.x1 && p.y1 < r.y2 && p.y2 > r.y1)) { (caveTest.hits ||= []).push({ key: o.key, left: Math.round(left), jy: Math.round(S.jy), crouch: S.crouch, air: S.air, scroll: Math.round(S.scroll) }); S.hearts--; S.inv = C.invincibleMs / 1000; S.hurt = 0.4; S.shake = 0.25; audio.sfx('hit'); if (S.hearts <= 0) die(); break; }
        }
      }
      if (S.scroll >= S.dist) win();
    };
    function finish() {
      const bn = h('img', { src: ui.banner, class: 'pix', alt: '復行數十步，豁然開朗', style: { position: 'absolute', left: '50%', top: '30%', width: '62%', translate: '-50% 0', zIndex: 7, animation: 'dlgIn .6s both' } });
      overlay.append(bn);
      scope.timeout(async () => { await stage.curtain(1, CFG.whiteFadeMs, 'white'); stage.clearGame(); resolve({ done: true }); }, 1900);
    }
    // ---- 繪製 ----
    const mirTile = (im, h0, y, off, speedMul, dy = 0) => {
      const sc = h0 / im.height, tw = im.width * sc; const o = (off * speedMul) % (tw * 2);
      for (let i = -1; i < Math.ceil(960 / tw) + 2; i++) {
        const x = i * tw - o; const odd = ((i % 2) + 2) % 2 === 1; // 交替水平鏡像去除接縫
        g.save(); if (odd) { g.translate(x + tw, y); g.scale(-1, 1); } else g.translate(x, y); g.drawImage(im, 0, 0, tw + 1, h0); g.restore();
      }
    };
    const frame = () => {
      if (S.mode === 'dead') return 'defeat'; if (S.hurt > 0) return 'hit';
      if (S.mode === 'win') return ['run1', 'run2', 'run3', 'run4'][Math.floor(S.anim * 8) % 4];
      if (S.air) return S.jumpT < 0.12 ? 'jump1' : 'jump2';
      if (S.crouch) return S.crouchT < 0.1 ? 'crouch1' : 'crouch2';
      if (S.mode === 'ready') return 'idle';
      return ['run1', 'run2', 'run3', 'run4'][Math.floor(S.anim * 9) % 4];
    };
    const draw = () => {
      const k = cv.width / 960, Hh = cv.height / k; g.setTransform(k, 0, 0, k, 0, 0); g.imageSmoothingEnabled = false;
      const oy = (cv.height / k - 540) / 2; // 容許非 16:9 時置中
      g.fillStyle = '#0d0a14'; g.fillRect(0, 0, 960, Hh); g.save(); g.translate(0, oy);
      if (S.shake > 0) g.translate(rand(-3, 3), rand(-3, 3));
      const sc = S.scroll;
      if (img.bg) mirTile(img.bg, C.groundY, 0, sc, 0.35); else { g.fillStyle = '#1b1626'; g.fillRect(0, 0, 960, C.groundY); }
      if (img.exit) { const eh = C.groundY - 20, ew = img.exit.width * eh / img.exit.height; const ex = C.playerX + (S.dist - sc) + 230 - ew / 2; if (ex < 1000) g.drawImage(img.exit, ex, 18, ew, eh); }
      if (img.ground) mirTile(img.ground, 540 - C.groundY, C.groundY, sc, 1);
      S.obs.forEach((o) => {
        const left = C.playerX + (o.d - sc); if (left > 1000 || left + o.w < -50) return; const im = img[o.key]; if (!im) return;
        if (o.type === 'r') { const hh = ROCK_H[o.key]; g.drawImage(im, left, FOOT - 6 - hh, o.w, hh); } else g.drawImage(im, left, STAL_TOP, o.w, STAL_TIP - STAL_TOP);
      });
      if (img.ceil) mirTile(img.ceil, 56, 0, sc, 1);
      // 角色
      const fk = frame(), pim = img[fk];
      if (pim) { const w = pim.width * SC, hh = pim.height * SC; const px = C.playerX + 36 - w / 2; const py = FOOT - S.jy - 400 * SC; g.save(); if (S.inv > 0 && S.mode === 'run' && Math.floor(S.inv * 12) % 2 === 0) g.globalAlpha = 0.35; g.drawImage(pim, px, py, w, hh); g.restore(); }
      // 愛心與進度
      for (let i = 0; i < C.hearts; i++) { const im = i < S.hearts ? img.heartF : img.heartE; if (im) g.drawImage(im, 16 + i * 44, 64, 38, 33); }
      const pr = clamp(sc / S.dist, 0, 1); g.fillStyle = 'rgba(245,235,217,.35)'; g.fillRect(360, 74, 240, 6); g.fillStyle = '#f5ebd9'; g.fillRect(360, 74, 240 * pr, 6); g.fillStyle = '#fff'; g.fillRect(360 + 240 * pr - 4, 70, 8, 14);
      g.restore();
      // 漸亮
      if (S.mode === 'run' || S.mode === 'win') { const lead = S.speed * 3.6; const a = clamp((sc - (S.dist - lead)) / lead, 0, 1); if (a > 0) { g.fillStyle = `rgba(255,252,240,${a * 0.92})`; g.fillRect(0, 0, 960, Hh); } }
    };
    caveTest.start = () => startRun();
    showStart();
    scope.raf((dt) => { update(dt); draw(); });
  });
}
