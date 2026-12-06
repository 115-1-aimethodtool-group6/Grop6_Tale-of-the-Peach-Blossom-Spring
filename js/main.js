// 流程控制：劇情步驟直譯器、存檔點與快轉恢復、結局、節點6
import { CFG } from './config.js';
import { h, $, Scope, ABORT, sleep } from './util.js';
import { stage } from './stage.js';
import { audio } from './audio.js';
import * as store from './storage.js';
import { NODES, ENDINGS, QUIZ_RESULT } from './data.js';
import { ENDING_SUPPLEMENT } from './text.js';
import { showHome, hideHome, mountTopbar, showBook, applyMotion, toast, popScreen } from './screens.js';
import { petalRain } from './fx.js';
import * as fishing from './games/fishing.js';
import * as petals from './games/petals.js';
import * as cave from './games/cave.js';
import * as hunt from './games/hunt.js';
import * as dynasty from './games/dynasty.js';
import * as quiz from './games/quiz.js';

const GAMES = { fishing, petals, cave, hunt, dynasty, quiz };
let runToken = 0, scope = null, rain = null;

const guard = (p, tok) => new Promise((resolve, reject) => {
  const iv = setInterval(() => { if (tok !== runToken) { clearInterval(iv); reject(ABORT); } }, 100);
  p.then((v) => { clearInterval(iv); resolve(v); }, (e) => { clearInterval(iv); reject(e); });
});

function applyGameResult(name, res, vars) {
  if (!res) return;
  if (name === 'fishing') vars.fishCount = res.fish;
  if (name === 'cave') vars.caveDone = true;
  if (name === 'dynasty') vars.dynastyDone = true;
}

/** 執行一個節點，回傳下一個節點 id（null 表示結束）。startStep>0 時先「靜默快轉」還原場景。 */
async function runNode(nodeId, startStep = 0) {
  const tok = ++runToken; const node = NODES[nodeId]; const P = store.getProgress(); const vars = P.vars;
  const labels = {}; node.steps.forEach((s, i) => { if (s.t === 'label') labels[s.name] = i; });
  P.node = nodeId; P.phase = 'play';
  let i = 0;
  const live = () => tok === runToken;
  stage.abortAll(); stage.clearZone(); stage.clearGame();
  if (startStep > 0) { stage.curtainInstant(0); }
  try {
    while (i < node.steps.length) {
      if (!live()) return null;
      const st = node.steps[i]; const ff = i < startStep;
      if (!ff) { P.step = i; store.saveProgress(); }
      switch (st.t) {
        case 'label': break;
        case 'goto': i = labels[st.name]; continue;
        case 'audio': audio.scene(st.scene, { bgm: !!st.bgm, amb: st.amb || null }); break;
        case 'title': if (!ff) await stage.title(st.text); break;
        case 'bg': if (ff) { await stage.bg(st.id, 'cut'); stage.curtainInstant(0); } else await stage.bg(st.id, st.fade || 'cross'); break;
        case 'chars': await stage.chars(st.list, { instant: ff }); break;
        case 'fx': stage.dim(st.dim); break;
        case 'mark': if (!ff && st.what === 'egg') { store.markEgg(); vars.egg = true; store.saveProgress(); } break;
        case 'say': if (!ff) await stage.say(st); break;
        case 'choice': {
          if (ff) { const g = vars.choices[st.key]; if (g && labels[g] != null) { i = labels[g]; continue; } break; }
          const opts = st.options.map((o, idx) => ({ ...o, idx })).filter((o) => o.cond !== 'C' || store.isCEligible(vars));
          const idx = await stage.choice({ prompt: st.prompt, who: st.who, options: opts });
          const o = st.options[idx]; if (o.set) Object.assign(vars, o.set); vars.choices[st.key] = o.goto; store.saveProgress();
          if (o.goto) { i = labels[o.goto]; continue; } break;
        }
        case 'game': {
          if (ff) break;
          if (startStep > 0 && i === startStep && ['fishing', 'cave', 'hunt', 'dynasty'].includes(st.game)) toast('已回到這個小遊戲的起點，重新開始。');
          scope = new Scope(() => stage.paused > 0);
          const ctx = { scope, vars, save: store.saveProgress, tok };
          let res; try { res = await guard(GAMES[st.game].play(ctx), tok); } finally { scope.dispose(); }
          if (!live()) return null; applyGameResult(st.game, res, vars); store.saveProgress();
          stage.clearGame(); break;
        }
        case 'special': {
          if (ff) break;
          if (st.fn === 'quizResult') {
            const c = store.isCEligible(vars);
            if (c) { rain = petalRain(stage.fxLayer(), { n: 26, size: [20, 44] }); audio.sfx('unlock'); setTimeout(() => rain && rain.stop(1800), 12000); }
            await stage.say({ kind: 'sys', who: '旅程回顧', text: c ? QUIZ_RESULT.c : QUIZ_RESULT.n });
          }
          break;
        }
        case 'next': return st.node;
        case 'ending': await showEnding(st.id, tok); return 6;
      }
      i++;
    }
  } catch (e) { if (e === ABORT) return null; throw e; }
  return null;
}

