// CrazyGames 판 빌드용 빈 모듈: Capacitor·AdMob 코드를 묶음에서 빼기 위함 (vite.config.js 의 alias)
export const Capacitor = { isNativePlatform: () => false, getPlatform: () => 'web' };
export const AdMob = null;
export const BannerAdPosition = {};
