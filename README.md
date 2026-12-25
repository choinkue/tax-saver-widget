# 🧮 연금저축·IRP 세액공제 & ISA 절세 계산기

> **2026-12-21 · 4060 초심플 UI 개편**: 글씨를 크게(본문 18px·입력 52px·결론 30~40px), 입력은 꼭 필요한 2~3개만 남기고 원터치 프리셋·쉬운 말·한 줄 결론을 넣었습니다. 계산 로직(`calcAll` 등)과 config·iframe 높이 postMessage 계약은 그대로입니다.

「투자탐험가」(invest-join.tistory.com) 본문에 3줄 iframe으로 임베드하는 초소형 절세 계산기 위젯(`tax-saver-widget`).
외부 API·외부 라이브러리·외부 폰트 요청 없이 **클라이언트 JS만으로 즉시(1회 평균 0.002ms) 계산**합니다.

- 기준: **2026년 현행 소득세법 제59조의3 · 조세특례제한법 제91조의18** (2026-12-19 확인)
- 제작·검증일: 2026-12-19 · GitHub Pages 배포: 2026-12-19 (https://choinkue.github.io/tax-saver-widget/widget.html, HTTP 200 확인) · 티스토리/네이버 로그인 0회

## 파일 구성

| 파일 | 역할 |
| --- | --- |
| `widget.html` | 위젯 화면(마크업+CSS 내장). `config.js`→`widget.js` 순으로 로드 |
| `index.html` | `widget.html`과 동일한 진입점(배포 시 루트 URL용) |
| `widget.js` | 계산 핵심(`calcAll`) + 화면 렌더 + iframe 높이 `postMessage`. UMD라 Node에서도 `require` 가능 |
| `config.js` | **설정 파일** — 공제 한도·세율 가정과 결과 하단 CTA(관련 글 링크)를 여기서 교체 |
| `embed_snippet.html` | 티스토리 HTML 블록에 붙여넣을 **3줄** iframe 임베드 코드(높이 자동 조절 스크립트 포함) |
| `llms.txt` | GEO(AI 검색 인용)용 요약 — 핵심 계산 규칙·Q&A·출처 |
| `test_widget.py` | 자동 검증(계산 단위 테스트 + 브라우저 UI + 모바일 가로 넘침 + iframe + 외부 요청 0건 + 속도) |
| `test_report.txt` | 최종 테스트 실행 기록 (**197/197 PASS**) |
| `shots/` | 미리보기 스크린샷(320·360·390·720·760px, 320px 한도초과, 임베드 하네스) |

## 미리보기

- 기본 상태 320px(최소 폭): `shots/widget_320px.png`
- 한도 초과(연금저축 900·IRP 0) + ISA 서민형 320px: `shots/widget_320px_overlimit.png`
- 모바일 360px·390px: `shots/widget_360px.png` · `shots/widget_390px.png`
- 데스크톱 2열(760px): `shots/widget_desktop_760px.png`
- iframe 임베드 하네스(360px): `shots/embed_harness_360px.png`

로컬에서 바로 열어 보려면 `widget.html`을 브라우저로 열면 됩니다(서버·인터넷 불필요).

## 기능

- **입력 (모바일 320px 반응형 카드 UI)**
  - 총급여 구간: `5,500만원 이하 (공제율 16.5%)` / `5,500만원 초과 (공제율 13.2%)` — 근로소득이 없으면 종합소득 4,500만원 기준이라고 병기
  - 연간 연금저축 납입액(만원, 기본 600) — 공제 한도 최대 600만원
  - 연간 IRP 추가 납입액(만원, 기본 300) — 연금저축+IRP 합산 공제 한도 최대 900만원
  - 예상 배당·이자 수익(만원, 기본 250) — ISA 기간(3년) 합산 순이익 기준
  - ISA 유형: `ISA 일반형 (비과세 200만원)` / `ISA 서민형 (비과세 400만원)`
- **즉시 계산 결과**
  - **연말정산 예상 환급액(원)** + 한도 초과분 안내
    - 예: 연금저축 900만원만 넣으면 “연금저축 600만원 초과분 300만원은 공제 대상이 아닙니다. IRP로 넣어야 합산 900만원 한도 안에서 인정됩니다.” + 남은 한도 300만원·추가 환급 여지 495,000원
    - 예: 연금저축 600 + IRP 500 → “합산 900만원 한도 초과분 200만원은 공제 대상이 아닙니다.”
    - 한도 미달이면 “아직 공제 한도가 400만원 남아 있습니다… 최대 660,000원 추가 환급.”
    - 한도를 다 채우면 “합산 공제 한도 900만원을 모두 채웠습니다. 최대 환급액입니다.”
  - **일반계좌 vs ISA 일반형 vs ISA 서민형** 3종 세금 비교(세금·세후 수익·절세액·막대 그래프)
  - **ISA 활용 시 추가 절세액(원)** 및 **합산 절세 금액** 히어로 타일 강조 표시
  - 계좌 유형별 상세 문구: “비과세 200만원 + 초과 500,000원 × 9.9% 분리과세” / “비과세 한도 400만원 이내 → 세금 0원”
  - 기준일·세법 주석(2026년 현행 소득세법·조특법 기준 + 미반영 항목)
  - **하단 CTA 박스 + 함께 읽기 링크**: 모두 `config.js`로 분리, 2026-12-19 `invest-join.tistory.com/sitemap.xml`에서 라이브(HTTP 200) 확인한 글로 연결
- **iframe 높이 자동 조절**: 위젯이 `postMessage({type:'tax-saver-widget:height', height})`를 보내면 스니펫이 iframe 높이를 맞춥니다(모바일 320px 약 2,350px, 360px 약 2,175px, 데스크톱 760px 약 1,450px).

### 기본값 계산 결과 (총급여 5,500 이하 · 연금저축 600 · IRP 300 · 수익 250 · ISA 일반형)

| 항목 | 값 |
| --- | ---: |
| 연금저축 공제대상 | 600만원 (한도 600) |
| IRP 공제대상 | 300만원 (합산 한도 내) |
| 공제대상 합계 | 900만원 |
| **연말정산 예상 환급액** | **1,485,000원** (소득세 15% 1,350,000원 + 지방소득세 1.5% 135,000원) |
| 일반계좌 세금 (15.4%) | 385,000원 → 세후 2,115,000원 |
| ISA 일반형 세금 | 49,500원 (초과 50만원 × 9.9%) → 세후 2,450,500원 · **절세 +335,500원** |
| ISA 서민형 세금 | 0원 (비과세 400만원 한도 내) → 세후 2,500,000원 · 절세 +385,000원 |
| **합산 절세 금액** | **1,820,500원** (환급 1,485,000 + ISA 절세 335,500) |

- 총급여 5,500만원 초과(13.2%)면 환급액 **1,188,000원**, 합산 절세 **1,523,500원**.
- 수익 500만원이면: 일반계좌 세금 770,000원 / ISA 일반형 297,000원(절세 473,000원) / ISA 서민형 99,000원(절세 671,000원).

## 계산 규칙 (2026년 현행)

1. **연금저축 한도**: `연금저축 공제대상 = min(연금저축 납입액, 600만원)`. 600만원 초과분은 공제 대상 아님.
2. **합산 한도**: `IRP 공제대상 = min(IRP 납입액, max(0, 900만원 − 연금저축 공제대상))`.
   - 연금저축 900만원만 → 600만원만 인정 · IRP만 900만원 → 900만원 전액 인정 · 연금저축 500 + IRP 500 → 500 + 400.
3. **세액공제액**: `(연금저축 공제대상 + IRP 공제대상) × 공제율`.
   - 공제율: 총급여 5,500만원 이하(종합소득 4,500만원 이하) **16.5%** = 소득세 15% + 지방소득세 / 초과 **13.2%** = 소득세 12% + 지방소득세.
   - 세액공제는 산출세액(결정세액) 한도 안에서만 적용됨(주석 안내).
4. **ISA**: `ISA 세금 = max(0, 배당·이자 수익 − 비과세 한도) × 9.9%` (일반형 한도 200만원, 서민형 400만원).
5. **일반계좌**: `배당·이자 수익 × 15.4%` (소득세 14% + 지방소득세 1.4%).
6. **ISA 추가 절세액**: `일반계좌 세금 − 선택한 ISA 유형 세금`.
7. **합산 절세 금액**: `연말정산 예상 환급액 + ISA 추가 절세액`.

## 실제 확인한 투탐 라이브 링크 (2026-12-19, HTTP 200 · sitemap 포함 확인)

| 위치 | 글 | URL |
| --- | --- | --- |
| CTA 메인 버튼 | **#172** 연금저축 900만원, 148만원 되는 배분 | https://invest-join.tistory.com/entry/pension-savings-irp-900-dec31 |
| 함께 읽기 1 | #170 SCHD vs 한국판, 2026년 수익 13%p 차이 | https://invest-join.tistory.com/entry/schd-vs-korean-dividend-etf |
| 함께 읽기 2 | #168 커버드콜 ETF 분배율 18%, 왜 원금이 줄어드나 | https://invest-join.tistory.com/entry/coveredcall-etf-distribution-2026 |
| 함께 읽기 3 | #167 12월 배당락일 2026 — 배당받으려면 며칠까지 사야 할까 | https://invest-join.tistory.com/entry/december-ex-dividend-2026-etf-dates |

## 티스토리 임베드 방법

1. `embed_snippet.html` 내용을 그대로 복사합니다(3줄, 5줄 이하).
2. 티스토리 글 편집기 **HTML 모드**에서 위젯을 넣을 위치에 통째로 붙여넣습니다.
3. 위젯이 렌더링 후 높이를 `postMessage`로 보내면 스니펫이 iframe 높이를 그 값으로 맞춥니다(입력·선택 변경 시에도 재조절).

> ✅ `embed_snippet.html`의 `src`는 GitHub Pages 배포 주소(`https://choinkue.github.io/tax-saver-widget/widget.html`)로 연결돼 있습니다(2026-12-19 공개 배포, HTTP 200 확인). 통째로 복사해 붙여넣으면 됩니다.
>
> 티스토리 로그인·본문 수정은 하지 않았습니다. 기존 발행 글에 넣으려면 조인규 측 승인 뒤 **다음 1회 로그인 묶음**에서 처리하세요.

## 배포 상태

- **GitHub Pages 배포 완료 (2026-12-19)** — 공개 저장소 https://github.com/choinkue/tax-saver-widget · Pages `main` / `(root)`(legacy, HTTPS 강제) · 상태 `built`
- 라이브: `https://choinkue.github.io/tax-saver-widget/widget.html` → **HTTP 200** · 진입점 `https://choinkue.github.io/tax-saver-widget/` → **HTTP 200** (`index.html` = `widget.html`과 동일 내용)
- 저장소에는 `widget.html`·`index.html`·`widget.js`·`config.js`·`embed_snippet.html`·`llms.txt`·`README.md` 7개 파일만 있으며 서빙 파일이 로컬과 바이트 동일함을 확인. `test_widget.py`·`test_report.txt`·`shots/`는 로컬 전용.
- `embed_snippet.html`의 `src`는 위 라이브 주소로 연결돼 있습니다. `gold-tax-widget`과 별도 저장소라 충돌이 없습니다.

## 설정 (`config.js`) 교체 가이드

```js
window.TAX_SAVER_CONFIG = {
  defaults: { salaryBand: "le55", pensionManwon: 600, irpManwon: 300, incomeManwon: 250, isaType: "general" },
  assumptions: {
    pensionCapManwon: 600, combinedCapManwon: 900,
    creditRateLe55Pct: 16.5, creditRateGt55Pct: 13.2,
    incomeTaxRateLe55Pct: 15, incomeTaxRateGt55Pct: 12,
    generalTaxPct: 15.4,
    isaExemptGeneralManwon: 200, isaExemptSeominManwon: 400, isaExcessTaxPct: 9.9, isaMinYears: 3
  },
  cta: {
    enabled: true,
    eyebrow: "다음 단계",
    title: "연금저축 900만원, 148만원 되는 배분",
    description: "…",
    buttonText: "연금저축·IRP 배분 읽기",
    url: "https://invest-join.tistory.com/entry/pension-savings-irp-900-dec31",
    openInNewTab: true,
    sponsored: false,            // true면 '제휴 링크' 라벨 + sponsorNote 고지 표시, rel에 sponsored 추가
    sponsorNote: "이 링크에는 제휴 관계가 있으며, 이를 통해 일정 수수료를 받을 수 있습니다.",
    links: [ { label: "…", url: "…" } ]   // CTA 아래 '함께 읽기' 링크(빈 배열이면 숨김)
  }
};
```

- `cta.url`을 비우면 버튼이 비활성(링크 준비 중), `cta.enabled = false`면 CTA 박스 전체가 숨습니다.
- `cta.sponsored = true`면 제목 옆 '제휴 링크' 라벨과 공정위 표시광고 고지가 자동 표시됩니다.
- `assumptions`의 수치를 바꾸면 계산·문구·하단 가정 박스에 모두 즉시 반영됩니다(예: 세법 개정 시 `pensionCapManwon`·`isaExemptSeominManwon`만 수정).

### 계산 가정과 출처 (2026-12-19 기준)

| 항목 | 기본값 | config 키 | 근거 |
| --- | --- | --- | --- |
| 연금저축 단독 한도 | 연 600만원 | `pensionCapManwon` | 소득세법 제59조의3 제1항 단서 |
| 연금저축+퇴직연금 합산 한도 | 연 900만원 | `combinedCapManwon` | 소득세법 제59조의3 제1항 단서 |
| 공제율 (총급여 5,500 이하) | 16.5% (소득세 15% + 지방소득세) | `creditRateLe55Pct`·`incomeTaxRateLe55Pct` | 소득세법 제59조의3 제1항 |
| 공제율 (총급여 5,500 초과) | 13.2% (소득세 12% + 지방소득세) | `creditRateGt55Pct`·`incomeTaxRateGt55Pct` | 소득세법 제59조의3 제1항 |
| 일반계좌 배당·이자소득세 | 15.4% | `generalTaxPct` | 소득세 14% + 지방소득세 1.4% |
| ISA 일반형 비과세 한도 | 200만원 | `isaExemptGeneralManwon` | 조세특례제한법 제91조의18 |
| ISA 서민형 비과세 한도 | 400만원 | `isaExemptSeominManwon` | 조세특례제한법 제91조의18 (총급여 5,000만원 또는 종합소득 3,800만원 이하) |
| ISA 초과분 분리과세 | 9.9% | `isaExcessTaxPct` | 지방소득세 포함 · 금융소득종합과세 미합산 |
| ISA 의무기간 | 3년 | `isaMinYears` | 비과세 한도는 계좌 기간 전체 순이익 합산 기준 |

## 검증 결과 (2026-12-19, `test_report.txt`)

```
RESULT: 197/197 PASS · ALL PASS
```

- **계산 단위 테스트**
  - 세액공제 한도 600/900 경계·초과: 연금저축만 900(600 인정·300 제외·추가 환급 여지 495,000원), 600+0, 800+300(200 제외), 700+400(각 100 제외), 600+500(IRP 200 제외), 500+500(IRP 100 제외), IRP만 900(900 전액), 한도 미달 300+200(825,000원·남은 400만원·추가 660,000원)
  - 공제율 16.5% / 13.2%: 900만원 → 1,485,000원 / 1,188,000원, 소득세·지방소득세 분해(1,350,000+135,000 / 1,080,000+108,000), 소수 만원(200.5만 → 330,825원)
  - ISA 비과세 200/400만·9.9% 경계값: 200만(일반형 세금 0), 201만(990원), 400만(일반형 198,000원·서민형 0원), 401만 서민형(990원), 500만(일반형 297,000원·서민형 99,000원), 수익 0원(NaN 없음)
  - 가정값 주입·잘못된 입력 보정(음수·문자·알 수 없는 구간/유형) PASS
- **브라우저 UI**: 기본값 표시, 총급여 구간 전환(16.5%↔13.2%), 연금저축 600 초과·합산 900 초과·한도 미달 안내 문구, ISA 일반형/서민형 선택·강조·막대 비율, 수익 500만 비교, CTA 링크·제휴 라벨·비활성·숨김·함께 읽기, 콘솔 오류 0건
- **가로 넘침 0건**: 320px·360px·390px·720px × (기본·한도초과+서민형+수익 500·한도미달) 전부 `scrollWidth == viewport`, 넘친 요소 0개
- **iframe 임베드**: `embed_snippet.html` 3줄(5줄 이하). 하네스에서 iframe 높이가 위젯 내용 높이와 일치(2,278px = 2,278px), 상태 변경 후 재조절(2,331px = 2,331px)
- **외부 요청 0건**: 로컬 `widget.html`·`config.js`·`widget.js` 3개 파일만 요청
- **속도**: `calcAll` 1회 평균 **0.0018ms**(2,000회 3.6ms), 입력→계산→화면 갱신 **0.90ms**
- **안정성**: 브라우저 콘솔·페이지 오류 0건, `config.js`가 로드되지 않아도 내장 기본값으로 계산(CTA만 비활성)

재실행: `cd work/tax_saver_widget && python3 test_widget.py` (Playwright Chromium 사용. 스크립트가 `LD_LIBRARY_PATH`를 자동 설정)

## 한계와 주의

- 단순 추정용 계산기입니다. **산출세액(결정세액) 한도**, ISA 만기 후 연금계좌 전환 추가 세액공제(전환액 10%·최대 300만원), ISA 납입한도(연 2,000만원·총 1억원), ISA 손익통산·중도해지, 연 2,000만원 초과 금융소득종합과세, 2027년 이후 개정 세법은 반영하지 않았습니다.
- ISA 비과세 한도(200/400만원)는 **계좌 기간 전체 순이익 합산 기준**이므로, 입력란의 “예상 배당·이자 수익”은 ISA 기간(3년) 합산 순이익으로 해석합니다.
- 2027년 1월 1일 시행 소득세법 일부개정(법률 제22151호, 2026-12-22 공포)은 위젯 하단 「2027년 1월 1일 시행 변경 안내 (소득세법 제22151호)」 접힘 섹션에 정리했습니다(청년 IRP 세액공제율 12% → 15%, 종합소득 기본공제 대상 기준 완화, 가상자산 과세 2029년 유예). 계산식(`calcAll`)은 2026년 귀속 현행 기준 그대로이며 시행 후 `config.js`·문구를 갱신하세요.
- ISA 만기 후 연금계좌 전환 추가 세액공제 한도는 당해 과세기간에 적용받는 금액과 직전 2개 과세기간에 적용받은 금액을 합해 300만원까지로 정비됩니다(소득세법 제59조의3 제4항, 2027-01-01 시행).
- 세법·공제 한도가 바뀌면 `config.js` 수정 후 `test_widget.py`를 다시 실행하세요. 투자·세무 자문이 아닙니다.

## 📌 투자탐험가 실측 DB·해설

- [연금저축 900만원, 148만원 되는 배분](https://invest-join.tistory.com/entry/pension-savings-irp-900-dec31)
- [코인 거래 세금 2029년 — 2027년, 2029년, 2030년에 각각 벌어지는 일](https://invest-join.tistory.com/entry/coin-tax-2029-2027-reporting-timeline)
