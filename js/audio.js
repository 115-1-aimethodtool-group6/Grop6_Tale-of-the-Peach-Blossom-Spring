// 音訊：單一 BGM 實例（淡入淡出、競態安全）＋ Web Audio 合成音效與環境音
import { CFG } from './config.js';
import { getSettings } from './storage.js';

const BGM_SRC = 'assets/audio/bgm.mp3';
let ctx = null, master, sfxBus, ambBus;
let unlocked = false;
const listeners = new Set();
export const onAudioState = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach((f) => f(audio.state()));

function ensureCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
    master = ctx.createGain(); master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.connect(master);
    ambBus = ctx.createGain(); ambBus.connect(master);
    applyVolumes();
    // 全域極輕的低通，避免刺耳
    noiseBuf = makeNoise();
  } catch { ctx = null; }
  return ctx;
}
let noiseBuf = null;
function makeNoise() {
  const len = ctx.sampleRate * 2, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
  let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = (w * 0.5 + last * 3.5) * 0.6; }
  return b;
}
function applyVolumes() {
  const s = getSettings();
  if (ctx) {
    master.gain.value = s.muted ? 0 : 1;
    sfxBus.gain.value = s.sfxVol; ambBus.gain.value = s.ambVol;
  }
  bgm.applyVol();
}

// ================= BGM =================
const bgm = {
  el: null, want: false, tween: null, tok: 0, blocked: false, cur: 0,
  ensure() {
    if (this.el) return this.el;
    const el = new Audio(); el.src = BGM_SRC; el.loop = true; el.preload = 'auto'; el.volume = 0;
    el.addEventListener('error', () => { this.failed = true; emit(); });
    this.el = el; return el;
  },
  target() { const s = getSettings(); return this.want && !s.muted ? s.bgmVol : 0; },
  applyVol() { if (this.el && !this.tween) { this.cur = this.target(); this.el.volume = Math.min(1, this.cur); } },
  set(on) {
    if (on === this.want && (!on || (this.el && !this.el.paused) || this.blocked)) { if (!on) return; }
    this.want = on;
    const tok = ++this.tok;
    if (on) {
      const el = this.ensure();
      if (el.paused) {
        const pr = el.play();
        if (pr && pr.catch) pr.catch(() => { if (tok === this.tok) { this.blocked = true; emit(); } });
        if (pr && pr.then) pr.then(() => { if (this.blocked) { this.blocked = false; emit(); } });
      }
      this.fade(() => this.target(), tok);
    } else if (this.el) {
      this.fade(0, tok, () => { if (tok === this.tok && !this.want) this.el.pause(); });
    }
    emit();
  },
  fade(to, tok, done) {
    const el = this.el; if (!el) return;
    const from = el.volume, t0 = performance.now(), dur = getSettings().reduceMotion ? 300 : CFG.bgmFadeMs;
    if (this.tween) cancelAnimationFrame(this.tween);
    const step = (t) => {
      if (tok !== this.tok) return; // 已被新請求取代
      const k = Math.min(1, (t - t0) / dur), tgt = typeof to === 'function' ? to() : to;
      el.volume = Math.max(0, Math.min(1, from + (tgt - from) * k));
      if (k < 1) this.tween = requestAnimationFrame(step); else { this.tween = null; this.cur = typeof to === 'function' ? to() : to; done && done(); }
    };
    this.tween = requestAnimationFrame(step);
  },
};

