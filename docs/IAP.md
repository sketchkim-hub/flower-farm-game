# 구글 플레이 인앱 결제 (1.0.7 / versionCode 8)

## 플러그인
- `cordova-plugin-purchase` 13.20.1 (CdvPurchase). Capacitor 8 의 Cordova 호환 계층으로 들어가며 Google Play Billing Library 9.0.0 을 씁니다.
- `@capgo/native-purchases` 최신 9.x 는 Capacitor 9 전용이라 제외했습니다.
- 결제 권한 `com.android.vending.BILLING` 은 앱 매니페스트에 있고, 플러그인 매니페스트에서도 합쳐집니다.

## 상품
| productId | 종류 | 이름 | 제안 가격 |
|---|---|---|---|
| starter_pack | 비소모성(1회) | 스타터 팩 | 1,200원 |
| deco_fence_pack | 비소모성 | 알록달록 울타리 세트 | 1,900원 |
| deco_pot_pack | 비소모성 | 꽃 화분 세트 | 1,500원 |
| season_winter_2026 | 비소모성 | 겨울 한정 세트 | 2,500원 |
| gems_small | 소모성 | 보석 주머니 (소) 50개 | 1,200원 |
| gems_medium | 소모성 | 보석 주머니 (중) 150개 | 3,300원 |
| gems_large | 소모성 | 보석 상자 (대) 330개 | 6,600원 |

게임에는 보석 화폐가 없어서(돈 '원'만 있음) 보석(💎)을 새로 만들었고, 보석은 꾸미기 장식으로만 바꿀 수 있습니다.
계절 판매 기간은 `src/iapProducts.js` 의 `SEASON_WINDOWS` 에서 바꿉니다. 봄 벚꽃 세트는 항목을 추가하면 됩니다.

## 동작
- 안드로이드 앱(`Capacitor.isNativePlatform()`)에서만 결제. 웹에서는 '앱에서만 구매 가능' 표시.
- 지급은 플러그인이 `approved`(결제 완료)를 알려 준 뒤에만. 이후 `finish()` 로 확인(acknowledge)·소모(consume).
- 소모성 상품은 거래 번호(`processed`)로 중복 지급을 막음.
- 소유권은 저장 칸과 별개인 `flowerfarm-iap-v1` 에 저장. '구매 복원'으로 비소모성 상품을 되살림.
- 결제 대기(pending)·취소·오류는 안내 문구만 띄우고 지급하지 않음.

## 위험
- 서버 검증이 없어 변조 앱·영수증 위조에 약합니다. 꾸미기 위주라 피해는 제한적이지만, 나중에 Play Developer API 서버 검증을 권장합니다.
- 스타터 팩은 앱 데이터를 지우고 복원하면 씨앗·영양제가 다시 지급될 수 있습니다(소량).
- 실제 결제 흐름은 휴대폰에서 라이선스 테스터로 확인해야 합니다(박스에서는 웹 화면만 확인).
