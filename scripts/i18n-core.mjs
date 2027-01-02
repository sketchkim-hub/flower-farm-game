// 소스의 한글 문자열 → __t("키", [값...]) 로 바꾸는 변환 (빌드 때 Vite 플러그인, 키 뽑기 스크립트가 함께 씀)
// 키 = 한글 원문 (템플릿의 ${...} 자리는 {0}, {1} …). 번역은 src/i18n/<언어>.json { "원문": "번역" }
import * as acorn from 'acorn';
import * as walk from 'acorn-walk';

const HANGUL = /[가-힣]/;
export const I18N_FILES = /src[\\/](main|data|economy|audio|ads|world|shopUI|gemShop|iapProducts|checkin|dailyOrders|localDate|workers|smartfarm|smartfarmWorld|smartfarmUI|character|characterUI)\.js$/;

// 한 파일을 변환. keys(Set)가 있으면 찾은 키를 모음
export function transformI18n(code, keys = null) {
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
  const lines = code.split('\n');
  const ignoredLine = (n) => /i18n-ignore/.test(lines[n.loc.start.line - 1] || '');
  // 바꿀 후보: 한글이 든 문자열·템플릿 (import 경로, 객체 키, i18n-ignore 줄은 제외)
  const nodes = [];
  walk.fullAncestor(ast, (node, _st, anc) => {
    const parent = anc[anc.length - 2];
    if (node.type === 'Literal' && typeof node.value === 'string' && HANGUL.test(node.value)) {
      if (parent && (parent.type === 'ImportDeclaration' || parent.type === 'ExportNamedDeclaration')) return;
      if (parent && parent.type === 'Property' && parent.key === node && !parent.computed) return;
      if (ignoredLine(node)) return;
      nodes.push(node);
    } else if (node.type === 'TemplateLiteral' && node.quasis.some((q) => HANGUL.test(q.value.cooked || ''))) {
      if (parent && parent.type === 'TaggedTemplateExpression') return;
      if (ignoredLine(node)) return;
      nodes.push(node);
    }
  });
  nodes.sort((a, b) => a.start - b.start);
  const keyOf = (n) => (n.type === 'Literal' ? n.value : n.quasis.map((q, i) => q.value.cooked + (i < n.expressions.length ? `{${i}}` : '')).join(''));
  // 범위 안의 최상위 후보만 골라 뒤에서부터 바꿈 (식 안에 든 템플릿은 재귀로)
  function rewrite(start, end) {
    let out = code.slice(start, end);
    const top = [];
    for (const n of nodes) {
      if (n.start < start || n.end > end) continue;
      if (top.length && n.start < top[top.length - 1].end) continue;   // 앞 후보 안에 든 것
      top.push(n);
    }
    for (let i = top.length - 1; i >= 0; i--) {
      const n = top[i];
      const key = keyOf(n);
      if (keys) keys.add(key);
      const args = n.type === 'TemplateLiteral' ? n.expressions.map((e) => rewrite(e.start, e.end)) : [];
      const call = `__t(${JSON.stringify(key)}${args.length ? `, [${args.join(', ')}]` : ''})`;
      out = out.slice(0, n.start - start) + call + out.slice(n.end - start);
    }
    return out;
  }
  return rewrite(0, code.length);
}

// index.html 의 화면 글자 (태그 사이 텍스트, title·placeholder·aria-label)
export function htmlKeys(html) {
  const keys = new Set();
  const body = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<noscript[\s\S]*?<\/noscript>/g, '');
  for (const m of body.matchAll(/>([^<>]+)</g)) { const t = m[1].trim(); if (HANGUL.test(t)) keys.add(t); }
  for (const m of body.matchAll(/(?:title|placeholder|aria-label)="([^"]+)"/g)) if (HANGUL.test(m[1])) keys.add(m[1]);
  return keys;
}