// ================= SFX 合成 =================
const T = () => ctx.currentTime;
function env(g, t, a, peak, d, end = 0.0001) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); }
function osc(type, f, t, dur, peak, bus = sfxBus, f2 = null, a = 0.005) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  env(g, t, a, peak, dur); o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + a + 0.05); return o;
}
function noise(t, dur, peak, filt = {}, bus = sfxBus, a = 0.005) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  s.playbackRate.value = filt.rate || 1;
  const f = ctx.createBiquadFilter(); f.type = filt.type || 'lowpass'; f.frequency.setValueAtTime(filt.f || 1200, t); if (filt.f2) f.frequency.exponentialRampToValueAtTime(filt.f2, t + dur); f.Q.value = filt.q || 0.7;
  const g = ctx.createGain(); env(g, t, a, peak, dur);
  s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + a + 0.05);
}
const wood = (t, f = 820, p = 0.35) => { osc('sine', f, t, 0.09, p, sfxBus, f * 0.8); osc('triangle', f * 2.1, t, 0.04, p * 0.25); noise(t, 0.03, p * 0.3, { type: 'bandpass', f: 2400, q: 1 }); };
const pluck = (t, f, p = 0.22, d = 0.5) => { osc('triangle', f, t, d, p); osc('sine', f * 2, t, d * 0.5, p * 0.35); };
const bell = (t, f, p = 0.16, d = 0.9) => { osc('sine', f, t, d, p); osc('sine', f * 2.76, t, d * 0.55, p * 0.4); osc('sine', f * 5.4, t, d * 0.25, p * 0.12); };
const lastAt = {};
const SFX = {
  tap: (t) => wood(t, 760, 0.28),
  type: (t) => wood(t, 1100 + Math.random() * 120, 0.07),
  confirm: (t) => { wood(t, 700, 0.3); pluck(t + 0.07, 523, 0.18, 0.4); },
  page: (t) => noise(t, 0.35, 0.18, { type: 'bandpass', f: 3500, f2: 1800, q: 0.8 }, sfxBus, 0.04),
  scroll: (t) => { noise(t, 0.4, 0.2, { type: 'bandpass', f: 2200, f2: 900, q: 0.7 }, sfxBus, 0.05); wood(t + 0.22, 520, 0.2); },
  ok: (t) => { pluck(t, 659, 0.22, 0.45); pluck(t + 0.1, 880, 0.2, 0.55); },
  wrong: (t) => { osc('triangle', 300, t, 0.25, 0.2, sfxBus, 220); wood(t, 240, 0.25); },
  net: (t) => { noise(t, 0.5, 0.25, { type: 'bandpass', f: 1600, f2: 500, q: 0.6 }, sfxBus, 0.03); },
  splash: (t) => { noise(t, 0.45, 0.28, { type: 'lowpass', f: 3200, f2: 500 }, sfxBus, 0.01); bell(t + 0.02, 1320, 0.05, 0.3); },
  catch: (t) => { SFX.net(t); SFX.splash(t + 0.12); pluck(t + 0.2, 784, 0.15, 0.4); },
  jump: (t) => { osc('triangle', 330, t, 0.18, 0.14, sfxBus, 620); noise(t, 0.08, 0.05, { type: 'highpass', f: 2500 }); },
  land: (t) => wood(t, 160, 0.22),
  crouch: (t) => osc('sine', 220, t, 0.08, 0.1, sfxBus, 160),
  hit: (t) => { noise(t, 0.2, 0.3, { type: 'lowpass', f: 700 }, sfxBus, 0.003); osc('sine', 150, t, 0.25, 0.3, sfxBus, 70); },
  defeat: (t) => { [392, 330, 262].forEach((f, i) => pluck(t + i * 0.2, f, 0.2, 0.6)); },
  collect: (t) => { bell(t, 988, 0.17, 0.8); bell(t + 0.12, 1318, 0.12, 0.8); },
  petal: (t) => { bell(t, 1175, 0.12, 0.7); pluck(t + 0.05, 784, 0.1, 0.4); },
  place: (t) => wood(t, 560, 0.3),
  success: (t) => { [523, 659, 784, 1047].forEach((f, i) => pluck(t + i * 0.12, f, 0.2, 0.9)); bell(t + 0.5, 1568, 0.1, 1.2); },
  unlock: (t) => { [784, 988, 1175, 1568, 1976].forEach((f, i) => bell(t + i * 0.1, f, 0.12, 1.2)); },
  whoosh: (t) => noise(t, 0.6, 0.14, { type: 'bandpass', f: 400, f2: 2200, q: 0.5 }, sfxBus, 0.2),
  gong: (t) => { bell(t, 220, 0.2, 2); bell(t, 330, 0.1, 1.6); },
};

