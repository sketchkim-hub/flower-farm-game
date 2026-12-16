// 저장소: 보통은 브라우저 localStorage 그대로.
// CrazyGames 판에서 SDK 데이터 모듈을 쓸 수 있으면 같은 키로 그쪽에 저장 (로그인하면 기기 간 동기화).
// 데이터 모듈이 꺼져 있거나 오류가 나면 localStorage 로 돌아감.
// 주의: 메서드 안에서 localStorage 를 꺼내므로, 저장소가 막힌 환경에서는 예전처럼 호출한 곳의 try/catch 로 오류가 감.
import { CG, cg } from './crazygames.js';

function sdkData() { return CG ? cg.data : null; }

export const store = {
  getItem(k) {
    const d = sdkData();
    if (d) try { return d.getItem(k); } catch { /* 데이터 모듈 꺼짐 → localStorage */ }
    return localStorage.getItem(k);
  },
  setItem(k, v) {
    const d = sdkData();
    if (d) try { d.setItem(k, String(v)); return; } catch { /* 데이터 모듈 꺼짐 → localStorage */ }
    localStorage.setItem(k, v);
  },
  removeItem(k) {
    const d = sdkData();
    if (d) try { d.removeItem(k); return; } catch { /* 데이터 모듈 꺼짐 → localStorage */ }
    localStorage.removeItem(k);
  },
};
