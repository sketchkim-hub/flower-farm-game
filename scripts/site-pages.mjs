// 사이트 안내 페이지 만들기 (애드센스 심사용 콘텐츠 · 정책 페이지)
// 실행: npm run pages  → public/*.html 생성 (빌드할 때 자동 실행)
// 문의 이메일·도메인은 site.config.json 에서 바꿉니다.
import { writeFileSync, readFileSync, existsSync, rmSync, mkdirSync } from 'node:fs';
const argv = process.argv.slice(2);
const STEAM_PAGES = argv.includes('--steam');
const OUT_DIR = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : 'public';
import { FLOWERS, SEASONS } from '../src/data.js';
import { MARKET_REF, SEASONAL, EVENTS } from '../src/economy.js';
import { NEWS, FAQ } from './site-news.mjs';
import { FLOWER_ARTICLES, GUIDES } from './site-content.mjs';
import { MARKET_SOURCE, MARKET_FLOWERS, MARKET_POSTS } from './site-market.mjs';

const cfg = existsSync('site.config.json') ? JSON.parse(readFileSync('site.config.json', 'utf8')) : {};
const SITE = cfg.siteUrl || 'https://flowerpathfarm.com/';
const CONTACT = cfg.contactEmail || '';
const ISSUES = 'https://github.com/sketchkim-hub/flower-farm-game/issues';
const UPDATED = cfg.updated || new Date().toISOString().slice(0, 10);
const won = (n) => `${Math.round(n).toLocaleString('ko-KR')}원`;

