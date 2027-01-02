/* 세상의 모든 복지 — 아이폰 웹앱(PWA) v2.1 코어 엔진
 * Android 앱(all-welfare v1.1.0)의 매칭·검색·지갑·사용처 판정·환급금·중복 체커·일정·FAQ·사유서 로직을
 * 브라우저(0원 · 서버 저장 0 · localStorage만)로 그대로 옮겼습니다.
 * v2.3: 복지 AI 붙여쓰기 질문(의도 접미사 제거·복합어 분해) + 막다른 답 대신 상황별 TOP 3 추천 · 원격 3탭 새 소식 팝업(popup_notice.json).
 * v2.5 (2027-01-02): v1.6.0 동기화 — 원격 팝업에 v1.6.0 업데이트 탭을 최신으로 끼워 넣는다(공용 popup_notice.json 무손상).
 * v2.2: 알림함 정리(마감 지난 2026 회차 제외 · 민간·기업·사단법인 최상단 · 내 조건만 필터 · 2027 새 공고 대기/알림받기).
 */
(function () {
  "use strict";

  var D = window.AW_DATA;
  var DATA_URL = "./data/benefits_pwa.json";
  var PAGE = 30;

  var K = {
    fav: "aw_favs_v1", tip: "aw_ios_tip_v1", prof: "aw_profiles_v1", wallet: "aw_wallet_v1",
    tools: "aw_tools_v1", seen: "aw_privacy_intro_v1", newprog: "aw_newprog_v1", sched: "aw_sched_alert_v1", watch2027: "aw_watch_2027_v1",
    draft: "aw_draft_v1", notebook: "aw_notebook_v1"
  };

  /* ═══════════════════════ 기본 유틸 ═══════════════════════ */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function safeUrl(u) { return /^https?:\/\//i.test(String(u || "").trim()) ? String(u).trim() : ""; }
  function telUrl(display) { return "tel:" + String(display || "").replace(/[^0-9+]/g, ""); }
  function readJSON(key, dflt) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : dflt; } catch (e) { return dflt; }
  }
  function writeJSON(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
  function readStr(key, dflt) { try { var v = localStorage.getItem(key); return v == null ? dflt : v; } catch (e) { return dflt; } }
  function writeStr(key, val) { try { localStorage.setItem(key, val); } catch (e) {} }

  var toastTimer = null;
  function toast(msg) {
    var t = $("#toast"); if (!t) return;
    t.textContent = msg; t.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("on"); }, 1900);
  }

  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function isoOf(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
  function todayD() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function parseISO(s) {
    var m = /^(\d{4})[-.\/](\d{1,2})[-.\/](\d{1,2})$/.exec(String(s || "").trim());
    if (!m) return null;
    var y = +m[1], mo = +m[2], da = +m[3];
    var d = new Date(y, mo - 1, da);
    if (d.getFullYear() !== y || d.getMonth() !== mo - 1 || d.getDate() !== da) return null;
    return d;
  }
  function parseBirthDate(text) { return parseISO(String(text || "").replace(/\s/g, "")); }
  function addDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }
  function addYears(d, n) { var x = new Date(d.getTime()); x.setFullYear(x.getFullYear() + n); return x; }
  function daysBetween(a, b) { return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000); }
  function epochDay(d) { return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); }
  function lastDayOfMonth(d) { return new Date(d.getFullYear(), d.getMonth() + 1, 0); }
  function won(n) { return Number(n || 0).toLocaleString("ko-KR") + "원"; }
  function wonMan(n) { return Math.round(n / 10000).toLocaleString("ko-KR") + "만 원"; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function digitsOnly(s) { return String(s == null ? "" : s).replace(/[^0-9]/g, ""); }

  /* ═══════════════════════ 라벨 · 메타 ═══════════════════════ */
  var CATS = D.categories;
  var CAT = {}, CAT_ORDER = [];
  CATS.forEach(function (c, i) { CAT[c.key] = c; CAT_ORDER.push(c.key); });
  var ORG = D.orgTypes;
  var OVERLAP = D.overlapLevels;
  var AGE = {}, AGE_LIST = D.ageBands;
  AGE_LIST.forEach(function (a) { AGE[a[0]] = { key: a[0], label: a[1], short: a[2] }; });
  var HH = {}, HH_LIST = D.households;
  HH_LIST.forEach(function (h) { HH[h[0]] = { key: h[0], label: h[1] }; });
  var INC = {}, INC_LIST = D.incomeBands;
  INC_LIST.forEach(function (b) { INC[b[0]] = { key: b[0], label: b[1], level: b[2], percent: b[3] }; });
  var ASSET = {}, ASSET_LIST = D.assets;
  ASSET_LIST.forEach(function (a) { ASSET[a[0]] = { key: a[0], label: a[1], manwon: a[2] }; });
  var DEBT = {}, DEBT_LIST = D.debts;
  DEBT_LIST.forEach(function (x) { DEBT[x[0]] = { key: x[0], label: x[1], desc: x[2], deductible: x[3] }; });
  var CAR = {}, CAR_LIST = D.cars;
  CAR_LIST.forEach(function (c) { CAR[c[0]] = { key: c[0], label: c[1] }; });
  var CONS = D.constants;

  /* ═══════════════════════ 2027 기준 중위소득 ═══════════════════════ */
  var MI = {
    source: D.median2027.source,
    base: function (size) { var k = clamp(size || 4, 1, 7); return D.median2027.base[String(k)]; },
    baseForChip: function (size) { var k = clamp(size || 4, 1, 4); return D.median2027.base[String(k)]; },
    amount: function (size, percent) { return Math.floor(MI.baseForChip(size) * percent / 100); },
    bandAmount: function (band, size) { if (!band || band.percent <= 0) return null; return MI.amount(size, band.percent); },
    formatMan: function (w) { var m = w / 10000; var s = m.toFixed(1); if (s.slice(-2) === ".0") s = s.slice(0, -2); return s + "만"; },
    formatWon: function (w) { return Number(w).toLocaleString("ko-KR") + "원"; },
    chipLabel: function (band, size) {
      if (band.percent <= 0) return band.label;
      var w = MI.amount(size, band.percent);
      var head = band.label.indexOf("%") !== -1 ? band.label : band.label + " · " + band.percent + "% 이하";
      return head + " · 월 " + MI.formatMan(w) + " 이하";
    }
  };

  /* ═══════════════════════ 지역 (시·도 → 시·군·구 → 읍·면·동) ═══════════════════════ */
  var REG = D.regions;
  var POPD = {}, POPI = {};
  REG.populationDecline.forEach(function (k) { POPD[k] = 1; });
  REG.populationInterest.forEach(function (k) { POPI[k] = 1; });
  var POPA = REG.populationAliases || {};

  function sigunguOf(sido) { return (sido && REG.sigungu[sido]) || []; }
  function eupOf(sido, sigungu) { return (sido && sigungu && REG.eupmyeondong[sido + " " + sigungu]) || []; }
  function hasEup(sido, sigungu) { return eupOf(sido, sigungu).length > 0; }
  function popKey(sido, sigungu) { if (!sigungu) return null; var raw = sido + " " + sigungu; return POPA[raw] || raw; }
  function isPopDecline(sido, sigungu) { var k = popKey(sido, sigungu); return !!k && (!!POPD[k] || !!POPI[k]); }
  function isStrictPopDecline(sido, sigungu) { var k = popKey(sido, sigungu); return !!k && !!POPD[k]; }
  function regionLabelOf(sido, sigungu, dong) {
    if (!sido) return null;
    var metro = sido === "광주" ? "전남광주통합특별시 광주권" : (sido === "전남" ? "전남광주통합특별시 전남권" : sido);
    if (!sigungu) return metro;
    if (!dong) return sido === sigungu ? sido : metro + " " + sigungu;
    return metro + " " + sigungu + " " + dong;
  }
  function coarseGroup(sido, sigungu) {
    switch (sido) {
      case null: case undefined: return null;
      case "대전": return sigungu === "대덕구" ? "대전 대덕구" : "대전(대덕구 외)";
      case "서울": return "서울";
      case "경기": case "인천": return "경기·인천";
      case "부산": case "울산": case "경남": return "부산·울산·경남";
      case "대구": case "경북": return "대구·경북";
      case "광주": case "전남": return "광주·전남";
      case "충북": return "충북";
      case "충남": case "세종": return "충남·세종";
      case "전북": return "전북";
      case "강원": return "강원";
      case "제주": return "제주";
      default: return sido;
    }
  }
  function coarseGroups(sido, sigungu) {
    if (!sido) return [];
    if (sido === "대전" && !sigungu) return ["대전 대덕구", "대전(대덕구 외)"];
    if (sido === "대전") return [sigungu === "대덕구" ? "대전 대덕구" : "대전(대덕구 외)"];
    var g = coarseGroup(sido, sigungu); return g ? [g] : [];
  }

  /* ═══════════════════════ 가족 조건 프로필 ═══════════════════════ */
  function newProfile(id, label) {
    return { id: id, label: label, ageBand: null, region: null, sido: null, sigungu: null, eupmyeondong: null,
      household: null, householdSize: null, income: null, asset: null, debt: null, car: null, interests: [] };
  }
  function defaultProfiles() {
    return { active: "me", items: { me: newProfile("me", "본인"), mom: newProfile("mom", "부모님"), child: newProfile("child", "자녀") } };
  }
  function normalizeProfile(p, fallback) {
    var n = newProfile((p && p.id) || fallback.id, (p && p.label) || fallback.label);
    if (p && typeof p === "object") {
      ["ageBand", "region", "sido", "sigungu", "eupmyeondong", "household", "householdSize", "income", "asset", "debt", "car"].forEach(function (k) {
        if (p[k] !== undefined) n[k] = p[k];
      });
      if (Array.isArray(p.interests)) n.interests = p.interests.filter(function (c) { return !!CAT[c]; });
    }
    return n;
  }
  function profileEmpty(p) {
    return !(p.ageBand || p.region || p.sido || p.household || p.income || p.interests.length || p.householdSize || p.asset || p.debt || p.car);
  }
  function profileRegionLabel(p) { return regionLabelOf(p.sido, p.sigungu, p.eupmyeondong) || p.region || null; }
  function profileIsEupMyeon(p) {
    if (p.eupmyeondong) return /(읍|면)$/.test(p.eupmyeondong);
    if (p.sigungu) return /군$/.test(p.sigungu);
    return false;
  }
  function profileSummary(p) {
    var parts = [];
    if (p.ageBand && AGE[p.ageBand]) parts.push(AGE[p.ageBand].short);
    var rl = profileRegionLabel(p); if (rl) parts.push(rl);
    if (p.household && p.household !== "GENERAL" && HH[p.household]) parts.push(HH[p.household].label);
    if (p.householdSize) parts.push(p.householdSize >= 4 ? "4인 이상" : p.householdSize + "인 가구");
    if (p.income && INC[p.income]) {
      var inc = INC[p.income];
      var amt = p.householdSize ? MI.bandAmount(inc, p.householdSize) : null;
      parts.push((amt != null && inc.percent > 0) ? inc.label + " · 월 " + MI.formatMan(amt) + " 이하" : inc.label);
    }
    if (p.asset && ASSET[p.asset]) parts.push("금융재산 " + ASSET[p.asset].label);
    if (p.debt && p.debt !== "NONE" && DEBT[p.debt]) parts.push("부채 " + DEBT[p.debt].label);
    if (p.car && p.car !== "NONE" && CAR[p.car]) parts.push("차량 " + CAR[p.car].label);
    if (p.interests && p.interests.length) parts.push(p.interests.map(function (c) { return CAT[c] ? CAT[c].label : c; }).join("·"));
    return parts.length ? parts.join(" · ") : "조건을 아직 설정하지 않았어요";
  }

  /* ═══════════════════════ 금융재산 · 부채 · 차량 판정 ═══════════════════════ */
  function assetLimitMan(p) {
    if (p.assetLimitMan > 0) return p.assetLimitMan;
    if (p.id === "basic-livelihood" || p.id === "basic-housing" || p.id === "basic-medical" || p.id === "basic-education") return 500;
    if (p.id === "single-parent-allowance" || p.id === "teen-parent" || p.id === "emergency-welfare") return 500;
    if ((p.incomeMax == null ? 6 : p.incomeMax) <= 3) return 2000;
    return 5000;
  }
  function financeStrict(p) { return (p.incomeMax == null ? 6 : p.incomeMax) <= 3 || String(p.id).indexOf("basic-") === 0; }
  function financeEvaluate(p, prof) {
    var limit = assetLimitMan(p);
    var asset = prof.asset ? ASSET[prof.asset] : null;
    var debt = prof.debt ? DEBT[prof.debt] : null;
    var car = prof.car ? CAR[prof.car] : null;
    if (!asset && !car && (!debt || debt.key === "NONE")) {
      return { level: "UNKNOWN", headline: "금융재산·부채·차량을 넣으면 탈락 위험을 정밀하게 판정해 드려요",
        details: ["이 사업의 금융재산 기준은 약 " + limit.toLocaleString("ko-KR") + "만 원 이하예요."], limit: limit };
    }
    var details = [], level = "PASS", headline = "재산·부채·차량 기준 충족 (참고)";
    if (asset) {
      var over = asset.manwon > limit;
      if (!over) {
        details.push("금융재산 " + asset.label + " — 기준 " + limit.toLocaleString("ko-KR") + "만 원 이하 충족");
      } else {
        level = "WARN"; headline = "금융재산 기준 초과 — 탈락 위험";
        details.push("금융재산 " + asset.label + " > 이 사업 기준 약 " + limit.toLocaleString("ko-KR") + "만 원 이하 → 소득인정액이 올라가 탈락할 수 있어요.");
        if (debt && debt.key === "LIVING") {
          headline = "금융재산 초과 · 생계·학자금 부채 차감으로 구제 가능";
          details.push("생계·학자금 부채는 금융기관 대출로서 금융재산에서 차감될 수 있어요. 대출잔액 확인서·은행 거래내역을 챙겨 차감 후 재산정을 요청하세요.");
        } else if (debt && debt.key === "MORTGAGE") {
          details.push("전세·주택대출(임대보증금·전세자금·주택담보대출)은 원칙적으로 차감 제외라서 구제가 어려울 수 있어요.");
        } else {
          details.push("부채가 없다면 차감할 항목이 없어 기준을 낮추기 어려워요. 금융재산을 줄이거나(해당 월 지출) 다른 사업을 함께 검토하세요.");
        }
        if (limit >= 5000) {
          level = "CHECK"; headline = "금융재산이 다소 높아요 — 공고 기준 확인";
          details.push("이 사업은 소득 제한이 넓은 편이라 재산 기준이 다를 수 있어요. 공식 공고의 재산 기준을 꼭 확인하세요.");
        }
      }
    }
    if (debt && debt.key !== "NONE") {
      details.push("부채(" + debt.label + "): " + debt.desc);
      if (debt.key === "MORTGAGE" && !asset) {
        if (level === "PASS") level = "CHECK";
        headline = "전세·주택대출은 차감 제외 — 확인 필요";
      }
    }
    if (car) {
      if (car.key === "NONE") details.push("차량 없음 — 재산 반영 없음");
      else if (car.key === "LOW") details.push("차량 " + car.label + " — 일반 승용차 재산 반영이 완화되는 구간이에요(공고 확인).");
      else if (car.key === "HIGH") {
        if (financeStrict(p)) {
          level = "WARN";
          if (headline === "재산·부채·차량 기준 충족 (참고)") headline = "차량 가액 기준 초과 — 탈락 위험";
          else if (headline.indexOf("차량") === -1) headline += " · 차량 초과";
          details.push("차량 " + car.label + " → 차량가액이 재산(소득환산액)에 반영되어 탈락 위험이 커요. 생업용·장애인·다자녀 예외에 해당하면 증빙으로 소명하세요.");
        } else {
          if (level === "PASS") level = "CHECK";
          if (headline === "재산·부채·차량 기준 충족 (참고)") headline = "차량 가액 확인 필요";
          details.push("차량 " + car.label + " — 소득 제한이 넓은 사업은 차량 기준이 다를 수 있어 공고에서 확인하세요.");
        }
      } else if (car.key === "EXCEPTION") {
        details.push("차량 " + car.label + " — 생계용(영업용)·다자녀·장애인 예외는 증빙서류(사업자등록증·가족관계증명서·장애인증명서·차량등록증)를 내면 예외 적용을 요청할 수 있어요.");
      }
    }
    return { level: level, headline: headline, details: details, limit: limit };
  }
  function financeShortWarning(p, prof) {
    var v = financeEvaluate(p, prof);
    if (v.level === "WARN") return "재산·차량 기준 초과 위험";
    if (v.level === "CHECK") return "재산·차량 확인 필요";
    return null;
  }
  var CHECKLIST_NOTE = "행정정보 공동이용(공공마이데이터) 동의 시 주민등록등본 등 일부 서류는 생략될 수 있어요. 원본 지참이 필요한 서류는 기관에 먼저 전화로 확인하세요.";
  function visitChecklist(p) {
    var common = ["신분증", "신청인 명의 통장 사본(계좌번호 확인)", "도장 또는 서명", "주민등록등본(가구원 확인)"];
    var out = (p.documents || []).concat(p.visitChecklistExtra || []).concat(common);
    var seen = {}, res = [];
    out.forEach(function (x) { if (x && !seen[x]) { seen[x] = 1; res.push(x); } });
    return res;
  }

  /* ═══════════════════════ 맞춤 매칭 (Android MatchEngine 이식) ═══════════════════════ */
  function householdFits(p, h) {
    var hs = p.households || [];
    if (!hs.length) return true;
    if (hs.indexOf(h) !== -1) return true;
    return (h === "SINGLE_PARENT" || h === "MULTI_CHILD") && hs.indexOf("WITH_CHILD") !== -1;
  }
  function regionFits(p, prof) {
    if (prof.sido == null && prof.region == null) return true;
    if (p.sido) {
      if (!prof.sido) return false;
      if (prof.sido !== p.sido) return false;
      if (p.sigungu && prof.sigungu && prof.sigungu !== p.sigungu) return false;
      if ((p.eupmyeondong || []).length && prof.eupmyeondong && p.eupmyeondong.indexOf(prof.eupmyeondong) === -1) return false;
    }
    if (p.ruralOnly && !profileIsEupMyeon(prof)) return false;
    if (p.populationDecline) {
      if (!prof.sido) return false;
      if (!isPopDecline(prof.sido, prof.sigungu)) return false;
    }
    if ((p.regions || []).length) {
      if (prof.sido) {
        var cg = coarseGroups(prof.sido, prof.sigungu);
        if (!cg.some(function (x) { return p.regions.indexOf(x) !== -1; })) return false;
      } else if (prof.region && p.regions.indexOf(prof.region) === -1) return false;
    }
    return true;
  }
  function matchEvaluate(p, prof) {
    if (!p || !prof) return null;
    var age = prof.ageBand && AGE[prof.ageBand] ? prof.ageBand : null;
    if (age && (p.ages || []).length && p.ages.indexOf(age) === -1) return null;
    if (!regionFits(p, prof)) return null;
    var income = prof.income && INC[prof.income] ? INC[prof.income] : null;
    var imax = p.incomeMax == null ? 6 : p.incomeMax;
    if (income) {
      if (income.level > imax) return null;
      if (income.key === "BASIC" && p.excludeForBasic) return null;
    }
    var hh = prof.household && prof.household !== "GENERAL" ? prof.household : null;
    if (hh && !householdFits(p, hh)) return null;
    if (prof.interests && prof.interests.length && prof.interests.indexOf(p.category) === -1) return null;

    var score = 0, reasons = [];
    if (age && (p.ages || []).length) { score += 30; reasons.push("나이 조건 일치 · " + AGE[age].short); }
    var rl = profileRegionLabel(prof);
    if ((prof.sido != null || prof.region != null) && (p.regions || []).length) { score += 25; reasons.push((rl || prof.region) + " 거주 대상"); }
    else if (p.sido) { score += 30; reasons.push(rl + " 지역 사업"); }
    if (p.ruralOnly && profileIsEupMyeon(prof)) { score += 20; reasons.push("읍·면(농어촌) 지역 대상"); }
    if (p.populationDecline) { score += 20; reasons.push("인구감소(관심)지역 대상"); }
    if (income && imax < 6) {
      score += 15;
      var amt = prof.householdSize ? MI.bandAmount(income, prof.householdSize) : null;
      reasons.push((amt != null && income.percent > 0)
        ? "소득 기준 충족 · " + p.incomeNote + " (내 구간 월 " + MI.formatMan(amt) + " 이하)"
        : "소득 기준 충족 · " + p.incomeNote);
    }
    if (hh && (p.households || []).length) { score += 25; reasons.push("가구 유형 해당 · " + HH[hh].label); }
    if (prof.interests && prof.interests.length) { score += 10; reasons.push("관심 분야 · " + (CAT[p.category] ? CAT[p.category].label : p.category)); }
    if (p.hot) { score += 12; reasons.push("대표 지원금"); }
    if (p.eventBased) { score -= 15; reasons.push("출산·질병 등 해당 상황일 때 신청"); }
    var warn = financeShortWarning(p, prof);
    if (warn) reasons.push(warn);
    if (!reasons.length) reasons.push("전국·연령 무관 공통 지원금");
    return { p: p, score: score, reasons: reasons };
  }
  function catIndex(c) { return CAT_ORDER.indexOf(c); }
  function matchList(prof, all) {
    var out = [];
    (all || S.programs).forEach(function (p) { var r = matchEvaluate(p, prof); if (r) out.push(r); });
    out.sort(function (a, b) {
      return (b.score - a.score) || ((a.p.eventBased ? 1 : 0) - (b.p.eventBased ? 1 : 0)) ||
        ((b.p.hot ? 1 : 0) - (a.p.hot ? 1 : 0)) || (catIndex(a.p.category) - catIndex(b.p.category)) ||
        a.p.title.localeCompare(b.p.title, "ko");
    });
    return out;
  }

  /* ═══════════════════════ 검색 엔진 (초성 · 띄어쓰기 무시) ═══════════════════════ */
  var CHOSUNG = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
  var SEPARATORS = /[\s\-–_·,./()\[\]~'"]+/g;
  function normalize(s) { return String(s == null ? "" : s).toLowerCase().replace(SEPARATORS, ""); }
  function isChosung(s) {
    if (!s) return false;
    for (var i = 0; i < s.length; i++) { if (CHOSUNG.indexOf(s.charAt(i)) === -1) return false; }
    return true;
  }
  function chosungOf(text) {
    var out = "", t = String(text == null ? "" : text);
    for (var i = 0; i < t.length; i++) {
      var ch = t.charAt(i), code = ch.charCodeAt(0);
      if (code >= 0xAC00 && code <= 0xD7A3) out += CHOSUNG.charAt(Math.floor((code - 0xAC00) / 588));
      else if (/[a-zA-Z0-9]/.test(ch)) out += ch.toLowerCase();
    }
    return out;
  }
  function tokens(q) { return String(q || "").trim().toLowerCase().split(/\s+/).filter(Boolean); }
  function tokenAliases(raw) {
    var t = normalize(raw); if (!t) return [];
    var out = [t];
    if (t.indexOf("광주광역시") !== -1 || t.indexOf("전남광주") !== -1 || t.indexOf("광주특별시") !== -1) out.push("광주", "전남", "광주전남");
    if (t.indexOf("전라남도") !== -1) out.push("전남", "광주전남");
    return out.filter(function (v, i, a) { return a.indexOf(v) === i; });
  }
  function haystack(p) {
    return [
      p.title, p.org, ORG[p.orgType] || "", (CAT[p.category] || {}).label || "", p.summary, p.benefit, p.eligibility,
      (p.documents || []).join(" "), p.applyMethod, p.applyPeriod, p.sourceName, p.incomeNote,
      (p.keywords || []).join(" "), p.relatedBenefit || "", p.overlapNote || "", p.deadlineLabel || "",
      p.sido || "", p.sigungu || "", (p.eupmyeondong || []).join(" ")
    ];
  }
  function searchMatches(p, q) {
    var ts = tokens(q); if (!ts.length) return true;
    var fields = haystack(p), norm = fields.map(normalize), cho = fields.map(chosungOf);
    return ts.every(function (raw) {
      var al = tokenAliases(raw); if (!al.length) return true;
      return al.some(function (t) {
        if (isChosung(t)) return cho.some(function (h) { return h.indexOf(t) !== -1; });
        return norm.some(function (h) { return h.indexOf(t) !== -1; }) || cho.some(function (h) { return h.indexOf(t) !== -1; });
      });
    });
  }
  function searchScore(p, q) {
    var ts = tokens(q); if (!ts.length) return 0;
    var title = normalize(p.title), org = normalize(p.org), tags = normalize((p.keywords || []).join(" "));
    var tc = chosungOf(p.title), oc = chosungOf(p.org), gc = chosungOf((p.keywords || []).join(" "));
    var s = 0;
    ts.forEach(function (raw) {
      tokenAliases(raw).forEach(function (t) {
        if (title.indexOf(t) !== -1 || tc.indexOf(t) !== -1) s += 6;
        if (org.indexOf(t) !== -1 || oc.indexOf(t) !== -1) s += 4;
        if (tags.indexOf(t) !== -1 || gc.indexOf(t) !== -1) s += 3;
      });
    });
    return s;
  }
  var EDU_SIDO_ORDER = ["서울", "부산", "대구", "인천", "광주", "대전", "울산", "세종", "경기", "강원", "충북", "충남", "전북", "전남", "경북", "경남", "제주"];
  function eduSort(list) {
    function isNationwide(p) { return !p.sido && !(p.regions || []).length; }
    function byHotTitle(a, b) { return ((b.hot ? 1 : 0) - (a.hot ? 1 : 0)) || a.title.localeCompare(b.title, "ko"); }
    var nat = list.filter(isNationwide).sort(byHotTitle);
    var groups = {}, keys = [];
    list.filter(function (p) { return !isNationwide(p); }).forEach(function (p) {
      var key = p.sido || EDU_SIDO_ORDER.filter(function (s) { return (p.regions || []).some(function (r) { return r.indexOf(s) === 0; }); })[0] || "기타";
      if (!groups[key]) { groups[key] = []; keys.push(key); }
      groups[key].push(p);
    });
    keys.forEach(function (k) { groups[k].sort(byHotTitle); });
    var order = EDU_SIDO_ORDER.concat(keys.filter(function (k) { return EDU_SIDO_ORDER.indexOf(k) === -1; }).sort());
    var out = nat.slice(), round = 0;
    while (true) {
      var added = false;
      order.forEach(function (k) {
        var arr = groups[k];
        if (arr && round < arr.length) { out.push(arr[round]); added = true; }
      });
      if (!added) break;
      round++;
    }
    return out;
  }

  /* ═══════════════════════ 생긴 일로 찾기 (v2.6 · 홈 6칸 · v1.6.0 Incidents 이식) ═══════════════════════ */
  var INCIDENTS = [
    { key: "birth", title: "출산·육아", emoji: "🍼", tint: "#FFE9E2", keywords: ["출산", "육아", "영유아", "신생아", "산모", "보육", "양육", "임신", "아동수당", "부모급여"] },
    { key: "job", title: "취업·퇴직", emoji: "💼", tint: "#FFF1E0", keywords: ["취업", "구직", "실업", "고용", "퇴직", "일자리", "직업훈련", "재취업", "내일배움", "구직자"] },
    { key: "move", title: "이사·주거", emoji: "🏠", tint: "#FFEEDD", keywords: ["주거", "월세", "전세", "임대", "이사", "주택", "보증금", "전입", "주거급여", "공공주택"] },
    { key: "care", title: "질병·돌봄", emoji: "💊", tint: "#FDEAF1", keywords: ["질병", "의료", "치료", "요양", "돌봄", "간병", "재활", "건강", "병원", "상담", "의료비"] },
    { key: "study", title: "학업·청년", emoji: "🎓", tint: "#FFF4D9", keywords: ["학업", "장학", "학자금", "교육", "청소년", "대학생", "청년", "학생", "등록금", "학습"] },
    { key: "startup", title: "창업·사업", emoji: "🏪", tint: "#F6EDDF", keywords: ["창업", "사업", "소상공인", "자영업", "전통시장", "기업", "스타트업", "예비창업", "점포"] }
  ];
  function incidentOf(key) { for (var i = 0; i < INCIDENTS.length; i++) if (INCIDENTS[i].key === key) return INCIDENTS[i]; return null; }
  function incidentMatches(p, inc) {
    if (!inc) return true;
    var norm = haystack(p).map(normalize);
    return inc.keywords.some(function (k) { var n = normalize(k); return !!n && norm.some(function (h) { return h.indexOf(n) !== -1; }); });
  }

  /* ═══════════════════════ 내 수첩 (v2.6 · localStorage only · 찜 aw_favs_v1 과 동기화) ═══════════════════════ */
  var NOTE_STAGES = [
    { key: "interest", label: "관심", emoji: "⭐" },
    { key: "preparing", label: "준비중", emoji: "📝" },
    { key: "applied", label: "신청완료", emoji: "📮" },
    { key: "received", label: "수령완료", emoji: "🎉" }
  ];
  function noteStageIdx(key) { for (var i = 0; i < NOTE_STAGES.length; i++) if (NOTE_STAGES[i].key === key) return i; return 0; }
  function noteMap() { var m = readJSON(K.notebook, {}); return (m && typeof m === "object" && !Array.isArray(m)) ? m : {}; }
  function noteSave(m) { writeJSON(K.notebook, m); }
  function noteStageOf(id) { var m = noteMap(); return m[id] ? (m[id].stage || "interest") : null; }
  function noteHas(id) { return !!noteMap()[id]; }
  function noteAdd(id, stage) {
    var m = noteMap();
    if (!m[id]) m[id] = { stage: stage || "interest", addedAt: Date.now() };
    else if (stage) m[id].stage = stage;
    if (!S.favs[id]) { S.favs[id] = 1; writeJSON(K.fav, Object.keys(S.favs)); }
    noteSave(m);
  }
  function noteSetStage(id, stage) { var m = noteMap(); if (!m[id]) m[id] = { addedAt: Date.now() }; m[id].stage = stage; noteSave(m); }
  function noteRemove(id) {
    var m = noteMap(); delete m[id]; noteSave(m);
    if (S.favs[id]) { delete S.favs[id]; writeJSON(K.fav, Object.keys(S.favs)); }
  }
  function noteCounts() {
    var m = noteMap(), c = { interest: 0, preparing: 0, applied: 0, received: 0 };
    Object.keys(m).forEach(function (id) { if (!S.byId[id]) return; var st = m[id].stage || "interest"; c[st] = (c[st] || 0) + 1; });
    return c;
  }

  /* ═══════════════════════ 찾기 필터 (v1 규칙 유지) ═══════════════════════ */
  var SIDO_OPTIONS = [["", "전국 (전체)"], ["서울", "서울"], ["부산", "부산"], ["대구", "대구"], ["인천", "인천"], ["대전", "대전"], ["울산", "울산"], ["세종", "세종"], ["경기", "경기"], ["강원", "강원"], ["충북", "충북"], ["충남", "충남"], ["전북", "전북"], ["전남광주", "전남광주통합특별시"], ["경북", "경북"], ["경남", "경남"], ["제주", "제주"]];
  var AGE_OPTIONS = [["", "전체 나이"], ["INFANT", "영유아 (0~6세)"], ["CHILD", "아동·청소년 (7~18세)"], ["YOUTH", "청년 (19~39세)"], ["MID", "중장년 (40~64세)"], ["SENIOR", "노인 (65세 이상)"]];
  var HOUSE_OPTIONS = [["", "전체"], ["SINGLE", "1인 가구"], ["SINGLE_PARENT", "한부모·조손"], ["WITH_CHILD", "자녀 있는 가구"], ["MULTI_CHILD", "다자녀"], ["DISABLED", "장애인 가구"]];
  var INCOME_OPTIONS = [["0", "전체 소득"], ["1", "기초생활수급"], ["2", "차상위계층"], ["3", "중위 100% 이하"], ["4", "중위 150% 이하"], ["5", "중위 200% 이하"], ["6", "제한 없음·일반"]];
  var CAT_OPTIONS = [["", "전체"]].concat(CATS.map(function (c) { return [c.key, c.label]; }));
  function freshFindFilters() { return { sido: "", age: "", household: "", income: 0, cat: "", org: "", incident: "" }; }

  function sidoMatches(pSido, sido) {
    if (!sido) return true;
    if (sido === "전남광주") return pSido === "광주" || pSido === "전남";
    return pSido === sido;
  }
  function findRegionFits(p, sido) {
    if (!sido) return true;
    if (p.sido && !sidoMatches(p.sido, sido)) return false;
    if (p.ruralOnly) return false;
    if (p.populationDecline) return false;
    if (p.regions && p.regions.length) {
      var g = sido === "대전" ? ["대전 대덕구", "대전(대덕구 외)"] : coarseGroups(sido, null);
      if (sido === "전남광주") g = ["광주·전남"];
      if (!g.some(function (x) { return p.regions.indexOf(x) !== -1; })) return false;
    }
    return true;
  }
  function findEval(p, f, q) {
    if (f.age && (p.ages || []).length && p.ages.indexOf(f.age) === -1) return null;
    if (!findRegionFits(p, f.sido)) return null;
    if (f.income) {
      if (f.income > (p.incomeMax == null ? 6 : p.incomeMax)) return null;
      if (f.income === 1 && p.excludeForBasic) return null;
    }
    if (f.household && f.household !== "GENERAL" && !householdFits(p, f.household)) return null;
    if (f.cat && p.category !== f.cat) return null;
    if (f.org && p.orgType !== f.org) return null;
    if (q && !searchMatches(p, q)) return null;
    var score = 0;
    if (f.age && (p.ages || []).length) score += 30;
    if (f.sido && (p.regions || []).length) score += 25; else if (p.sido) score += 30;
    if (f.income && (p.incomeMax == null ? 6 : p.incomeMax) < 6) score += 15;
    if (f.household && f.household !== "GENERAL" && (p.households || []).length) score += 25;
    if (f.cat) score += 10;
    if (p.hot) score += 12;
    if (p.eventBased) score -= 15;
    return { p: p, score: score };
  }

  /* ═══════════════════════ 중복 수급 체커 ═══════════════════════ */
  function checkLevelOf(p, selected) {
    var rel = p.relatedBenefit;
    if (rel && selected.indexOf(rel) !== -1) return "ALREADY";
    if ((p.conflictBenefits || []).some(function (c) { return selected.indexOf(c) !== -1; })) return "CAUTION";
    if (p.overlapLevel === "CHECK" || p.overlapLevel === "CAUTION") return "CHECK";
    return "OK";
  }
  var CHECK_ORDER = { CAUTION: 0, CHECK: 1, ALREADY: 2, OK: 3 };
  var CHECK_LABEL = { OK: "함께 신청 가능 · 영향 없음", CHECK: "확인 필요", CAUTION: "중복·수급 주의", ALREADY: "이미 수급 중" };
  function checkerEvaluateAll(selected) {
    return S.programs.map(function (p) { return { p: p, level: checkLevelOf(p, selected) }; })
      .sort(function (a, b) {
        return (CHECK_ORDER[a.level] - CHECK_ORDER[b.level]) || ((b.p.hot ? 1 : 0) - (a.p.hot ? 1 : 0)) || a.p.title.localeCompare(b.p.title, "ko");
      });
  }

  /* ═══════════════════════ 숨은 환급금 체커 ═══════════════════════ */
  var RF = D.refund;
  function refundTierOf(tier) {
    var t = clamp(tier, 1, 10);
    return RF.tiers.filter(function (x) { return t >= x.min && t <= x.max; })[0] || RF.tiers[0];
  }
  function refundCapMan(tier, longTerm) {
    var t = refundTierOf(tier);
    return longTerm ? t.longTerm : t.general;
  }
  function refundEstimate(tier, copayMan, longTerm) {
    var cap = refundCapMan(tier, longTerm), copay = Math.max(0, copayMan || 0);
    return { tier: clamp(tier, 1, 10), capMan: cap, copayMan: copay, refundMan: Math.max(0, copay - cap) };
  }

  /* ═══════════════════════ 내 복지 지갑 엔진 ═══════════════════════ */
  var VTYPES = D.voucherTypes.map(function (t) { return t.key; });
  var VT = {}; D.voucherTypes.forEach(function (t) { VT[t.key] = t; });
  var VSPEC = {}; D.voucherSpecs.forEach(function (s) { VSPEC[s.type] = s; });
  var CMR = D.childMealRegions;
  var EXPIRY_FIXED = { YEAR_END: 1, MONTH_END: 1, NEXT_03_31: 1, NEXT_05_31: 1, OCT_12: 1 };

  function defaultWallet() {
    var entries = {};
    D.voucherSpecs.forEach(function (s) { entries[s.type] = { enabled: false, allocated: s.defaultAmount, allocations: [] }; });
    return { region: "", entries: entries, usages: [], babyBirth: "", members: [], householdCount: 0, voucherAlerts: true };
  }
  function normalizeWallet(w) {
    var base = defaultWallet(); if (!w || typeof w !== "object") return base;
    base.region = typeof w.region === "string" ? w.region : "";
    base.babyBirth = typeof w.babyBirth === "string" ? w.babyBirth.slice(0, 10) : "";
    base.householdCount = clamp(parseInt(w.householdCount, 10) || 0, 0, 10);
    base.voucherAlerts = w.voucherAlerts !== false;
    if (Array.isArray(w.members)) {
      base.members = w.members.filter(function (m) { return m && typeof m === "object"; }).map(function (m, i) {
        return { id: String(m.id || ("m" + (i + 1))), alias: String(m.alias || "").slice(0, 12),
          relation: ["CHILD", "SPOUSE", "PARENT", "OTHER"].indexOf(m.relation) !== -1 ? m.relation : "CHILD",
          birthYear: parseInt(m.birthYear, 10) || 0, birthMonth: parseInt(m.birthMonth, 10) || 0, birthDay: parseInt(m.birthDay, 10) || 0,
          schoolLevel: ["GENERAL", "INFANT", "ELEMENTARY", "MIDDLE", "HIGH"].indexOf(m.schoolLevel) !== -1 ? m.schoolLevel : "GENERAL",
          sex: ["UNKNOWN", "FEMALE", "MALE"].indexOf(m.sex) !== -1 ? m.sex : "UNKNOWN",
          disabled: !!m.disabled, lowPopulationRegion: !!m.lowPopulationRegion };
      });
    }
    if (w.entries && typeof w.entries === "object") {
      Object.keys(w.entries).forEach(function (type) {
        var e = w.entries[type];
        if (!e || VTYPES.indexOf(type) === -1) return;
        var alloc = Array.isArray(e.allocations) ? e.allocations.filter(function (a) { return a && a.memberId; }).map(function (a) { return { memberId: String(a.memberId), amount: Math.max(0, parseInt(a.amount, 10) || 0) }; }) : [];
        var sum = alloc.reduce(function (s, a) { return s + a.amount; }, 0);
        base.entries[type] = { enabled: !!e.enabled, allocated: alloc.length ? sum : Math.max(0, parseInt(e.allocated, 10) || 0), allocations: alloc };
      });
    }
    if (Array.isArray(w.usages)) {
      base.usages = w.usages.filter(function (u) { return u && VTYPES.indexOf(u.type) !== -1; }).map(function (u, i) {
        return { id: String(u.id || ("u" + Date.now() + i)), type: u.type, amount: Math.max(0, parseInt(u.amount, 10) || 0), memo: String(u.memo || ""),
          date: /^\d{4}-\d{2}-\d{2}$/.test(u.date || "") ? u.date : isoOf(todayD()), createdAt: parseInt(u.createdAt, 10) || 0,
          memberId: String(u.memberId || ""), category: u.category || "OTHER" };
      });
    }
    return base;
  }
  function wEntry(type) { return S.wallet.entries[type] || { enabled: false, allocated: (VSPEC[type] || {}).defaultAmount || 0, allocations: [] }; }
  function wSpent(type, memberId) {
    return S.wallet.usages.filter(function (u) { return u.type === type && (memberId == null || u.memberId === memberId); })
      .reduce(function (s, u) { return s + u.amount; }, 0);
  }
  function wRemaining(type) { return wEntry(type).allocated - wSpent(type); }
  function wEnabledTypes() { return VTYPES.filter(function (t) { return wEntry(t).enabled; }); }
  function wTotals() {
    var en = wEnabledTypes(), a = 0, s = 0, r = 0;
    en.forEach(function (t) { a += wEntry(t).allocated; s += wSpent(t); r += wRemaining(t); });
    return { count: en.length, allocated: a, spent: s, remaining: r };
  }
  function wUsagesOf(type) {
    return S.wallet.usages.filter(function (u) { return u.type === type; })
      .sort(function (a, b) { return (a.date < b.date ? 1 : a.date > b.date ? -1 : 0) || (b.createdAt - a.createdAt); });
  }
  function saveWallet() { writeJSON(K.wallet, S.wallet); }
  function regionObj(sido) {
    for (var i = 0; i < CMR.length; i++) if (CMR[i].sido === sido) return CMR[i];
    return CMR[0];
  }
  function expiryDateOf(rule, today, anchorBirth) {
    var y = today.getFullYear();
    switch (rule) {
      case "YEAR_END": return new Date(y, 11, 31);
      case "MONTH_END": return lastDayOfMonth(today);
      case "NEXT_03_31": { var a = new Date(y, 2, 31); return a < today ? new Date(y + 1, 2, 31) : a; }
      case "NEXT_05_31": { var b = new Date(y, 4, 31); return b < today ? new Date(y + 1, 4, 31) : b; }
      case "OCT_12": return new Date(y, 9, 12);
      case "BIRTH_2Y": { var bd = parseBirthDate(anchorBirth); return bd ? addDays(addYears(bd, 2), -1) : addDays(addYears(today, 2), -1); }
      case "ISSUE_120": return addDays(today, 120);
      default: return new Date(y, 11, 31);
    }
  }
  function ddayOf(exp, today) { return daysBetween(today || todayD(), exp); }
  function ddayLabel(dd) { return dd > 0 ? "D-" + dd : (dd === 0 ? "D-day" : "D+" + (-dd)); }
  function babyWindowOf(birthISO, today) {
    var birth = parseBirthDate(birthISO); if (!birth) return null;
    today = today || todayD();
    if (birth > today) return null;
    var deadline = addDays(birth, 59);
    var elapsed = daysBetween(birth, today);
    var left = daysBetween(today, deadline);
    var months = (today.getFullYear() - birth.getFullYear()) * 12 + (today.getMonth() - birth.getMonth()) - (today.getDate() < birth.getDate() ? 1 : 0);
    var over2 = today >= addYears(birth, 2);
    var within60 = today <= deadline;
    var headline = over2 ? "지원 기간(만 2세 미만)이 지나서 신청할 수 없어요"
      : (within60 ? "출생 60일 이내예요 — 지금 신청하면 24개월분 전액을 받아요!" : "60일이 지나서 신청일부터 지원돼요 — 그래도 바로 신청하세요");
    return { birthDate: birth, deadline: deadline, elapsedDays: elapsed, daysLeft: Math.max(0, left), within60: within60, monthsOld: Math.max(0, months), over2Years: over2,
      deadlineLabel: (deadline.getMonth() + 1) + "월 " + deadline.getDate() + "일", headline: headline };
  }
  function wAnchorBirth(type) {
    if (type !== "FIRST_MEETING") return "";
    var ys = S.wallet.members.filter(function (m) { return m.relation === "CHILD" && memberBirthIso(m); })
      .sort(function (a, b) { return memberBirthIso(b).localeCompare(memberBirthIso(a)); });
    return ys.length ? memberBirthIso(ys[0]) : (S.wallet.babyBirth || "");
  }
  function wResolve(type) {
    var s = VSPEC[type];
    var r = type === "CHILD_MEAL" ? regionObj(S.wallet.region) : null;
    var rule = r ? r.expiryRule : s.expiryRule;
    var anchor = wAnchorBirth(type);
    var today = todayD();
    var expiry = expiryDateOf(rule, today, anchor);
    var phones = r ? r.phones : s.phones;
    var cautions = r ? s.cautions.concat([r.note]) : s.cautions;
    var fixed = !!EXPIRY_FIXED[rule] || (rule === "BIRTH_2Y" && !!parseBirthDate(anchor));
    var chips = r ? [
      { label: "1식 " + won(r.unitPrice) + " (" + r.sido + ")", amount: r.unitPrice },
      { label: "1식×20끼 = " + won(r.unitPrice * 20), amount: r.unitPrice * 20 },
      { label: "100,000원", amount: 100000 }
    ] : s.amountChips;
    var note = r ? ("2026년 기준 1식 " + won(r.unitPrice) + " · 매월 1일 충전 (" + r.sido + " · 2027년 단가는 지자체별 확정 전)") : s.amountNote;
    return {
      type: type, emoji: s.emoji,
      title: r ? "아동급식카드 · " + r.cardName : s.name,
      subtitle: r ? (r.sido + " · " + r.operatorName) : s.subtitle,
      amountNote: note, defaultAmount: s.defaultAmount, amountChips: chips, expiryRule: rule, expiryDate: expiry,
      balanceUrl: r ? r.balanceUrl : s.balanceUrl, balanceLabel: r ? r.balanceLabel : s.balanceLabel,
      phones: phones, howTo: s.howTo, cautions: cautions,
      merchantUrl: r ? r.merchantUrl : s.merchantUrl,
      merchantLabel: r ? ("내 지역(" + r.sido + ") " + r.cardName + " 가맹점 조회") : s.merchantLabel,
      region: r, fixedExpiry: fixed
    };
  }
  function wExpirySorted() {
    var today = todayD(), reg = regionObj(S.wallet.region);
    var out = [];
    wEnabledTypes().forEach(function (t) {
      var rv = wResolve(t); if (!rv.fixedExpiry) return;
      out.push({ type: t, dday: ddayOf(rv.expiryDate, today) });
    });
    out.sort(function (a, b) { return a.dday - b.dday; });
    return out;
  }

  /* ── 가족 명부 (HouseholdRules 이식) ── */
  var REL = { CHILD: "자녀", SPOUSE: "배우자", PARENT: "부모", OTHER: "기타 가족" };
  var SCHOOL = { GENERAL: "일반", INFANT: "영아", ELEMENTARY: "초등", MIDDLE: "중등", HIGH: "고등" };
  var SEX = { UNKNOWN: "미입력", FEMALE: "여", MALE: "남" };
  var USECAT = { FOOD: ["식비", "🍚"], BOOK: ["교재", "📚"], CULTURE: ["문화", "🎭"], ENERGY: ["에너지", "🔥"], MEDICAL: ["의료", "🏥"], OTHER: ["기타", "🧾"] };
  var EDU_2026 = { ELEMENTARY: 502000, MIDDLE: 699000, HIGH: 860000 };
  var EDU_2027 = { ELEMENTARY: 513000, MIDDLE: 714000, HIGH: 945000 };
  var FOOD_2027 = [50000, 81000, 103000, 125000, 145000, 163000, 181000, 198000, 216000, 233000];
  var ENERGY_2026 = [295200, 407500, 532700, 701300];
  var ENERGY_OIL_2026 = [442200, 554500, 679700, 848300];

  function memberBirthIso(m) {
    if (m.birthYear >= 1900 && m.birthYear <= 2100 && m.birthMonth >= 1 && m.birthMonth <= 12 && m.birthDay >= 1 && m.birthDay <= 31) {
      return m.birthYear + "-" + pad2(m.birthMonth) + "-" + pad2(m.birthDay);
    }
    return "";
  }
  function memberSummary(m) {
    var parts = [REL[m.relation] || "자녀", SCHOOL[m.schoolLevel] || "일반"];
    if (m.birthYear >= 1900 && m.birthYear <= 2100) parts.push(m.birthMonth >= 1 && m.birthMonth <= 12 ? (m.birthYear + "년 " + m.birthMonth + "월생") : (m.birthYear + "년생"));
    if (m.relation === "CHILD" && m.sex !== "UNKNOWN") parts.push(SEX[m.sex]);
    if (m.disabled) parts.push("장애");
    if (m.lowPopulationRegion) parts.push("인구감소지역");
    return parts.join(" · ");
  }
  function ageYears(m, today) {
    today = today || todayD();
    if (!(m.birthYear >= 1900 && m.birthYear <= today.getFullYear())) return null;
    var age = today.getFullYear() - m.birthYear;
    if (m.birthMonth >= 1 && m.birthMonth <= 12) {
      if (today.getMonth() + 1 < m.birthMonth) age -= 1;
      else if (today.getMonth() + 1 === m.birthMonth && m.birthDay >= 1 && m.birthDay <= 31 && today.getDate() < m.birthDay) age -= 1;
    }
    return age;
  }
  function isInfantMember(m, today) {
    var age = ageYears(m, today);
    if (age != null) return age < 2;
    return m.schoolLevel === "INFANT";
  }
  function schoolYearOf(today) { today = today || todayD(); return (today.getMonth() + 1) >= 3 ? today.getFullYear() : today.getFullYear() - 1; }
  function educationAmount(level, year) { var map = year >= 2027 ? EDU_2027 : EDU_2026; return map[level] != null ? map[level] : null; }
  function aliasOf(m) { return m.alias || REL[m.relation] || "가구원"; }

  function sharesFor(type, members, today) {
    today = today || todayD();
    var out = [];
    if (type === "EDUCATION") {
      var sy = schoolYearOf(today);
      members.forEach(function (m) {
        if (m.relation !== "CHILD" || ["ELEMENTARY", "MIDDLE", "HIGH"].indexOf(m.schoolLevel) === -1) return;
        var amt = educationAmount(m.schoolLevel, sy); if (amt == null) return;
        out.push({ memberId: m.id, alias: aliasOf(m), detail: SCHOOL[m.schoolLevel] + " " + won(amt) + " (" + sy + "학년도)", amount: amt });
      });
    } else if (type === "CULTURE") {
      members.forEach(function (m) {
        var by = m.birthYear;
        if (by >= 1900 && by <= 2100 && by > 2020) return;
        var amt = 150000, tags = [];
        if ((by >= 2009 && by <= 2014) || (by >= 1963 && by <= 1967)) { amt += 10000; tags.push(by <= 2014 ? "청소년 +1만" : "준고령 +1만"); }
        if (m.lowPopulationRegion) { amt += 50000; tags.push("인구감소 +5만"); }
        out.push({ memberId: m.id, alias: aliasOf(m), detail: tags.length ? tags.join(" · ") : "기본 15만", amount: amt });
      });
    } else if (type === "HYGIENE") {
      members.forEach(function (m) {
        var age = ageYears(m, today);
        if (m.sex === "FEMALE" && age != null && age >= 9 && age <= 24) out.push({ memberId: m.id, alias: aliasOf(m), detail: age + "세 여성청소년 · 연 168,000원", amount: 168000 });
      });
    } else if (type === "SPORTS") {
      members.forEach(function (m) {
        if (m.relation !== "CHILD") return;
        var age = ageYears(m, today); if (age == null) return;
        if (m.disabled && age >= 5 && age <= 69) out.push({ memberId: m.id, alias: aliasOf(m), detail: "장애인 " + age + "세 · 월 110,000원", amount: 110000 });
        else if (age >= 5 && age <= 18) out.push({ memberId: m.id, alias: aliasOf(m), detail: age + "세 · 월 105,000원", amount: 105000 });
      });
    } else if (type === "DIAPER" || type === "FORMULA") {
      var amt2 = type === "DIAPER" ? 90000 : 110000, lb = type === "DIAPER" ? "영아 기저귀" : "영아 조제분유";
      members.forEach(function (m) {
        if (m.relation === "CHILD" && isInfantMember(m, today)) out.push({ memberId: m.id, alias: aliasOf(m), detail: lb + " · 월 " + won(amt2), amount: amt2 });
      });
    } else if (type === "FIRST_MEETING") {
      var kids = members.filter(function (m) { return m.relation === "CHILD" && ((m.birthYear >= 2024 && m.birthYear <= 2100) || m.schoolLevel === "INFANT"); })
        .sort(function (a, b) {
          return ((a.birthYear >= 1900 ? a.birthYear : 9999) - (b.birthYear >= 1900 ? b.birthYear : 9999)) ||
            ((a.birthMonth >= 1 ? a.birthMonth : 99) - (b.birthMonth >= 1 ? b.birthMonth : 99)) ||
            ((a.birthDay >= 1 ? a.birthDay : 99) - (b.birthDay >= 1 ? b.birthDay : 99)) || (a.id < b.id ? -1 : 1);
        });
      kids.forEach(function (m, i) {
        if (i === 0) out.push({ memberId: m.id, alias: aliasOf(m), detail: "첫째 2,000,000원", amount: 2000000 });
        else out.push({ memberId: m.id, alias: aliasOf(m), detail: "둘째 이상 3,000,000원", amount: 3000000 });
      });
    }
    return out;
  }
  function autoSharesFor(type) { return sharesFor(type, S.wallet.members, todayD()); }
  function wApplyAllocations(type, allocs) {
    var e = wEntry(type);
    if (!allocs.length) { e.allocations = []; saveWallet(); return; }
    e.allocations = allocs.map(function (a) { return { memberId: a.memberId, amount: a.amount }; });
    e.allocated = allocs.reduce(function (s, a) { return s + a.amount; }, 0);
    saveWallet();
  }
  function wAllocatedTo(type, memberId) {
    var e = wEntry(type);
    for (var i = 0; i < e.allocations.length; i++) if (e.allocations[i].memberId === memberId) return e.allocations[i].amount;
    return 0;
  }
  function wRemainingFor(type, memberId) { return wAllocatedTo(type, memberId) - wSpent(type, memberId); }

  /* ═══════════════════════ 사용처 판정 (MerchantJudge 이식) ═══════════════════════ */
  var MRULES = D.merchantRules;
  var MTAG = D.mtags;
  var VERDICT_LABEL = { AVAILABLE: "사용 가능", CONDITIONAL: "조건부 가능", UNAVAILABLE: "사용 불가" };
  var MNORM = [];
  MRULES.forEach(function (r) { r.aliases.forEach(function (a) { var n = normalize(a); if (n) MNORM.push([r, n]); }); });
  function findMerchantRule(query) {
    var q = normalize(query); if (q.length < 2) return null;
    for (var i = 0; i < MNORM.length; i++) if (MNORM[i][1] === q) return MNORM[i][0];
    var best = null;
    MNORM.forEach(function (x) { if (q.indexOf(x[1]) !== -1 && (!best || x[1].length > best[1].length)) best = x; });
    if (best) return best[0];
    var shortBest = null;
    MNORM.forEach(function (x) { if (x[1].indexOf(q) !== -1 && (!shortBest || x[1].length < shortBest[1].length)) shortBest = x; });
    return shortBest ? shortBest[0] : null;
  }
  var HYGIENE_DESIGNATED = ["cu", "gs25", "seven", "emart24", "homeplus", "emart", "emart_every", "lotte_mart", "hanaro", "gs_fresh", "daiso", "oliveyoung", "coupang", "gmarket", "auction", "11st", "naver_shopping"];
  var DIAPER_MARTS = ["emart", "emart_every", "homeplus", "lotte_mart", "gs_fresh"];
  var DIAPER_ONLINE = ["coupang", "gmarket", "auction", "11st", "naver_shopping"];

  function unknownVerdict(type) {
    var reg = regionObj(S.wallet.region);
    switch (type) {
      case "CHILD_MEAL": return ["CONDITIONAL", "상호 정보를 찾지 못했어요. " + reg.sido + " " + reg.cardName + " 가맹점인지 아래 공식 가맹점 조회에서 확인하세요."];
      case "CULTURE": return ["CONDITIONAL", "가맹점 정보를 찾지 못했어요. 문화누리카드 가맹 업종(문화·관광·체육)인지 공식 가맹점 조회에서 확인하세요."];
      case "EDUCATION": return ["CONDITIONAL", "상호 정보를 찾지 못했어요. 유흥·사행·청소년 출입불가·상품권·성인용품 판매점만 빼면 음식점·마트·편의점 등 대부분 업종에서 사용 가능해요. 카드사 가맹점인지 확인하세요."];
      case "ENERGY": return ["CONDITIONAL", "에너지(가스·전기·난방·연료) 관련 업종만 사용할 수 있어요. 공식 안내에서 확인하세요."];
      case "SCIENCE": return ["CONDITIONAL", "2027년 재오픈 예정인 과학문화바우처 전용 포인트몰에 등록된 상품인지 확인하세요."];
      case "HYGIENE": return ["CONDITIONAL", "카드사 지정 판매점인지 확인하세요(CU·GS25·이마트24·세븐일레븐·홈플러스·이마트·다이소·올리브영·네이버플러스스토어 등)."];
      case "SPORTS": return ["CONDITIONAL", "가맹 체육시설인지 공식 홈페이지에서 확인하세요."];
      case "DIAPER": return ["CONDITIONAL", "기저귀 판매 매장인지 확인하세요. 국민행복카드 ‘정부지원금’ 판매점(이마트·홈플러스·롯데마트·GS25·쿠팡 등)만 결제돼요."];
      case "FORMULA": return ["CONDITIONAL", "조제분유 판매 매장인지 확인하세요. 국민행복카드 ‘정부지원금’ 판매점만 결제되고, 조제분유는 지정 사유가 있어야 바우처가 나와요."];
      case "FOOD": return ["CONDITIONAL", "농식품 바우처 지정 판매점인지 공식 안내(foodvoucher.go.kr)에서 확인하세요."];
      case "FIRST_MEETING": return ["CONDITIONAL", "국민행복카드 가맹점이면 대부분 사용 가능해요(유흥·사행·위생·레저·상품권·성인용품·면세점 제외)."];
      case "MIND": return ["CONDITIONAL", "바우처로 배정된 심리상담 기관인지 확인하세요. 일반 매장에서는 사용할 수 없어요."];
      default: return ["CONDITIONAL", "공식 안내에서 확인하세요."];
    }
  }
  function merchantVerdict(type, rule) {
    var tag = rule ? rule.tag : null;
    if (!rule) return unknownVerdict(type);
    var A = "AVAILABLE", C = "CONDITIONAL", U = "UNAVAILABLE";
    if (type === "CHILD_MEAL") {
      switch (tag) {
        case "CONVENIENCE": return [C, "편의점 도시락·김밥·유제품·생수 등 식사류는 결제할 수 있어요. 탄산음료·과자·아이스크림·주류·담배는 제한돼요. 매장이 급식 가맹점이어야 해요."];
        case "RESTAURANT": return [C, "급식카드 가맹점으로 등록된 음식점이면 사용할 수 있어요. 주점·유흥업소·커피전문점은 불가해요. 방문 전 가맹점 조회로 확인하세요."];
        case "BAKERY": return [C, "급식 가맹점으로 등록된 제과점이면 사용할 수 있어요(가맹점 조회 확인)."];
        case "FASTFOOD": return [C, "급식 가맹점으로 등록된 매장이면 사용할 수 있어요(가맹점 조회 확인)."];
        case "CAFE": return [U, "카페·커피전문점은 아동급식카드 사용 불가예요."];
        case "DELIVERY": return [U, "배달앱 결제는 원칙적으로 불가해요(앱·지역 예외 확인 필요)."];
        case "MART": return [C, "대부분 지역은 음식점·편의점 중심이라 일반 마트는 사용할 수 없어요. 다만 경기도 부식카드·일부 지자체는 등록된 마트·반찬가게에서 식품을 살 수 있어요(카드 종류 확인)."];
        case "DEPARTMENT": return [U, "백화점은 급식카드 가맹 대상이 아니에요(편의점·음식점 중심)."];
        case "DAISO": return [U, "급식 목적 외 업종이라 아동급식카드 사용 불가예요."];
        case "ALCOHOL_TOBACCO": return [U, "주류·담배는 결제할 수 없어요(미성년 판매 금지 품목)."];
        case "ONLINE_SHOP": return [U, "일반 온라인 쇼핑몰은 사용 불가예요. 경북 먹깨비·우리동네GS·포켓CU 등 일부 지역 온라인 가맹점만 예외예요."];
        default: return [U, "아동급식카드는 급식(음식점·편의점 식사류) 목적으로만 쓸 수 있어요."];
      }
    }
    if (type === "CULTURE") {
      switch (tag) {
        case "BOOKSTORE": return [A, "서점에서 도서·중고도서·전자책 구매 가능해요(보통 10% 할인). 마트·백화점 안 입점 서점은 불가해요."];
        case "ONLINE_BOOK": return [A, "문화누리 온라인 가맹점으로 등록된 온라인 서점이면 사용 가능해요. 일반 온라인 결제는 불가해요."];
        case "CINEMA": return [A, "영화관 가능해요(영화 관람료 2,500원 할인). 가맹점 등록 여부를 확인하세요."];
        case "TRANSPORT": return [A, "철도(KTX·SRT·무궁화호)·시외·고속버스·여객선·국내 항공이 가능해요. 취소 수수료에 주의하세요."];
        case "CULTURE_VENUE": return [A, "공연장·미술관·박물관·전시·과학관 등 문화 가맹점이면 사용 가능해요."];
        case "HOTEL": return [C, "숙박(호텔·리조트·펜션) 가맹점이면 가능해요. 단, 미성년자(2008년생 이후) 명의 카드는 숙박 결제가 안 돼요."];
        case "THEME_PARK": return [A, "놀이공원·워터파크·아쿠아리움·키즈카페·VR체험 등 테마파크 가맹점이면 사용 가능해요."];
        case "SPORTS_FACILITY": return [A, "체육시설(수영·헬스·볼링·요가·태권도 등) 가맹점이면 사용 가능해요."];
        case "SPORTS_GOODS": return [A, "체육용품·자전거 등은 가능하지만, 스포츠 의류·신발은 비허용 품목이에요."];
        case "STATIONERY": return [C, "문구점(화방·공예·문구)은 가능하나 생활용품·장난감 등 비허용 품목은 제한돼요."];
        case "ENTERTAINMENT": return [U, "노래방·PC방·미용실·목욕탕·찜질방은 문화누리카드 가맹 업종이 아니에요(방탈출·VR·키즈카페는 테마파크로 가맹 확인)."];
        case "CAFE": case "RESTAURANT": case "BAKERY": case "FASTFOOD": case "CONVENIENCE": case "DELIVERY":
          return [U, "식음료(식당·카페·편의점)는 문화누리카드 사용 불가예요."];
        case "MART": case "DEPARTMENT": case "DAISO":
          return [U, "생활용품 비중이 높은 마트·백화점·다이소는 결제가 불가해요(다품목 매장 내 서점도 불가)."];
        case "ONLINE_SHOP": return [U, "쿠팡·G마켓 등 일반 온라인 쇼핑은 불가해요(지정된 문화누리 온라인 가맹점만 가능)."];
        case "ACADEMY":
          if (rule.id === "art_academy") return [C, "음악·미술 학원은 문화예술 학원으로 가맹 여부를 확인하면 사용할 수 있어요(문화예술 무관 학원·교습소는 비허용)."];
          return [U, "문화예술과 무관한 학원·교습소(수학·영어 등)는 비허용 업종이에요. 음악·미술 학원만 가맹 확인 후 가능해요."];
        case "FASHION": case "COSMETICS": return [U, "의류·신발·화장품은 비허용 품목이에요(한복 대여는 문화체험으로 가능)."];
        case "PHARMACY": case "HOSPITAL": case "ENERGY": case "ALCOHOL_TOBACCO":
          return [U, "문화누리카드는 문화·관광·체육 가맹점에서만 쓸 수 있어요."];
        default: return [U, "문화누리카드는 문화·관광·체육 가맹점에서만 쓸 수 있어요."];
      }
    }
    if (type === "EDUCATION") {
      switch (tag) {
        case "BOOKSTORE": return [A, "서점에서 교재·참고서·EBS 교재 등 교육용 도서 구매 가능해요."];
        case "ONLINE_BOOK": return [A, "온라인 서점·교재 구입에 쓸 수 있어요(신용·체크카드 일시불 직접 결제)."];
        case "STATIONERY": return [A, "문구점에서 학용품·필기도구 구매 가능해요."];
        case "ACADEMY": return [A, "학원·교습소·독서실 수강료에도 사용할 수 있어요(카드사 가맹점 확인, 하나카드 등 일부 카드사 레저·미용업종 제한)."];
        case "RESTAURANT": return [A, "음식점(김밥천국·분식·일반 식당 포함)에서 사용 가능해요. 유흥·주점 등 청소년 출입불가 업종만 제외돼요."];
        case "FASTFOOD": return [A, "패스트푸드점에서 사용 가능해요(카드사 가맹점 확인)."];
        case "BAKERY": return [A, "제과점·빵집에서 사용 가능해요(카드사 가맹점 확인)."];
        case "CONVENIENCE": return [A, "편의점에서 사용 가능해요. 담배·주류·상품권 등 비교육적 품목만 결제가 제한돼요."];
        case "MART": return [A, "마트에서 사용 가능해요. 유흥·사행 등 비교육적 업종만 제외돼요(카드사 가맹 확인)."];
        case "DEPARTMENT": return [A, "백화점에서도 사용 가능해요. 상품권·유흥·사행 등 비교육적 품목만 제한돼요."];
        case "DAISO": return [A, "다이소 같은 생활잡화점에서도 사용 가능해요(비교육적 품목만 제한)."];
        case "COSMETICS": case "FASHION": return [A, "화장품·의류 매장도 카드 가맹점이면 사용 가능해요(일부 카드사 미용업종 제한 확인)."];
        case "PHARMACY": return [A, "약국도 카드 가맹점이면 사용 가능해요(유흥·사행 업종 아님)."];
        case "HOSPITAL": return [A, "병원·의원도 카드 가맹점이면 사용 가능해요."];
        case "ONLINE_SHOP": return [A, "신용·체크카드 일시불로 직접 결제하면 온라인 쇼핑몰에서도 사용 가능해요. 네이버페이·카카오페이 등 간편결제로 결제하면 바우처가 차감되지 않아요(삼성페이는 가능)."];
        case "CULTURE_VENUE": return [A, "공연장·미술관·박물관·전시·과학관 등 문화시설에서 사용 가능해요(가맹점 확인)."];
        case "CINEMA": return [A, "영화관에서 사용 가능해요(예매 시 일시불 직접 결제, 취소 수수료 주의)."];
        case "THEME_PARK": return [A, "놀이공원·테마파크도 카드 가맹점이면 사용 가능해요(가맹점 확인)."];
        case "SPORTS_GOODS": return [A, "스포츠용품점에서도 사용 가능해요(카드사 가맹점 확인)."];
        case "CAFE": return [C, "카페도 카드 결제가 되는 곳이면 대부분 사용 가능해요. 다만 카드사·가맹점 업종 분류에 따라 제한될 수 있으니(스타벅스 등 일부 프랜차이즈) 카드사에 확인하세요."];
        case "DELIVERY": return [C, "배달앱은 카드를 직접 등록해 결제하면 사용될 수 있지만, 간편결제로 결제되면 바우처가 차감되지 않을 수 있어요. 신용·체크카드 직접 결제인지 확인하세요."];
        case "TRANSPORT": return [C, "기차·고속버스 표는 한 건씩 일시불로 카드 직접 결제하면 사용 가능해요. 버스·지하철 등 RF 교통결제와 후불하이패스는 사용할 수 없어요."];
        case "ENERGY": return [C, "전기·도시가스·보험료 같은 공과금은 카드사에 따라 결제가 제한돼요(하나카드 등 불가)."];
        case "ENTERTAINMENT": return [C, "노래방·PC방·미용실·사우나 등은 카드사에 따라 제한돼요 — 하나카드는 레저·위생업종으로 사용 불가예요."];
        case "SPORTS_FACILITY": return [C, "체육시설은 대부분 사용 가능하지만, 하나카드 등 일부 카드사는 헬스클럽·골프장·당구장을 제한해요."];
        case "HOTEL": return [C, "숙박은 제한 업종은 아니지만, 카드사·가맹점 등록 여부에 따라 달라질 수 있어요."];
        case "ALCOHOL_TOBACCO": return [U, "주류·담배는 비교육적 품목이라 사용할 수 없어요."];
        default: return [C, "대부분 업종에서 사용 가능해요. 유흥·사행·청소년 출입불가 업종, 상품권·성인용품 판매점만 제한돼요(카드사 가맹점 확인)."];
      }
    }
    if (type === "ENERGY") {
      if (tag === "ENERGY") return [A, "도시가스·지역난방·전기요금 차감 또는 국민행복카드(실물카드)로 등유·LPG·연탄 구입이 가능해요."];
      return [U, "에너지바우처는 전기·가스·난방·등유·LPG·연탄 등 에너지 구입에만 쓸 수 있어요."];
    }
    if (type === "SCIENCE") {
      if (tag === "BOOKSTORE" || tag === "CULTURE_VENUE" || tag === "THEME_PARK") return [U, "오프라인 서점·과학관 입장권은 직접 결제할 수 없어요. 전용 포인트몰에서 우수과학도서·과학교구를 구매하세요."];
      return [U, "과학문화바우처는 전용 온라인 포인트몰의 과학교구·과학도서·과학문화 상품에만 쓸 수 있어요(일반 매장·쇼핑몰 불가)."];
    }
    if (type === "HYGIENE") {
      if (HYGIENE_DESIGNATED.indexOf(rule.id) !== -1) return [A, "국민행복카드 지정 판매점이에요(카드사별로 조금씩 달라요 — 2026년 다이소·올리브영·네이버플러스스토어 등 104개 유통점). 생리용품만 결제되고 간편결제(쿠페이·스마일페이 등)는 안 돼요."];
      if (tag === "CONVENIENCE") return [C, "카드사 지정 판매점만 가능해요. CU·GS25·세븐일레븐·이마트24는 대부분 지정 판매점이에요."];
      if (tag === "MART") return [C, "카드사 지정 판매점인지 확인하세요. 홈플러스·이마트·롯데마트·하나로마트·GS더프레시·노브랜드는 지정 판매점이에요."];
      return [U, "국민행복카드 지정 판매점에서 생리용품만 결제할 수 있어요(음식점·카페·약국·학원 등 불가)."];
    }
    if (type === "SPORTS") {
      if (tag === "SPORTS_FACILITY") return [A, "스포츠강좌이용권 가맹 체육시설의 강좌를 홈페이지에서 온라인 결제할 때만 쓸 수 있어요(태권도·수영·헬스·볼링·요가 등). 현장 카드결제는 안 돼요."];
      if (tag === "ACADEMY") return [U, "체육시설 가맹점만 가능해요. 일반 학원(수학·영어 등)은 쓸 수 없어요."];
      if (tag === "SPORTS_GOODS") return [U, "강좌 수강료에만 쓸 수 있고 스포츠용품 구입은 안 돼요."];
      return [U, "스포츠강좌이용권은 가맹 체육시설 강좌 수강료에만 쓸 수 있어요."];
    }
    if (type === "DIAPER" || type === "FORMULA") {
      if (tag === "MART" && DIAPER_MARTS.indexOf(rule.id) !== -1) return [A, "국민행복카드 ‘정부지원금’으로 기저귀·조제분유를 살 수 있는 대형마트예요(이마트·홈플러스·롯데마트·노브랜드·GS더프레시·이마트에브리데이 등). 실제 결제 가능 여부는 매장·카드사 안내를 확인하세요."];
      if (tag === "ONLINE_SHOP" && DIAPER_ONLINE.indexOf(rule.id) !== -1) return [A, "국민행복카드 ‘정부지원금’ 결제를 지원하는 온라인몰이에요. 간편결제가 아니라 ‘바우처 결제’를 선택하세요(쿠팡은 모바일앱·로켓배송 등 조건 확인)."];
      if (tag === "MART") return [C, "마트라도 국민행복카드 정부지원금 판매점만 결제돼요. 이마트·홈플러스·롯데마트·노브랜드·GS더프레시·이마트에브리데이·나들가게 등 공식 목록을 확인하세요(하나로마트·롯데슈퍼·코스트코 등은 미등록)."];
      if (tag === "CONVENIENCE") return [C, "카드사별 지정 편의점만 가능해요 — GS25(모든 카드사)·세븐일레븐(삼성·롯데)·CU(KB국민) 등. 구매 전에 확인하세요."];
      if (tag === "ONLINE_SHOP") return [C, "국민행복몰·G마켓·옥션·쿠팡·11번가·네이버플러스스토어 등 카드사별 지정 온라인몰만 가능해요. 결제 시 ‘바우처 결제’를 선택하세요(간편결제 불가)."];
      if (tag === "DEPARTMENT") return [C, "백화점은 공식 판매점 목록에 없어요(일부 입점점 예외 확인)."];
      if (tag === "COSMETICS") return [U, "올리브영 등 화장품·드럭스토어는 기저귀·조제분유 바우처 판매점이 아니에요."];
      if (tag === "PHARMACY") return [U, "약국은 기저귀·조제분유 바우처 판매점이 아니에요(국민행복카드 공식 판매점 목록에 없음)."];
      var busy = ["CAFE", "RESTAURANT", "BAKERY", "FASTFOOD", "DELIVERY", "ALCOHOL_TOBACCO", "CINEMA", "HOTEL", "THEME_PARK", "ENERGY", "TRANSPORT", "ACADEMY", "HOSPITAL", "ENTERTAINMENT", "FASHION", "BOOKSTORE", "ONLINE_BOOK", "STATIONERY", "SPORTS_GOODS", "SPORTS_FACILITY", "CULTURE_VENUE", "DAISO"];
      if (busy.indexOf(tag) !== -1) return [U, "기저귀·조제분유 등 유아용품 구매처에서만 쓸 수 있어요."];
      return [C, "기저귀·조제분유를 파는 매장인지 확인하세요. 국민행복카드 ‘정부지원금’ 결제 메뉴에서 사용할 수 있어요."];
    }
    if (type === "FOOD") {
      if (tag === "MART") return [A, "농식품 바우처 지정 판매점(농협 하나로마트·하나로클럽 등)이면 국산 채소·과일·흰우유·신선알류·육류·수산물·잡곡·두부를 살 수 있어요. 매장이 지정 판매점인지 확인하세요."];
      if (tag === "ONLINE_SHOP") return [C, "농식품 바우처 온라인 지정 판매점으로 등록된 곳에서만 사용할 수 있어요(공식 안내 확인)."];
      if (tag === "DEPARTMENT") return [C, "백화점 입점 매장이 농식품 바우처 지정 판매점인지 확인하세요(식품관 일부만 해당될 수 있어요)."];
      if (tag === "CONVENIENCE") return [U, "편의점은 농식품 바우처 지정 판매점이 아니에요(공식 안내 확인)."];
      if (["RESTAURANT", "CAFE", "BAKERY", "FASTFOOD", "DELIVERY", "ALCOHOL_TOBACCO"].indexOf(tag) !== -1) return [U, "농식품 바우처는 식사·음료·주류가 아니라 국산 농식품(채소·과일·흰우유·고기·수산물 등) 구매에만 쓸 수 있어요."];
      return [C, "농식품(국산 채소·과일·흰우유·신선알류·육류·수산물 등) 취급 지정 판매점인지 공식 안내에서 확인하세요."];
    }
    if (type === "FIRST_MEETING") {
      if (tag === "ENTERTAINMENT" || tag === "ALCOHOL_TOBACCO") return [U, "유흥·사행·위생·레저 업종(노래방·PC방·미용실·사우나 등)은 첫만남이용권 사용 불가예요."];
      if (tag === "ONLINE_SHOP") return [A, "온라인 구매도 가능해요(할부·정기결제 불가 · 일시불 결제). 상품권·성인용품·면세점은 제외돼요."];
      if (tag === "DELIVERY") return [C, "배달앱은 국민행복카드를 직접 등록해 일시불로 결제하면 사용될 수 있어요(간편결제·할부 불가)."];
      return [A, "국민행복카드 가맹점이면 사용 가능해요. 유흥·사행·위생·레저 업종과 상품권·성인용품·면세점만 제외되고 할부·정기결제는 안 돼요."];
    }
    if (type === "MIND") {
      if (tag === "HOSPITAL") return [C, "정신건강 심리상담 바우처는 배정된 전문 상담기관(민간 상담센터 포함)의 상담비에만 쓸 수 있어요. 일반 병원 진료비·약국은 사용 불가예요."];
      return [U, "정신건강 심리상담 바우처는 배정된 상담기관의 상담에만 쓸 수 있어요(약국·카페·마트 등 불가)."];
    }
    return unknownVerdict(type);
  }
  function merchantJudgeOne(type, rule) {
    var rv = wResolve(type);
    var v = merchantVerdict(type, rule);
    return { type: type, emoji: rv.emoji, voucherTitle: rv.title, level: v[0], reason: v[1], ruleName: rule ? rule.name : null,
      categoryLabel: rule && MTAG[rule.tag] ? MTAG[rule.tag] : null,
      regionNote: type === "CHILD_MEAL" ? (rv.region.sido + " · " + rv.region.cardName + " 기준 (지역 변경은 지갑에서)") : null };
  }

  /* ═══════════════════════ 2027 일정 ═══════════════════════ */
  var SCHED = D.scheduleItems;
  var SCHED_STATUS = {}; D.scheduleStatus.forEach(function (s) { SCHED_STATUS[s.key] = s.label; });
  var SCHED_ORDER = { CONFIRMED: 0, ESTIMATED: 1, EXPECTED: 2, NOTICE: 3, ONGOING: 4 };
  function scheduleByMonth(month) {
    return SCHED.filter(function (x) { return x.month === month; }).sort(function (a, b) {
      return (SCHED_ORDER[a.status] - SCHED_ORDER[b.status]) || ((a.startDate || "9999") < (b.startDate || "9999") ? -1 : 1);
    });
  }
  function scheduleForProfile(month, prof, onlyMine) {
    var list = scheduleByMonth(month);
    if (!onlyMine || !prof || profileEmpty(prof)) return list;
    return list.filter(function (item) {
      if (!item.programId) return true;
      var p = S.byId[item.programId]; if (!p) return true;
      return !!matchEvaluate(p, prof);
    });
  }
  function scheduleMonthCounts(onlyMine, prof) {
    var out = {};
    D.monthLabels.forEach(function (ml) { out[ml[0]] = scheduleForProfile(ml[0], prof, onlyMine).length; });
    return out;
  }

  /* ═══════════════════════ FAQ ═══════════════════════ */
  var FAQ_ITEMS = D.faqItems, FAQ_CATS = D.faqCategories, FAQ_COMPARE = D.faqCompare, FAQ_STEPS = D.faqSteps;

  /* ═══════════════════════ AI 질문 (오프라인 DB 검색 이식 + v2.1 의도 파악 스마트 답변) ═══════════════════════ */
  var STOPWORDS = ["받을", "수", "있나요", "있어", "있어요", "있나", "있습니까", "어떻게", "뭐", "뭐가", "뭐있어", "알려줘", "알려주세요", "신청", "지원금", "지원", "궁금해요", "궁금", "해요", "하나요", "되나요", "좀", "저", "제가", "나는", "내가", "방법", "어떤", "받고", "싶어요", "가능", "무엇", "인가요", "있을까요", "될까요", "할까요", "대한", "관해", "관한", "그리고", "또는", "이나", "은", "는", "이", "가"];
  var SYNONYM_GROUPS = [["월세", "임대", "주거", "청년월세"], ["애기", "아이", "아기", "출산", "육아", "아동", "부양"], ["병원비", "의료비", "진료비"], ["할인", "감면"], ["전기", "전기요금"], ["장학", "장학금"], ["대출", "융자"], ["광주광역시", "광주특별시", "전남광주", "광주"], ["전라남도", "전남"], ["한부모", "한부모가족", "미혼모", "미혼부", "조손", "싱글맘", "싱글대디"], ["기초수급", "기초수급자", "기초생활수급", "수급자", "생계급여"], ["긴급생활비", "긴급생계비", "긴급복지", "긴급지원", "긴급지원금"], ["실업급여", "구직급여", "실업수당"], ["근로장려금", "장려금"], ["기저귀", "분유", "조제분유"], ["문화누리", "문화누리카드"], ["기초연금", "노령연금"], ["아동수당", "아동기본수당"]];
  /* ═══════════════════════ v2.3·v1.4.0 동기화: 원격 3탭 새 소식 팝업 (../data/popup_notice.json · 0원) ═══════════════════════
   * Android 앱과 같은 공개 JSON 을 읽어 새 popupId 면 1회 띄운다. 닫기=이 popupId 다시 안 띄움 · 오늘 그만 보기=내일 다시.
   * 오프라인·실패 시 캐시 → 없으면 로컬 기본값(POPUP_DEFAULT, JSON 과 같은 내용). */
  var POPUP_KEY_SEEN = "aw_popup_seen_id_v120", POPUP_KEY_SNOOZE = "aw_popup_snooze_v120", POPUP_KEY_CACHE = "aw_popup_cache_v122";
  var POPUP_DEFAULT = {"schemaVersion": 1, "popupId": "2026-12-31-2027-7news", "updatedAt": "2026-12-31", "title": "🚨 2027 새해 달라지는 핵심 혜택 7가지 속보!", "subtitle": "세상의 모든 복지 · 원스토어 공식 승인!", "footer": "광고 0 · 회원가입 0 · 100% 무료", "tabs": [{"key": "new", "emoji": "⚡", "label": "오늘 꼭", "headline": "🚨 2027 핵심 혜택 7가지 속보 + 오늘(12/31) 꼭 챙길 8가지", "items": [{"emoji": "🚨", "title": "[확정] 🚨 2027 새해 달라지는 핵심 혜택 7가지 속보!", "desc": "혼인지원금 100만·청년문화패스 19~34세·월세 세액공제 1,400만·국립대 무상·육아수당 150만·유아 무상 3~5세·반일 연차", "due": "2027.1.1 시행"}, {"emoji": "", "title": "[확정] 🎫 문화누리카드 오늘 23:59 마감", "desc": "남은 잔액 국고 반납 · 5만 원 이상 써야 내년 자동재충전", "due": "12/31(목) 23:59"}, {"emoji": "", "title": "[확정] 🎓 2027-1학기 국가장학금 1차 1/7 마감", "desc": "재학생 1차 신청 원칙 · 지방 국립대 전액장학금도 신청 필수", "due": "1/7(목) 18:00 · D-7"}, {"emoji": "", "title": "[확정] 🎓 인슐레이션코리아 드림재단 14회", "desc": "국내 고·대·석사 대상 · 120만 원×60명 · 중복수혜 가능", "due": "1/4(월) 15:00 · D-4"}, {"emoji": "", "title": "[확정] 🎓 삼성꿈장학재단 2027 대학희망장학생", "desc": "기존 꿈·SOS장학생 중 2027년 3월 대학진학(예정)자", "due": "1/11(월) 17:00 · D-11"}, {"emoji": "", "title": "[확정] 🎓 우양재단 2027 신규 장학생(마루·나래·다솜)", "desc": "한 학기 150만 원 생활비성 학업장려금", "due": "1/15(금) · D-15"}, {"emoji": "🦷", "title": "어르신 임플란트 2개 건강보험", "desc": "치아 없는 65세 이상 · 시술 전 사전등록 필수", "due": "1/1(금) 시행"}, {"emoji": "⚡", "title": "에너지바우처 오늘 마감", "desc": "복지로 온라인 중단 · 오늘은 행정복지센터 방문 신청", "due": "12/31(목) 오늘"}, {"emoji": "🏪", "title": "소상공인 바우처 25만 원", "desc": "소상공인24 신청", "due": "12/31(목) 18시"}], "lines": [], "ctaLabel": "수시 공고 보기 →", "ctaUrl": "app://urgent"}, {"key": "manwon", "emoji": "🍚", "label": "만원의 행복", "headline": "「만원의 행복」 1월 1일 시작!", "badge": "2027.01.01 시작", "items": [], "lines": ["사연 접수: 공식 홈페이지 「🍚 사연」 게시판", "선정 안내·1만 원 식사 쿠폰 지급: 카카오 오픈채팅 입장 후", "2027년 1월 1일 시작 · 월 10명 따뜻한 식사 쿠폰 · 운영자 사비 나눔(정부 지원 아님)"], "ctaLabel": "사연 게시판에 사연 남기기 →", "ctaUrl": "https://jskjsk1018-wq.github.io/reversepod-home/all-welfare/board.html?tab=suggest", "cta2Label": "만원의 행복 보기 →", "cta2Url": "app://manwon", "image": "manwon_banner_v2", "cta3Label": "카카오 오픈채팅 (선정 안내·쿠폰 지급) →", "cta3Url": "https://open.kakao.com/o/gw6xoe3i"}, {"key": "update", "emoji": "🎉", "label": "v1.4.0", "headline": "🎉 세상의 모든 복지 v1.4.0 업데이트 완료!", "items": [{"emoji": "🔔", "title": "내 알림 · 1탭 키워드 알림", "desc": "관심 키워드만 콕 집어 알림 받아요", "due": "v1.4.0"}, {"emoji": "🔎", "title": "슬림 찾기 · 어카운트인포 앱 직행", "desc": "카드 2.6장 한눈에 · 버튼 한 번에 공식 앱", "due": "v1.4.0"}, {"emoji": "📋", "title": "통합 복지 306건", "desc": "전국 17개 시·도 긴급복지 + 직장인 복지까지 한곳에", "due": "306건"}], "lines": ["🍚 사연 게시판 카운터·10개씩 페이지 · 좁은 화면 한 줄 정렬", "원스토어에서 최신 버전으로 업데이트하시면 더 편하게 쓰실 수 있어요!"], "ctaLabel": "원스토어 업데이트 →", "ctaUrl": "https://m.onestore.co.kr/v2/ko-kr/app/0001015736"}]};
  /* ═══════════════════════ v2.5 · v1.6.0 동기화: 팝업 v1.6.0 업데이트 탭 (공용 JSON 은 Android 앱용으로 그대로 두고, 웹앱 표시만 최신) ═══════════════════════ */
  var PWA_UPDATE_TAB = { key: "update", emoji: "🎉", label: "v1.6.0", headline: "🎉 세상의 모든 복지 v1.6.0 최신 업데이트!", items: [
    { emoji: "🏛️", title: "보조금24 10,857건 · 3중 엄격 매칭", desc: "행정안전부 공공서비스 10,857건을 바로 맞음 / 확인 필요 / 자동 제외로 · 이유 칩 · 상세 5칸 요약", due: "v1.6.0" },
    { emoji: "📑", title: "하단 4탭 개편 · 홈 · 찾기 · 달력 · 내 수첩", desc: "달력 2027 월간 뷰 + 마감 알림(7일·3일·1일 전·당일) · 내 수첩 4단계 + + 가족(최대 8명)", due: "v1.6.0" },
    { emoji: "🧰", title: "복지 도구 4칸 초심플 · 수시 공고 알림", desc: "📅 2027 접수 일정 · 👛 내 복지 지갑 · 💰 숨은 환급금 · ❓ FAQ·탈락 대응", due: "v1.6.0" },
    { emoji: "🔔", title: "FCM 실시간 상단 푸시 연결 완료", desc: "매일 08:00 · 18:00 마감 임박·신규 공고를 상단 푸시로 보내 드려요", due: "v1.6.0" }
  ], lines: ["아이폰은 이 웹앱으로 계속 무료로 쓰고, Android는 v1.6.0 APK로 바로 설치할 수 있어요!"], ctaLabel: "⬇ v1.6.0 APK 다운로드 →", ctaUrl: "https://jskjsk1018-wq.github.io/reversepod-home/all-welfare/apk/AllWelfare-v1.6.0-release.apk", cta2Label: "v1.6.0 자세히 보기 →", cta2Url: "https://jskjsk1018-wq.github.io/reversepod-home/all-welfare/#next" };
  function popupWithV160(p) {
    if (!popupValid(p)) return p;
    var tabs = (p.tabs || []).filter(function (t) { return t && t.key !== "update"; });
    tabs.unshift(PWA_UPDATE_TAB);
    return { popupId: p.popupId, updatedAt: p.updatedAt, title: p.title, subtitle: "보조금24 10,857건 · 3중 엄격 매칭 · 4탭 개편 · v1.6.0 최신", footer: p.footer, tabs: tabs };
  }
  function popupValid(p) { return !!(p && p.popupId && Array.isArray(p.tabs) && p.tabs.length); }
  function popupShouldShow(p) {
    if (!popupValid(p)) return false;
    if (readStr(POPUP_KEY_SEEN, "") === p.popupId) return false;
    try { var sn = JSON.parse(readStr(POPUP_KEY_SNOOZE, "null")); if (sn && sn.id === p.popupId && Date.now() < sn.until) return false; } catch (e) {}
    return true;
  }
  function popupEsc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function popupRemove() { var el = document.getElementById("awPopup"); if (el) el.remove(); }
  function popupSeen(id) { writeStr(POPUP_KEY_SEEN, id); popupRemove(); }
  function popupSnooze(id) {
    var d = new Date(); var until = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
    writeStr(POPUP_KEY_SNOOZE, JSON.stringify({ id: id, until: until })); popupRemove();
  }
  function popupCta(url, id) {
    popupSeen(id);
    if (url === "app://manwon") {
      try {
        if (window.AW_UI && AW_UI.goTab) AW_UI.goTab("home");
        setTimeout(function () { var b = document.getElementById("awManwonBanner"); if (b) b.scrollIntoView({ behavior: "smooth", block: "center" }); }, 150);
      } catch (e) {}
    } else if (url === "app://urgent") {
      try { window.open("../#board", "_blank", "noopener"); } catch (e) {}
    } else if (url === "app://story") {
      try { window.open("../board.html?tab=suggest", "_blank", "noopener"); } catch (e) {}
    } else if (/^https?:/.test(String(url || ""))) {
      try { window.open(url, "_blank", "noopener"); } catch (e) {}
    }
  }
  function popupRender(p) {
    var el = document.getElementById("awPopup");
    if (!el) { el = document.createElement("div"); el.id = "awPopup"; document.body.appendChild(el); }
    var cur = 0;
    function draw() {
      var t = p.tabs[cur] || p.tabs[0];
      var tabsHtml = p.tabs.map(function (x, i) { return '<button type="button" class="awpop-tab' + (i === cur ? " on" : "") + '" data-i="' + i + '">' + popupEsc((x.emoji ? x.emoji + " " : "") + x.label) + "</button>"; }).join("");
      var items = (t.items || []).map(function (it) { return '<div class="awpop-item"><b>' + popupEsc((it.emoji ? it.emoji + " " : "") + it.title) + "</b>" + (it.desc ? "<p>" + popupEsc(it.desc) + "</p>" : "") + (it.due ? "<span>" + popupEsc(it.due) + "</span>" : "") + "</div>"; }).join("");
      var lines = (t.lines || []).map(function (l) { return "<li>" + popupEsc(l) + "</li>"; }).join("");
      var ctas = "";
      if (t.ctaLabel && t.ctaUrl) ctas += '<button type="button" class="awpop-cta" data-cta="' + popupEsc(t.ctaUrl) + '">' + popupEsc(t.ctaLabel) + "</button>";
      if (t.cta2Label && t.cta2Url) ctas += '<button type="button" class="awpop-cta2" data-cta="' + popupEsc(t.cta2Url) + '">' + popupEsc(t.cta2Label) + "</button>";
      if (t.cta3Label && t.cta3Url) ctas += '<button type="button" class="awpop-cta2" data-cta="' + popupEsc(t.cta3Url) + '">' + popupEsc(t.cta3Label) + "</button>";
      el.innerHTML = '<div class="awpop-back"></div><div class="awpop-card" role="dialog" aria-modal="true" aria-label="' + popupEsc(p.title) + '">' +
        '<div class="awpop-head"><span class="awpop-bell">🔔</span><div class="awpop-tt"><h2>' + popupEsc(p.title) + "</h2><p>" + popupEsc(p.subtitle || "") + '</p></div><button type="button" class="awpop-x" aria-label="닫기">✕</button></div>' +
        '<div class="awpop-tabs">' + tabsHtml + "</div>" +
        '<div class="awpop-body">' + (t.headline ? "<h3>" + popupEsc(t.headline) + "</h3>" : "") + (t.subhead ? '<div class="awpop-sub">' + popupEsc(t.subhead) + "</div>" : "") + (t.badge ? '<span class="awpop-badge">' + popupEsc(t.badge) + "</span>" : "") + items + (lines ? "<ul>" + lines + "</ul>" : "") + ctas + "</div>" +
        '<div class="awpop-foot"><p>' + popupEsc(p.footer || "") + '</p><div class="awpop-btns"><button type="button" class="awpop-snooze">오늘 하루 보지 않기</button><button type="button" class="awpop-close">닫기</button></div></div>' +
      "</div>";
      el.querySelectorAll(".awpop-tab").forEach(function (b) { b.addEventListener("click", function () { cur = Number(b.getAttribute("data-i")) || 0; draw(); }); });
      var back = el.querySelector(".awpop-back"); if (back) back.addEventListener("click", function () { popupSeen(p.popupId); });
      var x = el.querySelector(".awpop-x"); if (x) x.addEventListener("click", function () { popupSeen(p.popupId); });
      var cl = el.querySelector(".awpop-close"); if (cl) cl.addEventListener("click", function () { popupSeen(p.popupId); });
      var sn = el.querySelector(".awpop-snooze"); if (sn) sn.addEventListener("click", function () { popupSnooze(p.popupId); });
      el.querySelectorAll("[data-cta]").forEach(function (b) { b.addEventListener("click", function () { popupCta(b.getAttribute("data-cta"), p.popupId); }); });
    }
    draw();
  }
  var popupShownId = "";
  function popupShowIfNew(p) {
    if (!popupShouldShow(p)) return;
    if (popupShownId === p.popupId) return;
    popupShownId = p.popupId;
    popupRender(popupWithV160(p));
  }
  function startPopupNotice() {
    var cached = null; try { cached = JSON.parse(readStr(POPUP_KEY_CACHE, "null")); } catch (e) {}
    popupShowIfNew(popupValid(cached) ? cached : POPUP_DEFAULT);
    try {
      fetch("../data/popup_notice.json", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (p) {
        if (!popupValid(p)) return;
        try { writeStr(POPUP_KEY_CACHE, JSON.stringify(p)); } catch (e) {}
        popupShowIfNew(p);
      }).catch(function () {});
    } catch (e) {}
  }

  /* 질문 의도 사전 — 질문에 들어 있으면 의도를 인식해 관련 지원금을 우선 정렬하고 요약 문장을 만든다. */
  var AI_INTENTS = [
    { key: "single_parent", label: "한부모·조손", keys: ["한부모", "미혼모", "미혼부", "조손", "싱글맘", "싱글대디"] },
    { key: "rent", label: "월세·주거", keys: ["월세", "전세", "임대", "보증금", "주거", "집세", "전세자금"] },
    { key: "scholarship", label: "장학금·학자금", keys: ["장학", "장학금", "학자금", "등록금", "학비", "국가장학"] },
    { key: "bank", label: "은행·긴급생계비", keys: ["홍길동은행", "은행", "긴급생계비"] },
    { key: "emergency", label: "긴급생활비", keys: ["긴급", "생계비", "당장", "급해", "생활비", "돈이없", "위기", "빚"] },
    { key: "youth", label: "청년", keys: ["청년", "사회초년생", "취준"] },
    { key: "birth", label: "출산·육아", keys: ["출산", "임신", "아기", "출생", "육아", "산후", "보육", "분유", "기저귀", "첫만남"] },
    { key: "medical", label: "의료·병원비", keys: ["의료", "병원", "진료", "수술", "치료", "약값", "병원비"] },
    { key: "energy", label: "전기·난방", keys: ["전기", "가스", "난방", "에너지", "공과금"] },
    { key: "transport", label: "교통", keys: ["교통", "버스", "지하철", "기차", "모두의카드", "패스"] },
    { key: "food", label: "식비·식품", keys: ["식비", "식품", "급식", "밥", "먹을", "장보기", "마트"] },
    { key: "culture", label: "문화·여가", keys: ["문화", "공연", "영화", "도서", "여가", "관람"] },
    { key: "education", label: "교육·교재", keys: ["교육급여", "교재", "학용품", "교육비", "학교"] },
    { key: "job", label: "취업·일자리", keys: ["취업", "일자리", "알바", "아르바이트", "창업"] },
    { key: "loan", label: "대출·이자", keys: ["대출", "융자", "이자"] }
  ];
  /* v2.3: 띄어쓰기 없는 복합 질문("홍길동은행대상자"·"한부모월세조건"·"긴급생활비어디서신청") 대응 */
  var AI_INTENT_WORDS = ["신청방법", "신청처", "신청기간", "신청자격", "지원대상", "지원금액", "지원내용", "지원조건", "자격조건", "구비서류", "받을수있", "받을수", "받는법", "알려줘", "알려주세요", "어떻게", "어디서", "어디로", "언제까지", "언제부터", "언제", "얼마나", "얼마", "금액", "기간", "마감일", "마감", "서류", "준비물", "자격", "조건", "대상자", "대상", "누가", "누구", "가능", "뭐있어", "뭐가있어", "뭐야", "조회", "방법", "혜택", "정리", "궁금", "지원금", "지원", "신청", "접수", "확인", "안내", "문의", "있나요", "있어요", "하나요", "되나요", "인가요", "받아", "받을", "줘", "알려", "뭐지", "뭔지", "몇", "어느", "어떤"];
  var AI_FILLER = ["있는데", "있어서", "있는", "있습니다", "있을까", "합니다", "입니다", "해주세요", "주세요", "갑자기", "아무거나", "물어봐", "물어봐도", "물어보면", "궁금한", "돼", "되나", "할", "거", "것", "게", "좀", "뭐예요", "뭐에요", "알고싶어", "알고싶어요", "싶은데"];
  function aiStripIntent(n) {
    var s = String(n || "");
    AI_INTENT_WORDS.forEach(function (w) { if (s.indexOf(w) !== -1) s = s.split(w).join(""); });
    ["까지", "부터", "에서", "으로", "이나", "이랑"].forEach(function (x) { if (s.length - x.length >= 2 && s.slice(-x.length) === x) s = s.slice(0, -x.length); });
    return s || n;
  }
  var AI_VOCAB = null;
  function aiVocab() {
    if (AI_VOCAB) return AI_VOCAB;
    var set = {};
    S.programs.forEach(function (p) { (p.keywords || []).forEach(function (k) { var nk = normalize(k); if (nk.length >= 2) set[nk] = 1; }); });
    SYNONYM_GROUPS.forEach(function (g) { g.forEach(function (w) { var nw = normalize(w); if (nw.length >= 2) set[nw] = 1; }); });
    ["한부모", "월세", "기초수급", "수급자", "긴급", "생활비", "생계비", "장학금", "아동수당", "양육비", "의료비", "전기요금", "통신비", "가스비", "난방비", "교육비", "실업급여", "근로장려금", "기초연금", "문화누리", "청년", "주거", "식비", "병원비", "보험료", "학자금", "적금", "지원금", "수당", "바우처", "할인", "감면", "홍길동은행", "만원의행복", "긴급생활비", "긴급생계비", "국가장학금", "청년월세", "차상위", "생계급여", "주거급여", "교육급여", "의료급여", "기저귀", "분유", "조제분유", "전세", "보증금", "난방", "냉방", "휴대폰", "급여", "연금", "대출"].forEach(function (w) { set[normalize(w)] = 1; });
    AI_VOCAB = Object.keys(set).filter(function (w) { return w.length >= 2; }).sort(function (a, b) { return b.length - a.length; });
    return AI_VOCAB;
  }
  function aiSegmentToken(token) {
    if (token.length < 4) return [];
    var vocab = aiVocab(), out = [], i = 0;
    while (i < token.length) {
      var rest = token.slice(i);
      if (rest.length < 2) break;
      var hit = null;
      for (var v = 0; v < vocab.length; v++) { var w = vocab[v]; if (rest.indexOf(w) === 0 && rest.length - w.length !== 1) { hit = w; break; } }
      if (hit) { out.push(hit); i += hit.length; continue; }
      if (rest.length >= 3 && vocab.some(function (w) { return rest.slice(1).indexOf(w) === 0; })) { i += 1; continue; }
      var later = -1;
      for (var j = i + 2; j <= Math.min(token.length, i + 6); j++) {
        var sub = token.slice(j);
        if (vocab.some(function (w) { return sub.indexOf(w) === 0; })) { later = j; break; }
      }
      if (later !== -1) { out.push(token.slice(i, later)); i = later; } else { out.push(rest); break; }
    }
    return out.filter(function (x, k, arr) { return x.length >= 2 && arr.indexOf(x) === k; });
  }
  function aiFallbackPrograms(query) {
    var q = normalize(query);
    var rules = [
      [["한부모", "미혼모", "미혼부", "조손", "싱글맘", "싱글대디"], ["single-parent-allowance", "child-allowance", "diaper-formula-support"]],
      [["아이", "아기", "애기", "육아", "출산", "임신", "분유", "기저귀"], ["child-allowance", "parent-benefit", "diaper-formula-support"]],
      [["월세", "주거", "전세", "임대", "집", "보증금", "난방", "냉방"], ["basic-housing", "youth-monthly-rent", "energy-voucher"]],
      [["병원", "의료", "진료", "수술", "아픈", "질병"], ["basic-medical", "near-poor-medical", "catastrophic-medical"]],
      [["취업", "실업", "직업", "일자리", "알바", "퇴사"], ["national-employment", "ilbaeum-card", "earned-income-credit"]],
      [["대학", "장학", "등록금", "학비", "학교", "학생"], ["national-scholarship", "multi-child-scholarship", "kkumsujeo"]],
      [["노인", "어르신", "65세", "노후"], ["basic-pension", "senior-jobs", "long-term-care"]],
      [["전기", "가스", "난방비", "에너지"], ["energy-voucher", "kepco-welfare-discount", "basic-housing"]]
    ];
    for (var r = 0; r < rules.length; r++) {
      if (rules[r][0].some(function (k) { return q.indexOf(normalize(k)) !== -1; })) {
        var picked = rules[r][1].map(function (id) { return S.byId[id]; }).filter(Boolean);
        if (picked.length) return picked.slice(0, 3);
      }
    }
    var dflt = ["basic-livelihood", "emergency-welfare", "single-parent-allowance"].map(function (id) { return S.byId[id]; }).filter(Boolean);
    if (dflt.length) return dflt;
    return S.programs.filter(function (p) { return p.hot; }).slice(0, 3);
  }
  function aiMaskPii(input) {
    var out = String(input || "");
    out = out.replace(/\d{6}-?\d{7}/g, "***").replace(/01[016789]-?\d{3,4}-?\d{4}/g, "***");
    out = out.replace(/\b\d{2,6}-\d{2,6}-\d{2,8}\b/g, function (m) { return m.replace(/[^0-9]/g, "").length >= 10 ? "***" : m; });
    out = out.replace(/\b\d{10,}\b/g, "***").replace(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g, "***");
    return out;
  }
  function aiQueryTokens(query) {
    var raw = String(query || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
    var kept = raw.map(function (t) { return t.replace(/^[?!.,~]+|[?!.,~]+$/g, ""); }).filter(function (t) { return t && STOPWORDS.indexOf(t) === -1 && AI_FILLER.indexOf(t) === -1; });
    var base = kept.length ? kept : [];
    var out = [];
    base.forEach(function (token) {
      var t = normalize(token); if (!t) return;
      var stripped = aiStripIntent(t);
      var cands = [t];
      if (stripped.length >= 2 && cands.indexOf(stripped) === -1) cands.push(stripped);
      [t, stripped].forEach(function (c) { if (c.length >= 4) aiSegmentToken(c).forEach(function (x) { if (cands.indexOf(x) === -1) cands.push(x); }); });
      cands.forEach(function (c) {
        if (c.length < 2) return;
        if (STOPWORDS.indexOf(c) !== -1 || AI_INTENT_WORDS.indexOf(c) !== -1 || AI_FILLER.indexOf(c) !== -1) return;
        out.push(c);
        SYNONYM_GROUPS.forEach(function (g) {
          var ng = g.map(function (x) { return normalize(x); });
          if (ng.some(function (nx) { return nx === c || c.indexOf(nx) !== -1 || nx.indexOf(c) !== -1; })) ng.forEach(function (x) { if (x.length >= 2) out.push(x); });
        });
      });
    });
    return out.filter(function (v, i, a) { return v && a.indexOf(v) === i; });
  }
  function aiIntentOf(query) {
    var q = normalize(query), out = [];
    AI_INTENTS.forEach(function (it) {
      for (var i = 0; i < it.keys.length; i++) if (q.indexOf(normalize(it.keys[i])) !== -1) { out.push(it); return; }
    });
    return out;
  }
  function aiScoreProgram(p, toks) {
    var title = normalize(p.title), org = normalize(p.org), kw = normalize((p.keywords || []).join(" "));
    var body = normalize([p.summary, p.benefit, p.eligibility, p.overlapNote, p.sido, p.sigungu].join(" "));
    var s = 0;
    toks.forEach(function (t) {
      if (title.indexOf(t) !== -1) s += t.length >= 2 ? 9 : 2;
      if (kw.indexOf(t) !== -1) s += 6;
      if (org.indexOf(t) !== -1) s += 4;
      if (body.indexOf(t) !== -1) s += 2;
    });
    if (s > 0) { if (p.hot) s += 1; if (p.eventBased) s -= 1; }
    return Math.max(0, s);
  }
  function aiIntentBoost(p, intents) {
    if (!intents.length) return 0;
    var title = normalize(p.title), kw = normalize((p.keywords || []).join(" ")), org = normalize(p.org);
    var body = normalize([p.summary, p.benefit, p.eligibility].join(" "));
    var s = 0;
    intents.forEach(function (it) {
      var best = 0;
      it.keys.forEach(function (k) {
        var nk = normalize(k); if (!nk) return;
        var v = 0;
        if (title.indexOf(nk) !== -1) v = 8;
        else if (kw.indexOf(nk) !== -1) v = 6;
        else if (org.indexOf(nk) !== -1) v = 3;
        else if (body.indexOf(nk) !== -1) v = 2;
        if (v > best) best = v;
      });
      s += best;
    });
    return s;
  }
  function aiBestFaq(toks) {
    var best = null, bs = 0;
    FAQ_ITEMS.forEach(function (f) {
      var q = normalize(f.question), a = normalize(f.answer), s = 0;
      toks.forEach(function (t) { if (q.indexOf(t) !== -1) s += 4; if (a.indexOf(t) !== -1) s += 1; });
      if (s > bs) { bs = s; best = f; }
    });
    return best;
  }
  function aiFind(query) {
    var masked = aiMaskPii(String(query || "").trim()).slice(0, 120);
    var toks = aiQueryTokens(masked);
    var intents = aiIntentOf(masked);
    var scored = [];
    S.programs.forEach(function (p) {
      var s = aiScoreProgram(p, toks) + aiIntentBoost(p, intents);
      if (s > 0) scored.push({ p: p, s: s });
    });
    scored.sort(function (a, b) {
      return (b.s - a.s) || ((a.p.eventBased ? 1 : 0) - (b.p.eventBased ? 1 : 0)) || ((b.p.hot ? 1 : 0) - (a.p.hot ? 1 : 0)) || a.p.title.localeCompare(b.p.title, "ko");
    });
    // v2.3: 본문 한 곳과 우연히 겹친 약한 매칭은 버린다 + 정확 매칭이 없으면 상황별 TOP 3 추천(막다른 답 금지)
    var strong = scored.filter(function (x) { return x.s >= 3; });
    if (!strong.length) {
      var fb = aiFallbackPrograms(masked);
      return { query: masked, programs: fb, total: fb.length, faq: aiBestFaq(toks), intents: intents, recommendedFallback: true };
    }
    return { query: masked, programs: strong.slice(0, 3).map(function (x) { return x.p; }), total: strong.length, faq: aiBestFaq(toks), intents: intents, recommendedFallback: false };
  }
  function aiBrief(text, max) {
    var s = String(text || "").replace(/\s+/g, " ").trim();
    if (!s) return "";
    if (s.length <= max) return s;
    return s.slice(0, max - 1).replace(/[\s,·;:]+$/, "") + "…";
  }
  function aiApplyWhereOf(p) {
    var m = String(p.applyMethod || "").replace(/\s+/g, " ").trim();
    var first = m.split(/\s*(?:→|\n)\s*/)[0] || m;
    return aiBrief(first, 80);
  }
  function aiNoteOf(p, today) {
    if (!p) return "";
    if (p.deadline) {
      var d = parseISO(p.deadline);
      if (d) {
        var dd = daysBetween(today, d);
        if (dd < 0) return "공고된 마감일(" + (p.deadlineLabel || p.deadline) + ")이 지난 회차예요. 다음 회차·다음 해 공고를 확인하세요.";
        if (dd <= 7) return "마감까지 " + (dd === 0 ? "오늘" : "D-" + dd) + " 남았어요. 공식 공고에서 서류·접수처를 확인하세요.";
      }
    }
    if (!p.tentative && /회차|예산 소진|조기/.test(String(p.deadlineLabel || p.applyPeriod || ""))) {
      return "회차·예산에 따라 접수가 열리고 닫혀요 — 신청 전 공식 공고에서 지금 접수 중인지 꼭 확인하세요.";
    }
    return "";
  }
  function aiAnswerOf(query) {
    var res = aiFind(query);
    var top = res.programs[0];
    if (res.recommendedFallback && res.programs.length) {
      // v2.3: 딱 맞는 지원금이 없어도 따뜻하게 상황별 TOP 3 추천 + 추가 질문 버튼
      return { query: res.query, recommendedFallback: true, total: res.total,
        conclusion: "질문에 딱 맞는 지원금을 바로 찾긴 어려웠어요. 대신 상황이 비슷한 복지 TOP " + res.programs.length + "를 먼저 골라 드려요 — 아래 지원금을 눌러 조건을 확인해 보시고, 지역·나이·가구·소득을 한 가지만 더 알려 주시면 더 정확히 찾아 드릴게요. 공식 공고나 129·복지로에서도 확인할 수 있어요.",
        target: "", amount: "", applyWhere: "", applyPeriod: "", org: "", deadlineLabel: "", note: "",
        programs: res.programs, faq: res.faq, intents: res.intents,
        sourceNote: res.faq ? ("복아힘 FAQ · " + res.faq.question) : "앱 DB · 복지로 129" };
    }
    if (!top) {
      var fb = aiFallbackPrograms(res.query);
      return { query: res.query, recommendedFallback: true, total: fb.length,
        conclusion: "질문에 딱 맞는 지원금을 바로 찾긴 어려웠어요. 대신 상황이 비슷한 복지 TOP " + fb.length + "를 먼저 골라 드려요 — 아래 지원금을 눌러 조건을 확인해 보시고, 지역·나이·가구·소득을 한 가지만 더 알려 주시면 더 정확히 찾아 드릴게요. 공식 공고나 129·복지로에서도 확인할 수 있어요.",
        target: "", amount: "", applyWhere: "", applyPeriod: "", org: "", deadlineLabel: "", note: "",
        programs: fb, faq: res.faq, intents: [], sourceNote: res.faq ? ("복아힘 FAQ · " + res.faq.question) : "앱 DB · 복지로 129" };
    }
    var labels = res.intents.map(function (x) { return x.label; }).slice(0, 2);
    var lead = labels.length ? ("'" + labels.join("·") + "' 기준으로 관련 지원금 " + res.total + "건을 찾았어요.")
                             : ("질문과 관련된 지원금 " + res.total + "건을 찾았어요.");
    var conclusion = lead + " 대표로 「" + top.title + "」 — " + aiBrief(top.summary, 110);
    if (conclusion.length > 240) conclusion = conclusion.slice(0, 239) + "…";
    return {
      query: res.query, conclusion: conclusion, total: res.total,
      target: String(top.eligibility || "").slice(0, 240),
      amount: String(top.benefit || "").slice(0, 240),
      applyWhere: aiApplyWhereOf(top),
      applyPeriod: String(top.applyPeriod || "").slice(0, 170),
      org: top.org,
      deadlineLabel: top.deadlineLabel || (top.deadline || ""),
      note: aiNoteOf(top, todayD()),
      programs: res.programs, faq: res.faq, intents: res.intents,
      sourceNote: (top.org + " · " + top.sourceName).slice(0, 200)
    };
  }

  /* ═══════════════════════ 인앱 알림함 (v2.2) ═══════════════════════
   * iOS PWA는 백그라운드 푸시를 받지 못하므로 화면을 열 때마다
   * 211건 데이터·2027 일정·지갑 D-day로 알림을 자동 계산한다. 읽음·알림신청 상태만 localStorage.
   * v2.2: ① 민간·기업·사단법인 새 공고 최상단 강조 ② 마감 지난 2026 회차는 알림에서 빼고
   *       '2027 새 공고 대기'(직접 알림받기)로 이동 ③ 내 조건만(기본 ON) 필터. */
  var NOTIF_KEY = "aw_notif_read_v1";
  var NOTIF_GROUPS = [
    { key: "watchopen", label: "기다리던 2027 공고 오픈", icon: "🔔" },
    { key: "private", label: "민간·기업·사단법인 새 공고", icon: "🤝" },
    { key: "dday", label: "소멸·마감 임박 D-day", icon: "⏰" },
    { key: "public", label: "정부·지자체 새 공고", icon: "🏛️" },
    { key: "schedule", label: "다가오는 2027 접수 일정", icon: "📅" }
  ];
  function notifReadMap() {
    var m = readJSON(NOTIF_KEY, {});
    return (m && typeof m === "object" && !Array.isArray(m)) ? m : {};
  }
  function notifMarkRead(ids) {
    var list = Array.isArray(ids) ? ids : [ids];
    var m = notifReadMap(), now = Date.now();
    list.forEach(function (id) { if (id) m[id] = now; });
    var cutoff = now - 90 * 86400000;
    Object.keys(m).forEach(function (k) { if (typeof m[k] !== "number" || m[k] < cutoff) delete m[k]; });
    writeJSON(NOTIF_KEY, m);
  }
  function notifMD(d) { return (d.getMonth() + 1) + "월 " + d.getDate() + "일"; }
  /* 알림 전용 조건 맞춤 — 기존 MatchEngine + 생애주기(출산·영유아) 무관 항목 제외 */
  function notifMatch(p, prof) {
    if (!p) return false;
    if (!matchEvaluate(p, prof)) return false;
    var txt = (p.title || "") + " " + (p.keywords || []).join(" ") + " " + ((CAT[p.category] || {}).label || "");
    var birthish = /기저귀|조제분유|출산|임신|산후|영유아|아동수당|부모급여|첫만남|육아수당|아이맞이|신생아/.test(txt);
    if (birthish) {
      var hhOk = prof.household && prof.household !== "GENERAL" && (p.households || []).indexOf(prof.household) !== -1;
      if (!hhOk && prof.ageBand !== "INFANT") return false;
    }
    if (p.eventBased) {
      var hhOk2 = prof.household && prof.household !== "GENERAL" && (p.households || []).indexOf(prof.household) !== -1;
      if (!hhOk2) return false;
    }
    return true;
  }
  /* 바우처 D-day도 내 조건과 무관한 생애주기(출산·영유아 등)는 알림에서 뺀다 */
  function notifVoucherFits(t, prof) {
    var hh = prof.household, childHh = (hh === "SINGLE_PARENT" || hh === "WITH_CHILD" || hh === "MULTI_CHILD");
    var young = prof.ageBand === "INFANT" || prof.ageBand === "CHILD";
    if (t === "DIAPER" || t === "FORMULA" || t === "FIRST_MEETING") return young || childHh;
    if (t === "CHILD_MEAL" || t === "EDUCATION" || t === "HYGIENE" || t === "SPORTS" || t === "FOOD") return young || prof.ageBand === "YOUTH" || childHh;
    return true;
  }
  function notifMineOn() {
    var prof = activeProfile();
    return !!(S.notifMine && !profileEmpty(prof));
  }
  function notifBuild() {
    var out = [];
    if (!S.dataLoaded) return out;
    var today = todayD(), prof = activeProfile(), mineOn = notifMineOn();
    function ok(p) { return !mineOn || notifMatch(p, prof); }

    /* 0) 🔔 기다리던 2027 공고 오픈 — '2027 알림받기' 해 둔 항목이 실제로 열리면 최상단 강조 */
    var openedWatched = {};
    Object.keys(watchMap()).forEach(function (id) {
      var p = S.byId[id]; if (!p) return;
      var ph = progPhase(p, today);
      if (ph.key !== "active") return;
      if (!ok(p)) return;
      openedWatched[p.id] = 1;
      out.push({ id: "watchopen:" + p.id, group: "watchopen", kind: "program", programId: p.id, icon: "🔔",
        gold: p.orgType === "PRIVATE" ? "민간·핵심" : null, tag: "기다리던 2027 공고 오픈!", tagCls: "gold",
        title: p.title + (ph.dday != null ? " · " + (ph.dday === 0 ? "오늘 마감" : "D-" + ph.dday) : ""),
        body: aiBrief(p.benefit || p.summary, 68),
        meta: (ORG[p.orgType] || "") + " · " + ((CAT[p.category] || {}).label || "") + (p.deadlineLabel ? " · " + p.deadlineLabel : ""),
        target: { type: "program", programId: p.id } });
    });

    /* 1) 새 공고 — 민간·기업·사단법인(private) 먼저, 정부·지자체(public)는 후순위.
     *    마감 지난 2026 회차(예: 신한홍길동은행)는 여기서 빼고 2027 대기 목록으로 보낸다. */
    var orgRank = { PRIVATE: 0, LOCAL: 1, GOV: 2 };
    var newProgs = S.newIds.map(function (id) { return S.byId[id]; }).filter(Boolean)
      .filter(function (p) { return progPhase(p, today).key !== "ended" && !openedWatched[p.id]; });
    newProgs.sort(function (a, b) {
      return ((orgRank[a.orgType] == null ? 3 : orgRank[a.orgType]) - (orgRank[b.orgType] == null ? 3 : orgRank[b.orgType])) ||
        ((b.hot ? 1 : 0) - (a.hot ? 1 : 0)) || a.title.localeCompare(b.title, "ko");
    });
    newProgs.forEach(function (p) {
      if (!ok(p)) return;
      var ph = progPhase(p, today), priv = p.orgType === "PRIVATE";
      out.push({
        id: "new:" + p.id, group: priv ? "private" : "public", kind: "program", programId: p.id,
        icon: priv ? "🤝" : (p.orgType === "LOCAL" ? "🏙️" : "🏛️"),
        gold: priv ? "민간·핵심" : null, tag: phaseOpenLabel(ph), tagCls: "new",
        title: p.title,
        body: aiBrief(p.benefit || p.summary, 68),
        meta: (ORG[p.orgType] || "") + " · " + ((CAT[p.category] || {}).label || "") + (p.deadlineLabel ? " · " + p.deadlineLabel : ""),
        target: { type: "program", programId: p.id }
      });
    });

    /* 2) 소멸·마감 임박 D-day — 바우처 소멸(D-7 이내) + 출생 60일 + 지원금 마감(D-7 이내) */
    var rows = [];
    VTYPES.forEach(function (t) {
      var rv = wResolve(t);
      if (!rv.fixedExpiry) return;
      var dd = ddayOf(rv.expiryDate, today);
      if (dd < 0 || dd > 7) return;
      if (mineOn && !notifVoucherFits(t, prof)) return;
      var e = wEntry(t), enabled = !!e.enabled;
      rows.push({ dd: dd, group: "dday", id: "dday:voucher:" + t, kind: "wallet", voucherType: t, icon: rv.emoji,
        title: rv.title + (dd === 0 ? " 오늘 소멸" : " D-" + dd + " 소멸"),
        body: enabled ? (notifMD(rv.expiryDate) + "까지 · 남은 금액 " + won(Math.max(0, wRemaining(t))) + "을 모두 사용하세요")
                      : (notifMD(rv.expiryDate) + " 소멸 예정 · 지갑에서 켜면 남은 금액과 D-day를 관리할 수 있어요"),
        meta: (enabled ? "내 지갑 사용 중" : "바우처 소멸 안내") + " · " + notifMD(rv.expiryDate),
        target: { type: "wallet", voucherType: t } });
    });
    var babyBirth = wAnchorBirth("FIRST_MEETING");
    if (babyBirth) {
      var bw = babyWindowOf(babyBirth, today);
      if (bw && bw.within60 && bw.daysLeft <= 7 && (!mineOn || notifVoucherFits("FIRST_MEETING", prof))) {
        rows.push({ dd: bw.daysLeft, group: "dday", id: "dday:baby60", kind: "wallet", voucherType: "FIRST_MEETING", icon: "👶",
          title: "첫만남이용권 출생 60일 " + (bw.daysLeft === 0 ? "오늘 마감" : "D-" + bw.daysLeft + " 마감"),
          body: "출생 " + bw.elapsedDays + "일째 · " + bw.deadlineLabel + "까지 신청하면 24개월분 전액을 받아요",
          meta: "출생일 " + babyBirth + " 기준", target: { type: "wallet", voucherType: "FIRST_MEETING" } });
      }
    }
    S.programs.forEach(function (p) {
      if (!p.deadline) return;
      var d = parseISO(p.deadline); if (!d) return;
      var dd = daysBetween(today, d);
      if (dd < 0 || dd > 7) return;
      if (!ok(p)) return;
      rows.push({ dd: dd, group: "dday", id: "dday:prog:" + p.id, kind: "program", programId: p.id, icon: "⏳",
        title: (dd === 0 ? "오늘 마감" : "D-" + dd + " 마감") + " · " + p.title,
        body: aiBrief(p.deadlineLabel || (p.deadline + " 마감"), 34) + " · " + aiBrief(p.benefit, 46),
        meta: p.org, target: { type: "program", programId: p.id } });
    });
    rows.sort(function (a, b) { return a.dd - b.dd; });
    rows.forEach(function (r) { out.push(r); });

    /* 3) 다가오는 접수 일정 — 2027 일정(45일 안 시작·21일 안 종료) + 8~30일 뒤 마감 지원금 */
    var todayIso = isoOf(today), d21 = isoOf(addDays(today, 21)), d45 = isoOf(addDays(today, 45));
    SCHED.forEach(function (it, idx) {
      var sd = it.startDate || "", ed = it.endDate || "";
      var startSoon = sd && sd >= todayIso && sd <= d45;
      var endsSoon = ed && ed >= todayIso && ed <= d21;
      if (!startSoon && !endsSoon) return;
      out.push({ id: "sched:" + idx, group: "schedule", kind: "schedule", month: it.month, icon: "📅",
        title: it.title,
        body: (sd || "상시") + (ed ? " ~ " + ed : "") + " · " + aiBrief(it.note, 46),
        meta: it.org + " · " + (SCHED_STATUS[it.status] || it.status),
        target: { type: "schedule", month: it.month } });
    });
    S.programs.forEach(function (p) {
      if (!p.deadline) return;
      var d = parseISO(p.deadline); if (!d) return;
      var dd = daysBetween(today, d);
      if (dd <= 7 || dd > 30) return;
      if (!ok(p)) return;
      out.push({ id: "sched:prog:" + p.id, group: "schedule", kind: "program", programId: p.id, icon: "🗓️",
        title: "D-" + dd + " · " + p.title + " 마감",
        body: aiBrief(p.deadlineLabel || (p.deadline + " 마감"), 70),
        meta: p.org + " · " + ((CAT[p.category] || {}).label || ""),
        target: { type: "program", programId: p.id } });
    });
    return out;
  }
  function notifAll() {
    var read = notifReadMap();
    return notifBuild().map(function (it) { it.read = !!read[it.id]; return it; });
  }
  function notifUnreadCount() {
    return notifAll().filter(function (it) { return !it.read; }).length;
  }
  /* ⏳ 2027 새 공고 대기 목록 — 민간·기업·사단법인 최상단 정렬 · 상단 배지에는 카운트하지 않는다 */
  function notifWaitList() {
    var today = todayD(), prof = activeProfile(), mineOn = notifMineOn();
    var rank = { PRIVATE: 0, LOCAL: 1, GOV: 2 };
    var out = [];
    S.programs.forEach(function (p) {
      var ph = progPhase(p, today);
      if (ph.key !== "ended") return;
      if (mineOn && !notifMatch(p, prof)) return;
      out.push({ p: p, ph: ph, watched: isWatched(p.id) });
    });
    out.sort(function (a, b) {
      return ((rank[a.p.orgType] == null ? 3 : rank[a.p.orgType]) - (rank[b.p.orgType] == null ? 3 : rank[b.p.orgType])) ||
        ((b.watched ? 1 : 0) - (a.watched ? 1 : 0)) || a.p.title.localeCompare(b.p.title, "ko");
    });
    return out;
  }
  function notifNewSummary() {
    var today = todayD();
    var all = S.newIds.map(function (id) { return S.byId[id]; }).filter(Boolean);
    var ended = all.filter(function (p) { return progPhase(p, today).key === "ended"; });
    return { total: all.length, ended: ended.length, active: all.length - ended.length, endedIds: ended.map(function (p) { return p.id; }) };
  }

  /* ═══════════════════════ 사유서 · 신청서 자동 작성 ═══════════════════════ */
  var DRAFT_STYLES = { REASON: { label: "지원 사유서", guide: "지원 동기 → 현재 어려움 → 지원금 사용 계획 → 향후 계획 → 마무리 인사" }, SELF_INTRO: { label: "자기소개서", guide: "나와 가족 소개 → 성장 과정과 어려움 → 지원 동기 → 앞으로의 목표 → 마무리" }, EMERGENCY: { label: "긴급지원 사유서", guide: "위기 발생 경위 → 현재 생활 상황 → 필요한 도움 → 회복 계획 → 마무리" } };
  var DRAFT_LENGTHS = { SHORT: { label: "짧게 300자", guide: "300자 내외" }, NORMAL: { label: "보통 500자", guide: "500자 내외" }, LONG: { label: "길게 800자", guide: "800자 내외" } };
  function draftUsePlan(p) { return D.draftUsePlan[p.category] || "월세·공과금·식비 등 생활비"; }
  function buildDraft(req) {
    var p = req.program, name = String(req.name || "").trim() || "[이름]", situation = String(req.situation || "").trim() || "[현재 상황을 2~3줄로 적어 주세요]";
    var use = draftUsePlan(p), out = [];
    function L(s) { out.push(s == null ? "" : s); }
    if (req.style === "REASON") {
      L("「" + p.title + "」 지원 사유서"); L("");
      L("1. 지원 동기");
      L("안녕하세요. " + p.org + "에서 운영하는 「" + p.title + "」에 지원하고자 하는 " + name + "입니다. " + situation);
      L("");
      L("2. 현재 상황과 어려움");
      L("[현재 겪고 있는 어려움을 구체적으로 한두 문장 더 적어 주세요. 예: 소득이 줄어 이번 달 생활비와 월세를 맞추기 어렵습니다.]");
      L("가족의 생활을 지키는 일이 하루하루 버겁게 느껴지지만, 가족과 함께 안정된 생활을 이어가기 위해 포기하지 않으려 합니다.");
      if (req.length !== "SHORT") { L(""); L("3. 지원금 사용 계획"); L("이번 지원금이 지급된다면 " + use + "에 우선 사용하겠습니다. 지출 내역은 영수증으로 남겨 투명하게 사용하겠습니다."); }
      if (req.length === "LONG") { L(""); L("4. 향후 계획"); L("[일·교육·치료 등 앞으로의 계획을 적어 주세요.] 짧은 지원이지만 이를 발판 삼아 스스로 생활을 꾸려 갈 수 있도록 최선을 다하겠습니다. 지원금이 없을 경우 당장의 생활비를 감당하기 어려워 가족이 큰 어려움에 놓일 수 있습니다."); }
      L("");
      L(req.length === "SHORT" ? "3. 마무리" : (req.length === "LONG" ? "5. 마무리" : "4. 마무리"));
      L("이번 지원사업이 저와 가족에게 다시 일어설 수 있는 기회가 되리라 믿습니다. 기회를 주신다면 감사한 마음으로 사용하고 반드시 결과로 보답하겠습니다. 감사합니다.");
    } else if (req.style === "SELF_INTRO") {
      L("「" + p.title + "」 자기소개서"); L("");
      L("1. 나와 가족 소개");
      L("안녕하세요, " + name + "입니다. " + situation);
      L("[가족 구성과 지금의 생활을 한두 문장 더 적어 주세요.]");
      L("");
      L("2. 성장 과정과 어려움");
      L("지금까지 어려움 속에서도 주어진 일을 묵묵히 해내며 살아왔습니다. 그러나 최근에는 [겪고 있는 어려움을 적어 주세요]로 인해 생활을 이어 가는 것이 쉽지 않습니다.");
      L("");
      L("3. 지원 동기");
      L("「" + p.title + "」은(는) " + use + "에 도움을 주는 사업으로, 지금의 저에게 꼭 필요한 지원입니다.");
      if (req.length !== "SHORT") { L(""); L("4. 앞으로의 목표"); L("이 지원을 발판 삼아 [배우고 싶은 것·일하고 싶은 분야를 적어 주세요]를 위해 꾸준히 노력하고, 가족의 생활을 안정시키는 것이 제 목표입니다."); }
      L("");
      L("5. 마무리");
      L("주어진 기회를 소중히 여기며, 도움을 받은 만큼 주변에도 따뜻한 마음을 나누며 살겠습니다. 감사합니다.");
    } else {
      L("「" + p.title + "」 긴급지원 사유서"); L("");
      L("1. 위기 발생 경위");
      L(situation);
      L("");
      L("2. 현재 생활 상황");
      L("현재 [가족 구성, 소득, 지출 상황을 적어 주세요.] 당장의 생활비를 마련하기 어려워 이 사업에 긴급 지원을 요청드립니다.");
      L("");
      L("3. 필요한 도움");
      L("이번 「" + p.title + "」 지원으로 " + use + "부터 해결하고 싶습니다. 가장 시급한 것은 [가장 급한 지출 1~2가지를 적어 주세요]입니다.");
      if (req.length !== "SHORT") { L(""); L("4. 회복 계획"); L("지원을 받게 되면 당장의 위기를 넘기는 데 집중하고, 이어서 [일·교육·치료 등 회복 계획을 적어 주세요]를 통해 다시 자립할 수 있도록 노력하겠습니다."); }
      L("");
      L("5. 마무리");
      L("갑작스러운 어려움으로 도움을 청하게 되었습니다. 기회를 주신다면 반드시 감사한 마음으로 사용하겠습니다. 감사합니다.");
    }
    L("");
    L("※ 이 초안은 템플릿으로 작성되었습니다. [ ] 부분을 실제 사실로 채우고 공고문 문항에 맞게 다듬어 제출하세요.");
    return out.join("\n").trim();
  }
  function incomeLineOf(prof) {
    if (!prof.income || !INC[prof.income]) return "[미입력]";
    var inc = INC[prof.income];
    if (inc.percent <= 0) return inc.label;
    var amt = prof.householdSize ? MI.bandAmount(inc, prof.householdSize) : null;
    if (amt == null) return inc.label;
    var size = prof.householdSize ? (D.median2027.labels[String(prof.householdSize)] || (prof.householdSize + "인")) : "4인 이상 기준";
    return inc.label + " (2027 기준 중위 " + inc.percent + "% 이하 · 월 " + MI.formatWon(amt) + " 이하 · " + size + " 기준)";
  }
  function buildAutoDoc(program, prof, name, extra) {
    var p = program, nm = String(name || "").trim() || "[이름]";
    var fin = financeEvaluate(p, prof);
    var out = [];
    function L(s) { out.push(s == null ? "" : s); }
    L("「" + p.title + "」 신청서 · 사유서 (자동 작성 초안)");
    L("작성일: " + isoOf(todayD()) + " · 세상의 모든 복지 웹앱 v" + D.version);
    L("");
    L("■ 1. 신청 사업");
    L("- 사업명: " + p.title);
    L("- 운영기관: " + p.org + " (" + (ORG[p.orgType] || p.orgType) + ")");
    L("- 지원 내용: " + p.benefit);
    L("- 신청 기간: " + p.applyPeriod);
    L("- 신청 방법: " + p.applyMethod);
    L("- 공식 신청 페이지: " + (safeUrl(p.applyUrl) || safeUrl(p.officialUrl) || "-"));
    L("");
    L("■ 2. 신청인 조건 (내가 입력한 조건이 자동으로 들어갔어요)");
    L("- 성명: " + nm);
    L("- 거주지: " + (profileRegionLabel(prof) || "[지역 미입력]"));
    if (prof.sido) {
      var note = isPopDecline(prof.sido, prof.sigungu) ? " (인구감소·관심지역)" : "";
      L("- 지역 구분: " + coarseGroup(prof.sido, prof.sigungu) + note);
    }
    L("- 나이대: " + (prof.ageBand && AGE[prof.ageBand] ? AGE[prof.ageBand].label : "[미입력]"));
    L("- 가구원수: " + (prof.householdSize ? (D.median2027.labels[String(prof.householdSize)] || (prof.householdSize + "인")) : "[미입력]"));
    L("- 가구 상황: " + (prof.household && prof.household !== "GENERAL" && HH[prof.household] ? HH[prof.household].label : "해당 없음"));
    L("- 소득 구간: " + incomeLineOf(prof));
    L("- 금융재산: " + (prof.asset && ASSET[prof.asset] ? ASSET[prof.asset].label : "[미입력]"));
    L("- 부채: " + (prof.debt && DEBT[prof.debt] ? (DEBT[prof.debt].label + " (" + DEBT[prof.debt].desc + ")") : "[미입력]"));
    L("- 차량: " + (prof.car && CAR[prof.car] ? CAR[prof.car].label : "[미입력]"));
    if (prof.interests && prof.interests.length) L("- 관심 분야: " + prof.interests.map(function (c) { return CAT[c] ? CAT[c].label : c; }).join(", "));
    L("");
    L("■ 3. 자격 · 재산 정밀 점검 (참고 판정 — 최종 결정은 담당 기관)");
    L("- " + fin.headline);
    fin.details.forEach(function (d) { L("  · " + d); });
    L("  · 이 사업의 소득 기준: " + p.incomeNote);
    L("  · 자격 조건 요약: " + p.eligibility);
    L("");
    L("■ 4. 신청 사유");
    var sit = String(extra || "").trim();
    if (sit) L(sit);
    else {
      var who = [];
      if (prof.household && prof.household !== "GENERAL" && HH[prof.household]) who.push(HH[prof.household].label);
      if (prof.householdSize) who.push((D.median2027.labels[String(prof.householdSize)] || (prof.householdSize + "인")) + " 가구");
      if (prof.ageBand && AGE[prof.ageBand]) who.push(AGE[prof.ageBand].short);
      L("저는 " + (profileRegionLabel(prof) || "대한민국") + "에 거주하는 " + nm + "입니다. " + (who.length ? "현재 " + who.join(" · ") + " 상황이며, " : "") +
        "이번 「" + p.title + "」 지원이 생활비 부담을 덜고 안정적으로 생활을 이어 가는 데 꼭 필요합니다.");
    }
    L("");
    L("■ 5. 지원금 사용 계획");
    L("이번 지원금이 지급된다면 " + draftUsePlan(p) + "에 우선 사용하겠습니다. 지출 내역은 영수증과 통장 거래내역으로 남겨 투명하게 사용하겠습니다.");
    L("");
    L("■ 6. 제출 서류 체크리스트 (주민센터 방문 전 준비)");
    visitChecklist(p).forEach(function (d) { L("  ☐ " + d); });
    L("  · " + CHECKLIST_NOTE);
    L("");
    L("■ 7. 심사기간 · 지급일 안내");
    L("- 예상 심사기간: " + (p.reviewPeriod || "-"));
    L("- 지급 시기: " + (p.paymentTiming || "-"));
    if ((p.rejectionTips || []).length) {
      L(""); L("■ 8. 탈락 사유 · 보완 팁");
      p.rejectionTips.forEach(function (t) { L("  · " + t); });
    }
    L("");
    L("※ 이 문서는 입력한 조건으로 자동 작성한 초안입니다. [ ] 부분과 사실관계를 확인한 뒤 공식 신청서 양식에 맞게 제출하세요.");
    L("※ 이 문서는 내 기기(브라우저) 안에서만 만들어지며, 서버 저장·대리 발송은 없습니다.");
    return out.join("\n").trim();
  }
  function draftFileName(programTitle) {
    var safe = String(programTitle || "복지").replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 36);
    return "복지신청서_" + safe + "_" + isoOf(todayD()).replace(/-/g, "");
  }

  /* ═══════════════════════ 새 지원금 추적 (v1.1.0 이식) ═══════════════════════ */
  function syncNewPrograms() {
    var ids = S.programs.map(function (p) { return p.id; });
    var st = readJSON(K.newprog, null);
    var today = epochDay(todayD());
    if (!st || !Array.isArray(st.known)) {
      st = { known: ids.slice(), seen: {} };
      (D.v110Ids || []).forEach(function (id) { if (ids.indexOf(id) !== -1) st.seen[id] = today; });
      writeJSON(K.newprog, st);
    } else {
      var added = ids.filter(function (id) { return st.known.indexOf(id) === -1; });
      if (added.length) {
        st.known = st.known.concat(added);
        added.forEach(function (id) { st.seen[id] = today; });
        var cutoff = today - 28;
        Object.keys(st.seen).forEach(function (k) { if (st.seen[k] < cutoff) delete st.seen[k]; });
        writeJSON(K.newprog, st);
      }
    }
    var c = today - 6;
    S.newIds = ids.filter(function (id) { return st.seen[id] != null && st.seen[id] >= c; });
  }

  /* ═══════════════════════ 2027 새 공고 대기 · 알림받기 (v2.2) ═══════════════════════
   * 2026-12-25 211건 전수 점검 — 2026 회차가 이미 끝난 정기·시즌형 지원금 59건.
   * 값은 '예년 기준 예상 시기'일 뿐 공식 2027 날짜가 아니다(확정 전).
   * 데이터에 2027 공식 날짜(deadline 또는 기간 텍스트의 미래 날짜)가 들어오면 자동으로 해제된다. */
  var WAIT_2027 = {
    "youth-monthly-rent": "3~5월",
    "daejeon-youth-rent": "8~9월",
    "youth-tomorrow-savings": "5월",
    "earned-income-credit": "5~6월 (정기분)",
    "child-tax-credit": "5~6월",
    "samsung-dream": "3~4월",
    "kkumsujeo": "10~11월",
    "culture-nuri": "1~11월",
    "sports-voucher": "11월",
    "k-art-young-creator": "3월",
    "daejeon-newlywed-jeonse-interest": "2~12월",
    "saerobom-savings": "4월",
    "mom-is-hero": "5월",
    "shinhan-honggildong-scholarship": "9~11월",
    "honggildong-bank": "회차별 (예년 3·7·11월)",
    "beautiful-single-mom": "11월",
    "science-voucher": "4~6월",
    "daejeon-cert-fee": "공고 시 (예년 일정 미확인)",
    "seoul-youth-rent": "5월",
    "seoul-youth-allowance": "5월",
    "gyeonggi-interview-allowance": "공고 시 (예년 일정 미확인)",
    "incheon-youth-rent": "3~5월",
    "busan-didimdol-card": "3월",
    "daegu-youth-deposit-interest": "6~11월",
    "gwangju-cert-fee": "11월",
    "gwangju-jobup-lecture": "10월~충원 시",
    "ulsan-youth-housing-cost": "3월",
    "sejong-youth-deposit-interest": "3월~예산 소진 시",
    "gangwon-didimdol-savings": "3~4월·6~7월",
    "chungnam-youth-deposit-interest": "10월",
    "jeonbuk-youth-allowance": "3월",
    "jeonbuk-double-savings": "3월",
    "jeonnam-youth-housing-cost": "3월",
    "gyeongbuk-love-dream-allowance": "4월~예산 소진 시",
    "gyeongbuk-newlywed-rent": "1월~예산 소진 시",
    "jeju-moving-cost": "공고 시 (예년 일정 미확인)",
    "shinhan-crisis-family": "3~11월",
    "lotte-hope-scholarship": "5~6월",
    "worldvision-dream": "1~2월",
    "childfund-ireader": "10~11월",
    "hamkke-digital": "2~3월",
    "walktogether-housing": "2~4월",
    "ktng-sang": "8월",
    "blue-lighthouse": "2~3월·8~9월",
    "lifelong-voucher": "3월 이후 (시·도별 순차)",
    "sancheong-empty-house-youth": "2월",
    "miryang-empty-home-rent": "연초 (5월 마감)",
    "hope-savings-account": "2~3월·6~7월·9~11월 (지자체별)",
    "seoul-talent-univ-scholarship": "8월",
    "incheon-student-loan-interest": "7~8월",
    "daegu-student-loan-relief": "9월",
    "ulsan-student-loan-interest": "1월·7~8월",
    "sejong-ido-scholarship": "7~8월",
    "gangwon-student-loan-interest": "8월",
    "chungbuk-student-loan-interest": "2~3월·7~8월",
    "chungnam-student-loan-interest": "9월",
    "jeonnam-student-loan-interest": "1~2월·7~8월",
    "gyeongnam-student-loan-interest": "7~9월",
    "jeju-talent-scholarship": "6월",
  };
  function textDates(p) {
    var txt = [p.deadlineLabel || "", p.applyPeriod || ""].join(" ");
    var out = [], m, re = /(20\d{2})\s*(?:년|[.\-])\s*(\d{1,2})\s*(?:월|[.\-])\s*(\d{1,2})\s*(?:일)?/g;
    while ((m = re.exec(txt))) {
      var d = new Date(+m[1], +m[2] - 1, +m[3]);
      if (d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3]) out.push(d);
    }
    var re2 = /(20\d{2})\s*시즌\s*(\d{1,2})\s*[.월]\s*(\d{1,2})/g;
    while ((m = re2.exec(txt))) {
      var d2 = new Date(+m[1], +m[2] - 1, +m[3]);
      if (d2.getFullYear() === +m[1] && d2.getMonth() === +m[2] - 1 && d2.getDate() === +m[3]) out.push(d2);
    }
    return out;
  }
  function progOpenDate(p, today) {
    today = today || todayD();
    var src = null, dl = String(p.deadlineLabel || "");
    if (dl.indexOf("오픈") !== -1) {
      var mo = /(20\d{2})\s*[.\-]\s*(\d{1,2})\s*[.\-]\s*(\d{1,2})/.exec(dl);
      if (mo) src = mo[0];
    }
    if (!src) {
      /* 신청 기간 맨 앞(시작일)만 본다 — 마감일·사용기한을 오픈일로 착각하지 않도록 */
      var head = String(p.applyPeriod || "").split("·")[0].split("~")[0].slice(0, 26);
      var m = /(20\d{2})\s*[.\-]\s*(\d{1,2})\s*[.\-]\s*(\d{1,2})/.exec(head);
      if (!m) return null;
      src = m[0];
    }
    var d3 = /(20\d{2})\s*[.\-]\s*(\d{1,2})\s*[.\-]\s*(\d{1,2})/.exec(src);
    if (!d3) return null;
    var d = new Date(+d3[1], +d3[2] - 1, +d3[3]);
    if (isNaN(d.getTime())) return null;
    return daysBetween(today, d) > 0 ? d : null;
  }
  /* 오늘 날짜 기준 지원금 상태: ended(2026 회차 마감·2027 대기) / active(마감일 있음) / open(상시) */
  function progPhase(p, today) {
    if (!p) return { key: "open" };
    today = today || todayD();
    if (p.deadline) {
      var dl = parseISO(p.deadline);
      if (dl) {
        var dd = daysBetween(today, dl);
        if (dd < 0) return { key: "ended", endedOn: dl, waitMonth: WAIT_2027[p.id] || ((dl.getMonth() + 1) + "월") };
        return { key: "active", deadline: dl, dday: dd, openOn: progOpenDate(p, today) };
      }
    }
    if (WAIT_2027[p.id]) {
      var fut = textDates(p).filter(function (d) { return daysBetween(today, d) >= 0; });
      if (fut.length) {
        fut.sort(function (a, b) { return a - b; });
        var last = fut[fut.length - 1];
        return { key: "active", deadline: last, dday: daysBetween(today, last), openOn: progOpenDate(p, today) };
      }
      return { key: "ended", endedOn: null, waitMonth: WAIT_2027[p.id] };
    }
    var txt = [p.deadlineLabel || "", p.applyPeriod || ""].join(" ");
    if (/2027\s*년?\s*(공고|모집|시행)/.test(txt) && !/상시/.test(txt)) return { key: "ended", endedOn: null, waitMonth: "공고 시 (예년 일정 미확인)" };
    return { key: "open" };
  }
  function phaseOpenLabel(ph) {
    if (ph && ph.openOn) return "NEW · " + (ph.openOn.getMonth() + 1) + "월 " + ph.openOn.getDate() + "일 오픈";
    return "NEW · 오픈";
  }
  function waitMonthText(ph) { return (ph && ph.waitMonth) ? ph.waitMonth : "일정 미확인"; }
  function waitPeriodLabel(ph) { return "예년 기준: " + waitMonthText(ph) + " 전후 예상 — 확정 전"; }
  function progRefText(p) {
    var a = p.applyPeriod || "", b = p.deadlineLabel || "";
    var t = (a && a !== "상시") ? a : (b || a);
    return String(t || "").slice(0, 120);
  }

  /* 2027 공고 알림받기 — localStorage(aw_watch_2027_v1) 저장 */
  function watchMap() { var m = readJSON(K.watch2027, {}); return (m && typeof m === "object" && !Array.isArray(m)) ? m : {}; }
  function isWatched(id) { return !!watchMap()[id]; }
  function watchCount() { return Object.keys(watchMap()).length; }
  function toggleWatch(id) {
    var m = watchMap();
    if (m[id]) delete m[id]; else m[id] = Date.now();
    writeJSON(K.watch2027, m);
    return !!m[id];
  }

  /* ═══════════════════════ 상태 ═══════════════════════ */
  var S = {
    programs: [], byId: {}, dataDate: "", dataLoaded: false, dataError: false,
    tab: "home", sub: null,
    favs: {},
    profiles: defaultProfiles(),
    wallet: defaultWallet(),
    find: { query: "", filters: freshFindFilters(), shown: PAGE, results: [], onlyNew: false, onlyMatched: false },
    cal: { month: 1, day: 1 },
    match: { profileId: "me" },
    merchant: { query: "", scope: "mine", searched: false },
    refund: { tier: 4, longTerm: false, copay: 500 },
    checker: { selected: [], relatedOnly: true },
    draft: { programId: null, mode: "reason", style: "REASON", length: "NORMAL", name: "", situation: "", out: "", autoOut: "", autoExtra: "" },
    sched: { month: 1, onlyMine: true },
    faq: { cat: "", open: {} },
    ai: { query: "", answer: null },
    newIds: [], notifMine: true, privacySeen: false,
    scrollMemo: {}
  };

  function activeProfile() { return S.profiles.items[S.profiles.active] || S.profiles.items.me; }
  function loadState() {
    // 찜
    try { var arr = JSON.parse(localStorage.getItem(K.fav) || "[]"); if (Array.isArray(arr)) arr.forEach(function (id) { if (typeof id === "string") S.favs[id] = 1; }); } catch (e) {}
    // 내 수첩 — 기존 찜(aw_favs_v1)은 관심 단계로 이관(원본 키 보존), 양방향 동기화
    var nm = readJSON(K.notebook, null);
    if (!nm || typeof nm !== "object" || Array.isArray(nm)) nm = {};
    Object.keys(S.favs).forEach(function (id) { if (!nm[id]) nm[id] = { stage: "interest", addedAt: Date.now() }; });
    Object.keys(nm).forEach(function (id) { if (!S.favs[id] && nm[id]) { S.favs[id] = 1; } });
    writeJSON(K.notebook, nm);
    writeJSON(K.fav, Object.keys(S.favs));
    // 프로필
    var pj = readJSON(K.prof, null);
    if (pj && pj.items) {
      var base = defaultProfiles();
      ["me", "mom", "child"].forEach(function (k) { base.items[k] = normalizeProfile(pj.items[k], base.items[k]); });
      base.active = (pj.active === "mom" || pj.active === "child") ? pj.active : "me";
      S.profiles = base;
    }
    S.wallet = normalizeWallet(readJSON(K.wallet, null));
    var tj = readJSON(K.tools, null);
    if (tj) {
      if (Array.isArray(tj.selected)) S.checker.selected = tj.selected.filter(function (x) { return D.checkBenefits.indexOf(x) !== -1; });
      if (typeof tj.relatedOnly === "boolean") S.checker.relatedOnly = tj.relatedOnly;
    }
    var df = readJSON(K.draft, null);
    if (df) {
      ["programId", "mode", "style", "length", "name", "situation"].forEach(function (k) { if (typeof df[k] === "string" && df[k] != null) S.draft[k] = df[k]; });
    }
    S.privacySeen = readStr(K.seen, "") === "1";
    S.sched.onlyMine = readStr(K.sched, "1") === "1";
  }
  function saveProfiles() { writeJSON(K.prof, S.profiles); }
  function saveTools() { writeJSON(K.tools, { selected: S.checker.selected, relatedOnly: S.checker.relatedOnly }); }
  function saveDraftReq() { writeJSON(K.draft, { programId: S.draft.programId, mode: S.draft.mode, style: S.draft.style, length: S.draft.length, name: S.draft.name, situation: S.draft.situation }); }

  function loadData() {
    return fetch(DATA_URL, { cache: "no-store" }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }).catch(function (err) {
      // 네트워크 실패 → 서비스워커/브라우저 오프라인 캐시 폴백
      if (window.caches && caches.match) {
        var path = new URL(DATA_URL, location.href).pathname;
        return caches.match(path).then(function (hit) {
          if (hit) return hit.json();
          return caches.match(DATA_URL).then(function (h2) { if (h2) return h2.json(); throw err; });
        }).catch(function () { throw err; });
      }
      throw err;
    }).then(function (json) {
      var list = (json && json.programs) || [];
      if (!list.length) throw new Error("empty");
      S.programs = list; S.byId = {};
      list.forEach(function (p) { S.byId[p.id] = p; });
      S.dataDate = json.updatedAt || "";
      S.dataLoaded = true; S.dataError = false;
      syncNewPrograms();
      if (!S.draft.programId || !S.byId[S.draft.programId]) {
        var def = S.byId["national-scholarship"] ? "national-scholarship" : null;
        if (!def) { for (var i = 0; i < list.length; i++) if (list[i].hot && list[i].category === "EDU") { def = list[i].id; break; } }
        S.draft.programId = def || list[0].id;
      }
      computeFind();
      if (window.AW && window.AW.onData) window.AW.onData();
      return list;
    }).catch(function (err) {
      S.dataLoaded = false; S.dataError = true;
      if (window.AW && window.AW.onDataError) window.AW.onDataError(err);
      throw err;
    });
  }

  function computeFind() {
    var f = S.find.filters, q = S.find.query.trim(), prof = activeProfile();
    var res = [];
    S.programs.forEach(function (p) {
      if (S.find.onlyNew && S.newIds.indexOf(p.id) === -1) return;
      if (S.find.onlyMatched && !matchEvaluate(p, prof)) return;
      if (f.incident) { var inc = incidentOf(f.incident); if (inc && !incidentMatches(p, inc)) return; }
      var r = findEval(p, f, q);
      if (r) res.push(r);
    });
    var list;
    if (q) {
      list = res.map(function (r) { return r.p; }).sort(function (a, b) {
        return (searchScore(b, q) - searchScore(a, q)) || ((b.hot ? 1 : 0) - (a.hot ? 1 : 0)) ||
          (catIndex(a.category) - catIndex(b.category)) || a.title.localeCompare(b.title, "ko");
      });
    } else if (f.cat === "EDU" && !f.sido && !f.age && !f.household && !f.income && !f.org && !S.find.onlyNew && !S.find.onlyMatched) {
      list = eduSort(res.map(function (r) { return r.p; }));
    } else {
      res.sort(function (x, y) {
        return (y.score - x.score) || ((x.p.eventBased ? 1 : 0) - (y.p.eventBased ? 1 : 0)) ||
          ((y.p.hot ? 1 : 0) - (x.p.hot ? 1 : 0)) || (catIndex(x.p.category) - catIndex(y.p.category)) ||
          x.p.title.localeCompare(y.p.title, "ko");
      });
      list = res.map(function (r) { return r.p; });
    }
    S.find.results = list;
    S.find.shown = PAGE;
    return list;
  }

  /* ═══════════════════════ 내보내기 ═══════════════════════ */
  window.AW = {
    D: D, K: K, S: S, PAGE: PAGE, DATA_URL: DATA_URL,
    $: $, $all: $all, esc: esc, safeUrl: safeUrl, telUrl: telUrl, toast: toast,
    readJSON: readJSON, writeJSON: writeJSON, readStr: readStr, writeStr: writeStr,
    isoOf: isoOf, todayD: todayD, parseISO: parseISO, parseBirthDate: parseBirthDate, addDays: addDays, addYears: addYears,
    daysBetween: daysBetween, epochDay: epochDay, won: won, wonMan: wonMan, clamp: clamp, digitsOnly: digitsOnly,
    CATS: CATS, CAT: CAT, CAT_ORDER: CAT_ORDER, ORG: ORG, OVERLAP: OVERLAP, AGE: AGE, AGE_LIST: AGE_LIST, HH: HH, HH_LIST: HH_LIST,
    INC: INC, INC_LIST: INC_LIST, ASSET: ASSET, ASSET_LIST: ASSET_LIST, DEBT: DEBT, DEBT_LIST: DEBT_LIST, CAR: CAR, CAR_LIST: CAR_LIST,
    CONS: CONS, MI: MI, REG: REG,
    sigunguOf: sigunguOf, eupOf: eupOf, hasEup: hasEup, isPopDecline: isPopDecline, isStrictPopDecline: isStrictPopDecline,
    regionLabelOf: regionLabelOf, coarseGroup: coarseGroup, coarseGroups: coarseGroups,
    newProfile: newProfile, defaultProfiles: defaultProfiles, profileEmpty: profileEmpty, profileRegionLabel: profileRegionLabel,
    profileIsEupMyeon: profileIsEupMyeon, profileSummary: profileSummary, activeProfile: activeProfile,
    saveProfiles: saveProfiles, saveTools: saveTools, saveDraftReq: saveDraftReq, saveWallet: saveWallet, loadState: loadState,
    assetLimitMan: assetLimitMan, financeEvaluate: financeEvaluate, financeShortWarning: financeShortWarning,
    visitChecklist: visitChecklist, CHECKLIST_NOTE: CHECKLIST_NOTE,
    matchEvaluate: matchEvaluate, matchList: matchList, householdFits: householdFits, regionFits: regionFits,
    normalize: normalize, chosungOf: chosungOf, searchMatches: searchMatches, searchScore: searchScore, eduSort: eduSort,
    SIDO_OPTIONS: SIDO_OPTIONS, AGE_OPTIONS: AGE_OPTIONS, HOUSE_OPTIONS: HOUSE_OPTIONS, INCOME_OPTIONS: INCOME_OPTIONS, CAT_OPTIONS: CAT_OPTIONS,
    freshFindFilters: freshFindFilters, computeFind: computeFind, loadData: loadData,
    checkLevelOf: checkLevelOf, checkerEvaluateAll: checkerEvaluateAll, CHECK_LABEL: CHECK_LABEL, CHECK_ORDER: CHECK_ORDER,
    refundTierOf: refundTierOf, refundCapMan: refundCapMan, refundEstimate: refundEstimate,
    VTYPES: VTYPES, VT: VT, VSPEC: VSPEC, CMR: CMR, EXPIRY_FIXED: EXPIRY_FIXED,
    wEntry: wEntry, wSpent: wSpent, wRemaining: wRemaining, wEnabledTypes: wEnabledTypes, wTotals: wTotals, wUsagesOf: wUsagesOf,
    regionObj: regionObj, expiryDateOf: expiryDateOf, ddayOf: ddayOf, ddayLabel: ddayLabel, babyWindowOf: babyWindowOf,
    wResolve: wResolve, wExpirySorted: wExpirySorted, wAnchorBirth: wAnchorBirth, wApplyAllocations: wApplyAllocations,
    wAllocatedTo: wAllocatedTo, wRemainingFor: wRemainingFor, autoSharesFor: autoSharesFor, sharesFor: sharesFor,
    REL: REL, SCHOOL: SCHOOL, SEX: SEX, USECAT: USECAT, memberBirthIso: memberBirthIso, memberSummary: memberSummary, ageYears: ageYears, aliasOf: aliasOf,
    merchantRules: MRULES, MTAG: MTAG, findMerchantRule: findMerchantRule, merchantJudgeOne: merchantJudgeOne, merchantVerdict: merchantVerdict,
    VERDICT_LABEL: VERDICT_LABEL, MERCHANT_EXAMPLES: D.merchantExamples,
    SCHED: SCHED, SCHED_STATUS: SCHED_STATUS, scheduleByMonth: scheduleByMonth, scheduleForProfile: scheduleForProfile, scheduleMonthCounts: scheduleMonthCounts, MONTH_LABELS: D.monthLabels,
    FAQ_ITEMS: FAQ_ITEMS, FAQ_CATS: FAQ_CATS, FAQ_COMPARE: FAQ_COMPARE, FAQ_STEPS: FAQ_STEPS,
    aiFind: aiFind, aiAnswerOf: aiAnswerOf, aiBrief: aiBrief, AI_INTENTS: AI_INTENTS, SUGGESTED_QUESTIONS: D.suggestedQuestions, aiQueryTokens: aiQueryTokens, aiStripIntent: aiStripIntent, aiSegmentToken: aiSegmentToken, aiFallbackPrograms: aiFallbackPrograms,
    startPopupNotice: startPopupNotice, POPUP_DEFAULT: POPUP_DEFAULT, POPUP_KEY_SEEN: POPUP_KEY_SEEN, POPUP_KEY_SNOOZE: POPUP_KEY_SNOOZE, popupShouldShow: popupShouldShow,
    NOTIF_KEY: NOTIF_KEY, NOTIF_GROUPS: NOTIF_GROUPS, notifAll: notifAll, notifUnreadCount: notifUnreadCount, notifMarkRead: notifMarkRead,
    NOTIF_WAIT_KEY: "aw_watch_2027_v1", WAIT_2027: WAIT_2027, progPhase: progPhase, phaseOpenLabel: phaseOpenLabel,
    waitMonthText: waitMonthText, waitPeriodLabel: waitPeriodLabel, progRefText: progRefText,
    isWatched: isWatched, watchCount: watchCount, toggleWatch: toggleWatch, notifWaitList: notifWaitList,
    notifMatch: notifMatch, notifVoucherFits: notifVoucherFits, notifMineOn: notifMineOn, notifNewSummary: notifNewSummary,
    DRAFT_STYLES: DRAFT_STYLES, DRAFT_LENGTHS: DRAFT_LENGTHS, buildDraft: buildDraft, buildAutoDoc: buildAutoDoc, draftUsePlan: draftUsePlan, draftFileName: draftFileName,
    QUICK_SEARCH_TAGS: D.quickSearchTags, CHECK_BENEFITS: D.checkBenefits, CHANNELS: D.channels,
    INCIDENTS: INCIDENTS, incidentOf: incidentOf, incidentMatches: incidentMatches,
    NOTE_STAGES: NOTE_STAGES, noteStageIdx: noteStageIdx, noteMap: noteMap, noteStageOf: noteStageOf, noteHas: noteHas,
    noteAdd: noteAdd, noteSetStage: noteSetStage, noteRemove: noteRemove, noteCounts: noteCounts
  };
})();
