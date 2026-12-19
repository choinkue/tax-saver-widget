/*
 * 「연금저축·IRP 세액공제 & ISA 절세 계산기」 위젯 스크립트
 * - 외부 API·라이브러리 의존 없음. 모든 계산은 클라이언트에서 즉시 수행.
 * - 계산 핵심(calcAll)은 Node/브라우저 어디서든 쓸 수 있게 UMD로 내보냅니다.
 * - 설정은 config.js(window.TAX_SAVER_CONFIG)에서 읽습니다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TaxSaverWidget = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* config.js를 못 읽었을 때 쓰는 안전한 기본값 (config.js와 같은 값 유지) */
  var FALLBACK_ASSUMPTIONS = {
    pensionCapManwon: 600,
    combinedCapManwon: 900,
    creditRateLe55Pct: 16.5,
    creditRateGt55Pct: 13.2,
    incomeTaxRateLe55Pct: 15,
    incomeTaxRateGt55Pct: 12,
    generalTaxPct: 15.4,
    isaExemptGeneralManwon: 200,
    isaExemptSeominManwon: 400,
    isaExcessTaxPct: 9.9,
    isaMinYears: 3
  };

  var FALLBACK_DEFAULTS = {
    salaryBand: 'le55',
    pensionManwon: 600,
    irpManwon: 300,
    incomeManwon: 250,
    isaType: 'general'
  };

  var FALLBACK_CTA = {
    enabled: true,
    eyebrow: '다음 단계',
    title: '연금저축 900만원, 148만원 되는 배분',
    description: '',
    buttonText: '연금저축·IRP 배분 읽기',
    url: '',
    openInNewTab: true,
    sponsored: false,
    sponsorNote: '',
    links: []
  };

  var POST_MESSAGE_TYPE = 'tax-saver-widget:height';

  /* ---------- 유틸 ---------- */

  function isNum(v) {
    return typeof v === 'number' && isFinite(v);
  }

  function clampNum(v, fallback, min, max) {
    var n = typeof v === 'string' && v.trim() === '' ? NaN : Number(v);
    if (!isFinite(n)) n = fallback;
    if (n < min) n = min;
    if (n > max) n = max;
    return n;
  }

  function merge(base, extra) {
    var out = {}, k;
    for (k in base) {
      if (Object.prototype.hasOwnProperty.call(base, k)) out[k] = base[k];
    }
    if (extra && typeof extra === 'object') {
      for (k in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, k) && isNum(extra[k])) out[k] = extra[k];
      }
    }
    return out;
  }

  function normalizeBand(v) {
    return v === 'gt55' ? 'gt55' : 'le55';
  }

  function normalizeIsaType(v) {
    return v === 'seomin' ? 'seomin' : 'general';
  }

  /* ---------- 계산 핵심 ---------- */

  /**
   * @param {Object} input
   *   - salaryBand: 'le55'(총급여 5,500만원 이하 · 16.5%) | 'gt55'(초과 · 13.2%)
   *   - pensionManwon: 연간 연금저축 납입액(만원) — 공제 한도 600만원
   *   - irpManwon: 연간 IRP 추가 납입액(만원) — 연금저축과 합산 900만원 한도
   *   - incomeManwon: ISA 기간(3년) 예상 배당·이자 수익(만원)
   *   - isaType: 'general'(ISA 일반형 · 비과세 200만원) | 'seomin'(ISA 서민형 · 비과세 400만원)
   * @param {Object} assumptions config.js의 assumptions
   */
  function calcAll(input, assumptions) {
    var A = merge(FALLBACK_ASSUMPTIONS, assumptions);
    input = input || {};

    var band = normalizeBand(input.salaryBand);
    var pensionManwon = clampNum(input.pensionManwon, FALLBACK_DEFAULTS.pensionManwon, 0, 1000000);
    var irpManwon = clampNum(input.irpManwon, FALLBACK_DEFAULTS.irpManwon, 0, 1000000);
    var incomeManwon = clampNum(input.incomeManwon, FALLBACK_DEFAULTS.incomeManwon, 0, 1000000);
    var isaType = normalizeIsaType(input.isaType);

    var ratePct = band === 'gt55' ? A.creditRateGt55Pct : A.creditRateLe55Pct;
    var incomeRatePct = band === 'gt55' ? A.incomeTaxRateGt55Pct : A.incomeTaxRateLe55Pct;

    /* 1) 연금저축·IRP 세액공제 — 한도는 두 번 잘린다(소득세법 제59조의3) */
    var pensionCap = A.pensionCapManwon;                       // 연금저축 단독 600만원
    var combinedCap = A.combinedCapManwon;                     // 연금저축 + IRP 합산 900만원

    // ① 연금저축은 600만원까지만 인정
    var pensionDeductible = Math.min(pensionManwon, pensionCap);
    var pensionOver = Math.max(0, pensionManwon - pensionCap);

    // ② 그 금액에 IRP를 더해 합산 900만원까지만 인정
    var irpCap = Math.max(0, combinedCap - pensionDeductible);
    var irpDeductible = Math.min(irpManwon, irpCap);
    var irpOver = Math.max(0, irpManwon - irpCap);

    var totalDeductible = pensionDeductible + irpDeductible;
    var overTotal = pensionOver + irpOver;
    var remainingCap = Math.max(0, combinedCap - totalDeductible);

    var creditBaseWon = Math.round(totalDeductible * 10000);
    var refundWon = Math.round(creditBaseWon * ratePct / 100);
    var incomeTaxCreditWon = Math.round(creditBaseWon * incomeRatePct / 100);
    var localTaxCreditWon = refundWon - incomeTaxCreditWon;
    var extraRefundWon = Math.round(remainingCap * 10000 * ratePct / 100);

    /* 2) ISA vs 일반계좌 — 같은 배당·이자 수익에 세금이 어떻게 붙는지 */
    var incomeWon = Math.round(incomeManwon * 10000);
    var generalTaxWon = Math.round(incomeWon * A.generalTaxPct / 100);

    function isaCase(exemptManwon) {
      var exemptWon = Math.round(exemptManwon * 10000);
      var taxableExcessWon = Math.max(0, incomeWon - exemptWon);
      var taxWon = Math.round(taxableExcessWon * A.isaExcessTaxPct / 100);
      return {
        exemptLimitWon: exemptWon,
        exemptUsedWon: Math.min(incomeWon, exemptWon),
        taxableExcessWon: taxableExcessWon,
        taxWon: taxWon,
        afterTaxWon: incomeWon - taxWon,
        savingsWon: generalTaxWon - taxWon
      };
    }

    var isaGeneral = isaCase(A.isaExemptGeneralManwon);
    var isaSeomin = isaCase(A.isaExemptSeominManwon);
    var selectedIsa = isaType === 'seomin' ? isaSeomin : isaGeneral;

    var generalCase = {
      exemptLimitWon: 0,
      exemptUsedWon: 0,
      taxableExcessWon: incomeWon,
      taxWon: generalTaxWon,
      afterTaxWon: incomeWon - generalTaxWon,
      savingsWon: 0
    };

    return {
      input: {
        salaryBand: band,
        creditRatePct: ratePct,
        incomeTaxRatePct: incomeRatePct,
        pensionManwon: pensionManwon,
        irpManwon: irpManwon,
        incomeManwon: incomeManwon,
        isaType: isaType
      },
      deduction: {
        pension: {
          paidManwon: pensionManwon,
          capManwon: pensionCap,
          deductibleManwon: pensionDeductible,
          overManwon: pensionOver
        },
        irp: {
          paidManwon: irpManwon,
          capManwon: irpCap,
          deductibleManwon: irpDeductible,
          overManwon: irpOver
        },
        totalPaidManwon: pensionManwon + irpManwon,
        totalDeductibleManwon: totalDeductible,
        overTotalManwon: overTotal,
        remainingCapManwon: remainingCap,
        creditBaseWon: creditBaseWon,
        creditRatePct: ratePct,
        incomeTaxRatePct: incomeRatePct,
        incomeTaxCreditWon: incomeTaxCreditWon,
        localTaxCreditWon: localTaxCreditWon,
        refundWon: refundWon,
        extraRefundWon: extraRefundWon
      },
      isa: {
        incomeWon: incomeWon,
        generalTaxPct: A.generalTaxPct,
        isaExcessTaxPct: A.isaExcessTaxPct,
        general: generalCase,
        isaGeneral: isaGeneral,
        isaSeomin: isaSeomin,
        selectedType: isaType,
        selected: selectedIsa,
        additionalSavingsWon: selectedIsa.savingsWon
      },
      combinedTotalWon: refundWon + selectedIsa.savingsWon,
      assumptions: A
    };
  }

  /* ---------- 화면 렌더링 ---------- */

  function fmtWon(v) {
    var n = Math.round(v);
    if (n < 0) return '-' + Math.abs(n).toLocaleString('ko-KR') + '원';
    return n.toLocaleString('ko-KR') + '원';
  }

  function fmtSignedWon(v) {
    var n = Math.round(v);
    var sign = n > 0 ? '+' : (n < 0 ? '-' : '');
    return sign + Math.abs(n).toLocaleString('ko-KR') + '원';
  }

  function fmtNum(v) {
    var n = Math.round(v * 100) / 100;
    return n.toLocaleString('ko-KR', { maximumFractionDigits: 2 });
  }

  function fmtManwon(v) {
    return fmtNum(v) + '만원';
  }

  function getConfig() {
    var cfg = (typeof window !== 'undefined' && window.TAX_SAVER_CONFIG) ? window.TAX_SAVER_CONFIG : {};
    var c = cfg.cta || {};
    var cta = {};
    for (var k in FALLBACK_CTA) {
      if (Object.prototype.hasOwnProperty.call(FALLBACK_CTA, k)) {
        cta[k] = (c[k] !== undefined) ? c[k] : FALLBACK_CTA[k];
      }
    }
    cta.links = Array.isArray(c.links) ? c.links.filter(function (l) {
      return l && typeof l.url === 'string' && l.url && typeof l.label === 'string' && l.label;
    }) : [];
    var d = cfg.defaults || {};
    return {
      version: cfg.version || '2026-12-19',
      asOf: cfg.asOf || '2026년 현행 소득세법·조세특례제한법 기준',
      defaults: {
        salaryBand: normalizeBand(d.salaryBand !== undefined ? d.salaryBand : FALLBACK_DEFAULTS.salaryBand),
        pensionManwon: isNum(Number(d.pensionManwon)) ? Number(d.pensionManwon) : FALLBACK_DEFAULTS.pensionManwon,
        irpManwon: isNum(Number(d.irpManwon)) ? Number(d.irpManwon) : FALLBACK_DEFAULTS.irpManwon,
        incomeManwon: isNum(Number(d.incomeManwon)) ? Number(d.incomeManwon) : FALLBACK_DEFAULTS.incomeManwon,
        isaType: normalizeIsaType(d.isaType !== undefined ? d.isaType : FALLBACK_DEFAULTS.isaType)
      },
      assumptions: merge(FALLBACK_ASSUMPTIONS, cfg.assumptions),
      cta: cta
    };
  }

  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function setAmountWithTag(id, amountText, tagText, warn) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = amountText;
    if (tagText) {
      var em = document.createElement('em');
      em.textContent = tagText;
      if (warn) em.className = 'is-warn';
      el.appendChild(em);
    }
  }

  function renderSummary(res) {
    var d = res.deduction;
    var isa = res.isa;
    var isaName = isa.selectedType === 'seomin' ? '서민형' : '일반형';

    setText('tsw-total-value', fmtWon(res.combinedTotalWon));
    setText('tsw-total-sub', '연말정산 환급 ' + fmtWon(d.refundWon) + ' + ISA 절세 ' + fmtWon(isa.additionalSavingsWon));

    setText('tsw-refund-value', fmtWon(d.refundWon));
    setText('tsw-refund-sub', '공제대상 ' + fmtManwon(d.totalDeductibleManwon) + ' × ' + fmtNum(d.creditRatePct) + '%');

    setText('tsw-isasave-value', fmtWon(isa.additionalSavingsWon));
    setText('tsw-isasave-sub', '일반계좌 대비 · ISA ' + isaName);
  }

  function renderDeduction(res) {
    var d = res.deduction;
    var inp = res.input;

    setText('tsw-ded-rate', '공제율 ' + fmtNum(d.creditRatePct) + '%');
    setText('tsw-ded-refund', fmtWon(d.refundWon));

    setAmountWithTag(
      'tsw-ded-pension',
      fmtManwon(d.pension.deductibleManwon),
      d.pension.overManwon > 0
        ? '납입 ' + fmtManwon(d.pension.paidManwon) + ' 중 ' + fmtManwon(d.pension.overManwon) + ' 제외'
        : '한도 ' + fmtManwon(d.pension.capManwon),
      d.pension.overManwon > 0
    );
    setAmountWithTag(
      'tsw-ded-irp',
      fmtManwon(d.irp.deductibleManwon),
      d.irp.overManwon > 0
        ? '합산 한도 초과 ' + fmtManwon(d.irp.overManwon) + ' 제외'
        : '합산 한도 내',
      d.irp.overManwon > 0
    );

    setAmountWithTag('tsw-ded-income-tax', fmtWon(d.incomeTaxCreditWon), '소득세 ' + fmtNum(d.incomeTaxRatePct) + '%');
    setAmountWithTag('tsw-ded-local-tax', fmtWon(d.localTaxCreditWon), '지방소득세 ' + fmtNum(Math.round((d.creditRatePct - d.incomeTaxRatePct) * 100) / 100) + '%');

    setText('tsw-ded-formula',
      '공제대상 ' + fmtManwon(d.totalDeductibleManwon) + ' × ' + fmtNum(d.creditRatePct) + '% = ' + fmtWon(d.refundWon) +
      ' (납입 합계 ' + fmtManwon(d.totalPaidManwon) + ')');

    /* 한도 초과·여유 안내 */
    var msgEl = document.getElementById('tsw-limit-msg');
    if (msgEl) {
      var msgs = [];
      var cls = 'is-ok';
      if (d.pension.overManwon > 0) {
        msgs.push('연금저축 600만원 초과분 ' + fmtManwon(d.pension.overManwon) + '은 공제 대상이 아닙니다. IRP로 넣어야 합산 900만원 한도 안에서 인정됩니다.');
        cls = 'is-warn';
      }
      if (d.irp.overManwon > 0) {
        msgs.push('연금저축+IRP 합산 900만원 한도 초과분 ' + fmtManwon(d.irp.overManwon) + '은 공제 대상이 아닙니다.');
        cls = 'is-warn';
      }
      if (d.remainingCapManwon > 0) {
        if (msgs.length === 0) cls = 'is-tip';
        msgs.push('아직 공제 한도가 ' + fmtManwon(d.remainingCapManwon) + ' 남아 있습니다. ' +
          (d.pension.overManwon > 0 ? 'IRP로' : '연금저축·IRP에') + ' 더 넣으면 최대 ' + fmtWon(d.extraRefundWon) + ' 추가 환급.');
      }
      if (msgs.length === 0) {
        msgs.push('연금저축·IRP 합산 공제 한도 900만원을 모두 채웠습니다. 최대 환급액입니다.');
      }
      msgEl.className = 'tsw-msg ' + cls;
      msgEl.textContent = msgs.join(' ');
      msgEl.setAttribute('data-state', cls);
    }

    setText('tsw-ded-detail',
      '세액공제는 산출세액(결정세액) 한도 안에서만 적용되므로, 다른 공제로 낼 세금이 적으면 실제 환급액은 줄어들 수 있습니다. ' +
      '한도를 넘겨 넣은 돈은 그해 공제에서 빠지지만, 금융기관에 전환을 신청하면 다음 해 납입분으로 돌릴 수 있습니다(자동 아님). ' +
      '공제율 ' + fmtNum(inp.creditRatePct) + '%는 소득세 ' + fmtNum(inp.incomeTaxRatePct) + '% + 지방소득세입니다.');
  }

  function renderIsa(res) {
    var isa = res.isa;
    var A = res.assumptions;
    var incomeWon = isa.incomeWon;

    setText('tsw-isa-cap',
      'ISA 기간(' + fmtNum(A.isaMinYears) + '년) 합산 예상 순이익 ' + fmtWon(incomeWon) + ' 기준 · 일반계좌 세금 ' +
      fmtWon(isa.general.taxWon) + ' (' + fmtNum(A.generalTaxPct) + '%)');

    setText('tsw-isa-selected-pill', '선택: ISA ' + (isa.selectedType === 'seomin' ? '서민형' : '일반형'));

    var cases = [
      { key: 'general', data: isa.general, label: '일반계좌' },
      { key: 'isaGeneral', data: isa.isaGeneral, label: 'ISA 일반형' },
      { key: 'isaSeomin', data: isa.isaSeomin, label: 'ISA 서민형' }
    ];

    var maxSavings = 0;
    for (var i = 0; i < cases.length; i++) {
      if (cases[i].data.savingsWon > maxSavings) maxSavings = cases[i].data.savingsWon;
    }

    for (var j = 0; j < cases.length; j++) {
      var c = cases[j];
      var key = c.key;
      var d = c.data;
      var isSelected = (key === 'isaGeneral' && isa.selectedType === 'general') || (key === 'isaSeomin' && isa.selectedType === 'seomin');
      var row = document.getElementById('tsw-isa-row-' + key);
      if (row) row.classList.toggle('is-selected', isSelected);

      var tag = document.getElementById('tsw-isa-tag-' + key);
      if (tag) tag.hidden = !isSelected;

      setText('tsw-isa-tax-' + key, fmtWon(d.taxWon));
      setText('tsw-isa-after-' + key, fmtWon(d.afterTaxWon));

      var rateEl = document.getElementById('tsw-isa-rate-' + key);
      if (key === 'general') {
        if (rateEl) rateEl.textContent = fmtNum(A.generalTaxPct) + '%';
      } else {
        if (rateEl) rateEl.textContent = d.taxableExcessWon > 0 ? '초과분 ' + fmtNum(A.isaExcessTaxPct) + '%' : '비과세 한도 내';
      }

      var saveEl = document.getElementById('tsw-isa-save-' + key);
      if (saveEl) {
        if (key === 'general') {
          saveEl.textContent = '기준';
          saveEl.className = 'tsw-isa-save is-base';
        } else {
          saveEl.textContent = d.savingsWon > 0 ? '절세 +' + fmtWon(d.savingsWon) : (d.savingsWon < 0 ? '세금 +' + fmtWon(-d.savingsWon) : '절세 0원');
          saveEl.className = 'tsw-isa-save';
        }
      }

      var barEl = document.getElementById('tsw-isa-bar-' + key);
      if (barEl) {
        var pct = 0;
        if (maxSavings > 0 && d.savingsWon > 0) {
          pct = Math.max(4, Math.round(d.savingsWon / maxSavings * 1000) / 10);
        }
        barEl.style.width = pct + '%';
      }

      var detailEl = document.getElementById('tsw-isa-detail-' + key);
      if (detailEl) {
        if (key === 'general') {
          detailEl.textContent = '배당·이자소득세 ' + fmtNum(A.generalTaxPct) + '%(지방소득세 포함) 그대로 과세 · 금융소득종합과세 대상.';
        } else {
          var limitMan = A[key === 'isaSeomin' ? 'isaExemptSeominManwon' : 'isaExemptGeneralManwon'];
          if (d.taxableExcessWon > 0) {
            detailEl.textContent = '비과세 ' + fmtManwon(limitMan) + ' + 초과 ' + fmtWon(d.taxableExcessWon) +
              ' × ' + fmtNum(A.isaExcessTaxPct) + '% 분리과세.';
          } else {
            detailEl.textContent = '비과세 한도 ' + fmtManwon(limitMan) + ' 이내 → 세금 0원.';
          }
        }
      }
    }

    var selected = isa.selected;
    var selName = isa.selectedType === 'seomin' ? 'ISA 서민형' : 'ISA 일반형';
    var txt = '선택한 ' + selName + ': 순이익 ' + fmtWon(incomeWon) + ' 중 ' + fmtWon(selected.exemptUsedWon) + ' 비과세, 세금 ' +
      fmtWon(selected.taxWon) + '. 일반계좌 세금 ' + fmtWon(isa.general.taxWon) + ' 대비 ' + fmtWon(isa.additionalSavingsWon) + ' 절세.';
    if (isa.selectedType === 'general' && isa.isaSeomin.savingsWon > isa.isaGeneral.savingsWon) {
      txt += ' 서민형 요건(총급여 5,000만원 이하·종합소득 3,800만원 이하)이 되면 400만원까지 비과세라 ' +
        fmtWon(isa.isaSeomin.savingsWon - isa.isaGeneral.savingsWon) + ' 더 아낍니다.';
    }
    txt += ' 비과세 한도는 계좌 기간 전체 순이익 합산 기준입니다.';
    setText('tsw-isa-detail', txt);
  }

  function renderNotes(cfg) {
    var A = cfg.assumptions;
    var el = document.getElementById('tsw-notes');
    if (!el) return;
    el.innerHTML =
      '<p><b>연금저축·IRP</b> 연금저축계좌는 연 ' + fmtNum(A.pensionCapManwon) + '만원, IRP(퇴직연금)를 합치면 연 ' +
      fmtNum(A.combinedCapManwon) + '만원까지 세액공제. 공제율은 총급여 5,500만원 이하(종합소득 4,500만원 이하) ' +
      fmtNum(A.creditRateLe55Pct) + '%, 초과 ' + fmtNum(A.creditRateGt55Pct) + '%(지방소득세 포함).</p>' +
      '<p><b>ISA</b> 일반형 비과세 ' + fmtNum(A.isaExemptGeneralManwon) + '만원 · 서민형 비과세 ' + fmtNum(A.isaExemptSeominManwon) +
      '만원(총급여 5,000만원 이하 또는 종합소득 3,800만원 이하), 초과분 ' + fmtNum(A.isaExcessTaxPct) +
      '% 분리과세. 일반계좌 배당·이자소득은 ' + fmtNum(A.generalTaxPct) + '%(지방소득세 포함) 과세.</p>' +
      '<p><b>가정</b> 배당·이자 수익은 ISA 의무기간(' + fmtNum(A.isaMinYears) + '년) 합산 순이익으로 봤습니다. ISA 납입한도(연 2,000만원·총 1억원), ' +
      'ISA 만기 후 연금계좌 전환 추가 세액공제(전환액 10%·최대 300만원), 연 2,000만원 초과 금융소득종합과세, 2027년 이후 개정 세법은 반영하지 않았습니다. ' +
      cfg.asOf + ' · 참고용 추정치이며 세무·투자 자문이 아닙니다.</p>';
  }

  function renderCta(cfg) {
    var box = document.getElementById('tsw-cta');
    if (!box) return;
    var c = cfg.cta;
    if (c.enabled === false) {
      box.hidden = true;
      return;
    }
    box.hidden = false;

    setText('tsw-cta-eyebrow', c.eyebrow || '');
    setText('tsw-cta-title-text', c.title || '');
    setText('tsw-cta-desc', c.description || '');

    var btn = document.getElementById('tsw-cta-btn');
    if (btn) {
      var url = String(c.url || '').trim();
      btn.textContent = c.buttonText || '보기';
      if (url && url !== '#') {
        btn.href = url;
        if (c.openInNewTab !== false) btn.target = '_blank'; else btn.removeAttribute('target');
        btn.rel = 'noopener noreferrer' + (c.sponsored ? ' sponsored' : '');
        btn.classList.remove('is-disabled');
        btn.removeAttribute('aria-disabled');
      } else {
        btn.removeAttribute('href');
        btn.removeAttribute('target');
        btn.setAttribute('aria-disabled', 'true');
        btn.classList.add('is-disabled');
      }
    }

    var sp = document.getElementById('tsw-cta-sponsored');
    if (sp) sp.hidden = !c.sponsored;

    var note = document.getElementById('tsw-cta-note');
    if (note) {
      if (c.sponsored && c.sponsorNote) {
        note.hidden = false;
        note.textContent = c.sponsorNote;
      } else {
        note.hidden = true;
        note.textContent = '';
      }
    }

    var linksEl = document.getElementById('tsw-cta-links');
    if (linksEl) {
      linksEl.innerHTML = '';
      var links = Array.isArray(c.links) ? c.links : [];
      if (links.length === 0) {
        linksEl.hidden = true;
      } else {
        linksEl.hidden = false;
        for (var i = 0; i < links.length; i++) {
          var li = document.createElement('li');
          var a = document.createElement('a');
          a.href = String(links[i].url);
          a.textContent = String(links[i].label);
          if (c.openInNewTab !== false) a.target = '_blank';
          a.rel = 'noopener noreferrer';
          li.appendChild(a);
          linksEl.appendChild(li);
        }
      }
    }
  }

  /* ---------- iframe 높이 자동 조절(postMessage) ---------- */

  function postHeight() {
    if (typeof window === 'undefined' || !window.parent || window.parent === window) return;
    try {
      var h = Math.ceil(document.documentElement.scrollHeight);
      if (document.body && document.body.scrollHeight > h) h = Math.ceil(document.body.scrollHeight);
      window.parent.postMessage({ type: POST_MESSAGE_TYPE, height: h }, '*');
    } catch (e) { /* ignore */ }
  }

  /* ---------- DOM 초기화 ---------- */

  var state = { cfg: null, lastResult: null, bound: false };

  function readInputs() {
    var pensionEl = document.getElementById('tsw-pension');
    var irpEl = document.getElementById('tsw-irp');
    var incomeEl = document.getElementById('tsw-income');
    var bandEl = document.querySelector('input[name="tsw-salary-band"]:checked');
    var isaEl = document.querySelector('input[name="tsw-isa-type"]:checked');

    return {
      salaryBand: bandEl ? bandEl.value : 'le55',
      pensionManwon: pensionEl ? pensionEl.value : 0,
      irpManwon: irpEl ? irpEl.value : 0,
      incomeManwon: incomeEl ? incomeEl.value : 0,
      isaType: isaEl ? isaEl.value : 'general'
    };
  }

  function render() {
    // 매 렌더마다 config.js 값을 다시 읽어, 런타임 설정 변경(CTA 교체 등)도 바로 반영
    state.cfg = getConfig();
    var res = calcAll(readInputs(), state.cfg.assumptions);
    state.lastResult = res;
    renderSummary(res);
    renderDeduction(res);
    renderIsa(res);
    renderNotes(state.cfg);
    renderCta(state.cfg);
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(postHeight);
    else postHeight();
    return res;
  }

  function applyDefaults() {
    var d = state.cfg.defaults;
    var pensionEl = document.getElementById('tsw-pension');
    var irpEl = document.getElementById('tsw-irp');
    var incomeEl = document.getElementById('tsw-income');
    if (pensionEl) pensionEl.value = d.pensionManwon;
    if (irpEl) irpEl.value = d.irpManwon;
    if (incomeEl) incomeEl.value = d.incomeManwon;
    var bands = document.querySelectorAll('input[name="tsw-salary-band"]');
    for (var i = 0; i < bands.length; i++) bands[i].checked = (bands[i].value === d.salaryBand);
    var isas = document.querySelectorAll('input[name="tsw-isa-type"]');
    for (var j = 0; j < isas.length; j++) isas[j].checked = (isas[j].value === d.isaType);
  }

  function bind() {
    if (state.bound) return;
    state.bound = true;

    var ids = ['tsw-pension', 'tsw-irp', 'tsw-income'];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el) {
        el.addEventListener('input', render);
        el.addEventListener('change', render);
      }
    }
    var radios = document.querySelectorAll('input[name="tsw-salary-band"], input[name="tsw-isa-type"]');
    for (var j = 0; j < radios.length; j++) {
      radios[j].addEventListener('change', render);
      radios[j].addEventListener('input', render);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', postHeight);
      window.addEventListener('load', postHeight);
    }
    if (typeof ResizeObserver === 'function') {
      try {
        var root = document.getElementById('tsw-root') || document.body;
        var ro = new ResizeObserver(function () { postHeight(); });
        ro.observe(root);
      } catch (e) { /* ignore */ }
    }
  }

  function init() {
    if (typeof document === 'undefined') return null;
    state.cfg = getConfig();
    if (!document.getElementById('tsw-root')) return null;
    applyDefaults();
    bind();
    return render();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  return {
    calcAll: calcAll,
    init: init,
    render: render,
    getLastResult: function () { return state.lastResult; },
    POST_MESSAGE_TYPE: POST_MESSAGE_TYPE,
    FALLBACK_ASSUMPTIONS: FALLBACK_ASSUMPTIONS,
    FALLBACK_DEFAULTS: FALLBACK_DEFAULTS
  };
});