// ================= 環境音 =================
const AMB = {
  river: { water: 0.5, birds: 0.5, oar: true },
  forest: { water: 0.3, wind: 0.35, birds: 0.55 },
  cave: { drip: true, steps: true, wind: 0.12 },
  village: { wind: 0.25, birds: 0.5, rooster: true, dog: true },
  indoor: { wind: 0.1, paper: true, birds: 0.15 },
  gate: { wind: 0.3, water: 0.2, birds: 0.2 },
  mountain: { wind: 0.7, birds: 0.1 },
  field: { wind: 0.25, birds: 0.6 },
  stream: { water: 0.55, wind: 0.1 },
};
const amb = {
  cur: null, nodes: [], timer: null, name: null,
  set(name) {
    if (name === this.name) return;
    this.stop(); this.name = name;
    if (!name || !ensureCtx() || !unlocked) return;
    this.start(name);
  },
  start(name) {
    const prof = AMB[name]; if (!prof) return;
    const bus = ctx.createGain(); bus.gain.value = 0; bus.connect(ambBus);
    bus.gain.linearRampToValueAtTime(1, T() + 1.6);
    const cur = { bus, srcs: [], stop: false };
    const loopNoise = (type, f, q, vol, lfoHz, lfoDepth) => {
      const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      const g = ctx.createGain(); g.gain.value = vol;
      if (lfoHz) { const l = ctx.createOscillator(); l.frequency.value = lfoHz; const lg = ctx.createGain(); lg.gain.value = lfoDepth; l.connect(lg); lg.connect(g.gain); l.start(); cur.srcs.push(l); }
      s.connect(fl); fl.connect(g); g.connect(bus); s.start(0, Math.random()); cur.srcs.push(s);
    };
    if (prof.water) { loopNoise('lowpass', 900, 0.5, 0.22 * prof.water, 0.23, 0.05 * prof.water); loopNoise('bandpass', 1800, 0.8, 0.06 * prof.water, 0.4, 0.03); }
    if (prof.wind) { loopNoise('bandpass', 380, 0.45, 0.14 * prof.wind, 0.07, 0.07 * prof.wind); }
    const ev = { next: {} };
    const sched = (k, mn, mx) => { ev.next[k] = performance.now() + (mn + Math.random() * (mx - mn)) * 1000; };
    const evs = [];
    if (prof.birds) evs.push(['birds', 3, 7, () => this.bird(bus, prof.birds)]);
    if (prof.oar) evs.push(['oar', 2.0, 2.6, () => this.oar(bus)]);
    if (prof.drip) evs.push(['drip', 1.6, 4.5, () => this.drip(bus)]);
    if (prof.steps) evs.push(['steps', 2.2, 3.5, () => this.steps(bus)]);
    if (prof.rooster) evs.push(['rooster', 18, 34, () => this.rooster(bus)]);
    if (prof.dog) evs.push(['dog', 14, 28, () => this.dog(bus)]);
    if (prof.paper) evs.push(['paper', 7, 14, () => this.paper(bus)]);
    evs.forEach(([k, a, b]) => sched(k, a * 0.4, b * 0.6));
    const tick = setInterval(() => {
      if (cur.stop || !ctx || ctx.state !== 'running') return;
      const now = performance.now();
      evs.forEach(([k, a, b, fn]) => { if (now >= ev.next[k]) { try { fn(); } catch {} sched(k, a, b); } });
    }, 300);
    cur.tick = tick; this.cur = cur;
  },
  stop() {
    const c = this.cur; this.cur = null; this.name = null; if (!c) return;
    c.stop = true; clearInterval(c.tick);
    try { c.bus.gain.cancelScheduledValues(T()); c.bus.gain.setValueAtTime(c.bus.gain.value, T()); c.bus.gain.linearRampToValueAtTime(0, T() + 1.0); } catch {}
    setTimeout(() => { c.srcs.forEach((s) => { try { s.stop(); } catch {} }); try { c.bus.disconnect(); } catch {} }, 1200);
  },
  bird(bus, vol) {
    const t = T(), n = 2 + Math.floor(Math.random() * 3), base = 2200 + Math.random() * 1600;
    for (let i = 0; i < n; i++) osc('sine', base * (1 + Math.random() * 0.2), t + i * 0.13, 0.1, 0.05 * vol, bus, base * (1.3 + Math.random() * 0.3), 0.01);
  },
  oar(bus) { const t = T(); noise(t, 0.7, 0.13, { type: 'bandpass', f: 700, f2: 300, q: 0.5 }, bus, 0.15); osc('sine', 120, t + 0.1, 0.25, 0.05, bus); },
  drip(bus) { const t = T(), f = 1100 + Math.random() * 900; osc('sine', f, t, 0.12, 0.09, bus, f * 0.55, 0.002); osc('sine', f, t + 0.28, 0.12, 0.04, bus, f * 0.55, 0.002); osc('sine', f, t + 0.52, 0.12, 0.018, bus, f * 0.55, 0.002); },
  steps(bus) { const t = T(); for (let i = 0; i < 4; i++) noise(t + i * 0.42, 0.1, 0.1, { type: 'lowpass', f: 380 }, bus, 0.003); },
  rooster(bus) {
    const t = T(); [[0, 520, 760, 0.25], [0.3, 600, 900, 0.3], [0.7, 650, 520, 0.5]].forEach(([d, f, f2, du]) => { const o = osc('sawtooth', f, t + d, du, 0.04, bus, f2, 0.03); });
  },
  dog(bus) { const t = T(); for (let i = 0; i < 2; i++) { osc('sawtooth', 280, t + i * 0.28, 0.12, 0.04, bus, 190, 0.01); noise(t + i * 0.28, 0.08, 0.04, { type: 'bandpass', f: 900, q: 1 }, bus, 0.005); } },
  paper(bus) { noise(T(), 0.4, 0.07, { type: 'highpass', f: 2800 }, bus, 0.08); },
};

