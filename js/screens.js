// 螢幕層：首頁、設定、說明、製作團隊、結局收藏／古今對照／錯題回顧（節點6）
import { CFG } from './config.js';
import { h, $, clamp } from './util.js';
import { A } from './assets.js';
import { audio, onAudioState } from './audio.js';
import { stage } from './stage.js';
import { petalRain } from './fx.js';
import { BG, ENDINGS, QUIZ } from './data.js';
import { SEGMENTS, NOTES, annotate, ENDING_SUPPLEMENT } from './text.js';
import * as store from './storage.js';

const host = () => $('#screens');
export const toast = (msg, ms = 2600) => { const t = h('div', { class: 'toast' }, msg); $('#toasts').append(t); setTimeout(() => t.remove(), ms); };

const icon = (name) => {
  const p = { menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', sound: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11"/>', mute: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l5 6M22 9l-5 6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>' }[name];
  const s = h('span'); s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`; return s.firstChild;
};

// ---------- 覆蓋層／對話框 ----------
let modalCount = 0;
export function modal(content, { onClose, dismissable = true } = {}) {
  const back = h('div', { class: 'modal-back', role: 'dialog', 'aria-modal': 'true' }); const m = h('div', { class: 'modal' }, content); back.append(m); document.body.append(back);
  stage.blocked++; stage.paused++; modalCount++;
  const prevFocus = document.activeElement;
  const close = () => { if (!back.isConnected) return; back.remove(); stage.blocked--; stage.paused--; modalCount--; document.removeEventListener('keydown', esc, true); prevFocus && prevFocus.focus && prevFocus.focus({ preventScroll: true }); onClose && onClose(); };
  const esc = (e) => { if (e.key === 'Escape' && dismissable) { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', esc, true);
  if (dismissable) back.addEventListener('pointerdown', (e) => { if (e.target === back) close(); });
  setTimeout(() => (m.querySelector('button,input') || m).focus?.({ preventScroll: true }), 30);
  return { close, el: m };
}
export function confirmBox(title, text, okLabel = '確定', danger = false) {
  return new Promise((res) => {
    let r = false; const mm = modal([h('h2', {}, title), h('p', {}, text), h('div', { class: 'row' },
      h('button', { class: 'btn', type: 'button', onclick: () => mm.close() }, '取消'),
      h('button', { class: `btn ${danger ? 'danger' : 'primary'}`, type: 'button', onclick: () => { r = true; mm.close(); } }, okLabel))], { onClose: () => res(r) });
  });
}

// ---------- 螢幕堆疊 ----------
const stack = [];
export function pushScreen(el) { host().append(el); stack.push(el); stage.blocked++; stage.paused++; }
export function popScreen(el) { const i = stack.indexOf(el); if (i < 0) return; stack.splice(i, 1); el.remove(); stage.blocked--; stage.paused--; }
export const hasScreen = () => stack.length > 0;

// ---------- 設定 ----------
export function showSettings() {
  const s = store.getSettings();
  const slider = (label, key, max = 1) => { const out = h('span', {}, Math.round(s[key] * 100) + '%'); const inp = h('input', { type: 'range', min: 0, max, step: 0.01, value: s[key], 'aria-label': label }); inp.addEventListener('input', () => { s[key] = +inp.value; out.textContent = Math.round(s[key] * 100) + '%'; audio.applyVolumes(); store.saveSettings(); }); inp.addEventListener('change', () => audio.sfx('tap')); return h('div', { class: 'slider-row' }, h('label', {}, label), inp, out); };
  const chk = (label, key, fn) => { const c = h('input', { type: 'checkbox' }); c.checked = !!s[key]; c.addEventListener('change', () => { s[key] = c.checked; store.saveSettings(); fn && fn(); }); return h('label', { class: 'chk' }, c, label); };
  const mm = modal([h('h2', {}, '設定'),
    slider('音樂音量', 'bgmVol', 0.6), slider('音效音量', 'sfxVol'), slider('環境音量', 'ambVol'),
    chk('全部靜音', 'muted', () => { audio.applyVolumes(); applyMuteIcon(); }),
    chk('減少動態效果（縮短淡入淡出、停用飄落動畫）', 'reduceMotion', applyMotion),
    chk('對話逐字顯示', 'typewriter'),
    h('div', { class: 'row', style: { justifyContent: 'space-between' } },
      h('button', { class: 'btn danger small', type: 'button', onclick: async () => { if (await confirmBox('清除所有資料', '將刪除存檔、結局收藏與設定，且無法復原。確定嗎？', '清除', true)) { store.clearAll(); toast('已清除所有資料'); location.reload(); } } }, '清除所有資料'),
      h('button', { class: 'btn primary', type: 'button', onclick: () => mm.close() }, '完成'))]);
}
export function applyMotion() { document.body.classList.toggle('reduce-motion', !!store.getSettings().reduceMotion); }
let muteBtn = null; const applyMuteIcon = () => { if (muteBtn) { muteBtn.replaceChildren(icon(store.getSettings().muted ? 'mute' : 'sound')); muteBtn.setAttribute('aria-label', store.getSettings().muted ? '取消靜音' : '靜音'); } };

// ---------- 說明、團隊 ----------
export function showHow() {
  const mm = modal([h('h2', {}, '玩法說明'), h('ul', {},
    h('li', {}, '對話：點擊畫面、按 Enter／空白鍵繼續；第一次點擊會先顯示全文。'),
    h('li', {}, '選項：點選，或按數字鍵 1、2、3。'),
    h('li', {}, '序章（捕魚）：左右方向鍵或畫面按鈕切換三條水道，小船會自動撒網。'),
    h('li', {}, '第一幕：點擊發光的桃花瓣，認識「落英、異、窮」。'),
    h('li', {}, '第二幕（穿洞）：空白鍵跳過岩石、↓ 鍵（按住）蹲過鐘乳石；手機使用「跳」「蹲」按鈕。'),
    h('li', {}, '第三幕（尋物）：依課文提示找景物；可放大、拖曳、按「給我提示」，不限時。'),
    h('li', {}, '第四幕（朝代）：把卷軸拖到格子（或點選卷軸再點格子），排出先後順序。'),
    h('li', {}, '第五幕：五題三選一，第一次的選擇就是答案，不限時。'),
    h('li', {}, '右上角 ☰ 可隨時暫停、查看古今對照、調整設定或回首頁；進度會自動存檔。')),
    h('p', { style: { fontSize: '.88em', color: '#7a6553' } }, '建議使用最新版 Chrome、Edge、Safari、Firefox；手機請橫向握持。'),
    h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => mm.close() }, '知道了'))]);
}
export function showAbout() {
  const names = '115-1 人工智慧方法與工具　第六組\n創國四　112ZU1049　鄧家昕\n心理二　114702009　葉宸歆\n心理一　115702003　李研錦\n金融一　115302006　黃玟怡\n金融四　112302025　金志好';
  const mm = modal([h('h2', {}, '製作團隊與素材來源'),
    h('h3', {}, '製作團隊'),
    h('p', { style: { whiteSpace: 'pre-line', lineHeight: 1.9, margin: '.3em 0 .6em' } }, names),
    h('hr'), h('h3', {}, '素材來源與授權'),
    h('ul', { style: { fontSize: '.92em' } },
      h('li', {}, '美術（背景、立繪、小遊戲圖像）：由團隊製作，AI 協助生成。'),
      h('li', {}, '背景音樂 bgm.mp3：由團隊製作，AI 協助生成。'),
      h('li', {}, '音效與環境音：本遊戲以 Web Audio API 即時合成，沒有使用外部音檔。'),
      h('li', {}, '課文與注釋：依團隊提供之《桃花源記》教材文字。'),
      h('li', {}, '字體：使用裝置內建繁體中文字體，未引用外部字型或 CDN。')),
    h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => mm.close() }, '關閉'))]);
}

// ---------- 首頁 ----------
let homeEl = null, homeRain = null;
export function showHome({ onStart, onContinue }) {
  if (homeEl) return; audio.scene('home', { bgm: true, amb: null });
  const prog = store.getProgress(); const canCont = !!prog && (prog.phase === 'summary' || prog.step > 0 || prog.node > 0);
  const musicBtn = h('button', { class: 'btn small', type: 'button', style: { display: 'none' } }, '開啟音樂');
  musicBtn.addEventListener('click', () => { audio.unlock(); musicBtn.style.display = 'none'; });
  const refreshMusic = (st) => { musicBtn.style.display = st.blocked && !st.muted ? '' : 'none'; };
  const off = onAudioState(refreshMusic);
  const el = h('div', { class: 'screen scr-home', role: 'main' });
  el.style.backgroundImage = `url("${A(BG.node1)}")`;
  el.append(h('div', { class: 'shade' }));
  homeRain = petalRain(el, { n: 20 });
  const startBtn = h('button', { class: 'btn primary', type: 'button' }, '開始遊戲');
  const contBtn = h('button', { class: 'btn', type: 'button', disabled: !canCont }, '繼續遊戲');
  startBtn.addEventListener('click', async () => { audio.sfx('confirm'); if (canCont && !(await confirmBox('開始新遊戲', '將重新開始並覆蓋目前的存檔進度（已收藏的結局不會被清除）。', '重新開始'))) return; onStart(); });
  contBtn.addEventListener('click', () => { audio.sfx('confirm'); onContinue(); });
  const mb = (label, fn) => h('button', { class: 'btn', type: 'button', onclick: () => { audio.sfx('tap'); fn(); } }, label);
  el.append(h('div', { class: 'home-wrap' },
    h('div', { class: 'home-title' }, h('h1', {}, '桃花源記'), h('p', {}, '文言文互動冒險')),
    h('div', { class: 'home-menu' }, startBtn, contBtn, mb('結局收藏', () => showBook('collection', { standalone: true })), mb('古今對照書卷', () => showBook('text', { standalone: true })), mb('玩法說明', showHow), mb('音量設定', showSettings), mb('製作團隊與素材來源', showAbout), musicBtn)));
  el.append(h('div', { class: 'home-foot' }, '晉太元中，武陵人捕魚為業。緣溪行，忘路之遠近。', h('div', { style: { marginTop: '.4em', opacity: .85, fontSize: '.9em' } }, '115-1 人工智慧方法與工具　第六組　製作')));
  homeEl = el; pushScreen(el); refreshMusic(audio.state()); startBtn.focus();
  if (store.takeCorruptNotice()) toast('偵測到損毀的存檔資料，已安全重置。');
  if (!store.isStorageOK()) toast('無法使用瀏覽器儲存空間，進度將不會保存（仍可遊玩）。', 4000);
  homeEl._off = off;
}
export function hideHome() { if (!homeEl) return; homeEl._off && homeEl._off(); homeRain && homeRain.stop(0); popScreen(homeEl); homeEl = null; }

// ---------- 頂端按鈕（遊戲中）----------
export function mountTopbar({ onHome }) {
  const tb = $('#topbar'); tb.innerHTML = '';
  muteBtn = h('button', { class: 'icon-btn', type: 'button' }); applyMuteIcon(); muteBtn.addEventListener('click', () => { const s = store.getSettings(); s.muted = !s.muted; store.saveSettings(); audio.applyVolumes(); applyMuteIcon(); audio.sfx('tap'); });
  const menu = h('button', { class: 'icon-btn', type: 'button', 'aria-label': '選單' }, icon('menu'));
  menu.addEventListener('click', () => {
    audio.sfx('tap');
    const mm = modal([h('h2', {}, '暫停'), h('div', { style: { display: 'flex', flexDirection: 'column', gap: '.6em' } },
      h('button', { class: 'btn primary', type: 'button', onclick: () => mm.close() }, '繼續遊戲'),
      h('button', { class: 'btn', type: 'button', onclick: () => { mm.close(); showBook('text', { standalone: true }); } }, '古今對照書卷'),
      h('button', { class: 'btn', type: 'button', onclick: () => { showSettings(); } }, '音量與設定'),
      h('button', { class: 'btn', type: 'button', onclick: showHow }, '玩法說明'),
      h('button', { class: 'btn danger', type: 'button', onclick: () => { mm.close(); onHome(); } }, '回到首頁（進度已自動存檔）'))]);
  });
  tb.append(muteBtn, menu);
}

// ---------- 注釋彈出 ----------
let pop = null;
function showNote(btn, note) {
  pop?.remove(); pop = h('div', { class: 'note-pop', role: 'tooltip' }, h('b', {}, `${note.n} ${note.k}`), '：', note.d); document.body.append(pop);
  const r = btn.getBoundingClientRect(); const pw = pop.offsetWidth, ph = pop.offsetHeight;
  pop.style.left = clamp(r.left + r.width / 2 - pw / 2, 8, innerWidth - pw - 8) + 'px'; pop.style.top = (r.top - ph - 8 > 8 ? r.top - ph - 8 : r.bottom + 8) + 'px';
}
document.addEventListener('pointerdown', (e) => { if (pop && !e.target.closest?.('.nt')) { pop.remove(); pop = null; } }, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && pop) { pop.remove(); pop = null; } });
const annotated = (text) => annotate(text).map((p) => { if (!p.note) return p.text; const b = h('button', { class: 'nt', type: 'button', 'aria-label': `${p.text}：${p.note.d}` }, p.text); b.addEventListener('click', (e) => { e.stopPropagation(); audio.sfx('tap'); showNote(b, p.note); }); return b; });

// ---------- 書卷（結局收藏／古今對照／錯題回顧）----------
export function showBook(tab = 'collection', { standalone = false, onHome, onRestart, journey = false } = {}) {
  const prog = store.getProgress(); const v = prog?.vars || null;
  const el = h('div', { class: 'screen scr-paper', role: 'main' }); const wrap = h('div', { class: 'paper-wrap' }); el.append(wrap);
  let cur = tab, segSel = 0;
  const body = h('div');
  const close = () => { popScreen(el); };
  const head = h('div', { class: 'paper-head' }, h('h1', {}, journey ? '桃源之旅・旅程回顧' : tab === 'text' ? '古今對照書卷' : '桃源之旅・書卷'));
  if (standalone) head.append(h('button', { class: 'btn', type: 'button', onclick: () => { audio.sfx('tap'); close(); } }, '關閉'));
  const tabsEl = h('div', { class: 'tabs', role: 'tablist' });
  const defs = [['collection', '結局收藏'], ['text', '古今對照'], ['review', '重點詞義與錯題回顧']];
  const tabBtns = defs.map(([k, label]) => { const b = h('button', { class: 'tab', role: 'tab', type: 'button', 'aria-selected': 'false' }, label); b.addEventListener('click', () => { audio.sfx('tap'); cur = k; render(); }); tabsEl.append(b); return [k, b]; });
  // 本輪摘要
  const summary = () => {
    if (!v || (!journey && !prog)) return h('p', { style: { color: '#7a6553' } }, '尚未開始本輪旅程。你仍可閱讀古今對照書卷與收藏。');
    const fc = store.firstCorrectCount(v), ac = store.answeredCount(v);
    const e = v.ending ? ENDINGS[v.ending] : null;
    const st = (n, l) => h('div', { class: 'stat' }, h('b', {}, n), h('span', {}, l));
    return h('div', {},
      h('p', { style: { margin: '.2em 0' } }, e ? ['本輪結局：', h('b', {}, e.name), h('span', { class: `tag ${e.origin ? 'orig' : 'new'}` }, e.type)] : '本輪結局：尚未完成'),
      h('div', { class: 'stat-grid' }, st(v.fishCount == null ? '未完成' : v.fishCount + ' 組', '捕魚數量'), st(`${(v.petals || []).length}/3`, '花瓣詞義'), st(`${(v.hunt || []).length}/4`, '桃源尋物'),
        st(v.dynastyDone ? '已完成' : '未完成', '朝代排序'), st(v.caveDone ? '已完成' : '未完成', '側身穿洞'), st(ac ? `${fc}/5` : '未作答', ac && ac < 5 ? `五題首次正確（已答 ${ac} 題）` : '五題首次正確')));
  };
  const renderCollection = () => {
    const col = store.getCollection(); const n = store.ownedEndings().length;
    const d = h('div', {}, h('p', {}, h('b', {}, `正式結局收集 ${n}/3`), n === 0 ? '　尚無結局紀錄——走完一條路線就會收進這裡。' : ''));
    const cards = h('div', { class: 'end-cards' });
    ['A', 'B', 'C'].forEach((k) => {
      const e = ENDINGS[k], own = !!col.endings[k];
      if (own) cards.append(h('div', { class: 'end-card' }, h('div', { class: 'pic', style: { backgroundImage: `url("${A(e.bg)}")` } }), h('div', { class: 'body' }, h('h3', {}, e.name), h('span', { class: `tag ${e.origin ? 'orig' : 'new'}` }, e.type), h('p', { style: { margin: '.4em 0' } }, e.brief), h('button', { class: 'btn small', type: 'button', onclick: () => showEndingReview(k) }, '回顧'))));
      else cards.append(h('div', { class: 'end-card locked' }, h('div', { class: 'pic' }, icon('lock')), h('div', { class: 'body' }, h('h3', {}, '？？？'), h('p', { style: { color: '#9a8566', margin: '.2em 0' } }, '尚未解鎖'))));
    });
    d.append(cards);
    if (col.egg) d.append(h('div', { class: 'scroll-card', style: { marginTop: '1em' } }, h('span', { class: 'tag egg' }, '彩蛋・不計入結局'), h('b', {}, ' 回家洗洗睡'), h('p', { style: { margin: '.3em 0 0' } }, '捕魚哪有睡覺香！（你在序章選了折返回家。）')));
    return d;
  };
  const showEndingReview = (k) => { const e = ENDINGS[k]; const mm = modal([h('h2', {}, e.name), h('span', { class: `tag ${e.origin ? 'orig' : 'new'}` }, e.type), h('p', {}, e.brief), h('p', { style: { color: '#7a6553', fontSize: '.9em' } }, e.note), supplementBox(!e.origin), h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => mm.close() }, '關閉'))]); };
  const renderText = () => {
    const d = h('div'); const ctrl = h('div', { class: 'seg-ctrl' }, h('span', { style: { fontWeight: 700 } }, '閱讀範圍：'));
    const chips = ['全篇', ...SEGMENTS.map((s) => String(s.id))].map((lbl, i) => { const b = h('button', { class: 'chip', type: 'button', 'aria-pressed': String(segSel === i), 'aria-label': i ? `第${i}段` : '全篇' }, lbl); b.addEventListener('click', () => { segSel = i; render(); }); ctrl.append(b); });
    d.append(ctrl, h('p', { style: { fontSize: '.85em', color: '#7a6553', margin: '.2em 0' } }, '點擊有紅色虛線的詞語可看注釋。「悉如外人」＝全像外地人（漁人眼中的外地人）；「與外人間隔」「不足為外人道也」的外人＝桃花源外界的人。'));
    SEGMENTS.filter((s) => !segSel || s.id === segSel).forEach((s) => d.append(h('div', { class: 'scroll-card' }, h('div', { style: { color: '#7a6553', fontSize: '.85em', letterSpacing: '.15em' } }, `第 ${s.id} 段｜${s.node}`),
      h('div', { class: 'text-cols' }, h('div', { class: 'col-t' }, h('span', { class: 'col-label' }, '原文'), annotated(s.t)), h('div', { class: 'col-b' }, h('span', { class: 'col-label' }, '白話'), s.b)))));
    return d;
  };
  const supplementBox = (isNew) => h('div', {}, h('div', { class: 'orig-t', style: { fontFamily: 'var(--serif)', background: '#fbf5e8', border: '1px solid #dfc6a0', borderRadius: '.6em', padding: '.6em .9em', margin: '.4em 0' } }, ENDING_SUPPLEMENT.original), h('div', { class: 'gloss-t', style: { borderLeft: '.3em solid #a5c6c5', paddingLeft: '.7em', color: '#7a6553' } }, ENDING_SUPPLEMENT.gloss));
  const renderReview = () => {
    const d = h('div'); d.append(h('h2', { style: { fontFamily: 'var(--serif)', color: 'var(--wood)', margin: '.2em 0' } }, '本輪五題回顧'));
    const ans = v?.quiz || [null, null, null, null, null];
    if (!ans.some(Boolean)) d.append(h('p', { style: { color: '#7a6553' } }, '本輪尚未作答。下面的題目可以先練習（練習不會記入成績）。'));
    const order = QUIZ.map((q, i) => i).sort((a, b) => (ans[a] && !ans[a].correct ? 0 : 1) - (ans[b] && !ans[b].correct ? 0 : 1));
    order.forEach((i) => {
      const q = QUIZ[i], a = ans[i]; const L = ['A', 'B', 'C'];
      const item = h('div', { class: `wrong-item${a && !a.correct ? ' bad' : ''}` }, h('b', {}, `第 ${q.id} 題｜${q.tag}　`), a ? h('span', { class: `tag ${a.correct ? 'orig' : 'new'}` }, a.correct ? '第一次就答對' : '第一次答錯') : h('span', { class: 'tag egg' }, '尚未作答'), h('p', { style: { margin: '.3em 0', fontFamily: 'var(--serif)' } }, q.q));
      q.opts.forEach((t, n) => item.append(h('div', { class: `opt-line${n === q.ans ? ' right' : ''}${a && a.pick === n ? ' mine' : ''}` }, `${L[n]}. ${t}`, n === q.ans ? '　✔ 正解' : '', a && a.pick === n ? '　← 你的第一次答案' : '')));
      item.append(h('p', { style: { margin: '.3em 0', fontSize: '.92em' } }, '解析：' + q.exp));
      const pr = h('div'); const pb = h('button', { class: 'btn small', type: 'button' }, '再練習一次（不計分）');
      pb.addEventListener('click', () => { pb.remove(); pr.append(h('div', { style: { display: 'flex', gap: '.4em', flexWrap: 'wrap' } }, q.opts.map((t, n) => { const b = h('button', { class: 'q-opt', type: 'button', style: { flex: '1 1 10em' } }, `${L[n]}. ${t}`); b.addEventListener('click', () => { pr.querySelectorAll('button').forEach((x) => (x.disabled = true)); b.classList.add(n === q.ans ? 'right' : 'wrong'); audio.sfx(n === q.ans ? 'ok' : 'wrong'); pr.append(h('p', {}, n === q.ans ? '答對了！（練習不會改變你的首次作答成績）' : `再想想，正確答案是 ${L[q.ans]}。（練習不會改變你的首次作答成績）`)); }); return b; }))); });
      item.append(pr, pb); d.append(item);
    });
    d.append(h('h2', { style: { fontFamily: 'var(--serif)', color: 'var(--wood)', margin: '1em 0 .3em' } }, '重點詞義（課文注釋）'));
    d.append(h('div', { class: 'scroll-card' }, NOTES.map((n) => h('p', { style: { margin: '.3em 0' } }, h('b', { style: { color: 'var(--red)' } }, `${n.n} ${n.k}`), '：', n.d))));
    return d;
  };
  const foot = h('div', { class: 'row', style: { display: 'flex', gap: '.6em', justifyContent: 'center', flexWrap: 'wrap', marginTop: '1.4em' } });
  if (journey) {
    foot.append(h('button', { class: 'btn primary', type: 'button', onclick: async () => { if (await confirmBox('重新開始', '將開始新的一輪旅程（已收藏的結局會保留）。', '重新開始')) { popScreen(el); onRestart(); } } }, '重新開始'),
      h('button', { class: 'btn', type: 'button', onclick: () => { audio.sfx('tap'); cur = 'text'; segSel = 0; render(); scrollTo0(); } }, '閱讀原文'),
      h('button', { class: 'btn', type: 'button', onclick: () => { popScreen(el); onHome(); } }, '返回首頁'));
  } else if (standalone) foot.append(h('button', { class: 'btn primary', type: 'button', onclick: close }, '關閉返回'));
  const scrollTo0 = () => el.scrollTo({ top: 0, behavior: store.getSettings().reduceMotion ? 'auto' : 'smooth' });
  function render() {
    tabBtns.forEach(([k, b]) => b.setAttribute('aria-selected', String(k === cur)));
    body.replaceChildren(cur === 'collection' ? renderCollection() : cur === 'text' ? renderText() : renderReview());
  }
  wrap.append(head, h('div', {}, summary()), tabsEl, body, foot); render();
  pushScreen(el);
  if (standalone) { el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modalCount) close(); }); }
  el.tabIndex = -1; el.focus({ preventScroll: true });
  return { el, close };
}
