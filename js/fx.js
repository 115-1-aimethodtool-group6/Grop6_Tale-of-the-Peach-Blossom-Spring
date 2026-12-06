import { h, rand, pick } from './util.js';
import { A } from './assets.js';
import { getSettings } from './storage.js';
const P = ['assets/minigames/fishing/objects/petal_01.png', 'assets/minigames/fishing/objects/petal_02.png', 'assets/minigames/fishing/objects/petal_03.png'];
/** 桃花飄落粒子（CSS 動畫）。減少動態效果時不產生。 */
export function petalRain(host, { n = 18, dur = [9, 15], size = [16, 34], cls = '' } = {}) {
  if (getSettings().reduceMotion) return { stop() {} };
  const wrap = h('div', { class: 'petal-rain ' + cls, 'aria-hidden': 'true' }); host.append(wrap);
  for (let i = 0; i < n; i++) {
    const d = rand(dur[0], dur[1]);
    const im = h('img', { src: A(pick(P)), alt: '', draggable: 'false' });
    im.style.cssText = `left:${rand(0, 100)}%;width:${rand(size[0], size[1])}px;--dur:${d}s;--delay:${-rand(0, d)}s;--sx:${rand(-120, 90)}px;--rot:${rand(180, 540)}deg`;
    wrap.append(im);
  }
  return { stop(fade = 1200) { wrap.style.transition = `opacity ${fade}ms`; wrap.style.opacity = 0; setTimeout(() => wrap.remove(), fade + 50); } };
}
