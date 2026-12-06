// 節點5：桃源憶昔（五題三選一；首次作答鎖定；不限時）
import { h } from '../util.js';
import { audio } from '../audio.js';
import { stage } from '../stage.js';
import { QUIZ } from '../data.js';

export const quizTest = {};
export async function play(ctx) {
  const vars = ctx.vars; const scope = ctx.scope; const L = ['A', 'B', 'C'];
  return stage.wait(async (resolve) => {
    stage.clearZone(); stage.clearGame();
    let i = vars.quiz.findIndex((a) => !a); if (i < 0) { resolve({ done: true }); return; }
    const showQ = async () => {
      const q = QUIZ[i]; const done = vars.quiz[i];
      await stage.bg(q.bg, 'cross'); await stage.chars(q.chars || []); if (done && q.afterChars) await stage.chars(q.afterChars);
      const dots = h('span', { class: 'dots', 'aria-hidden': 'true' }); for (let n = 0; n < 5; n++) dots.append(h('i', { class: n < i ? 'on' : '' }));
      const opts = h('div', { class: 'quiz-opts', role: 'group', 'aria-label': '選項' }); const exp = h('div'); const nav = h('div', { style: { display: 'flex', justifyContent: 'flex-end' } });
      const card = h('div', { class: 'quiz' }, h('div', { class: 'quiz-h' }, h('span', {}, `第 ${q.id} 題｜${q.tag}`), h('span', {}, `${i + 1}/5 `, dots)), h('div', { class: 'quiz-q' }, q.q), opts, exp, nav);
      stage.el.zone.innerHTML = ''; stage.el.zone.append(card);
      const btns = q.opts.map((t, n) => { const b = h('button', { class: 'q-opt', type: 'button' }, h('b', {}, L[n] + '. '), t); b.addEventListener('click', () => choose(n)); opts.append(b); return b; });
      let answered = false;
      const next = h('button', { class: 'btn primary small', type: 'button' }, i === 4 ? '完成測驗' : '下一題');
      next.addEventListener('click', () => { if (next.disabled) return; next.disabled = true; stage.keyFn = null; audio.sfx('confirm'); i++; if (i < 5) stage.el.zone.innerHTML = ''; if (i >= 5) { stage.clearZone(); resolve({ done: true }); } else showQ(); });
      const reveal = (n, firstPick) => {
        answered = true; btns.forEach((b, k) => { b.disabled = true; if (k === q.ans) b.classList.add('right'); else if (k === n) b.classList.add('wrong'); });
        const ok = n === q.ans;
        exp.replaceChildren(h('div', { class: 'q-exp' }, h('b', { class: ok ? 'ok' : 'no' }, ok ? '答對了！' : `這題答錯了，正確答案是 ${L[q.ans]}。`), ' ', q.exp));
        nav.replaceChildren(next); next.focus();
        if (q.afterChars) stage.chars(q.afterChars);
      };
      let sel = -1;
      const ok = h('button', { class: 'btn primary small', type: 'button', disabled: true }, '確定答案');
      const choose = (n) => {
        if (answered || vars.quiz[i]) return; sel = n; audio.sfx('tap');
        btns.forEach((b, k) => { b.classList.toggle('sel', k === n); b.setAttribute('aria-pressed', k === n ? 'true' : 'false'); });
        ok.disabled = false; ok.textContent = `確定答案（${L[n]}）`;
      };
      ok.addEventListener('click', () => { if (!ok.disabled && sel >= 0) pick(sel); });
      if (!done) nav.append(ok);
      const pick = (n) => {
        if (answered || vars.quiz[i]) return; // 首答鎖定：不可重答（按下確定後才鎖定）
        vars.quiz[i] = { pick: n, correct: n === q.ans, ts: Date.now() }; ctx.save();
        audio.sfx(n === q.ans ? 'ok' : 'wrong'); reveal(n, true);
      };
      if (done) reveal(done.pick);
      stage.keyFn = (e) => { const k = e.key.toUpperCase(); const n = ['1', '2', '3'].includes(k) ? +k - 1 : ['A', 'B', 'C'].indexOf(k); if (!answered && n >= 0 && n < 3) { e.preventDefault(); choose(n); } else if (!answered && e.key === 'Enter' && sel >= 0) { e.preventDefault(); pick(sel); } };
    };
    quizTest.next = () => i;
    showQ();
  });
}
