// 舞台：背景、立繪、對話、選項、布幕與標題。所有互動 Promise 可由 abortAll() 取消。
import { CFG } from './config.js';
import { $, h, sleep, ABORT, clamp } from './util.js';
import { BG, CH } from './data.js';
import { A, loadImg } from './assets.js';
import { audio } from './audio.js';
import { getSettings } from './storage.js';

const el = {};
const reduce = () => getSettings().reduceMotion;
const ms = (v) => (reduce() ? Math.min(v, 120) : v);

export const stage = {
  paused: 0, blocked: 0, // blocked：有螢幕層/對話框開啟時，不接受舞台輸入
  pending: new Set(), curtainUp: false, curtainColor: 'black', gameMode: false,
  init() {
    ['play', 'stage', 'bgwrap', 'chars', 'fx', 'game', 'curtain', 'titlecard', 'zone', 'hudbox', 'controls', 'topbar'].forEach((i) => (el[i] = $('#' + i)));
    el.dim = h('div', { class: 'bg-dim' }); el.bgwrap.append(el.dim);
    el.mist = h('div', { class: 'mist' }); el.stage.append(el.mist);
    this.layout(); addEventListener('resize', () => this.layout()); addEventListener('orientationchange', () => setTimeout(() => this.layout(), 200));
    el.stage.addEventListener('click', (e) => { if (this.advanceFn && !this.gameMode && !this.blocked) this.advanceFn(e); });
    document.addEventListener('keydown', (e) => {
      if (!this.keyFn || this.blocked) return;
      if (e.target.closest && e.target.closest('input,textarea')) return;
      this.keyFn(e);
    });
  },
  el,
  inputBlocked() { return this.blocked > 0 || this.paused > 0; },
  layout() {
    const portrait = innerHeight >= innerWidth;
    const W = el.stage.getBoundingClientRect().width || innerWidth;
    const fs = portrait ? clamp(innerWidth / 24, 14, 19) : clamp(W / 56, 13, 26);
    el.play.style.setProperty('--fs', fs + 'px');
    this.portrait = portrait;
  },
  setTall(on) { el.play.dataset.tall = on ? '1' : '0'; this.layout(); },
  isTall() { return this.portrait && el.play.dataset.tall === '1'; },
  /** 登記可被取消的 Promise */
  wait(setup) {
    return new Promise((resolve, reject) => {
      const rec = { reject: () => reject(ABORT) }; this.pending.add(rec);
      setup((v) => { this.pending.delete(rec); resolve(v); });
    });
  },
  abortAll() {
    this.advanceFn = null; this.keyFn = null;
    const p = [...this.pending]; this.pending.clear(); p.forEach((r) => r.reject());
  },
  // ---------- 背景 ----------
  async bg(id, mode = 'cross') {
    const path = BG[id] || id; const im = await loadImg(path);
    const layer = h('div', { class: 'bg' }); layer.style.backgroundImage = im ? `url("${A(path)}")` : 'none'; if (!im) layer.style.background = '#3a2d24';
    const fadeMs = mode === 'mist' ? 1600 : ms(CFG.sceneFadeMs);
    el.play.style.setProperty('--bgms', fadeMs + 'ms');
    const old = [...el.bgwrap.querySelectorAll('.bg')];
    el.bgwrap.insertBefore(layer, el.dim);
    const finish = () => old.forEach((o) => o.remove());
    if (this.curtainUp) { // 布幕擋住時：直接換底，再揭開布幕
      layer.classList.add('in'); layer.style.transition = 'none'; finish();
      await this.curtain(0, this.curtainColor === 'white' ? CFG.whiteFadeMs : CFG.sceneFadeMs + 100);
      return;
    }
    if (mode === 'black') {
      await this.curtain(1, CFG.blackFadeMs, 'black'); this.clearChars(true);
      layer.classList.add('in'); layer.style.transition = 'none'; finish();
      await sleep(ms(180)); await this.curtain(0, CFG.blackFadeMs); return;
    }
    if (mode === 'whiteIn') {
      layer.classList.add('in'); layer.style.transition = 'none'; finish();
      await this.curtain(0, CFG.whiteFadeMs); return;
    }
    if (mode === 'cut') { layer.classList.add('in'); layer.style.transition = 'none'; finish(); return; }
    if (mode === 'mist') { el.mist.classList.add('on'); setTimeout(() => el.mist.classList.remove('on'), 2600); }
    void layer.offsetWidth; layer.classList.add('in');
    await sleep(fadeMs); finish();
  },
  dim(on) { el.dim.classList.toggle('on', !!on); },
  // ---------- 布幕 ----------
  curtain(to, dur = 600, color) {
    if (color) { this.curtainColor = color; el.curtain.style.background = color === 'white' ? '#fff' : '#000'; }
    el.curtain.style.transition = `opacity ${ms(dur)}ms ease`;
    if (to) { el.curtain.classList.add('block'); } else el.curtain.classList.remove('block');
    void el.curtain.offsetWidth; el.curtain.style.opacity = to; this.curtainUp = !!to && dur >= 0;
    return sleep(ms(dur));
  },
  curtainInstant(to, color) { el.curtain.style.transition = 'none'; if (color) { this.curtainColor = color; el.curtain.style.background = color === 'white' ? '#fff' : '#000'; } el.curtain.style.opacity = to; this.curtainUp = !!to; el.curtain.classList.toggle('block', !!to); },
  async title(text) {
    const [a, b] = text.split('｜');
    this.clearChars(true); this.clearGame(); this.clearZone();
    await this.curtain(1, 450, 'black');
    el.titlecard.innerHTML = ''; el.titlecard.append(h('b', {}, b || a), b ? h('span', {}, a) : null);
    el.titlecard.classList.add('on'); await sleep(ms(1500)); el.titlecard.classList.remove('on'); await sleep(ms(420));
  },
  // ---------- 立繪 ----------
  clearChars(instant) {
    [...el.chars.children].forEach((c) => { if (instant) c.remove(); else this.hideCh(c); });
  },
  hideCh(c) { c.classList.remove('in'); c.style.setProperty('--dx', (c.classList.contains('s-right') ? 1 : -1) * CFG.charShiftPct + '%'); setTimeout(() => c.remove(), ms(CFG.charInMs) + 40); },
  async chars(list, { instant = false } = {}) {
    if (instant) { this.clearChars(true); }
    el.play.style.setProperty('--chms', ms(instant ? 0 : CFG.charInMs) + 'ms');
    const cur = [...el.chars.querySelectorAll('.ch:not(.leaving)')];
    const keepIds = new Set();
    for (const it of list) {
      const def = CH[it.id]; if (!def) { console.warn('未知立繪', it.id); continue; }
      const same = cur.find((c) => c.dataset.id === it.id && c.dataset.slot === it.slot);
      if (same) { keepIds.add(same); continue; }
      await loadImg(def.src);
      const old = cur.find((c) => c.dataset.slot === it.slot && !keepIds.has(c));
      if (old) { old.classList.add('leaving'); this.hideCh(old); keepIds.add(old); }
      const img = h('img', { class: `ch s-${it.slot}${def.full ? ' full' : ''}${def.flip ? ' flip' : ''}`, src: A(def.src), alt: '', draggable: 'false' });
      img.dataset.id = it.id; img.dataset.slot = it.slot;
      if (!def.full) { if (def.h) img.style.height = def.h + '%'; if (def.w) { img.style.width = def.w + '%'; img.style.height = 'auto'; } }
      img.style.setProperty('--dx', (it.slot === 'right' ? 1 : -1) * CFG.charShiftPct + '%');
      el.chars.append(img); keepIds.add(img);
      void img.offsetWidth; if (instant) { img.style.transition = 'none'; img.classList.add('in'); } else requestAnimationFrame(() => img.classList.add('in'));
    }
    cur.forEach((c) => { if (!keepIds.has(c)) this.hideCh(c); });
  },
  // ---------- 遊戲層 ----------
  mountGame(opts = {}) { this.clearGame(); this.clearZone(); this.gameMode = true; this.setTall(!!opts.tall); el.game.style.pointerEvents = 'auto'; return el.game; },
  clearGame() { el.game.innerHTML = ''; el.hudbox.innerHTML = ''; el.controls.innerHTML = ''; this.gameMode = false; this.setTall(false); el.game.style.pointerEvents = 'none'; },
  clearZone() { el.zone.innerHTML = ''; this.advanceFn = null; this.keyFn = null; },
  // ---------- 對話 ----------
  say({ who, text, gloss, kind = 'narr' }, { instant = false } = {}) {
    return this.wait((done) => {
      const dlg = h('div', { class: `dlg ${kind}`, role: 'group' });
      const showName = kind !== 'narr' ? who : null;
      if (showName) dlg.append(h('div', { class: 'name' }, showName));
      const main = h('div', { class: 'main' }); const gl = gloss ? h('div', { class: 'gloss' }, gloss) : null;
      const adv = h('div', { class: 'adv' }, '▼');
      dlg.append(main); gl && dlg.append(gl); dlg.append(adv);
      el.zone.innerHTML = ''; el.zone.append(dlg);
      const s = getSettings(); const full = [...text]; let i = 0, timer = null, finished = false, lastAct = performance.now();
      const finish = () => { finished = true; clearInterval(timer); main.textContent = text; gl && gl.classList.add('on'); adv.classList.add('on'); };
      if (!s.typewriter || reduce() || instant) finish();
      else timer = setInterval(() => { i++; main.textContent = full.slice(0, i).join(''); if (i % 3 === 0) audio.sfx('type'); if (i >= full.length) finish(); }, CFG.typeMsPerChar);
      const advance = () => {
        const now = performance.now(); if (now - lastAct < CFG.advanceGuardMs) return; lastAct = now;
        if (!finished) { finish(); audio.sfx('tap'); return; }
        clearInterval(timer); this.advanceFn = null; this.keyFn = null; audio.sfx('tap'); done();
      };
      this.advanceFn = advance; dlg.addEventListener('click', (e) => { e.stopPropagation(); if (!this.blocked) advance(); });
      this.keyFn = (e) => { if (['Enter', ' ', 'ArrowRight', 'z', 'Z'].includes(e.key) && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); advance(); } };
      dlg._cancel = () => clearInterval(timer);
    });
  },
  /** 顯示單純文字框（不等待） */
  showDlg({ who, text, gloss, kind = 'sys' }) {
    const dlg = h('div', { class: `dlg ${kind}` }, who ? h('div', { class: 'name' }, who) : null, h('div', { class: 'main' }, text), gloss ? h('div', { class: 'gloss on' }, gloss) : null);
    el.zone.innerHTML = ''; el.zone.append(dlg); return dlg;
  },
  // ---------- 選項 ----------
  choice({ prompt, options, who }) {
    return this.wait((done) => {
      this.advanceFn = null; this.keyFn = null;
      let promptEl = null;
      const last = el.zone.querySelector('.dlg');
      if (prompt) { promptEl = h('div', { class: 'dlg speak', style: { cursor: 'default' } }, who ? h('div', { class: 'name' }, who) : null, h('div', { class: 'main' }, prompt)); el.zone.innerHTML = ''; el.zone.append(promptEl); }
      else if (last) { last.style.cursor = 'default'; last.replaceWith(last.cloneNode(true)); }
      const box = h('div', { class: 'choices', role: 'group' });
      const note = h('div'); let locked = true; const btns = [];
      options.forEach((o, n) => {
        const b = h('button', { class: `choice-btn wait${o.cond ? ' secret' : ''}`, type: 'button' }, h('span', { class: 'k' }, `${n + 1}`), ' ', o.label);
        b.addEventListener('click', () => {
          if (locked || this.blocked) return;
          audio.sfx('confirm');
          if (o.retry) { b.disabled = true; audio.sfx('wrong'); note.replaceChildren(h('div', { class: 'hint-note toast-in' }, o.feedback || '再想想看～')); return; }
          this.keyFn = null; done(o.idx);
        });
        btns.push(b); box.append(b);
      });
      el.zone.append(box, note);
      if (options.some((o) => o.cond)) audio.sfx('unlock');
      setTimeout(() => { locked = false; btns.forEach((b) => b.classList.remove('wait')); btns.find((b) => !b.disabled)?.focus({ preventScroll: true }); }, CFG.choiceGuardMs);
      this.keyFn = (e) => { const n = parseInt(e.key, 10); if (!locked && n >= 1 && n <= btns.length && !btns[n - 1].disabled) { e.preventDefault(); btns[n - 1].click(); } };
    });
  },
  hud(node) { el.hudbox.innerHTML = ''; node && el.hudbox.append(node); },
  fxLayer: () => el.fx,
};
