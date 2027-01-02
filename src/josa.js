// 한글 조사: 마지막 글자의 받침 여부로 이/가, 을/를, 은/는, 으로/로를 고릅니다.

const HANGUL_BASE = 0xac00;
const HANGUL_END = 0xd7a3;
const DIGIT_BATCHIM = new Set(['0', '1', '3', '6', '7', '8']); // 영일삼육칠팔
const DIGIT_RIEUL = new Set(['1', '7', '8']); // 일칠팔

function lastMeaningful(word) {
  const s = String(word || '').trim();
  for (let i = s.length - 1; i >= 0; i--) {
    const ch = s[i];
    const code = ch.charCodeAt(0);
    if (code >= HANGUL_BASE && code <= HANGUL_END) {
      const jong = (code - HANGUL_BASE) % 28;
      return { batchim: jong !== 0, rieul: jong === 8 };
    }
    if (ch >= '0' && ch <= '9') return { batchim: DIGIT_BATCHIM.has(ch), rieul: DIGIT_RIEUL.has(ch) };
    if (/[A-Za-z]/.test(ch)) {
      const lower = ch.toLowerCase();
      return { batchim: !'aeiou'.includes(lower), rieul: lower === 'l' };
    }
  }
  return { batchim: false, rieul: false };
}

export function hasBatchim(word) {
  return lastMeaningful(word).batchim;
}

export function josa(word, pair) {
  const info = lastMeaningful(word);
  if (pair === 'iga') return info.batchim ? '이' : '가';
  if (pair === 'eul') return info.batchim ? '을' : '를';
  if (pair === 'eun') return info.batchim ? '은' : '는';
  if (pair === 'gwa') return info.batchim ? '과' : '와';
  if (pair === 'ro') {
    if (!info.batchim || info.rieul) return '로';
    return '으로';
  }
  return pair;
}

export function withJosa(word, pair) {
  const name = String(word || '');
  return `${name}${josa(name, pair)}`;
}