async function showEnding(id, tok) {
  const e = ENDINGS[id]; const vars = store.getProgress().vars; const el = stage.el;
  stage.clearZone(); stage.clearChars(false);
  await stage.curtain(0, 1);
  await sleep(CFG.sceneFadeMs);
  return stage.wait((resolve) => {
    audio.sfx('gong');
    const intro = id === 'A' ? '結局 A 即是課文原文。下面對照原著末段與白話：' : ENDING_SUPPLEMENT.intro;
    const card = h('div', { class: 'endcard' }, h('div', { class: 'supp', role: 'dialog', 'aria-label': '結局' },
      h('div', { class: 'supp-h' }, h('div', { class: 'sub' }, '結局'), h('h2', {}, e.name), h('div', { class: 'sub' }, e.sub), h('span', { class: `tag ${e.origin ? 'orig' : 'new'}` }, e.type), h('div', { style: { fontSize: '.85em', color: '#7a6553' } }, e.note)),
      h('div', { class: 'supp-b', tabindex: '0', 'aria-label': '原著知識補充（可捲動）' },
        h('h3', { style: { margin: '.2em 0', color: 'var(--wood)', fontFamily: 'var(--serif)' } }, '原著知識補充'), h('p', { style: { margin: '.2em 0' } }, intro),
        h('div', { class: 'orig-t' }, ENDING_SUPPLEMENT.original), h('div', { class: 'gloss-t' }, ENDING_SUPPLEMENT.gloss),
        id !== 'A' ? h('p', { style: { fontSize: '.88em', color: '#8f4552' } }, '※ 你剛才走的是「原創延伸」路線，並非陶淵明原文。真正的原著是上面這一段。') : null),
      h('div', { class: 'supp-f' }, h('p', { class: 'supp-hint' }, '↓ 內容可上下捲動，讀完再繼續'), h('button', { class: 'btn primary', type: 'button', onclick: () => { audio.sfx('confirm'); finish(); } }, '整理我的桃源旅程'))));
    el.stage.append(card); card.querySelector('button').focus();
    const finish = () => { card.remove(); vars.ending = id; vars.endingDone = true; store.markEnding(id); const P = store.getProgress(); P.phase = 'summary'; P.node = 6; P.step = 0; store.saveProgress(); resolve(); };
  });
}

function showSummary() {
  stage.abortAll(); audio.scene('summary', { bgm: false, amb: null }); rain && rain.stop(0);
  showBook('collection', { journey: true, onHome: goHome, onRestart: () => newGame() });
}

async function playFrom(nodeId, step = 0) {
  let n = nodeId, s = step;
  while (n != null) {
    if (n === 6) { showSummary(); return; }
    n = await runNode(n, s); s = 0;
  }
}

function goHome() {
  runToken++; stage.abortAll(); scope && scope.dispose(); stage.clearGame(); stage.clearZone(); stage.clearChars(true); stage.curtainInstant(0); stage.dim(false); rain && rain.stop(0);
  stage.paused = Math.max(0, stage.paused); $('#topbar').innerHTML = '';
  showHome({ onStart: newGame, onContinue: continueGame });
}
function newGame() {
  hideHome(); store.startProgress(); mountTopbar({ onHome: goHome }); stage.clearChars(true); stage.curtainInstant(0);
  playFrom(0, 0);
}
function continueGame() {
  const P = store.getProgress(); if (!P) return newGame();
  hideHome(); mountTopbar({ onHome: goHome });
  if (P.phase === 'summary') { showSummary(); return; }
  playFrom(P.node, P.step);
}

function jump(n, s = 0, vars = null) { // 測試輔助
  hideHome(); if (!store.getProgress() || vars) { store.startProgress(); } if (vars) Object.assign(store.getProgress().vars, vars);
  mountTopbar({ onHome: goHome }); runToken++; stage.abortAll(); stage.curtainInstant(0); playFrom(n, s);
}
window.addEventListener('error', (e) => console.error('未處理錯誤', e.message));
function boot() {
  stage.init(); applyMotion();
  const s = store.getSettings(); audio.applyVolumes();
  // 預先載入常用素材（不阻塞）
  goHome();
}
boot();
// 測試輔助：僅供開發驗收用（不影響正常遊玩）
window.__peach = { NODES, jump, store, stage, runNode, playFrom, goHome, newGame, continueGame, cave: cave.caveTest, hunt: hunt.huntTest, dynasty: dynasty.dynTest, quiz: quiz.quizTest, audio, CFG };
