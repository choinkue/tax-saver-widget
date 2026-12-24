/*
 * 「연금저축·IRP 세금 환급 계산기」 위젯 스크립트 — 4060 초심플 UI (2026-12-21 개편)
 * - 외부 API·라이브러리 의존 없음. 모든 계산은 클라이언트에서 즉시 수행.
 * - 계산 핵심(calcAll)은 원래 로직 그대로 유지하고 화면만 쉽고 크게 바꿨습니다.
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
    title: '연금저축 900만원, 148만원 되는 배분',
    description: '연금저축 600만원 + IRP 300만원, 12월 31일 납입 마감까지 정리했어요.',
    buttonText: '연금저축·IRP 배분 읽기',
    url: 'https://invest-join.tistory.com/entry/pension-savings-irp-900-dec31',
    openInNewTab: true,
    links: []
  };

  var POST_MESSAGE_TYPE = 'tax-saver-widget:height';
  var DEFAULT_AMOUNT = 900;
  var ALLOWED_ORIGINS = ['https://choinkue.github.io', 'https://invest-join.tistory.com'];
  // 로컬·동일 출처 테스트용: 현재 페이지가 http/https이면 자기 출처를 허용
  if (typeof window !== 'undefined' && window.location && /^https?:\/\//.test(window.location.origin) &&
      ALLOWED_ORIGINS.indexOf(window.location.origin) === -1) {
    ALLOWED_ORIGINS.push(window.location.origin);
  }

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

  /* ---------- 계산 핵심 (원래 로직 그대로) ---------- */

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

    var pensionCap = A.pensionCapManwon;
    var combinedCap = A.combinedCapManwon;

    var pensionDeductible = Math.min(pensionManwon, pensionCap);
    var pensionOver = Math.max(0, pensionManwon - pensionCap);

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

  /* ---------- 표시 도구 ---------- */

  function fmtWon(v) {
    var n = Math.round(v);
    if (n < 0) return '-' + Math.abs(n).toLocaleString('ko-KR') + '원';
    return n.toLocaleString('ko-KR') + '원';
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
      defaults: {
        salaryBand: normalizeBand(d.salaryBand !== undefined ? d.salaryBand : FALLBACK_DEFAULTS.salaryBand),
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

  /* ---------- 저장·복사 도우미 (이 브라우저에만 저장) ---------- */

  var SAVE_KEY = 'calc-hub:v1:tax-saver';
  var EXAMPLES = {
    'tax-900': { amount: 900, band: 'le55', income: 250 },
    'tax-600-gt55': { amount: 600, band: 'gt55', income: 250 },
    'tax-300': { amount: 300, band: 'le55', income: 100 }
  };

  function saveState() {
    try {
      var a = document.getElementById('tsw-amount');
      var inc = document.getElementById('tsw-income');
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        amount: Number(a && a.value) || 0,
        income: Number(inc && inc.value) || 0,
        band: state.band
      }));
    } catch (e) { /* ignore */ }
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function clearState() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function copyText(text) {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function buildSummary(res) {
    var d = res.deduction, isa = res.isa, inp = res.input;
    var bandTxt = inp.salaryBand === 'gt55' ? '총급여 5,500만원 초과' : '총급여 5,500만원 이하';
    var line3;
    if (d.overTotalManwon > 0) line3 = '한도 900만원 초과 ' + fmtManwon(d.overTotalManwon) + '은 혜택 없음 · 참고용 계산기 허브';
    else if (d.remainingCapManwon > 0) line3 = fmtManwon(d.remainingCapManwon) + ' 더 넣으면 ' + fmtWon(d.extraRefundWon) + ' 더 환급 · 12월 31일까지';
    else line3 = '한도 900만원 꽉 채움 · 12월 31일 납입 마감 · 참고용 계산기 허브';
    return [
      bandTxt + ' · 연금저축·IRP ' + fmtManwon(d.totalPaidManwon) + ' → 연말정산 환급 ' + fmtWon(d.refundWon),
      '세금 혜택 받는 돈 ' + fmtManwon(d.totalDeductibleManwon) + ' · ISA로 아끼는 세금 ' + fmtWon(isa.additionalSavingsWon),
      line3
    ].join('\n');
  }

  /* ---------- 화면 렌더링 ---------- */

  function paint(res) {
    var d = res.deduction;
    var isa = res.isa;
    var inp = res.input;

    var refundEl = document.getElementById('tsw-refund');
    var lineEl = document.getElementById('tsw-line');
    var dedEl = document.getElementById('tsw-ded');
    var dedSubEl = document.getElementById('tsw-ded-sub');
    var isaSaveEl = document.getElementById('tsw-isa-save');
    var isaSubEl = document.getElementById('tsw-isa-sub');
    var msgEl = document.getElementById('tsw-msg');

    if (refundEl) refundEl.textContent = fmtWon(d.refundWon);

    if (lineEl) {
      if (d.totalPaidManwon <= 0) {
        lineEl.textContent = '돈을 넣는 만큼 세금을 돌려받아요.';
      } else if (d.overTotalManwon > 0) {
        lineEl.textContent = '세금 혜택은 1년에 ' + fmtManwon(res.assumptions.combinedCapManwon) + '까지예요. 넘긴 ' +
          fmtManwon(d.overTotalManwon) + '은 혜택이 없어요.';
      } else if (d.remainingCapManwon > 0) {
        lineEl.textContent = fmtWon(d.refundWon) + ' 돌려받아요. ' + fmtManwon(d.remainingCapManwon) + ' 더 넣으면 ' +
          fmtWon(d.extraRefundWon) + ' 더 받아요.';
      } else {
        lineEl.textContent = '1년에 ' + fmtManwon(d.totalPaidManwon) + ' 넣고, 넣은 돈의 ' + fmtNum(inp.creditRatePct) + '%를 돌려받아요.';
      }
    }

    if (dedEl) dedEl.textContent = fmtManwon(d.totalDeductibleManwon);
    if (dedSubEl) {
      if (d.overTotalManwon > 0) dedSubEl.textContent = '넣은 ' + fmtManwon(d.totalPaidManwon) + ' 중 ' + fmtManwon(d.overTotalManwon) + '은 혜택 없음';
      else dedSubEl.textContent = '넣은 ' + fmtManwon(d.totalPaidManwon) + ' 전부';
    }

    if (isaSaveEl) {
      if (isa.incomeWon <= 0) {
        isaSaveEl.textContent = '0원';
        if (isaSubEl) isaSubEl.textContent = '배당·이자 수익을 넣어보세요';
      } else {
        isaSaveEl.textContent = fmtWon(isa.additionalSavingsWon);
        if (isaSubEl) isaSubEl.textContent = '일반계좌 ' + fmtWon(isa.general.taxWon) + ' → ISA ' + fmtWon(isa.selected.taxWon);
      }
    }

    /* 비교 막대 — 연금저축·IRP 환급 vs ISA 절세 */
    var maxBenefit = Math.max(d.refundWon, isa.additionalSavingsWon, 1);
    var setBar = function (id, val, max) {
      var el = document.getElementById(id);
      if (el) el.style.width = (max > 0 ? Math.max(2, (val / max) * 100) : 0).toFixed(1) + '%';
    };
    setBar('tsw-bar-refund', d.refundWon, maxBenefit);
    setBar('tsw-bar-isa', isa.additionalSavingsWon, maxBenefit);
    setText('tsw-bar-refund-val', fmtWon(d.refundWon));
    setText('tsw-bar-isa-val', fmtWon(isa.additionalSavingsWon));

    var maxTax = Math.max(isa.general.taxWon, isa.selected.taxWon, 1);
    setBar('tsw-bar-general', isa.general.taxWon, maxTax);
    setBar('tsw-bar-isa-tax', isa.selected.taxWon, maxTax);
    setText('tsw-bar-general-val', fmtWon(isa.general.taxWon));
    setText('tsw-bar-isa-tax-val', fmtWon(isa.selected.taxWon));

    /* 그래서 지금 뭐 하면 되나요? */
    var msgText;
    if (d.overTotalManwon > 0) {
      msgText = '900만원이 넘는 돈은 세금 혜택이 없어요. 연금저축 600만원·IRP 300만원까지만 채우세요.';
    } else if (d.totalPaidManwon <= 0) {
      msgText = '연금저축에 ' + fmtManwon(res.assumptions.pensionCapManwon) + '만 넣어도 ' +
        fmtWon(Math.round(res.assumptions.pensionCapManwon * 10000 * inp.creditRatePct / 100)) + '을 돌려받아요. 12월 31일 전에 넣어 보세요.';
    } else if (d.remainingCapManwon > 0) {
      msgText = fmtManwon(d.remainingCapManwon) + ' 더 넣으면 ' + fmtWon(d.extraRefundWon) +
        ' 더 돌려받아요. 12월 31일까지 넣어야 올해 혜택이에요.';
    } else {
      msgText = '한도 900만원을 꽉 채웠어요. 12월 31일까지 입금만 확인하면 돼요.';
    }
    if (msgEl) msgEl.textContent = msgText;
  }

  function renderLinks(cfg) {
    var list = document.getElementById('tsw-links');
    if (!list) return;
    var links = (cfg.cta.enabled === false) ? [] : (cfg.cta.links || []);
    list.innerHTML = '';
    for (var i = 0; i < links.length; i++) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = links[i].url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = links[i].label;
      li.appendChild(a);
      list.appendChild(li);
    }
    if (!list.children.length) list.hidden = true;
  }

  function renderCta(cfg) {
    var box = document.getElementById('tsw-cta');
    if (!box) return;
    var c = cfg.cta;
    if (c.enabled === false) { box.hidden = true; return; }
    box.hidden = false;
    setText('tsw-cta-title', c.title || '');
    setText('tsw-cta-desc', c.description || '');
    var url = String(c.url || '').trim();
    if (url && url !== '#') {
      box.href = url;
      if (c.openInNewTab !== false) box.target = '_blank'; else box.removeAttribute('target');
      box.rel = 'noopener noreferrer';
    } else {
      box.hidden = true;
    }
  }

  /* ---------- iframe 높이 자동 조절(postMessage) ---------- */

  function contentHeight() {
    var root = document.getElementById('tsw-root');
    if (root && typeof root.getBoundingClientRect === 'function') {
      return Math.max(1, Math.ceil(root.getBoundingClientRect().bottom + (window.scrollY || 0) + 2));
    }
    var h = Math.ceil(document.documentElement.scrollHeight);
    if (document.body && document.body.scrollHeight > h) h = Math.ceil(document.body.scrollHeight);
    return h;
  }

  // 전송 대상: 허용된 referrer → 허용된 자기 출처 → 기본 출처
  function targetOrigin() {
    var ref = '';
    try { ref = new URL(document.referrer).origin; } catch (e) { /* referrer 없음 */ }
    if (ALLOWED_ORIGINS.indexOf(ref) !== -1) return ref;
    if (ALLOWED_ORIGINS.indexOf(window.location.origin) !== -1) return window.location.origin;
    return 'https://choinkue.github.io';
  }

  function postHeight() {
    if (typeof window === 'undefined' || !window.parent || window.parent === window) return;
    try {
      window.parent.postMessage({ type: POST_MESSAGE_TYPE, height: contentHeight() }, targetOrigin());
    } catch (e) { /* ignore */ }
  }

  /* ---------- DOM 초기화 ---------- */

  var state = { cfg: null, lastResult: null, bound: false, band: 'le55' };

  function parseAmount(el) {
    if (!el) return 0;
    var n = Number(el.value);
    if (!isFinite(n) || n < 0) return 0;
    return Math.min(n, 1000000);
  }

  function readInputs() {
    var amount = parseAmount(document.getElementById('tsw-amount'));
    var income = parseAmount(document.getElementById('tsw-income'));
    var pension = Math.min(amount, 600);
    var irp = Math.max(0, amount - pension);
    return {
      salaryBand: state.band,
      pensionManwon: pension,
      irpManwon: irp,
      incomeManwon: income,
      isaType: 'general'
    };
  }

  function syncSliders() {
    var a = document.getElementById('tsw-amount');
    var inc = document.getElementById('tsw-income');
    var as = document.getElementById('tsw-amount-slider');
    var is = document.getElementById('tsw-income-slider');
    if (as && a) as.value = String(Math.max(0, Math.min(1500, Number(a.value) || 0)));
    if (is && inc) is.value = String(Math.max(0, Math.min(1000, Number(inc.value) || 0)));
  }

  function syncChips() {
    var amountEl = document.getElementById('tsw-amount');
    var incomeEl = document.getElementById('tsw-income');
    var amount = amountEl ? String(Number(amountEl.value)) : '';
    var income = incomeEl ? String(Number(incomeEl.value)) : '';
    var chips = document.querySelectorAll('[data-amount]');
    for (var i = 0; i < chips.length; i++) chips[i].classList.toggle('is-on', chips[i].getAttribute('data-amount') === amount);
    var ichips = document.querySelectorAll('[data-income]');
    for (var j = 0; j < ichips.length; j++) ichips[j].classList.toggle('is-on', ichips[j].getAttribute('data-income') === income);
    var bchips = document.querySelectorAll('[data-band]');
    for (var k = 0; k < bchips.length; k++) bchips[k].classList.toggle('is-on', bchips[k].getAttribute('data-band') === state.band);
    var echips = document.querySelectorAll('[data-example]');
    for (var e = 0; e < echips.length; e++) {
      var ex = EXAMPLES[echips[e].getAttribute('data-example')];
      var on = !!ex && String(ex.amount) === amount && String(ex.income) === income && ex.band === state.band;
      echips[e].classList.toggle('is-on', on);
      echips[e].setAttribute('aria-pressed', String(on));
    }
  }

  function renderDom() {
    state.cfg = getConfig();
    var res = calcAll(readInputs(), state.cfg.assumptions);
    state.lastResult = res;
    syncSliders();
    syncChips();
    paint(res);
    renderCta(state.cfg);
    renderLinks(state.cfg);
    saveState();
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(postHeight);
    else postHeight();
    return res;
  }

  function applyDefaults() {
    var d = state.cfg.defaults;
    state.band = d.salaryBand;
    var amountEl = document.getElementById('tsw-amount');
    var incomeEl = document.getElementById('tsw-income');
    if (amountEl) amountEl.value = DEFAULT_AMOUNT;
    if (incomeEl) incomeEl.value = d.incomeManwon;
  }

  function applyState(st) {
    if (!st) return;
    var amountEl = document.getElementById('tsw-amount');
    var incomeEl = document.getElementById('tsw-income');
    if (amountEl && isFinite(Number(st.amount))) amountEl.value = st.amount;
    if (incomeEl && isFinite(Number(st.income))) incomeEl.value = st.income;
    if (st.band === 'gt55' || st.band === 'le55') state.band = st.band;
  }

  function applyExample(id) {
    var ex = EXAMPLES[id];
    if (!ex) return;
    applyState(ex);
    renderDom();
  }

  function reset() {
    applyDefaults();
    clearState();
    var rb = document.getElementById('tsw-restored');
    if (rb) rb.hidden = true;
    renderDom();
  }

  function setBtnText(btn, text) {
    if (!btn) return;
    if (!btn.getAttribute('data-label')) btn.setAttribute('data-label', btn.textContent);
    btn.textContent = text;
    setTimeout(function () { btn.textContent = btn.getAttribute('data-label'); }, 1800);
  }

  function bind() {
    if (state.bound) return;
    state.bound = true;

    var ids = ['tsw-amount', 'tsw-income'];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el) {
        el.addEventListener('input', renderDom);
        el.addEventListener('change', renderDom);
      }
    }

    var as = document.getElementById('tsw-amount-slider');
    if (as) as.addEventListener('input', function () {
      var el = document.getElementById('tsw-amount');
      if (el) el.value = as.value;
      renderDom();
    });
    var is = document.getElementById('tsw-income-slider');
    if (is) is.addEventListener('input', function () {
      var el = document.getElementById('tsw-income');
      if (el) el.value = is.value;
      renderDom();
    });

    var abtns = document.querySelectorAll('[data-add]');
    for (var a = 0; a < abtns.length; a++) {
      abtns[a].addEventListener('click', function () {
        var el = document.getElementById('tsw-amount');
        if (!el) return;
        var cur = Number(el.value);
        if (!isFinite(cur)) cur = 0;
        el.value = String(Math.min(100000, cur + Number(this.getAttribute('data-add'))));
        renderDom();
      });
    }
    var rbtns = document.querySelectorAll('[data-reset]');
    for (var r = 0; r < rbtns.length; r++) {
      rbtns[r].addEventListener('click', function () {
        var el = document.getElementById('tsw-amount');
        if (el) el.value = '0';
        renderDom();
      });
    }

    var achips = document.querySelectorAll('[data-amount]');
    for (var b = 0; b < achips.length; b++) {
      achips[b].addEventListener('click', function () {
        var el = document.getElementById('tsw-amount');
        if (el) el.value = this.getAttribute('data-amount');
        renderDom();
      });
    }
    var ichips = document.querySelectorAll('[data-income]');
    for (var c = 0; c < ichips.length; c++) {
      ichips[c].addEventListener('click', function () {
        var el = document.getElementById('tsw-income');
        if (el) el.value = this.getAttribute('data-income');
        renderDom();
      });
    }
    var bchips = document.querySelectorAll('[data-band]');
    for (var d = 0; d < bchips.length; d++) {
      bchips[d].addEventListener('click', function () {
        state.band = this.getAttribute('data-band') === 'gt55' ? 'gt55' : 'le55';
        renderDom();
      });
    }
    var echips = document.querySelectorAll('[data-example]');
    for (var e = 0; e < echips.length; e++) {
      echips[e].addEventListener('click', function () { applyExample(this.getAttribute('data-example')); });
    }

    var copyBtn = document.getElementById('tsw-copy');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      if (!state.lastResult) return;
      var msg = document.getElementById('tsw-copy-msg');
      copyText(buildSummary(state.lastResult)).then(function (ok) {
        if (msg) msg.textContent = ok ? '요약을 복사했어요. 카톡·문자에 붙여 넣어 보세요.' : '복사가 잘 안 됐어요. 한 번 더 눌러 주세요.';
        setBtnText(copyBtn, ok ? '복사됐어요 ✓' : '다시 눌러 주세요');
      });
    });
    var resetBtn = document.getElementById('tsw-reset');
    if (resetBtn) resetBtn.addEventListener('click', reset);

    window.addEventListener('message', function (e) {
      if (ALLOWED_ORIGINS.indexOf(e.origin) === -1) return;
      var data = e.data;
      if (data && data.type === 'calc-hub:example' && data.widget === 'tax-saver') applyExample(data.example);
    });

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', postHeight);
      window.addEventListener('load', postHeight);
    }
    if (typeof ResizeObserver === 'function') {
      try {
        var root = document.getElementById('tsw-root') || document.body;
        new ResizeObserver(function () { postHeight(); }).observe(root);
      } catch (e) { /* ignore */ }
    }
  }

  function init() {
    if (typeof document === 'undefined') return null;
    state.cfg = getConfig();
    if (!document.getElementById('tsw-root')) return null;
    applyDefaults();
    var saved = loadState();
    if (saved) {
      applyState(saved);
      var rb = document.getElementById('tsw-restored');
      if (rb) { rb.hidden = false; setTimeout(function () { rb.hidden = true; }, 7000); }
    }
    bind();
    return renderDom();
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
    render: renderDom,
    getLastResult: function () { return state.lastResult; },
    POST_MESSAGE_TYPE: POST_MESSAGE_TYPE,
    FALLBACK_ASSUMPTIONS: FALLBACK_ASSUMPTIONS,
    FALLBACK_DEFAULTS: FALLBACK_DEFAULTS
  };
});
