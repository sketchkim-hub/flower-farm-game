// 플레이어 기기의 현지 달력 날짜. 출석·특별 주문은 게임 속 하루가 아니라 이 날짜를 씁니다.

export function localDateKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseLocalDateKey(key) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ''));
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  if (d.getFullYear() !== +m[1] || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[3]) return null;
  return d;
}

export function addLocalDays(key, n) {
  const d = parseLocalDateKey(key);
  if (!d) return '';
  d.setDate(d.getDate() + n);
  return localDateKey(d);
}

export function isNextLocalDay(prev, next) {
  return !!prev && !!next && addLocalDays(prev, 1) === next;
}

export function msUntilLocalMidnight(now = new Date()) {
  const d = now instanceof Date ? now : new Date(now);
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0);
  return Math.max(0, next.getTime() - d.getTime());
}

export function formatRemainUntilMidnight(now = new Date()) {
  const ms = msUntilLocalMidnight(now);
  const totalMin = Math.max(1, Math.ceil(ms / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h <= 0) return `${m}분`;
  if (m === 0) return `${h}시간`;
  return `${h}시간 ${m}분`;
}
