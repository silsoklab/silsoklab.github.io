# 실속연구실 — 쇼츠 속 생활 꿀템 모음

유튜브 `실속연구실(@silsoklab)` 쇼핑 쇼츠에 소개된 상품을 번호별로 모아 보는 정적 링크 페이지입니다.

- 라이브: https://silsoklab.github.io/
- 저장소: https://github.com/silsoklab/silsoklab.github.io
- 광고·워터마크·트래킹·외부 CDN 0 (순수 HTML/CSS/JS, 시스템 폰트)
- GitHub Pages (main 브랜치 `/` 루트) 자동 배포

## 파일 구성

| 파일 | 역할 |
| --- | --- |
| `index.html` | 페이지 뼈대 · OG 메타태그 |
| `style.css` | 화이트/다크 자동 대응 스타일 (`max-width: 520px`) |
| `app.js` | `products.json` 로드 · 실시간 검색 · 카테고리 필터 · 조용한 클릭 집계 |
| `products.json` | **상품 데이터 (이 파일만 고치면 됩니다)** |
| `stats.html` / `stats.css` / `stats.js` | 비공개 클릭 통계 페이지 (`noindex, nofollow`, 메인에 링크 없음) |
| `thumbs/` | 카드 좌측 64×64 썸네일 (`01.jpg`~`11.jpg`, 160×160 정사각형 JPEG) |
| `favicon.ico` / `favicon-48x48.png` / `apple-touch-icon.png` | 로고(`logo.png`) 기반 파비콘 (16·32·48 ICO / 48 PNG / 180 애플 터치) |
| `logo.png` | 채널 프로필 로고 (페이지 상단 표시) |
| `og.png` | 카카오톡·SNS 공유 미리보기 이미지 (1200×630) |

## 새 상품 1개 추가하는 방법 (1줄 절차)

1. `products.json` 맨 위에 객체 1개를 추가합니다. `no`는 지금 가장 큰 번호 + 1로 합니다.

```json
{
  "no": 10,
  "date": "2026-12-28",
  "category": "주방",
  "title": "상품명 그대로",
  "price": "9,900원",
  "priceNote": "",
  "tags": ["키워드1", "키워드2"],
  "coupang": "https://link.coupang.com/a/XXXX",
  "shorts": "https://youtube.com/shorts/YYYY",
  "thumb": "thumbs/10.jpg"
}
```

2. 커밋 후 `main`에 push → 1~2분 뒤 https://silsoklab.github.io/ 에 자동 반영.

메모
- `no` 기준 내림차순으로 자동 정렬되므로 위치는 상관없지만, 맨 위에 넣는 게 보기 편합니다.
- `category`는 `주방` / `생활` / `겨울` / `차량` / `반려동물` 중에서 쓰고, 새 카테고리를 쓰면 필터 칩이 자동으로 생깁니다.
- `priceNote`는 `"2개 기준"`처럼 가격 옆에 작게 붙는 각주입니다. 없으면 빈 문자열 `""`.
- `thumb`은 카드 좌측 64×64 썸네일 경로입니다(예: `"thumbs/10.jpg"` → `thumbs/10.jpg` 파일을 160×160 정사각형 JPEG로 넣기). 없으면 썸네일 없이 표시됩니다.
- `date`는 내부 기록용으로만 쓰고 화면에는 표시하지 않습니다(검색으로는 찾을 수 있음).
- `#10`처럼 번호가 붙은 주소(https://silsoklab.github.io/#10)로 들어오면 해당 상품이 바로 검색됩니다.

## 상품별 클릭 집계 (광고·비용 없음, 방문자 화면 무변화)

- 상품 카드의 `쿠팡에서 가격 보기`를 누르면 백그라운드로 [Abacus](https://abacus.jasoncameron.dev) 공개 카운터에 1회를 더합니다. 링크 이동은 그대로 진행되며 화면에는 아무 숫자도 표시하지 않습니다.
- 카운터 키: 누적 `c-NN`, 날짜별(한국 시간) `d-YYYYMMDD-c-NN`. 새 상품 `#NN`을 `products.json`에 추가하면 별도 작업 없이 자동으로 집계됩니다.
- 통계 확인: <https://silsoklab.github.io/stats.html> (검색엔진 제외, 메인 페이지에 링크 없음). 누적·날짜별 클릭 수를 클릭 많은 순으로 보여 줍니다.
- 한계: 광고차단기·오프라인·스크립트 차단 환경의 클릭은 누락될 수 있고, 공개 카운터라 키를 아는 사람은 숫자를 바꿀 수 있습니다. 참고 지표로만 사용하세요.

## 로컬 미리보기

```bash
cd work/silsoklab-links
python3 -m http.server 8765
# http://localhost:8765/
```

`index.html`을 파일로 바로 열면 브라우저 보안 정책 때문에 `products.json` fetch가 막힙니다. 반드시 로컬 서버로 확인하세요.
