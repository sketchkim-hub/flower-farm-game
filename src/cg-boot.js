// CrazyGames 판 시작점: SDK 초기화를 먼저 기다린 뒤 게임을 불러옴
// (언어·저장을 SDK 기준으로 정해야 해서, 게임 모듈보다 먼저 실행)
import { initCrazyGames, cg } from './crazygames.js';

initCrazyGames().then(() => {
  cg.loadingStart();
  return import('./main.js');
}).catch((e) => {
  console.error(e);
  const m = document.getElementById('loadmsg');
  if (m) m.textContent = 'Failed to start the game: ' + (e && e.message);
});