const NAV = [['index.html', '🎮 게임하기'], ['news.html', '📢 공지사항'], ['about.html', '게임 소개'], ['guide.html', '플레이 가이드'], ['guides.html', '재배 노트'], ['flowers.html', '절화 도감'], ['market.html', '양재 시세'], ['faq.html', '자주 묻는 질문'], ['community.html', '커뮤니티']];
const flowerFile = (k) => `flower-${k}.html`;
const marketFile = (id) => `market-${id}.html`;
function navCurrent(file, href) {
  if (href === file) return true;
  if (href === 'flowers.html' && file.startsWith('flower-')) return true;
  if (href === 'guides.html' && file.startsWith('guide-') && file !== 'guide.html') return true;
  if (href === 'market.html' && file.startsWith('market-')) return true;
  return false;
}
function page(file, title, desc, body) {
  const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · 꽃길농장</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${SITE}${file}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="꽃길농장">
<meta property="og:title" content="${title} · 꽃길농장">
<meta property="og:description" content="${desc}">
<meta property="og:image" content="${SITE}img/ingame_field.jpg">
<link rel="stylesheet" href="site.css">
<!--ADSENSE_HEAD-->
</head>
<body>
<header class="top"><a class="logo" href="index.html">🌷 꽃길농장</a>
<nav>${NAV.map(([h, l]) => `<a href="${h}"${navCurrent(file, h) ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav></header>
<main>
${body}
</main>
<footer>
<nav><a href="news.html">공지사항</a><a href="about.html">게임 소개</a><a href="guide.html">플레이 가이드</a><a href="guides.html">재배 노트</a><a href="flowers.html">절화 도감</a><a href="market.html">양재 시세</a><a href="faq.html">자주 묻는 질문</a><a href="community.html">커뮤니티</a><a href="privacy.html">개인정보처리방침</a><a href="terms.html">이용약관</a><a href="contact.html">문의</a></nav>
<p>© ${new Date().getFullYear()} 꽃길농장 · 3D 화훼 절화 농장 게임. 게임 속 경매 시세는 양재 화훼공판장 공개 자료의 경향을 본뜬 추정치이며 실제 시세와 다를 수 있습니다.</p>
</footer>
</body>
</html>
`;
  // 애드센스 게시자 ID가 있으면 자동 광고 코드를 넣음 (없으면 광고 없음)
  const head = cfg.adsenseClient ? `<meta name="google-adsense-account" content="${cfg.adsenseClient}">\n<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${cfg.adsenseClient}" crossorigin="anonymous"></script>` : '';
  writeFileSync(`${OUT_DIR}/${file}`, html.replace('<!--ADSENSE_HEAD-->', head));
}

// ── Steam(PC) 판: 앱 안에서 여는 정책 페이지만 (한국어 + English), 웹 전용 파일은 빼기 ──
if (STEAM_PAGES) {
  mkdirSync(OUT_DIR, { recursive: true });
  const steamPage = (file, title, body) => writeFileSync(`${OUT_DIR}/${file}`, `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Flower Path Farm (꽃길농장)</title><link rel="stylesheet" href="site.css"></head>
<body><header class="top"><a class="logo" href="index.html">🌷 Flower Path Farm · 꽃길농장</a>
<nav><a href="index.html">← 게임으로 · Back to game</a><a href="privacy.html">개인정보처리방침 · Privacy</a><a href="terms.html">이용약관 · Terms</a></nav></header>
<main>${body}</main>
<footer><p>© ${new Date().getFullYear()} Flower Path Farm (꽃길농장)</p></footer></body></html>
`);
  steamPage('privacy.html', '개인정보처리방침 · Privacy Policy', `
<h1>개인정보처리방침</h1>
<p>시행일: ${UPDATED}</p>
<p>이 방침은 Steam으로 배포되는 PC 판 Flower Path Farm(꽃길농장, 이하 "게임")에 적용됩니다.</p>
<h2>1. 수집하는 정보</h2>
<p>게임은 개인정보를 수집하지 않으며, 게임 운영자의 서버로 어떤 정보도 보내지 않습니다. 회원가입이 없고, 광고·분석 도구·추적 기능이 들어 있지 않습니다.</p>
<h2>2. 저장 정보</h2>
<p>진행 상황(농장 이름, 캐릭터 이름, 진행 기록, 소리·언어 설정)은 이 컴퓨터의 사용자 폴더에만 저장됩니다. Steam 클라우드를 켜 두었다면 같은 정보가 Valve의 Steam 클라우드에 동기화되며, 이는 <a href="https://store.steampowered.com/privacy_agreement/">Steam 개인정보처리방침</a>을 따릅니다.</p>
<h2>3. 아동</h2>
<p>게임은 아동을 포함한 누구의 개인정보도 수집하지 않습니다.</p>
<h2>4. 정보의 삭제</h2>
<p>게임 안의 '💾 저장 → 새 농장 시작하기'로 자동 저장을 지우거나, 게임을 삭제하고 사용자 폴더의 'Flower Path Farm' 폴더를 지우면 모든 정보가 지워집니다.</p>
<h2>5. 문의</h2>
<p>Steam 상점 페이지의 커뮤니티 토론 게시판으로 문의해 주세요.</p>
<hr>
<h1>Privacy Policy</h1>
<p>Effective: ${UPDATED}</p>
<p>This policy applies to the PC version of Flower Path Farm (꽃길농장, "the Game") distributed on Steam.</p>
<h2>1. Information we collect</h2>
<p>The Game does not collect personal information and sends nothing to the developer's servers. There are no accounts, ads, analytics or tracking.</p>
<h2>2. Saved data</h2>
<p>Your progress (farm and character names, game records, sound and language settings) is stored only in your user folder on this computer. If Steam Cloud is enabled, the same data is synced to Valve's Steam Cloud under the <a href="https://store.steampowered.com/privacy_agreement/">Steam Privacy Policy</a>.</p>
<h2>3. Children</h2>
<p>The Game collects no personal information from anyone, including children.</p>
<h2>4. Deleting data</h2>
<p>Use '💾 Save → Start a new farm' to erase the auto-save, or uninstall the Game and delete the 'Flower Path Farm' folder in your user folder to remove everything.</p>
<h2>5. Contact</h2>
<p>Please use the community discussions on the Game's Steam store page.</p>
`);
  steamPage('terms.html', '이용약관 · Terms of Use', `
<h1>이용약관</h1>
<p>시행일: ${UPDATED}</p>
<h2>1. 적용</h2>
<p>이 약관은 Steam으로 배포되는 PC 판 Flower Path Farm(꽃길농장)에 적용됩니다. 게임의 구매·환불·계정은 <a href="https://store.steampowered.com/subscriber_agreement/">Steam 이용약관</a>을 따릅니다.</p>
<h2>2. 광고와 결제</h2>
<p>PC(Steam) 판에는 광고가 없고, 게임 안에서 따로 결제하는 항목이 없습니다.</p>
<h2>3. 게임 속 돈과 시세</h2>
<p>게임 속 원화 금액, 경매 시세, 시설 가격은 게임을 위한 가상의 값이며 현금으로 바꿀 수 없습니다. 시세는 실제 공개 자료의 경향을 참고한 추정치로, 실제 거래나 투자 판단의 근거로 쓰면 안 됩니다.</p>
<h2>4. 저장 정보</h2>
<p>진행 상황은 이 컴퓨터(와 선택한 경우 Steam 클라우드)에 저장됩니다. 게임 삭제나 사용자 폴더 정리로 저장이 사라질 수 있으니 필요하면 게임 안의 '저장 코드'로 보관하세요.</p>
<h2>5. 업데이트</h2>
<p>게임은 내용(규칙, 가격, 기능)을 개선하기 위해 Steam 업데이트로 바뀔 수 있습니다.</p>
<h2>6. 책임의 한계</h2>
<p>게임은 있는 그대로 제공되며, 법이 허용하는 범위에서 게임 이용으로 생긴 간접적인 손해에 대해 책임지지 않습니다.</p>
<hr>
<h1>Terms of Use</h1>
<p>Effective: ${UPDATED}</p>
<h2>1. Scope</h2>
<p>These terms apply to the PC version of Flower Path Farm (꽃길농장) distributed on Steam. Purchases, refunds and accounts are governed by the <a href="https://store.steampowered.com/subscriber_agreement/">Steam Subscriber Agreement</a>.</p>
<h2>2. Ads and payments</h2>
<p>The PC (Steam) version contains no ads and no in-game purchases.</p>
<h2>3. In-game money and prices</h2>
<p>All won amounts, auction prices and facility prices in the Game are fictional values for gameplay and cannot be exchanged for money. Prices are estimates inspired by public market trends and must not be used for real trading or investment decisions.</p>
<h2>4. Saved data</h2>
<p>Progress is stored on this computer (and in Steam Cloud if enabled). Uninstalling or cleaning your user folder can remove saves; keep a save code from the in-game save menu if needed.</p>
<h2>5. Updates</h2>
<p>The Game may change through Steam updates to improve its rules, prices and features.</p>
<h2>6. Limitation of liability</h2>
<p>The Game is provided as is. To the extent permitted by law, we are not liable for indirect damages arising from its use.</p>
`);
  // 웹 전용 파일 빼기 (게임 소개·가이드·도감은 웹사이트용 한국어 페이지, 사이트맵·광고 파일)
  for (const f of ['about.html', 'guide.html', 'guides.html', 'flowers.html', 'market.html', 'contact.html', 'news.html', 'faq.html', 'community.html', 'sitemap.xml', 'robots.txt', 'ads.txt', 'app-ads.txt', 'img', ...NEWS.map((n) => `news-${n.id}.html`), ...GUIDES.map((g) => `guide-${g.id}.html`), ...MARKET_POSTS.map((p) => marketFile(p.id)), ...Object.keys(FLOWERS).map((k) => flowerFile(k))]) rmSync(`${OUT_DIR}/${f}`, { recursive: true, force: true });
  console.log('steam pages written to', OUT_DIR);
  process.exit(0);
}

// ── 게임 소개 ──
page('about.html', '게임 소개', '꽃길농장은 봉오리일 때 잘라 파는 3D 화훼 절화 농장 게임입니다. 운영 정보, 플레이 방법, 만든 방식을 안내합니다.', `
<h1>꽃길농장은 어떤 게임인가요?</h1>
<p class="lead">꽃길농장은 꽃을 키워 <b>절화(자른 꽃)</b>로 파는 3D 농장 게임입니다. 씨앗을 심고 물을 주고, 꽃이 <b>봉오리일 때</b> 알맞게 잘라 시장에 내는 실제 화훼 농가의 하루를 작은 디오라마처럼 담았습니다. 웹 브라우저(PC·폰)에서 바로 할 수 있고, 안드로이드 앱으로도 나옵니다.</p>
<figure><img src="img/ingame_field.jpg" alt="꽃길농장 게임 화면: 꽃밭과 농부" loading="lazy" width="1200"><figcaption>앞마당 꽃밭에서 튤립·장미·거베라가 자라는 모습</figcaption></figure>

<h2>운영 정보</h2>
<p>이 웹사이트(<a href="${SITE}">${SITE.replace(/\/$/, '')}</a>)와 게임 꽃길농장은 같은 운영자가 관리합니다. 공개된 이름은 게임 제목과 같고, 영문 이름은 Flower Path Farm입니다. 개인 전화번호나 사업장 주소는 이 사이트에 올려 두지 않았습니다.</p>
<ul>
<li><b>웹에서 플레이</b>: <a href="index.html">flowerpathfarm.com</a> 첫 화면에서 바로 시작합니다. 설치는 필요 없습니다.</li>
<li><b>안드로이드 앱</b>: <a href="https://play.google.com/store/apps/details?id=com.sketchkimhub.kkotgilfarm">구글 플레이의 꽃길농장</a></li>
<li><b>소스와 이슈</b>: <a href="https://github.com/sketchkim-hub/flower-farm-game">GitHub 저장소 sketchkim-hub/flower-farm-game</a></li>
<li><b>문의</b>: <a href="contact.html">문의 페이지</a>에 적어 둔 GitHub 이슈 게시판을 이용합니다.${CONTACT ? ` 이메일 <a href="mailto:${CONTACT}">${CONTACT}</a>로도 받습니다.` : ''}</li>
</ul>
<p>진행 상황은 이용자 기기에만 저장됩니다. 회원가입은 없고, 운영자 서버로 농장 기록을 보내지 않습니다. 자세한 내용은 <a href="privacy.html">개인정보처리방침</a>과 <a href="terms.html">이용약관</a>에 있습니다.</p>

<h2>이런 점이 특별해요</h2>
<ul class="cards">
<li><b>✂️ 봉오리 수확</b><span>절화는 활짝 핀 뒤가 아니라 봉오리 단계에서 잘라야 꽃병에서 오래 갑니다. 게임도 같아서, 봉오리 때 수확하면 최상품(★★★), 만개하면 값이 떨어지고, 더 두면 시들어 버립니다.</span></li>
<li><b>📈 경매 시세 경제</b><span>판매가는 양재 화훼공판장의 경매 방식(원/속, 1속 = 10송이)을 본떠 매일 바뀝니다. 졸업식·어버이날·추석·연말에는 값이 오르고 한여름엔 내려가며, 한꺼번에 많이 팔면 그날 값이 떨어집니다.</span></li>
<li><b>🏡 계절과 시설</b><span>계절마다 키울 수 있는 꽃이 달라집니다. 비닐하우스와 유리온실을 지으면 겨울에도 꽃을 키울 수 있고, 저온 저장고에 넣어 두면 꽃이 천천히 시듭니다.</span></li>
<li><b>👷 사람과 기계</b><span>일꾼을 고용해 물주기·김매기·파종·수확을 맡길 수 있습니다. 수확 일꾼은 최대 4명까지 함께 일하고, 레벨을 올리면 수레가 커집니다. 새참을 챙겨 주면 기분이 좋아져 일을 빨리 하고, 관리기를 사면 시든 밭을 한꺼번에 갈아엎습니다.</span></li>
<li><b>🌀 자연과 함께</b><span>잡초, 서리, 병충해, 고라니·멧돼지, 여름 태풍이 찾아옵니다. 울타리·농약·비닐 터널·온실 보강으로 대비해야 합니다.</span></li>
<li><b>🏔️ 세 가지 난이도</b><span>편하게 꽃만 키우는 '쉬움'부터, 비닐하우스 1,800만원·관리기 350만원 같은 실제 가격과 시설 노후, 세금까지 담은 '현실' 모드까지 고를 수 있습니다.</span></li>
</ul>

<figure><img src="img/ingame_greenhouse.jpg" alt="온실 안에서 꽃을 키우는 장면" loading="lazy" width="1200"><figcaption>온실에서는 계절과 상관없이 재배할 수 있습니다</figcaption></figure>

<h2>어떻게 플레이하나요</h2>
<p>처음에는 앞마당의 갈아 둔 칸에 봄 꽃인 튤립·장미·거베라를 심고, 물을 준 뒤 집에서 자면 됩니다. 꽃은 물을 준 밤에만 자라고, 봉오리가 되면 가위로 자릅니다. 수확한 꽃은 꽃 시장에서 그날 시세로 팔거나, 저온 저장고에 넣어 값이 나은 날을 기다릴 수 있습니다.</p>
<p>한 계절은 게임 속 7일입니다. 계절마다 밖에서 심을 수 있는 꽃이 바뀌고, 겨울에는 비닐 터널이나 온실이 없으면 노지 꽃이 서리에 얼습니다. 조작키와 첫날 순서는 <a href="guide.html">플레이 가이드</a>, 계절·수확·판매를 나눠 적은 글은 <a href="guides.html">재배 노트</a>, 품종별 설명은 <a href="flowers.html">절화 도감</a>에 있습니다.</p>

<h2>만든 방법</h2>
<p>캐릭터·꽃·건물 같은 3D 모델은 모두 블렌더(Blender)의 파이썬 스크립트로 직접 만들었고, 게임은 웹 기술(Three.js)로 브라우저 안에서 돌아갑니다. 배경음악과 효과음은 음원 파일 없이 Web Audio로 실시간 합성하며, 봄·여름·가을·겨울마다 다른 곡이 흐릅니다.</p>
<p>게임 속 꽃 품종의 수확 적기와 재배 기간, 시세 경향은 국내 절화 재배 자료와 aT 화훼유통정보의 공개 경향을 참고해 게임에 맞게 단순화했습니다. 시세 숫자는 게임용 추정치이며 실제 거래 가격이 아닙니다. 양재동 화훼공판장의 실제 절화 경매 기록은 <a href="market.html">주간 양재 꽃시장 시세</a>에 따로 정리합니다.</p>

<h2>지금 해 보기</h2>
<p><a class="btn" href="index.html">🌷 꽃길농장 시작하기</a> · 처음이라면 <a href="guide.html">플레이 가이드</a>를 먼저 읽어 보세요.</p>
`);

// ── 플레이 가이드 ──
page('guide.html', '플레이 가이드', '꽃길농장 플레이 방법: 조작법, 씨앗 심기부터 봉오리 수확, 경매 판매, 온실·저장고, 일꾼과 새참, 난이도별 운영 요령까지.', `
<h1>꽃길농장 플레이 가이드</h1>
<p class="lead">처음 시작하는 분을 위한 안내입니다. 하루의 흐름을 따라가며 조작법과 요령을 정리했습니다.</p>
<nav class="toc"><a href="#controls">조작법</a><a href="#day1">첫날 해야 할 일</a><a href="#harvest">수확 타이밍</a><a href="#sell">판매와 시세</a><a href="#facility">시설</a><a href="#people">일꾼과 새참</a><a href="#risk">자연재해 대비</a><a href="#mode">난이도별 요령</a></nav>

<h2 id="controls">조작법</h2>
<table><tr><th>동작</th><th>PC (키보드)</th><th>폰</th></tr>
<tr><td>이동</td><td>WASD / 방향키</td><td>왼쪽 조이스틱</td></tr>
<tr><td>도구 사용</td><td>Space</td><td>'사용' 버튼</td></tr>
<tr><td>도구 고르기</td><td>1 괭이 · 2 씨앗(한 번 더 누르면 다른 씨앗) · 3 물뿌리개 · 4 비료 · 5 가위 · 6 호미</td><td>아래 도구 칸 누르기</td></tr>
<tr><td>시장·저장고·집</td><td>E (저장고 앞 F 모두 넣기 · G 모두 꺼내기)</td><td>'E' 버튼</td></tr>
<tr><td>카메라</td><td>마우스 드래그·휠, 또는 <code>,</code> <code>.</code> 돌리기 · <code>-</code> <code>=</code> 확대/축소</td><td>한 손가락으로 밀어 돌리기 · 두 손가락 벌리기/모으기</td></tr>
<tr><td>창 다루기</td><td>↑↓ 고르기 · Enter 누르기 · ←→ 탭 · Esc 닫기</td><td>누르기</td></tr></table>
<p>오른쪽의 <b>🔔 할 일</b> 목록에 지금 필요한 일이 급한 순서로 뜹니다. 항목을 누르면 해당 칸을 보여 주고 농부가 그 앞까지 걸어가 알맞은 도구를 듭니다.</p>

<h2 id="day1">첫날 해야 할 일</h2>
<ol>
<li><b>괭이(1)로 밭 갈기</b> — 앞마당 잔디 칸을 갈아 흙으로 만듭니다. 처음 6칸은 이미 갈려 있습니다.</li>
<li><b>씨앗(2) 심기</b> — 지금 계절이 제철인 꽃을 고르세요. 봄에는 튤립·장미·거베라·카네이션·안개꽃이 잘 자랍니다. 씨앗이 떨어지면 오른쪽 위 <b>🛍️ 상점</b>의 씨앗 탭에서 게임 머니나 보석으로 사세요. 판매대는 파는 곳입니다.</li>
<li><b>물뿌리개(3)로 물 주기</b> — 꽃은 물을 준 날 밤에만 한 단계 자랍니다. 물통이 비면 우물이나 연못에서 E로 채웁니다.</li>
<li><b>집에서 잠자기</b> — 밤이 되면 집 문 앞에서 E를 눌러 잡니다. 새벽 2시가 넘도록 안 자면 기절해 체력이 절반만 찹니다.</li>
</ol>

<h2 id="harvest">수확 타이밍이 전부입니다</h2>
<p>꽃은 <b>새싹 → 생장 → 봉오리 → 만개 → 시듦</b>으로 자랍니다. 봉오리가 되면 노란 테두리와 함께 '수확 적기'가 뜹니다. 이때 가위(5)로 자르면 최상품 ★★★이고, 물을 거른 날이 있었다면 ★★입니다. 봉오리는 다음 날 만개하고, 그다음 날에는 시들어 죽기 때문에 하루 이틀 안에 수확해야 합니다.</p>
<p>실제 화훼 농가도 같은 이유로 새벽에 봉오리 꽃을 자릅니다. 봉오리로 출하한 꽃은 꽃집과 소비자의 꽃병에서 피어나며 훨씬 오래 갑니다.</p>
<ul>
<li><b>비료(4)</b>: 뿌린 칸의 수확량이 2속 늘어납니다. 스킬 '비료 숙련'이 오르면 한 번에 1×1, 1×2, 2×2, 3×3칸까지 넓어지고, 비료 1포로 그 면적을 덮습니다.</li>
<li><b>영양제(7)</b>: 성장 중인 칸을 하루 앞당깁니다. 스킬 '영양제 숙련'이 오르면 한 번에 덮는 칸이 넓어지고, 영양제 1병으로 그 면적을 덮습니다. 도구를 들면 덮일 칸이 표시됩니다.</li>
<li><b>농약(9)</b>: 병충해를 치료하고 3일 예방합니다. 스킬 '농약 숙련'은 2×2에서 시작해 3×2, 3×3, 4×4까지 넓어지고, 농약 1병으로 그 면적을 덮습니다. 직접 뿌릴 때만 그 면적이고, 방제 일꾼은 칸마다 1병을 씁니다.</li>
<li><b>잡초</b>: 잡초가 난 칸은 그날 밤 자라지 않습니다. 호미(6)로 뽑으세요. 겨울에는 노지·비닐 터널·온실 모두 잡초가 다른 계절보다 덜 납니다.</li>
</ul>

<h2 id="sell">판매와 시세</h2>
<p>수확한 꽃은 가방(운반 도구)에 담기고, 꽃 시장에서 그날 경매 시세로 팝니다. 단위는 <b>속(10송이)</b>입니다. 등급(특·상·보)과 선도(신선도)에 따라 값이 달라지고, 가방 속 꽃은 하루에 선도가 크게 떨어집니다.</p>
<ul>
<li><b>저온 저장고</b>에 넣어 두면 선도가 천천히 떨어집니다. 값이 오를 날을 기다렸다 팔 수 있습니다. 스킬 창(K)의 <b>저장고 확장</b>을 올리면 지금 용량이 2배, 3배가 됩니다.</li>
<li>같은 꽃을 한꺼번에 많이 팔면 그날 시세가 내려갑니다. 여러 품종을 나눠 키우는 것이 유리합니다.</li>
<li><b>주문</b>: 꽃집·웨딩홀이 정해진 꽃과 등급을 주문합니다. 시세보다 비싸게 사 가지만 3일 안에 납품해야 합니다.</li>
<li><b>꽃다발</b>: 서로 다른 꽃 3종을 1속씩 묶으면 1만~5만원짜리 꽃다발이 됩니다. 안개꽃 같은 채움꽃과 유칼립투스 잎을 넣으면 더 비쌉니다.</li>
</ul>

<h2 id="facility">시설: 온실 · 저장고 · 물탱크 · 관리기</h2>
<p>레벨이 오르면 스킬 창(K)의 '농장 확장'이나 오른쪽 위 <b>🛍️ 상점</b>의 시설 탭에서 밭을 넓히고 시설을 짓습니다. 씨앗·영양제·비료·농약·울타리·비닐 터널·관리기·운반 도구도 상점에서 게임 머니 또는 보석으로 삽니다. 보석으로 씨앗과 농자재를 사면 보너스 수량이 붙습니다. 온실은 계절과 상관없이 키울 수 있어 제철이 아닌 비싼 꽃을 낼 수 있고, 물탱크를 달면 온실에 매일 아침 자동으로 물이 들어갑니다. 관리기는 시든 밭과 잡초를 한꺼번에 정리합니다.</p>
<p>중급·현실 모드에서는 시설이 날마다 낡습니다. 상태가 60% 아래로 떨어지면 밤사이 고장 날 수 있으니, 시장의 '시설' 탭에서 미리 정비하거나 수리 일꾼을 고용하세요.</p>

<h2 id="people">일꾼과 새참</h2>
<p>시장의 '일꾼' 탭에서 물주기·김매기·파종·수확·비료·영양제·방제·수리 일꾼을 고용할 수 있습니다. 일꾼은 낮 동안 할 일이 있는 칸을 찾아가 직접 일하고, 품값은 매일 아침 나갑니다. 파종 일꾼은 가진 씨앗 중 지금 계절에 맞는 것만 빈 밭에 심고, 온실에서는 계절과 상관없이, 겨울 노지는 비닐 터널이 있을 때만 심습니다. 수확 일꾼은 최대 4명까지 함께 일할 수 있고, 같은 밭은 한 명만 맡습니다. 고용한 일꾼은 레벨업할 수 있으며, 수확 일꾼은 레벨이 오를수록 더 큰 수레를 씁니다. 방제 일꾼은 병충해 칸을 먼저 치료하고, 이어서 예방이 없는 작물에 농약을 뿌립니다. 농약이 없으면 그 자리에서 멈추고 머리 위에 이유가 뜹니다. 일꾼마다 기분이 있어 매일 조금씩 떨어지는데, 하루 한 번 <b>새참</b>(국수·떡·막걸리·커피)을 내면 기분이 좋아져 일 속도가 빨라집니다. 기분이 바닥이면 그만두기도 합니다.</p>

<h2 id="risk">자연재해 대비</h2>
<table><tr><th>위험</th><th>피해</th><th>대비</th></tr>
<tr><td>❄️ 겨울 서리</td><td>비닐 없는 노지 꽃이 얼어 죽음</td><td>구역별 비닐 터널, 온실 재배</td></tr>
<tr><td>🦌 고라니 · 🐗 멧돼지</td><td>밤에 노지 꽃을 뜯어 먹거나 파헤침</td><td>나무·전기 울타리, 낮에 다가가 쫓기</td></tr>
<tr><td>🦗 메뚜기 · 🦠 병충해</td><td>성장 지연, 옆 칸으로 번지며 죽음</td><td>농약(9), 방제 일꾼, 시든 꽃 바로 치우기</td></tr>
<tr><td>🌀 여름 태풍</td><td>온실 파손, 키 큰 꽃 쓰러짐</td><td>온실 골조 보강, 예보가 뜨면 미리 수확</td></tr></table>

<h2 id="mode">난이도별 요령</h2>
<ul>
<li><b>🌱 쉬움</b>: 세금·습격·고장이 없습니다. 꽃 키우기와 시세 읽기에 집중하세요.</li>
<li><b>🔥 중급</b>: 계절마다 세금, 달마다 기름값·전기료가 나갑니다. 울타리를 먼저 치고, 돈을 조금 남겨 두세요.</li>
<li><b>🏔️ 현실</b>: 비닐하우스 1,800만원, 유리온실 5,000만원, 일꾼 일당 9만~15만원 등 실제 가격입니다. 처음에는 노지에서 제철 꽃을 여러 품종으로 나눠 키우고, 저장고로 출하 시기를 조절해 자금을 모은 뒤 온실에 투자하세요. 겨울 난방비도 계산에 넣어야 합니다.</li>
</ul>
<p>계절·수확·겨울·판매를 나눠 적은 글은 <a href="guides.html">재배 노트</a>에 있습니다. 품종별 재배와 출하 요령은 <a href="flowers.html">절화 도감</a>에서 꽃을 고르면 됩니다.</p>
<p><a class="btn" href="index.html">🌷 게임 시작하기</a></p>
`);

// ── 절화 도감 ──
const KIND = { flower: '절화', filler: '소재(채움꽃)', foliage: '소재(절엽)', wild: '들꽃', grass: '소재(갈대·억새)' };
const peak = (k) => { const s = SEASONAL[k]; if (!s) return ''; const mx = Math.max(...s); return s.map((v, i) => (v === mx ? `${i + 1}월` : '')).filter(Boolean).join('·'); };
const low = (k) => { const s = SEASONAL[k]; if (!s) return ''; const mn = Math.min(...s); return s.map((v, i) => (v === mn ? `${i + 1}월` : '')).filter(Boolean).join('·'); };
const items = Object.entries(FLOWERS);
page('flowers.html', '절화 도감', '꽃길농장 절화 도감: 장미·튤립·백합·국화·거베라·카네이션·리시안셔스·안개꽃·유칼립투스와 들꽃의 제철, 수확 적기, 경매 시세 경향.', `
<h1>절화 도감</h1>
<p class="lead">게임에 나오는 꽃과 소재의 제철, 재배 기간, 수확 적기, 경매 시세 경향을 정리했습니다. 시세는 양재 화훼공판장 공개 자료의 경향을 본뜬 <b>게임용 추정치</b>(특 등급, 1속 = 10송이 기준)입니다. 꽃 이름을 누르면 그 품종의 재배·수확·판매 안내로 이어집니다. 공판장 실제 낙찰가는 <a href="market.html">주간 양재 꽃시장 시세</a>에서 볼 수 있습니다.</p>
<figure><img src="img/sheet_flowers.jpg" alt="꽃 품종별 성장 단계" loading="lazy" width="1200"><figcaption>왼쪽부터 새싹 → 생장 → 봉오리(수확 적기) → 만개</figcaption></figure>
<div class="flowers">
${items.map(([k, f]) => `<article class="flower" id="${k}">
<h2><a href="${flowerFile(k)}">${f.icon} ${f.name}</a> <small>${KIND[f.kind] || ''}</small></h2>
<dl>
<dt>제철</dt><dd>${(f.seasons || []).map((s) => SEASONS[s]).join('·') || '연중'}</dd>
${f.days ? `<dt>봉오리까지</dt><dd>${f.days}일${f.regrow ? ` (이후 ${f.regrow}일마다 다시 수확)` : ''}</dd>` : ''}
${MARKET_REF[k] ? `<dt>기준 시세</dt><dd>${won(MARKET_REF[k])}/속</dd>` : ''}
${peak(k) && MARKET_REF[k] && new Set(SEASONAL[k]).size > 1 ? `<dt>비싼 달 · 싼 달</dt><dd>${peak(k)} · ${low(k)}</dd>` : ''}
${f.seed ? `<dt>씨앗(한 칸)</dt><dd>${won(f.seed)}</dd>` : ''}
</dl>
<p>${f.tip || ''}</p>
<p><a href="${flowerFile(k)}">${f.name} 키우는 법과 파는 법 →</a></p>
</article>`).join('\n')}
</div>
<h2>꽃 소비가 늘어나는 때</h2>
<table><tr><th>행사</th><th>시기</th><th>값이 오르는 꽃</th></tr>
${EVENTS.map((e) => `<tr><td>${e.name}</td><td>${e.m}월 ${e.from}~${e.to}일</td><td>${Object.entries(e.boost).map(([k, v]) => `${FLOWERS[k] ? FLOWERS[k].name : k} ×${v}`).join(', ')}</td></tr>`).join('\n')}
</table>
<h2>절화를 오래 보는 법 (실제 생활 팁)</h2>
<ul>
<li>줄기 끝을 물속에서 사선으로 잘라 물올림을 좋게 합니다.</li>
<li>물에 잠기는 잎은 떼어 내 물이 썩지 않게 합니다.</li>
<li>물은 이틀에 한 번 갈고, 그때마다 줄기 끝을 조금씩 다시 자릅니다.</li>
<li>직사광선·에어컨 바람·과일(에틸렌 가스) 옆을 피하면 더 오래 갑니다.</li>
</ul>
`);

// ── 개인정보처리방침 ──
page('privacy.html', '개인정보처리방침', '꽃길농장 개인정보처리방침: 게임 저장 정보, Google 광고(AdSense·AdMob)와 쿠키, 이용자의 선택권.', `
<h1>개인정보처리방침</h1>
<p>시행일: ${UPDATED}</p>
<p>꽃길농장(이하 "게임")은 이용자의 개인정보를 소중히 다룹니다. 이 방침은 웹사이트와 안드로이드 앱에서 게임이 어떤 정보를 어떻게 다루는지 설명합니다.</p>
<h2>1. 게임이 직접 수집하는 정보</h2>
<p>게임은 회원가입이 없으며, 이름·연락처·위치 같은 개인정보를 받지 않습니다. 진행 상황(농장 이름, 캐릭터 이름, 진행 기록, 소리 설정)은 이용자 기기 안의 브라우저 저장소(localStorage) 또는 앱 저장소에만 저장되며, 이용자가 직접 '저장 코드'를 복사해 옮기지 않는 한 기기 밖으로 나가지 않습니다. 게임 안의 '로그아웃'은 진행을 저장하고 첫 화면으로 돌아가는 기능입니다.</p>
<p>이용자가 게임 안의 <b>내 농장 자랑하기</b>를 직접 누르면, 농장 사진과 게임 속 기록(농장 이름, 캐릭터 이름, 레벨, 계절·날짜, 재산 구간, 심은 꽃·시설 수, 한 줄 소개)이 공유 링크로 공개됩니다. 이때 익명 식별값만 쓰이며 연락처는 받지 않습니다. 올린 글은 같은 기기에서 '내 자랑 지우기'로 지울 수 있고, 다른 사람은 보기 화면에서 신고할 수 있습니다. 공유 서버가 아직 연결되지 않은 경우에는 사진만 기기에 남습니다.</p>
<p>이용자가 <b>친구 초대</b>를 쓰면, 익명 식별값과 추천 코드, 초대로 들어온 친구의 익명 식별값, 그 친구의 게임 레벨이 저장됩니다. 이름·연락처는 받지 않습니다. 안드로이드 앱은 구글 플레이 설치 리퍼러에서 추천 코드를 읽을 수 있습니다. 이 정보는 게임 속 초대 선물을 한 번씩만 주기 위한 것이며, 광고 맞춤이나 현금 지급에 쓰지 않습니다. 공유 서버가 아직 연결되지 않은 경우에는 추천 기능이 화면에 나오지 않습니다.</p>
<h2>2. 광고와 쿠키</h2>
<p>웹사이트에는 Google AdSense 광고가, 안드로이드 앱에는 Google AdMob 광고가 표시될 수 있습니다. Google을 비롯한 제3자 광고 사업자는 쿠키, 웹 비컨, 광고 식별자(Android 광고 ID) 등을 사용해 이용자가 이 사이트와 다른 사이트를 방문한 기록을 바탕으로 광고를 게재하고 성과를 측정할 수 있습니다.</p>
<ul>
<li>Google의 광고 쿠키 사용에 대한 설명: <a href="https://policies.google.com/technologies/ads" rel="nofollow">https://policies.google.com/technologies/ads</a></li>
<li>Google이 파트너 사이트·앱의 정보를 사용하는 방법: <a href="https://policies.google.com/technologies/partner-sites" rel="nofollow">https://policies.google.com/technologies/partner-sites</a></li>
<li>맞춤 광고 끄기: <a href="https://adssettings.google.com" rel="nofollow">Google 광고 설정</a> 또는 <a href="https://www.aboutads.info/choices" rel="nofollow">www.aboutads.info</a>에서 제3자 광고 쿠키를 거부할 수 있습니다. 안드로이드 기기에서는 설정 → Google → 광고에서 광고 ID를 재설정하거나 삭제할 수 있습니다.</li>
<li>유럽경제지역(EEA)·영국·스위스 이용자에게는 광고 쿠키 사용 전에 동의를 묻는 창이 표시되며, 언제든 선택을 바꿀 수 있습니다.</li>
</ul>
<p>보상형 광고는 이용자가 버튼을 눌러 원할 때만 재생되며, 광고를 보지 않아도 게임을 끝까지 할 수 있습니다.</p>
<h2>3. 아동</h2>
<p>게임은 만 13세 미만 아동의 개인정보를 의도적으로 수집하지 않으며, 아동을 대상으로 맞춤 광고를 의도적으로 제공하지 않습니다.</p>
<h2>4. 정보의 삭제</h2>
<p>게임 안의 '💾 저장 → 새 농장 시작하기'로 자동 저장을 지우거나, 앱을 삭제(또는 브라우저의 사이트 데이터 삭제)하면 기기에 저장된 게임 정보가 모두 지워집니다.</p>
<h2>5. 방침의 변경</h2>
<p>이 방침이 바뀌면 이 페이지에 시행일과 함께 알립니다.</p>
<h2>6. 문의</h2>
<p>개인정보와 관련한 문의는 <a href="contact.html">문의 페이지</a>의 방법으로 남겨 주세요.</p>
`);

// ── 이용약관 ──
page('terms.html', '이용약관', '꽃길농장 이용약관: 서비스 이용, 게임 내 재화와 광고, 저장 정보, 책임의 한계.', `
<h1>이용약관</h1>
<p>시행일: ${UPDATED}</p>
<h2>1. 목적</h2>
<p>이 약관은 꽃길농장(이하 "게임")의 웹사이트와 앱을 이용하는 조건을 정합니다. 게임을 이용하면 이 약관에 동의한 것으로 봅니다.</p>
<h2>2. 서비스</h2>
<p>게임은 무료로 제공되며, 광고가 표시될 수 있습니다. 운영자는 게임의 내용(규칙, 가격, 기능)을 개선하기 위해 예고 없이 바꿀 수 있습니다.</p>
<h2>3. 게임 속 돈과 시세</h2>
<p>게임 속 원화 금액, 경매 시세, 시설 가격은 게임을 위한 가상의 값이며 현금으로 바꿀 수 없습니다. 시세는 실제 공개 자료의 경향을 참고한 추정치로, 실제 거래나 투자 판단의 근거로 쓰면 안 됩니다.</p>
<h2>4. 저장 정보</h2>
<p>진행 상황은 이용자의 기기에 저장됩니다. 기기 교체, 브라우저 데이터 삭제, 앱 삭제로 저장이 사라질 수 있으니 '저장 코드'로 보관해 두기를 권합니다. 운영자는 기기에서 사라진 저장을 되살릴 수 없습니다.</p>
<p>이용자가 직접 '내 농장 자랑하기'로 올린 사진과 한 줄 소개는 링크를 가진 사람이 볼 수 있습니다. 욕설, 광고, 개인정보가 담긴 글은 신고를 받아 지울 수 있습니다.</p>
<p>친구 초대 선물은 게임 속 돈·보석·보기용 옷이며 현금으로 바꿀 수 없습니다. 자기 코드를 쓰거나, 이미 키우던 농장으로 보상을 받거나, 같은 초대를 여러 번 받는 행위는 허용되지 않습니다. 초대 보상은 평점·리뷰 작성과 관계가 없습니다.</p>
<h2>5. 금지 행위</h2>
<p>광고를 부정하게 클릭하거나 자동으로 재생시키는 행위, 게임을 변조해 다른 이용자나 광고 사업자에게 피해를 주는 행위를 금지합니다.</p>
<h2>6. 책임의 한계</h2>
<p>게임은 있는 그대로 제공되며, 운영자는 게임 이용으로 생긴 간접적인 손해에 대해 법이 허용하는 범위에서 책임지지 않습니다.</p>
<h2>7. 문의</h2>
<p><a href="contact.html">문의 페이지</a>를 이용해 주세요.</p>
`);

// ── 문의 ──
page('contact.html', '문의', '꽃길농장 문의: 운영자가 받는 연락 방법, 버그 제보, 개인정보·광고 관련 문의.', `
<h1>문의</h1>
<p class="lead">꽃길농장 웹사이트와 게임은 같은 운영자가 관리합니다. 버그 제보, 게임에 바라는 점, 개인정보·광고 관련 문의를 받습니다. 이 페이지에 없는 전화번호·주소·이메일은 공개하지 않았습니다.</p>
<h2>연락하는 곳</h2>
<ul>
${CONTACT ? `<li><b>이메일</b>: <a href="mailto:${CONTACT}">${CONTACT}</a></li>` : ''}
<li><b>GitHub 이슈</b>: <a href="${ISSUES}">${ISSUES}</a> (GitHub 계정이 필요합니다). 같은 내용이 이미 있으면 새 글을 열기보다 그 글에 댓글을 달아 주세요.</li>
<li><b>운영 정보</b>: 사이트와 앱 주소는 <a href="about.html">게임 소개</a>의 운영 정보에 모아 두었습니다.</li>
</ul>
<p>전화 상담이나 방문 접수는 받지 않습니다. 게임 진행은 이용자 기기에만 저장되므로, 저장이 사라진 경우 운영자가 서버에서 되살려 드릴 수는 없습니다. 저장 코드를 남겨 두는 방법은 <a href="faq.html">자주 묻는 질문</a>에 있습니다.</p>
<h2>어떤 문의를 받나요</h2>
<ul>
<li>게임이 멈추거나, 저장이 안 되거나, 화면이 깨지는 문제</li>
<li>플레이 중 헷갈리는 규칙. 먼저 <a href="guide.html">플레이 가이드</a>와 <a href="guides.html">재배 노트</a>를 봐 주세요.</li>
<li>개인정보처리방침·이용약관·광고 표시에 대한 질문</li>
<li>안드로이드 앱 설치와 구매 복원처럼 스토어와 맞닿은 문제</li>
</ul>
<h2>버그를 알려 주실 때</h2>
<ul>
<li>사용한 기기와 브라우저(예: 아이폰 사파리, 안드로이드 앱, PC 크롬)</li>
<li>어떤 화면에서 무엇을 했는지, 어떻게 되길 바랐는지</li>
<li>난이도와 게임 속 날짜. 도움말(H) 맨 위에 버전도 있습니다.</li>
<li>가능하면 화면 캡처</li>
</ul>
<p>공개 게시판에 실명, 전화번호, 주소를 적지 마세요. 게임 안의 도움말(H)에도 조작법과 요령이 정리되어 있습니다.</p>
`);

// ── 공지사항 (목록 + 글마다 한 페이지) ──
const fmtDate = (d) => { const [y, m, dd] = d.split('-'); return `${y}년 ${+m}월 ${+dd}일`; };
page('news.html', '공지사항', '꽃길농장 공지사항과 업데이트 소식: 새 기능, 바뀐 점, 고친 문제를 날짜별로 알려 드립니다.', `
<h1>📢 공지사항</h1>
<p class="lead">꽃길농장의 새 기능과 바뀐 점, 고친 문제를 알려 드려요. 게임은 접속할 때마다 최신 버전으로 열립니다.</p>
<div class="news-list">
${NEWS.map((n) => `<article class="news-card"><a href="news-${n.id}.html">${n.img ? `<img src="img/${n.img}" alt="" loading="lazy">` : ''}<div><time datetime="${n.date}">${fmtDate(n.date)}</time><h2>${n.title}</h2><p>${n.summary}</p></div></a></article>`).join('\n')}
</div>
`);
NEWS.forEach((n, i) => {
  const prev = NEWS[i + 1], next = NEWS[i - 1];
  page(`news-${n.id}.html`, n.title, n.summary, `
<p><a href="news.html">← 공지사항</a></p>
<article class="post"><time datetime="${n.date}">${fmtDate(n.date)}</time>
<h1>${n.title}</h1>
<p class="lead">${n.summary}</p>
${n.img ? `<figure><img src="img/${n.img}" alt="${n.title}" loading="lazy" width="1200"></figure>` : ''}
${n.body}
</article>
<nav class="post-nav">${prev ? `<a href="news-${prev.id}.html">← 이전 글: ${prev.title}</a>` : '<span></span>'}${next ? `<a href="news-${next.id}.html">다음 글: ${next.title} →</a>` : ''}</nav>
<p><a class="btn" href="index.html">🌷 게임하러 가기</a></p>
`);
});

// ── 자주 묻는 질문 ──
page('faq.html', '자주 묻는 질문', '꽃길농장 자주 묻는 질문: 저장과 이어하기, 꽃이 자라지 않을 때, 수확 시기, 겨울 서리, 일꾼, 조작법.', `
<h1>❓ 자주 묻는 질문</h1>
<p class="lead">게임하다 막히는 부분을 모았어요. 여기에 없는 내용은 <a href="community.html">커뮤니티</a>나 <a href="contact.html">문의</a>로 알려 주세요.</p>
${FAQ.map(([q, a]) => `<details class="faq"><summary>${q}</summary><p>${a}</p></details>`).join('\n')}
`);

// ── 커뮤니티 (의견·버그 제보 안내) ──
page('community.html', '커뮤니티', '꽃길농장 커뮤니티: 버그 제보, 기능 제안, 농장 자랑을 남기는 방법과 이용 규칙.', `
<h1>💬 커뮤니티</h1>
<p class="lead">꽃길농장을 하면서 생긴 궁금한 점, 버그, 바라는 기능을 들려주세요. 남겨 주신 의견은 공지사항의 업데이트로 이어집니다.</p>
<h2>의견을 남기는 곳</h2>
<ul>
<li><b>버그 제보 · 기능 제안</b>: <a href="${ISSUES}">GitHub 이슈 게시판</a> (GitHub 계정 필요). 같은 내용이 이미 있으면 거기에 댓글을 달아 주세요.</li>
${CONTACT ? `<li><b>이메일</b>: <a href="mailto:${CONTACT}">${CONTACT}</a></li>` : ''}
<li><b>자주 묻는 질문</b>: 먼저 <a href="faq.html">FAQ</a>를 확인해 보세요.</li>
</ul>
<h2>버그를 알려 주실 때</h2>
<ol><li>쓰고 있는 기기와 브라우저 (예: 아이폰 사파리, 안드로이드 앱, PC 크롬)</li><li>어느 화면에서 무엇을 했는지, 어떻게 되길 바랐는지</li><li>가능하면 화면 캡처</li><li>난이도와 게임 속 날짜 (도움말 H 맨 위에 버전도 있어요)</li></ol>
<h2>이용 규칙</h2>
<ul><li>다른 사람을 존중해 주세요. 욕설, 비방, 차별 표현은 지워요.</li>
<li>광고, 홍보, 도배, 불법·성인 콘텐츠는 올릴 수 없어요.</li>
<li>개인정보(전화번호, 주소, 이메일 등)를 공개 게시판에 적지 마세요.</li>
<li>규칙을 어긴 글은 예고 없이 지울 수 있어요.</li></ul>
<h2>최근 공지</h2>
<ul>${NEWS.slice(0, 3).map((n) => `<li><a href="news-${n.id}.html">${n.title}</a> <span class="muted">${fmtDate(n.date)}</span></li>`).join('')}</ul>
`);

// ── 절화 도감: 꽃마다 한 페이지 ──
const relatedFlowers = (k) => items.filter(([id, f]) => id !== k && (FLOWERS[k].wild ? f.wild : !f.wild && (f.seasons || []).some((s) => (FLOWERS[k].seasons || []).includes(s)))).slice(0, 4);
items.forEach(([k, f], i) => {
  const art = FLOWER_ARTICLES[k];
  if (!art) throw new Error(`절화 도감 글이 없습니다: ${k}`);
  const prev = items[i - 1], next = items[i + 1];
  const seasonText = (f.seasons || []).map((s) => SEASONS[s]).join('·') || '연중';
  const events = EVENTS.filter((e) => e.boost[k]).map((e) => `${e.name}(${e.m}월 ${e.from}~${e.to}일, ×${e.boost[k]})`);
  page(flowerFile(k), `${f.name} 키우기와 출하`, `${f.name}은 꽃길농장에서 ${f.wild ? `${seasonText}에 채취하는 ${KIND[f.kind] || '들꽃'}` : `${seasonText}에 키우는 ${KIND[f.kind] || '절화'}`}입니다. 재배, 수확 시기, 판매 요령을 게임 규칙에 맞춰 적었습니다.`, `
<p><a href="flowers.html">← 절화 도감</a></p>
<article class="post">
<h1>${f.icon} ${f.name} <small class="muted">${KIND[f.kind] || ''}</small></h1>
<p class="lead">${art.lead}</p>
<dl class="spec">
<dt>분류</dt><dd>${KIND[f.kind] || ''}</dd>
<dt>제철</dt><dd>${f.wild ? `${seasonText}에 채취` : `${seasonText}${f.seasons && f.seasons.length < 4 ? ' · 온실에서는 연중' : ''}`}</dd>
${f.days ? `<dt>봉오리까지</dt><dd>물을 준 날 기준 ${f.days}일${f.regrow ? ` · 수확 뒤 ${f.regrow}일마다 다시 자람` : ''}</dd>` : '<dt>심기</dt><dd>씨앗으로 심을 수 없고, 정해진 자리에서 채취합니다</dd>'}
${f.seed ? `<dt>씨앗(한 칸)</dt><dd>${won(f.seed)}</dd>` : ''}
${MARKET_REF[k] ? `<dt>기준 시세</dt><dd>${won(MARKET_REF[k])}/속 (특 등급, 게임용 추정치)</dd>` : ''}
${peak(k) && MARKET_REF[k] && new Set(SEASONAL[k]).size > 1 ? `<dt>비싼 달 · 싼 달</dt><dd>${peak(k)} · ${low(k)}</dd>` : ''}
${events.length ? `<dt>행사 가산</dt><dd>${events.join(', ')}</dd>` : ''}
</dl>
<p>${f.tip || ''}</p>
<h2>${f.wild ? '어디서 따나요' : '키우는 법'}</h2>
${art.grow}
<h2>${f.wild ? '채취할 때' : '수확 시기'}</h2>
${art.harvest}
<h2>파는 법</h2>
${art.sell}
</article>
<nav class="post-nav">${prev ? `<a href="${flowerFile(prev[0])}">← ${prev[1].name}</a>` : '<span></span>'}${next ? `<a href="${flowerFile(next[0])}">${next[1].name} →</a>` : ''}</nav>
${relatedFlowers(k).length ? `<h2>같이 보면 좋은 꽃</h2><ul>${relatedFlowers(k).map(([id, o]) => `<li><a href="${flowerFile(id)}">${o.icon} ${o.name}</a> · ${(o.seasons || []).map((s) => SEASONS[s]).join('·')}</li>`).join('')}</ul>` : ''}
<p><a class="btn" href="index.html">🌷 게임하러 가기</a> · <a href="guides.html">재배 노트</a></p>
`);
});

// ── 재배 노트 ──
page('guides.html', '재배 노트', '꽃길농장 재배 노트: 첫 사흘, 봉오리 수확, 계절별 심기, 겨울 서리, 시세와 판매, 여름 농장에서 조심할 일.', `
<h1>재배 노트</h1>
<p class="lead">플레이 가이드가 조작과 하루 흐름을 짧게 안내한다면, 여기 글은 한 가지 주제를 게임 규칙에 맞춰 풀어 적었습니다. 숫자와 조건은 현재 게임에 들어 있는 값입니다.</p>
<div class="news-list">
${GUIDES.map((g) => `<article class="news-card"><a href="guide-${g.id}.html"><div><h2>${g.title}</h2><p>${g.desc}</p></div></a></article>`).join('\n')}
</div>
<p>처음 오셨다면 <a href="guide-first-days.html">처음 사흘</a>부터 읽고, 품종별 설명은 <a href="flowers.html">절화 도감</a>을 보세요.</p>
`);
GUIDES.forEach((g, i) => {
  const prev = GUIDES[i - 1], next = GUIDES[i + 1];
  page(`guide-${g.id}.html`, g.title, g.desc, `
<p><a href="guides.html">← 재배 노트</a></p>
<article class="post">
<h1>${g.title}</h1>
${g.body}
</article>
<nav class="post-nav">${prev ? `<a href="guide-${prev.id}.html">← ${prev.title}</a>` : '<span></span>'}${next ? `<a href="guide-${next.id}.html">${next.title} →</a>` : ''}</nav>
<p><a class="btn" href="index.html">🌷 게임하러 가기</a></p>
`);
});

// ── 주간 양재 꽃시장 절화 시세 ──
const flowerByKey = Object.fromEntries(MARKET_FLOWERS.map((f) => [f.key, f]));
const nfmt = (n) => Number(n).toLocaleString('ko-KR');
const marketDate = (p) => `${fmtDate(p.date)} (${p.weekday})`;
function marketMeta(p) {
  return `<p class="market-meta">출처: <a href="${MARKET_SOURCE.url}" rel="nofollow">${MARKET_SOURCE.name}</a><br>
기준일: ${marketDate(p)} · 화훼구분: 절화<br>
단위: ${MARKET_SOURCE.unit}</p>`;
}
function totalsTable(rows) {
  return `<div class="table-wrap"><table class="market-table">
<thead><tr><th>품목</th><th>거래 품종 수</th><th>거래량(속)</th><th>최고가(원)</th><th>최저가(원)</th><th>평균가(원)</th></tr></thead>
<tbody>
${rows.map((r) => {
    const f = flowerByKey[r.key];
    return `<tr><td data-label="품목"><a href="${f.page}">${f.icon} ${f.name}</a></td><td data-label="거래 품종 수">${nfmt(r.varieties)}</td><td data-label="거래량(속)">${nfmt(r.volume)}</td><td data-label="최고가(원)">${nfmt(r.high)}</td><td data-label="최저가(원)">${nfmt(r.low)}</td><td data-label="평균가(원)">${nfmt(r.avg)}</td></tr>`;
  }).join('\n')}
</tbody></table></div>`;
}
function varietyTable(rows) {
  return `<div class="table-wrap"><table class="market-table">
<thead><tr><th>품종</th><th>거래량(속)</th><th>최고가(원)</th><th>최저가(원)</th><th>평균가(원)</th></tr></thead>
<tbody>
${rows.map((r) => `<tr><td data-label="품종">${r.name}</td><td data-label="거래량(속)">${nfmt(r.volume)}</td><td data-label="최고가(원)">${nfmt(r.high)}</td><td data-label="최저가(원)">${nfmt(r.low)}</td><td data-label="평균가(원)">${nfmt(r.avg)}</td></tr>`).join('\n')}
</tbody></table></div>`;
}

const latestMarket = MARKET_POSTS[0];
page('market.html', '주간 양재 꽃시장 절화 시세', '양재동 화훼공판장 절화 경매 시세를 주간으로 정리합니다. 꽃길농장 절화 10종의 거래량과 최고·최저·평균가, 경매가 읽는 법을 안내합니다.', `
<h1>주간 양재 꽃시장 절화 시세</h1>
<p class="lead">양재동 화훼공판장에서 낙찰된 절화 시세를 주마다 정리하는 게시판입니다. 꽃길농장 도감에 있는 절화 10종을 기준으로, 품목 합계와 거래량 상위 품종의 거래량·최고가·최저가·평균가를 옮기고 그 숫자가 무엇을 뜻하는지 풀어 적습니다. 게임 속 판매가는 이 경향을 참고한 추정치이며, 여기 숫자는 실제 경매 기록입니다.</p>
${latestMarket ? `<h2>최신 시세</h2>
<div class="news-list">
<article class="news-card"><a href="${marketFile(latestMarket.id)}"><div><time datetime="${latestMarket.date}">${marketDate(latestMarket)}</time><h2>${latestMarket.title}</h2><p>${latestMarket.summary}</p></div></a></article>
</div>
${totalsTable(latestMarket.totals)}
<p class="muted">위 표는 ${marketDate(latestMarket)} 경매의 품목별 합계입니다. 품종별 숫자와 해설은 <a href="${marketFile(latestMarket.id)}">최신 시세 글</a>에 있습니다.</p>` : ''}
${MARKET_POSTS.length > 1 ? `<h2>지난 시세</h2>
<div class="news-list">
${MARKET_POSTS.slice(1).map((p) => `<article class="news-card"><a href="${marketFile(p.id)}"><div><time datetime="${p.date}">${marketDate(p)}</time><h2>${p.title}</h2><p>${p.summary}</p></div></a></article>`).join('\n')}
</div>` : ''}

<h2>이 게시판이 다루는 절화 10종</h2>
<p>꽃길농장에서 키우거나 꽃다발에 넣는 절화·소재 가운데, 양재 공판장에서 이름을 찾기 쉬운 열 가지를 골랐습니다. 도감에 있는 들꽃은 이 시세 게시판에서 다루지 않습니다.</p>
<ul class="cards">
${MARKET_FLOWERS.map((f) => `<li><b><a href="${f.page}">${f.icon} ${f.name}</a></b><span>${f.blurb}</span></li>`).join('\n')}
</ul>

<h2>경매가 읽는 법</h2>
<p>공판장 시세는 꽃집 가격표와 다릅니다. 중도매인이 새벽에 전자식 경매로 낙찰받은 <b>1속당 가격</b>이고, 상장 수수료 같은 거래 제비용은 들어 있지 않습니다. 소비자가는 여기에 운송·손질·포장과 가게 운영비가 더해집니다.</p>
<ul>
<li><b>거래량(속)</b> — 그날 그 품목 또는 품종이 낙찰된 물량입니다. 물량이 많으면 시장에 흔하고, 적으면 구하기 어렵다는 신호로 읽을 수 있습니다.</li>
<li><b>최고가 · 최저가</b> — 같은 품목이라도 품종, 등급에 가까운 상태, 줄기 길이에 따라 낙찰가가 갈립니다. 폭이 넓으면 평균만 보고 판단하기 어렵습니다.</li>
<li><b>평균가</b> — 공판장이 공개한 그날의 평균 낙찰가입니다. 최고가와 최저가 사이에 있으며, 실제로 손에 넣는 값과는 다를 수 있습니다.</li>
<li><b>거래 품종 수</b> — 장미처럼 품종이 많은 꽃은 평균 하나로 시장을 다 설명하지 못합니다. 품종별 표를 같이 보세요.</li>
</ul>
<p>출처는 <a href="${MARKET_SOURCE.url}" rel="nofollow">${MARKET_SOURCE.name}</a>입니다. 단위는 ${MARKET_SOURCE.unit}입니다. 이 게시판의 숫자는 거래나 투자 판단의 근거가 아니라, 절화 시장을 이해하기 위한 공개 기록입니다.</p>
<p>게임에서 시세를 보고 파는 순서는 <a href="guide-selling.html">시세를 읽고 꽃을 파는 순서</a>, 겨울철 출하 환경은 <a href="guide-winter.html">겨울을 나는 법</a>, 꽃별 설명은 <a href="flowers.html">절화 도감</a>에 있습니다.</p>
`);

MARKET_POSTS.forEach((p, i) => {
  const prev = MARKET_POSTS[i + 1], next = MARKET_POSTS[i - 1];
  const toc = MARKET_FLOWERS.map((f) => `<a href="#${f.key}">${f.name}</a>`).join('');
  page(marketFile(p.id), p.title, p.summary, `
<p><a href="market.html">← 양재 시세</a></p>
<article class="post">
<time datetime="${p.date}">${marketDate(p)}</time>
<h1>${p.title}</h1>
<p class="lead">${p.summary}</p>
${marketMeta(p)}
<nav class="toc"><a href="#totals">10품목 합계</a><a href="#overview">연말 시세 흐름</a><a href="#spread">품종별 가격 차이</a>${toc}</nav>

<h2 id="totals">10개 품목 전체 합계</h2>
<p>${marketDate(p)} 양재동 화훼공판장 절화 경매에서, 꽃길농장이 다루는 10개 품목의 합계입니다. 거래 품종 수는 그날 실제로 낙찰된 품종 수입니다.</p>
${totalsTable(p.totals)}

<h2 id="overview">연말 양재 꽃시장, 10개 품목 시세 흐름</h2>
${p.overview}

<h2 id="spread">같은 꽃인데 품종에 따라 값이 다른 이유</h2>
${p.spread}

${MARKET_FLOWERS.map((f) => {
    const total = p.totals.find((r) => r.key === f.key);
    const vars = p.varieties[f.key] || [];
    return `<h2 id="${f.key}">${f.icon} ${f.name}</h2>
<p class="muted">거래 품종 ${nfmt(total.varieties)}개 · 거래량 ${nfmt(total.volume)}속 · 최고 ${nfmt(total.high)}원 · 최저 ${nfmt(total.low)}원 · 평균 ${nfmt(total.avg)}원 · <a href="${f.page}">${f.name} 도감</a></p>
<p>거래량 상위 품종입니다. ${vars.length < 5 ? `이날 거래된 품종이 ${nfmt(vars.length)}개라 표에 모두 넣었습니다.` : '최대 5개까지 적었습니다.'}</p>
${varietyTable(vars)}
${p.items[f.key]}`;
  }).join('\n')}

<h2>숫자와 게임 시세</h2>
<p>이 글의 거래량과 가격은 ${marketDate(p)} 공개 경매 기록을 그대로 옮긴 값입니다. 꽃길농장 게임의 판매가는 같은 공판장 경향을 참고한 게임용 추정치이며, 여기 숫자와 같지 않습니다. 품종별 재배와 출하는 <a href="flowers.html">절화 도감</a>, 게임 속 판매 계산은 <a href="guide-selling.html">시세를 읽고 꽃을 파는 순서</a>를 보세요.</p>
</article>
<nav class="post-nav">${prev ? `<a href="${marketFile(prev.id)}">← 이전 시세: ${prev.title}</a>` : '<span></span>'}${next ? `<a href="${marketFile(next.id)}">다음 시세: ${next.title} →</a>` : ''}</nav>
<p><a class="btn" href="market.html">양재 시세 목록</a> · <a href="flowers.html">절화 도감</a></p>
`);
});

// 사이트맵
const pages = ['', 'farm.html', 'news.html', ...NEWS.map((n) => `news-${n.id}.html`), 'about.html', 'guide.html', 'guides.html', ...GUIDES.map((g) => `guide-${g.id}.html`), 'flowers.html', ...items.map(([k]) => flowerFile(k)), 'market.html', ...MARKET_POSTS.map((p) => marketFile(p.id)), 'faq.html', 'community.html', 'privacy.html', 'terms.html', 'contact.html'];
writeFileSync(`${OUT_DIR}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `  <url><loc>${SITE}${p}</loc><lastmod>${UPDATED}</lastmod></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(`${OUT_DIR}/robots.txt`, `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
// ads.txt: 애드센스 게시자 ID가 정해지면 site.config.json 의 adsenseClient 로 생성 (도메인 루트에 있어야 함 — docs/ADSENSE.md)
if (cfg.adsenseClient) writeFileSync(`${OUT_DIR}/ads.txt`, `google.com, ${cfg.adsenseClient.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`);
// app-ads.txt: 애드몹(같은 게시자 ID) 앱 인증용. 플레이스토어 '개발자 웹사이트' 도메인 루트에 있어야 함
if (cfg.adsenseClient) writeFileSync(`${OUT_DIR}/app-ads.txt`, `google.com, ${cfg.adsenseClient.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`);
console.log('pages written:', pages.length - 1);