// ================= 對外 API =================
const policy = { scene: null, bgmOn: false, amb: null };
export const audio = {
  state: () => ({ blocked: bgm.blocked, unlocked, bgmWanted: bgm.want, muted: getSettings().muted, failed: !!bgm.failed }),
  /** 第一次使用者互動後呼叫：解除自動播放限制 */
  unlock() {
    if (!unlocked) {
      unlocked = true;
      const c = ensureCtx(); if (c && c.state === 'suspended') c.resume().catch(() => {});
      if (policy.amb && !amb.cur) { const n = policy.amb; amb.name = null; amb.set(n); }
    } else if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (bgm.want && (bgm.blocked || !bgm.el || bgm.el.paused)) { bgm.blocked = false; bgm.set(true); }
    emit();
  },
  /** 場景音訊政策：是否播 BGM、環境音名稱 */
  scene(name, { bgm: on = false, amb: a = null } = {}) {
    policy.scene = name; policy.bgmOn = on;
    bgm.set(on && CFG.bgmScenes.includes(name));
    policy.amb = a; amb.name = null; amb.set(a);
  },
  sfx(name) {
    if (!unlocked || getSettings().muted) return;
    const c = ensureCtx(); if (!c) return;
    if (c.state === 'suspended') c.resume().catch(() => {});
    const now = performance.now(), gap = name === 'type' ? 40 : 55; // 事件去重
    if (lastAt[name] && now - lastAt[name] < gap) return;
    lastAt[name] = now;
    try { SFX[name] && SFX[name](T() + 0.005); } catch (e) { console.warn('sfx', name, e); }
  },
  applyVolumes,
  bgmEl: () => bgm.el,
  isBgmPlaying: () => !!bgm.el && !bgm.el.paused,
  _bgm: bgm,
};
// 首次互動解鎖（不彈窗、不強制）
['pointerdown', 'keydown', 'touchstart'].forEach((ev) => document.addEventListener(ev, () => audio.unlock(), { capture: true, passive: true }));
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend().catch(() => {}); else if (unlocked) ctx.resume().catch(() => {});
});
