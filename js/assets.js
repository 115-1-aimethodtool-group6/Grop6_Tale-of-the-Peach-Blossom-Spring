import { WEBP } from './webp-list.js';
/** 回傳實際載入路徑：大圖優先使用 WebP 衍生檔（原 PNG 保留）。 */
export const A = (p) => (WEBP.has(p) ? p.replace(/\.png$/, '.webp') : p);
const cache = new Map();
export function loadImg(path) {
  const src = A(path);
  if (cache.has(src)) return cache.get(src);
  const p = new Promise((res) => {
    const im = new Image(); im.decoding = 'async';
    im.onload = () => res(im);
    im.onerror = () => { console.warn('素材載入失敗', src); res(null); };
    im.src = src;
  });
  cache.set(src, p); return p;
}
export const preload = (list) => Promise.all(list.map(loadImg));
