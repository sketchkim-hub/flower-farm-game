"""aT 화훼 경매 시세 CSV → 게임용 월별 시세 JSON

입력: 공공데이터포털 '한국농수산식품유통공사_화훼 경매 시세' 파일데이터(CSV)
      https://www.data.go.kr/data/15052544/fileData.do  (로그인 후 내려받기, 보통 cp949 인코딩)
출력: public/data/yangjae_prices.json  — 게임(src/economy.js)이 있으면 자동으로 읽어 기준가·계절지수를 바꿉니다.

사용법:
  python3 scripts/at_prices.py 화훼경매시세.csv                 # 양재(서울) 공판장만
  python3 scripts/at_prices.py a.csv b.csv --market 전체        # 여러 해, 전체 공판장

CSV 열 이름은 연도마다 조금씩 다를 수 있어 후보 이름으로 찾습니다. 못 찾으면 --date/--item/--price/--market-col 로 지정하세요.
단가는 '평균단가'(원/속)를 쓰고, 거래량(총수량)으로 가중평균합니다.
"""
import argparse, csv, io, json, os, re, sys
from collections import defaultdict

ITEMS = {  # 게임 품종 키 ← CSV 품목명에 들어 있는 낱말
    "rose": ["장미"],
    "tulip": ["튤립"],
    "sunflower": ["해바라기"],
    "lily": ["백합", "나리"],
    "chrysanthemum": ["국화"],
    "gerbera": ["거베라"],
    "carnation": ["카네이션"],
    "lisianthus": ["리시안", "유스토마"],
    "gypsophila": ["안개"],
    "eucalyptus": ["유칼립"],
}
CANDIDATES = {
    "date": ["경매일자", "경락일자", "거래일자", "일자", "날짜", "saleDate"],
    "item": ["품목명", "품목", "pumName", "품명"],
    "price": ["평균단가", "평균가", "avgAmt", "평균금액"],
    "qty": ["총수량", "거래량", "수량", "totQty"],
    "grade": ["등급명", "등급"],
    "market": ["공판장명", "공판장", "도매시장명", "시장명", "법인명"],
}

def read_rows(path):
    raw = open(path, "rb").read()
    for enc in ("utf-8-sig", "cp949", "euc-kr"):
        try:
            text = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    return list(csv.DictReader(io.StringIO(text)))

def pick(header, key, override):
    if override:
        return override
    for c in CANDIDATES[key]:
        for h in header:
            if h.strip() == c:
                return h
    for c in CANDIDATES[key]:
        for h in header:
            if c in h:
                return h
    return None

def num(x):
    x = re.sub(r"[^0-9.]", "", str(x or ""))
    return float(x) if x else 0.0

def month_of(x):
    m = re.search(r"(\d{4})[-./]?(\d{1,2})", str(x))
    return int(m.group(2)) if m else None

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("csv", nargs="+")
    ap.add_argument("--market", default="양재", help="공판장 이름에 들어 있는 낱말 (기본: 양재). '전체'면 모두")
    ap.add_argument("--grade", default="특", help="등급 열이 있으면 이 등급만 (게임 기준가는 특 등급). '전체'면 모두")
    ap.add_argument("--out", default="public/data/yangjae_prices.json")
    ap.add_argument("--date"); ap.add_argument("--item"); ap.add_argument("--price"); ap.add_argument("--qty"); ap.add_argument("--market-col")
    a = ap.parse_args()

    acc = defaultdict(lambda: [[0.0, 0.0] for _ in range(12)])  # sp → 월별 [금액합, 수량합]
    n = 0
    for path in a.csv:
        rows = read_rows(path)
        if not rows:
            continue
        h = list(rows[0].keys())
        over = {"date": a.date, "item": a.item, "price": a.price, "qty": a.qty, "market": a.market_col, "grade": None}
        col = {k: pick(h, k, over[k]) for k in CANDIDATES}
        missing = [k for k in ("date", "item", "price") if not col[k]]
        if missing:
            sys.exit(f"{path}: 열을 찾지 못했습니다 {missing}. 머리글: {h}")
        for r in rows:
            if a.market != "전체" and col["market"] and a.market not in str(r.get(col["market"], "")):
                continue
            if a.grade != "전체" and col["grade"] and str(r.get(col["grade"], "")).strip() not in (a.grade, a.grade + "품"):
                continue
            name = str(r.get(col["item"], ""))
            sp = next((k for k, words in ITEMS.items() if any(w in name for w in words)), None)
            m = month_of(r.get(col["date"]))
            price = num(r.get(col["price"]))
            if not sp or not m or price <= 0:
                continue
            q = num(r.get(col["qty"])) if col["qty"] else 1.0
            q = q or 1.0
            acc[sp][m - 1][0] += price * q
            acc[sp][m - 1][1] += q
            n += 1

    items = {}
    for sp, months in acc.items():
        vals = [round(s / q) if q else None for s, q in months]
        known = [v for v in vals if v]
        if len(known) < 6:
            print(f"{sp}: 데이터가 있는 달이 {len(known)}개뿐이라 건너뜀")
            continue
        avg = sum(known) / len(known)
        items[sp] = {"monthly": [v or round(avg) for v in vals], "unit": "원/속"}
    out = {"source": f"aT 화훼 경매 시세 ({a.market}, {n:,}건)", "items": items}
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    json.dump(out, open(a.out, "w"), ensure_ascii=False, indent=1)
    print(f"{a.out}: {', '.join(items)} ({n:,}건)")

if __name__ == "__main__":
    main()
