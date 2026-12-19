/*
 * 「연금저축·IRP 세액공제 & ISA 절세 계산기」 설정 파일
 * ---------------------------------------------------------------
 * 계산 가정(공제 한도·세율)과 결과 하단 CTA(관련 글 링크)를 이 파일 하나에서 바꿉니다.
 * 기준: 2026년 현행 소득세법 제59조의3 · 조세특례제한법 제91조의18 · 2026-12-19 확인
 */
window.TAX_SAVER_CONFIG = {
  version: "2026-12-19",
  asOf: "2026년 현행 소득세법·조세특례제한법 기준 · 2026-12-19 확인",

  /* 초기 입력값 */
  defaults: {
    salaryBand: "le55",   // le55(총급여 5,500만원 이하 · 16.5%) | gt55(5,500만원 초과 · 13.2%)
    pensionManwon: 600,   // 연간 연금저축 납입액(만원)
    irpManwon: 300,       // 연간 IRP 추가 납입액(만원)
    incomeManwon: 250,    // ISA 기간(3년) 예상 배당·이자 수익(만원)
    isaType: "general"    // general(ISA 일반형 · 비과세 200만) | seomin(ISA 서민형 · 비과세 400만)
  },

  /* 계산 가정 — 수치를 바꾸면 계산기 전체에 즉시 반영됩니다 */
  assumptions: {
    // 연금저축·IRP 세액공제 (소득세법 제59조의3)
    pensionCapManwon: 600,        // 연금저축계좌 단독 세액공제 납입 한도(연)
    combinedCapManwon: 900,       // 연금저축 + 퇴직연금(IRP·DC) 합산 납입 한도(연)
    creditRateLe55Pct: 16.5,      // 총급여 5,500만원 이하(종합소득 4,500만원 이하) 공제율 — 소득세 15% + 지방소득세
    creditRateGt55Pct: 13.2,      // 총급여 5,500만원 초과 공제율 — 소득세 12% + 지방소득세
    incomeTaxRateLe55Pct: 15,     // 위 16.5% 중 소득세 몫
    incomeTaxRateGt55Pct: 12,     // 위 13.2% 중 소득세 몫

    // ISA vs 일반계좌 (조세특례제한법 제91조의18)
    generalTaxPct: 15.4,          // 일반계좌 배당·이자소득세 15.4% (소득세 14% + 지방소득세 1.4%)
    isaExemptGeneralManwon: 200,  // ISA 일반형 비과세 한도(순이익)
    isaExemptSeominManwon: 400,   // ISA 서민형·농어민형 비과세 한도(순이익)
    isaExcessTaxPct: 9.9,         // 비과세 한도 초과분 분리과세 9.9% (지방소득세 포함)
    isaMinYears: 3                // ISA 의무가입기간(년) — 비과세 한도는 계좌 기간 전체 순이익 합산 기준
  },

  /* 결과 하단 전환 CTA 박스 — 관련 글로 언제든 교체 */
  cta: {
    enabled: true,
    eyebrow: "다음 단계",
    title: "연금저축 900만원, 148만원 되는 배분",
    description: "연금저축 600만원 + IRP 300만원. 공제 한도가 두 번 잘리는 구조와 12월 31일 납입 마감 시각까지 정리했습니다.",
    buttonText: "연금저축·IRP 배분 읽기",
    // 비워 두면 버튼이 비활성(링크 준비 중)으로 표시됩니다.
    // 2026-12-19 invest-join.tistory.com/sitemap.xml에서 라이브(HTTP 200) 확인한 글.
    url: "https://invest-join.tistory.com/entry/pension-savings-irp-900-dec31",
    openInNewTab: true,
    sponsored: false, // true로 바꾸면 '제휴 링크' 라벨과 고지 문구가 붙습니다
    sponsorNote: "이 링크에는 제휴 관계가 있으며, 이를 통해 일정 수수료를 받을 수 있습니다.",

    /* CTA 아래 '함께 읽기' 링크 — 모두 2026-12-19 라이브(HTTP 200) 확인 */
    links: [
      { label: "SCHD vs 한국판, 2026년 수익 13%p 차이", url: "https://invest-join.tistory.com/entry/schd-vs-korean-dividend-etf" },
      { label: "커버드콜 ETF 분배율 18%, 왜 원금이 줄어드나", url: "https://invest-join.tistory.com/entry/coveredcall-etf-distribution-2026" },
      { label: "12월 배당락일 2026 — 배당받으려면 며칠까지 사야 할까", url: "https://invest-join.tistory.com/entry/december-ex-dividend-2026-etf-dates" }
    ]
  }
};
