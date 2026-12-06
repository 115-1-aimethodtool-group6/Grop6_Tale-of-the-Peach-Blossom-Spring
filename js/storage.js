import { STORAGE_KEYS as K, CFG } from './config.js';

let memory = {}; // localStorage 失敗時的記憶體備援
let storageOK = true;
let corruptNotice = false;
function rawGet(k) { try { return localStorage.getItem(k); } catch { storageOK = false; return memory[k] ?? null; } }
function rawSet(k, v) { try { localStorage.setItem(k, v); } catch { storageOK = false; memory[k] = v; } }
function rawDel(k) { try { localStorage.removeItem(k); } catch { storageOK = false; } delete memory[k]; }
function load(k, validate) {
  const s = rawGet(k); if (s == null) return null;
  try { const o = JSON.parse(s); if (!o || o.v !== 1 || typeof o.data !== 'object' || !validate(o.data)) throw 0; return o.data; }
  catch { corruptNotice = true; rawDel(k); return null; }
}
const save = (k, data) => rawSet(k, JSON.stringify({ v: 1, data }));

export const isStorageOK = () => storageOK;
export function takeCorruptNotice() { const c = corruptNotice; corruptNotice = false; return c; }

// ---- 設定 ----
export const defaultSettings = () => ({
  bgmVol: CFG.bgmDefaultVol, sfxVol: CFG.sfxDefaultVol, ambVol: CFG.ambDefaultVol, muted: false,
  reduceMotion: (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches) || false,
  typewriter: true, team: { names: '115-1 人工智慧方法與工具　第六組\n創國四　112ZU1049　鄧家昕\n心理二　114702009　葉宸歆\n心理一　115702003　李研錦\n金融一　115302006　黃玟怡\n金融四　112302025　金志好', school: '', note: '' },
});
let settings = null;
export function getSettings() {
  if (!settings) {
    const d = load(K.settings, (x) => typeof x === 'object');
    settings = { ...defaultSettings(), ...(d || {}) };
    settings.team = { ...defaultSettings().team, ...(settings.team || {}) };
    if (!String(settings.team.names || '').trim()) settings.team.names = defaultSettings().team.names;
    for (const k of ['bgmVol', 'sfxVol', 'ambVol']) if (typeof settings[k] !== 'number' || isNaN(settings[k])) settings[k] = defaultSettings()[k];
  }
  return settings;
}
export function saveSettings() { save(K.settings, getSettings()); }

// ---- 收藏（跨輪保留）----
let collection = null;
export function getCollection() {
  if (!collection) {
    const d = load(K.collection, (x) => x.endings && typeof x.endings === 'object');
    collection = d || { endings: {}, egg: null };
  }
  return collection;
}
export function markEnding(id) { const c = getCollection(); c.endings[id] = { ts: Date.now(), n: (c.endings[id]?.n || 0) + 1 }; save(K.collection, c); }
export function markEgg() { const c = getCollection(); c.egg = { ts: Date.now() }; save(K.collection, c); }
export function ownedEndings() { return Object.keys(getCollection().endings).filter((k) => ['A', 'B', 'C'].includes(k)); }

// ---- 本輪進度 ----
export const newVars = () => ({
  choices: {}, node4Choice: null, fishCount: null, petals: [], hunt: [], caveDone: false, dynastyDone: false,
  quiz: [null, null, null, null, null], ending: null, endingDone: false, egg: false,
});
export const newProgress = () => ({ node: 0, step: 0, vars: newVars(), ts: Date.now(), phase: 'play' });
let progress = null;
export function getProgress() {
  if (progress === undefined) return null;
  if (progress === null) {
    progress = load(K.progress, (x) => (typeof x.node === 'number' || typeof x.node === 'string') && typeof x.step === 'number' && x.vars && Array.isArray(x.vars.quiz)) || undefined;
    if (progress === undefined) return null;
    progress.vars = { ...newVars(), ...progress.vars };
  }
  return progress;
}
export function startProgress() { progress = newProgress(); save(K.progress, progress); return progress; }
export function saveProgress() { if (progress) save(K.progress, progress); }
export function clearProgress() { progress = undefined; rawDel(K.progress); }
export function clearAll() { progress = undefined; collection = { endings: {}, egg: null }; settings = null; Object.values(K).forEach(rawDel); }

// ---- 規則 ----
export const firstCorrectCount = (v) => v.quiz.filter((a) => a && a.correct).length;
export const answeredCount = (v) => v.quiz.filter(Boolean).length;
/** 隱藏結局 C：節點4選A，且五題皆作答並首次全對 */
export const isCEligible = (v) => v.node4Choice === 'A' && answeredCount(v) === CFG.quiz.total && firstCorrectCount(v) === CFG.quiz.total;
