// 구글 플레이 인앱 리뷰 (안드로이드 앱 전용)
//
// 정책 (Play In-App Review):
// - 평점을 고르게 하거나 리뷰를 부탁하는 사전 질문을 띄우지 않는다.
// - 리뷰와 보상(돈, 보석, 아이템)을 연결하지 않는다.
// - Play가 시트를 거절해도 오류 토스트·대화상자를 띄우지 않는다. 호출은 조용히 끝난다.
// - 웹·안드로이드가 아닌 곳에서는 아무것도 하지 않고, 예외를 던지지 않는다.
//
// 호출 시점(게임): 레벨 2 이상에서 꽃다발 판매, 시장 납품, 누적 2속 이상 판매, 레벨업 중
// 하나가 일어난 뒤. 창·튜토리얼이 열려 있으면 게임 쪽이 닫힐 때까지 미룬다.
// 저장 키 kkotgil_review_prompt_v1: 시도 사이 60일, 평생 3번.

import { Capacitor, registerPlugin } from '@capacitor/core';

export const REVIEW_STORAGE_KEY = 'kkotgil_review_prompt_v1';
export const REVIEW_COOLDOWN_MS = 60 * 24 * 60 * 60 * 1000;
export const REVIEW_MAX_ATTEMPTS = 3;
export const REVIEW_MIN_LEVEL = 2;
export const REVIEW_MIN_SALES = 2;

const InAppReview = registerPlugin('InAppReview', {
  web: () => ({
    async requestReview() {
      // 브라우저·데스크톱에는 Play 리뷰 시트가 없다.
    },
  }),
});

export function emptyReviewState() {
  return { attempts: 0, lastAt: 0 };
}

function defaultStorage() {
  try {
    if (typeof localStorage !== 'undefined' && localStorage) return localStorage;
  } catch { /* 저장소 없음 */ }
  return null;
}

export function loadReviewState(storage = defaultStorage()) {
  const empty = emptyReviewState();
  try {
    const raw = storage?.getItem?.(REVIEW_STORAGE_KEY);
    if (!raw || typeof raw !== 'string') return empty;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return empty;
    const attempts = Number(data.attempts);
    const lastAt = Number(data.lastAt);
    return {
      attempts: Number.isFinite(attempts) && attempts > 0 ? Math.floor(attempts) : 0,
      lastAt: Number.isFinite(lastAt) && lastAt > 0 ? lastAt : 0,
    };
  } catch {
    return empty;
  }
}

export function saveReviewState(state, storage = defaultStorage()) {
  const next = {
    attempts: Math.max(0, Math.floor(Number(state?.attempts) || 0)),
    lastAt: Math.max(0, Number(state?.lastAt) || 0),
  };
  storage?.setItem?.(REVIEW_STORAGE_KEY, JSON.stringify(next));
  return next;
}

// 레벨 2 이상이고, 꽃다발 판매·시장 납품·누적 2속 판매·레벨업 중 하나
export function isReviewMilestone(milestone) {
  if (!milestone || typeof milestone !== 'object') return false;
  const level = Number(milestone.level);
  if (!Number.isFinite(level) || level < REVIEW_MIN_LEVEL) return false;
  const sales = Number(milestone.sales);
  const enoughSales = Number.isFinite(sales) && sales >= REVIEW_MIN_SALES;
  return milestone.bouquetSale === true
    || milestone.marketDelivery === true
    || milestone.leveledUp === true
    || enoughSales;
}

// 'cap' | 'cooldown' | null
export function reviewDenialReason(state, now) {
  const attempts = Number(state?.attempts) || 0;
  if (attempts >= REVIEW_MAX_ATTEMPTS) return 'cap';
  const lastAt = Number(state?.lastAt) || 0;
  const t = Number(now);
  if (lastAt > 0 && Number.isFinite(t) && t - lastAt < REVIEW_COOLDOWN_MS) return 'cooldown';
  return null;
}

export function detectReviewPlatform() {
  try {
    const platform = Capacitor?.getPlatform?.();
    return platform || 'web';
  } catch {
    return 'web';
  }
}

async function defaultRequestNative() {
  if (detectReviewPlatform() !== 'android') return;
  await InAppReview.requestReview();
}

// 조건을 만족할 때만 네이티브를 부른다. 어떤 실패도 던지지 않는다.
// 반환 reason: unsupported | busy | milestone | cap | cooldown | requested | error
export async function maybeRequestReview(input = {}) {
  const requestNative = typeof input.requestNative === 'function' ? input.requestNative : defaultRequestNative;
  try {
    const storage = input.storage || defaultStorage();
    const now = Number.isFinite(input.now) ? input.now : Date.now();
    const platform = input.platform || detectReviewPlatform();
    if (platform !== 'android') return { requested: false, reason: 'unsupported' };
    if (input.uiBlocked) return { requested: false, reason: 'busy' };
    if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
      return { requested: false, reason: 'error' };
    }
    const milestone = input.milestone && typeof input.milestone === 'object' ? input.milestone : {};
    if (!isReviewMilestone(milestone)) return { requested: false, reason: 'milestone' };
    const state = loadReviewState(storage);
    const denial = reviewDenialReason(state, now);
    if (denial) return { requested: false, reason: denial, state };
    const next = saveReviewState({ attempts: state.attempts + 1, lastAt: now }, storage);
    await requestNative();
    return { requested: true, reason: 'requested', state: next };
  } catch {
    return { requested: false, reason: 'error' };
  }
}
