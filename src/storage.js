// 저온 저장고 용량: 기본(증설·신축 포함) × 저장고 확장 스킬 배수
// 스킬 0단계 = 1배, 1단계 = 2배, 2단계 = 3배. 옛 저장에 스킬 키가 없으면 1배.

export const STORAGE_SKILL_MAX = 2;
export const STORAGE_MULT = [1, 2, 3];
export const COOLER_BASE = 200;
export const COOLER_PLUS = 500;
export const COOLER_ADD = 250;

export function storageSkillLevel(skill) {
  const n = Number(skill);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(STORAGE_SKILL_MAX, Math.floor(n));
}

export function storageMultiplier(skill) {
  return STORAGE_MULT[storageSkillLevel(skill)];
}

export function coolerBaseCap({ coolerPlus = false, extraCoolers = 0 } = {}) {
  const extra = Math.max(0, extraCoolers | 0);
  return (coolerPlus ? COOLER_PLUS : COOLER_BASE) + extra * COOLER_ADD;
}

export function coolerCapacity({ coolerPlus = false, extraCoolers = 0, storageSkill = 0 } = {}) {
  return coolerBaseCap({ coolerPlus, extraCoolers }) * storageMultiplier(storageSkill);
}
