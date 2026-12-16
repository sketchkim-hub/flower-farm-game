// 다국어: 소스의 한글 문장이 키, 번역은 <언어>.json. 언어를 바꾸면 새로고침해서 모든 글을 다시 만듦
import en from './en.json' with { type: 'json' };

export const LANGS = { ko: '한국어', en: 'English' };
const DICT = { en };
const KEY = 'flowerfarm-lang';
export const lang = (() => {
  try { const v = localStorage.getItem(KEY); if (v && LANGS[v]) return v; } catch { /* 저장소 없음 */ }
  if (typeof __CRAZYGAMES__ !== 'undefined' && __CRAZYGAMES__) return 'en';   // CrazyGames 판: 영어 기본 (🌐 로 한국어 선택 가능)
  const nav = typeof navigator === 'undefined' ? 'ko' : (navigator.languages && navigator.languages[0]) || navigator.language || 'ko';   // 빌드 스크립트(Node)에서는 한국어
  return nav.toLowerCase().startsWith('ko') ? 'ko' : 'en';
})();
export function setLang(l) {
  try { localStorage.setItem(KEY, l); } catch { /* 저장소 없음 */ }
  location.reload();
}
export function __t(key, args) {
  let s = lang === 'ko' ? key : (DICT[lang] && DICT[lang][key]) || key;
  if (args) s = s.replace(/\{(\d+)\}/g, (m, i) => (args[i] === undefined || args[i] === null ? '' : args[i]));
  return s;
}
// index.html 에 박힌 글자 바꾸기 (태그 사이 글, title·placeholder·aria-label)
const HANGUL = /[가-힣]/;
export function translateDom(root = document.body) {
  document.documentElement.lang = lang;
  if (lang === 'ko') return;
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts = [];
  while (tw.nextNode()) texts.push(tw.currentNode);
  for (const n of texts) {
    const raw = n.nodeValue, t = raw.trim();
    if (!t || !HANGUL.test(t)) continue;
    const tr = DICT[lang][t];
    if (tr) n.nodeValue = raw.replace(t, tr);
  }
  for (const el of root.querySelectorAll('[title], [placeholder], [aria-label]')) {
    for (const a of ['title', 'placeholder', 'aria-label']) {
      const v = el.getAttribute(a);
      if (v && HANGUL.test(v) && DICT[lang][v]) el.setAttribute(a, DICT[lang][v]);
    }
  }
}
