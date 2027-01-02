/* 세상의 모든 복지 — 아이폰 웹앱(PWA) v2.1 화면(UI)
 * Android 앱 홈·3초 찾기·지갑·체커·사용처·환급금·사유서·일정·FAQ 화면을 1:1 구조로 옮겼습니다.
 * v2.1: 헤더 🔔 알림함(미확인 배지·시트) · 의도 파악 복지 AI 답변 시트.
 * v2.2: 마감 지난 2026 회차(→2027 새 공고 대기·🔔 알림받기) · 민간·기업·사단법인 최상단 · 내 조건만 필터.
 * v2.3: 🍚 만원의 행복 배너 · 복지 AI 붙여쓰기 질문·상황별 TOP 3 추천 · 원격 3탭 새 소식 팝업(popup_notice.json).
 * v2.5 (2027-01-02): v1.6.0 최신 소식·안내 동기화 — 상단 업데이트 배너 · 복지 도구 4칸 초심플 · v1.6.0 팝업 탭 · iOS 홈 화면 추가 안내 보강.
 * v2.6 (2027-01-02): 하단 4탭(홈·찾기·달력·내 수첩) · 만원의 행복/잠든 돈 2열 반반 · 생긴 일로 찾기 6칸 · 달력·내 수첩(관심→수령완료) · 초록 톤 0(따뜻한 아이보리·오렌지·골드) · 기존 찜(aw_favs_v1) 보존.
 */
(function () {
  "use strict";
  var AW = window.AW, S = AW.S, D = AW.D, K = AW.K;
  var $ = AW.$, $all = AW.$all, esc = AW.esc, toast = AW.toast;
  var CAT = AW.CAT, ORG = AW.ORG, AGE = AW.AGE, HH = AW.HH, INC = AW.INC;

  var SUB_META = {
    match: ["3초 내 지원금 찾기", "해당하는 항목만 누르면 돼요"],
    merchant: ["이 가게 쓸 수 있나요?", "상호·업종을 적으면 바우처별로 1초 판정"],
    refund: ["숨은 환급금 체커", "본인부담상한제 초과환급금 · 2026년 진료분 기준"],
    checker: ["중복 수급 체커", "받고 있는 혜택만 고르면 돼요"],
    draft: ["AI 사유서 · 신청서 초안", "장학금·긴급지원 신청에 필요한 사유서를 10초면 · 무료"],
    schedule: ["2027 복지 접수 일정", "달력 대신 월별 칩으로 한눈에 · 내 조건에 맞는 것만"],
    faq: ["복아힘 FAQ · 탈락 대응", "소득인정액·사적이전소득·이의신청·환수 예방"],
    hidden: ["12대 숨은 내 돈 3분 찾기", "딱 3번이면 끝 · 수수료 0원 · 공식 조회만"],
    fav: ["웹앱 안내", "이 기기에만 저장돼요"]
  };
  var TAB_META = {
    find: ["지원금 찾기", "{N}건 검색 · 필터 · 맞춤 매칭"],
    calendar: ["달력", "2027 마감·시작 일정"],
    notebook: ["내 수첩", "관심 → 준비중 → 신청완료 → 수령완료"],
    wallet: ["내 복지 지갑", "바우처 잔액 · 사용 내역 · 소멸 D-day"],
    tools: ["체커 · 도구", "중복 · 환급금 · 사용처 · 사유서 · 일정 · FAQ"]
  };
  var noteFilter = "";

  var sheetKind = null, sheetArg = null;
  var S_schedAlerts = AW.readStr("aw_sched_alert_v1", "") === "1";
  S.uDraft = { type: "CHILD_MEAL", cat: "OTHER", memberId: "" };
  S.memberDraft = null;

  /* ═══════════════════════ 공통 조각 ═══════════════════════ */
  function pill(t, cls) { return '<span class="pill ' + (cls || "pill-honey") + '">' + esc(t) + "</span>"; }
  function badgeOrg(t) { return '<span class="badge ' + (t === "GOV" ? "badge-gov" : (t === "LOCAL" ? "badge-local" : "badge-private")) + '">' + esc(ORG[t] || t) + "</span>"; }
  function badgeCat(c) { return '<span class="badge badge-cat">' + esc(CAT[c] ? CAT[c].label : c) + "</span>"; }
  function phaseBadge(p) {
    if (!AW.progPhase) return "";
    var ph = AW.progPhase(p);
    if (ph.key === "ended") {
      var y = ph.endedOn ? ph.endedOn.getFullYear() : 2026;
      return '<span class="badge badge-ended">' + y + " 시즌 마감 · " + (y + 1) + " 새 공고 대기</span>";
    }
    if (S.newIds && S.newIds.indexOf(p.id) !== -1 && (ph.key === "active" || ph.key === "open")) {
      return '<span class="badge badge-newopen">' + esc(AW.phaseOpenLabel(ph)) + "</span>";
    }
    return "";
  }
  function badgeList(p) {
    var out = [badgeOrg(p.orgType), badgeCat(p.category)];
    if (p.hot) out.push('<span class="badge badge-hot">★ 대표</span>');
    if (p.tentative) out.push('<span class="badge badge-soon">업데이트 예정</span>');
    else if (p.eventBased) out.push('<span class="badge badge-event">상황 발생 시</span>');
    var pb = phaseBadge(p); if (pb) out.push(pb);
    return out.join("");
  }
  function regionShort(p) {
    if (p.sido) return p.sido + (p.sigungu ? " " + p.sigungu : "");
    var rs = p.regions || [];
    if (rs.length) {
      var hasDD = rs.indexOf("대전 대덕구") !== -1, hasOther = rs.indexOf("대전(대덕구 외)") !== -1;
      if (hasDD && hasOther) return "대전";
      if (hasDD) return "대전 대덕구";
      if (hasOther) return "대전(대덕구 외)";
      return rs[0] + (rs.length > 1 ? " 외 " + (rs.length - 1) + "개 지역" : "");
    }
    if (p.ruralOnly) return "농어촌(읍·면)";
    if (p.populationDecline) return "인구감소지역";
    return "전국";
  }
  function regionLabel(p) {
    if (p.sido) return p.sido + (p.sigungu ? " " + p.sigungu : "") + (p.ruralOnly ? " (읍·면)" : "") + (p.populationDecline ? " (인구감소지역)" : "");
    if (p.regions && p.regions.length) return p.regions.join(", ") + (p.ruralOnly ? " · 읍·면" : "") + (p.populationDecline ? " · 인구감소지역" : "");
    if (p.ruralOnly) return "농어촌(읍·면) 한정";
    if (p.populationDecline) return "인구감소지역 한정";
    return "전국 공통";
  }
  function favLabel(on) { return on ? "♥ 찜함" : "♡ 찜하기"; }
  function cardHTML(p, reasons) {
    var on = !!S.favs[p.id];
    var rs = (reasons || []).map(function (r) { return "<span>" + esc(r) + "</span>"; }).join("");
    var ph = AW.progPhase(p), ended = ph.key === "ended", wOn = ended && AW.isWatched(p.id);
    var watchBtn = ended ? '<button type="button" class="watch-btn' + (wOn ? " on" : "") + '" data-watch2027="' + esc(p.id) + '" aria-pressed="' + (wOn ? "true" : "false") + '">' + watchBtnLabel(wOn) + "</button>" : "";
    return '<article class="card" data-open="' + esc(p.id) + '">' +
      '<div class="badges">' + badgeList(p) + "</div>" +
      "<h3>" + esc(p.title) + "</h3>" +
      '<div class="meta">' + esc(p.org) + " · " + esc(regionShort(p)) + "</div>" +
      (ended ? '<div class="waitline">⏳ 2027 새 공고 대기 <span>' + esc(AW.waitPeriodLabel(ph)) + "</span></div>" +
                '<div class="waitref">원본 기간: ' + esc(AW.progRefText(p)) + "</div>" : "") +
      '<p class="sum">' + esc(p.summary) + "</p>" +
      (rs ? '<div class="reasons">' + rs + "</div>" : "") +
      '<div class="card-foot">' +
        watchBtn +
        '<button type="button" class="fav-btn' + (on ? " on" : "") + '" data-fav="' + esc(p.id) + '" aria-pressed="' + on + '">' + favLabel(on) + "</button>" +
        '<span class="more">자세히 보기 →</span>' +
      "</div></article>";
  }
  function profileOrEmpty(p) { return AW.profileEmpty(p); }
  function matchedCount() { var p = AW.activeProfile(); return profileOrEmpty(p) ? 0 : AW.matchList(p).length; }

  /* ═══════════════════════ 홈 화면 (v2.3 · v1.4.0 동기화 · 나비얌급 통일) ═══════════════════════ */
  function svgIcon(name) {
    var p = {
      search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
      heart: '<path d="M12 20.5S4 15.6 4 9.9A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 8 2.3c0 5.7-8 10.6-8 10.6Z"/>',
      edit: '<path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z"/><path d="m13.5 7.5 3 3"/>',
      check: '<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.3 2.3 2.3 4.7-4.9"/>',
      bell: '<path d="M6 17h12l-1.5-2.2V10a4.5 4.5 0 0 0-9 0v4.8Z"/><path d="M10 19.5a2 2 0 0 0 4 0"/>',
      cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/><path d="M3.5 4h2l2.2 11h10.6l1.8-7.5H6.6"/>'
    }[name] || "";
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + "</svg>";
  }
  function homeHTML() {
    var all = S.programs, prof = AW.activeProfile();
    var hasProfile = !AW.profileEmpty(prof);
    var count = S.dataLoaded ? (hasProfile ? matchedCount() : all.length) : 0;
    var gov = 0, loc = 0, pri = 0;
    all.forEach(function (p) { if (p.orgType === "GOV") gov++; else if (p.orgType === "LOCAL") loc++; else pri++; });
    var wt = AW.wTotals();
    var favN = Object.keys(S.favs).length;
    var newN = S.newIds.length;
    var mwD = AW.daysBetween(AW.todayD(), new Date(2027, 0, 1));
    var mwLabel = mwD > 0 ? "D-" + mwD : (mwD === 0 ? "오늘 오픈" : "나눔 진행 중");
    var h = "";
    h += '<div class="home v130">';
    /* ① 사진 배너 (한 줄) — 3초 내 지원금 찾기 */
    h += '<button type="button" class="hero1" data-act="push" data-arg="match" aria-label="3초 내 지원금 찾기">' +
      '<img src="img/hero_welfare.jpg" alt="따뜻한 아침 햇살 아래 골목을 걷는 가족의 뒷모습 일러스트" />' +
      '<div class="shade"></div>' +
      '<span class="htag">대한민국 유일 · 정부+민간+사단법인 통합</span>' +
      '<div class="hbot"><h1>몰라서 못 받는 돈 0원</h1><span class="hcta">3초 내 지원금 찾기 <i>→</i></span></div>' +
    "</button>";
    /* 🆕 v1.6.0 최신 업데이트 안내 (따뜻한 오렌지·골드 톤) */
    h += '<a class="v160-upd" href="../#next" aria-label="v1.6.0 최신 업데이트 안내 보기">' +
      '<span class="u-ic" aria-hidden="true">🆕</span>' +
      '<span class="u-tx"><b>v1.6.0 최신 업데이트!</b><small>보조금24 10,857건 매칭 · 4탭 · 달력 · 내 수첩</small></span>' +
      '<span class="u-go">안내 →</span></a>';
    /* ② 2×4 아이콘 퀵메뉴 — 숨은 돈 노랑/골드 강조 */
    h += '<div class="qgrid">' +
      '<button type="button" class="qtile" data-act="push" data-arg="match"><span class="qi" style="background:#FFF1E0;color:#E2701A">' + svgIcon("search") + '</span><span class="ql">내 지원금</span></button>' +
      '<button type="button" class="qtile q-gold" data-act="push" data-arg="hidden"><span class="qi">₩</span><span class="ql">숨은 돈</span></button>' +
      '<button type="button" class="qtile" data-act="open-manwon"><span class="qi" style="background:#FFE8E5;color:#FF6B4A">' + svgIcon("heart") + '</span><span class="ql">만원의 행복</span></button>' +
      '<button type="button" class="qtile" data-act="scroll-ai"><span class="qi" style="background:var(--peach-soft)"><img src="img/mascot_bok1.png" alt="" /></span><span class="ql">복지 AI</span></button>' +
      '<button type="button" class="qtile" data-act="push" data-arg="draft"><span class="qi" style="background:#EEF0F4;color:#5B6472">' + svgIcon("edit") + '</span><span class="ql">사유서 PDF</span></button>' +
      '<button type="button" class="qtile" data-act="push" data-arg="checker"><span class="qi" style="background:var(--green-pale);color:var(--green)">' + svgIcon("check") + '</span><span class="ql">자격 체커</span></button>' +
      '<button type="button" class="qtile" data-act="notif-sheet"><span class="qi" style="background:var(--rose-pale);color:var(--rose)">' + svgIcon("bell") + '</span><span class="ql">수시 공고</span></button>' +
      '<button type="button" class="qtile" data-act="tab" data-arg="wallet"><span class="qi" style="background:var(--amber-pale);color:var(--amber)">' + svgIcon("cart") + '</span><span class="ql">내 지갑</span></button>' +
    "</div>";
    /* ③ v2.6.1: 만원의 행복 / 잠든 돈 2열 반반 — 둘 다 실사 배경 · 배지 겹침 0 (진행 중 칩은 우상단) */
    var mwChip = mwD > 0 ? "D-" + mwD : (mwD === 0 ? "오늘 오픈" : "진행 중");
    h += '<div class="half2" aria-label="만원의 행복 · 잠든 돈">' +
      '<div class="half-card hc-manwon" role="button" tabindex="0" data-act="open-manwon">' +
        '<img class="hc-bg" src="img/manwon_story.jpg" alt="만원의 행복 — 따뜻한 밥 한 끼 상차림" />' +
        '<div class="hc-shade"></div>' +
        '<div class="hc-top"><span class="hc-badge"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5S4 15.6 4 9.9A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 8 2.3c0 5.7-8 10.6-8 10.6Z"/></svg>만원의 행복</span><span class="hc-dday">' + esc(mwChip) + '</span></div>' +
        '<div class="hc-body"><b class="hc-title">따뜻한 밥 한 끼</b><span class="hc-note">개인 사비 나눔 · 모금 0</span>' +
        '<a class="hc-btn hc-btn-white" href="../board.html?tab=suggest" data-act="story-suggest">사연 남기기 →</a></div>' +
      "</div>" +
      '<button type="button" class="half-card hc-hidden" data-act="push" data-arg="hidden">' +
        '<img class="hc-bg" src="img/hidden_money_real.jpg" alt="잠든 돈 — 노을 햇살 아래 나무 보물상자에서 지폐 뭉치를 찾은 여성" />' +
        '<div class="hc-shade"></div>' +
        '<div class="hc-top"><span class="hc-badge gold">12대 숨은 돈</span><span class="hc-won" aria-hidden="true">₩</span></div>' +
        '<div class="hc-body"><b class="hc-title">잠든 돈</b><span class="hc-note">숨은 내 돈 3분 조회</span><span class="hc-btn hc-btn-gold">조회 →</span></div>' +
      "</button>" +
    "</div>";
    /* ④ 복지 AI (복1) 질문 카드 */
    h += '<div class="panel ai-v130" id="aiCard">' +
      '<div class="ai-top"><div class="ai-tx">' +
        '<div class="ph">' + pill("복1", "pill-peach") + '<span class="ai-mini">무료 · 질문 저장 안 함</span></div>' +
        "<h3>어떤 지원금이 궁금하세요?</h3>" +
        '<p class="ai-sub">2027 공식 기준·수시 공고 반영</p>' +
      '</div><img class="ai-mascot" src="img/mascot_bok1.png" alt="복지 AI 복1 캐릭터 — 밥그릇을 든 따뜻한 복지 도우미" /></div>' +
      '<div class="ai-input"><input id="aiQ" type="text" enterkeyhint="search" autocomplete="off" placeholder="예: 한부모 월세 지원 받을 수 있나요?" value="' + esc(S.ai.query) + '" aria-label="복지 질문" />' +
      '<button type="button" data-act="ai-ask">물어보기</button></div>' +
      '<div class="chips">' + AW.SUGGESTED_QUESTIONS.map(function (q) { return '<button type="button" class="chip sm" data-act="ai-chip" data-arg="' + esc(q) + '">' + esc(q) + "</button>"; }).join("") + "</div>" +
      '<div class="note">무료 AI 키를 직접 넣은 경우에만 질문이 해당 AI로 전송되며, 주민번호·연락처·계좌는 가려서 보냅니다. 질문 내용은 저장하지 않아요.</div>' +
    "</div>";
    /* ⑤ 내 복지 현황 3타일 — 받을 수 있는 지원금 · 이번 주 새 지원금 · 내 수첩(찜) */
    h += '<div class="stat-row">' +
      '<button type="button" class="stat-main" data-act="open-count">' +
        '<div><div class="sm-lbl">받을 수 있는 지원금</div><div class="sm-big"><b>' + count + '</b><span>건</span></div></div>' +
        '<div><div class="sm-cap">' + (hasProfile ? esc(prof.label) + " 조건 맞춤" : "전체 · 조건 넣으면 내 것") + "</div>" +
        '<div class="sm-org">정부 ' + gov + " · 지자체 " + loc + " · 민간·사단법인 " + pri + "</div></div>" +
      "</button>" +
      '<div class="stat-side">' +
        '<button type="button" class="stat-mini' + (newN > 0 ? " peach" : "") + '" data-act="open-new"><span>이번 주 새 지원금</span><b>' + newN + "<small>건</small></b></button>" +
        '<button type="button" class="stat-mini' + (favN > 0 ? " honey" : "") + '" data-act="tab" data-arg="notebook"><span>내 수첩</span><b>' + favN + "<small>건</small></b></button>" +
      "</div></div>";
    /* ⑥ v2.6: 생긴 일로 찾기 6칸 — 클릭 시 해당 주제로 찾기 화면 연결 */
    h += '<div class="sect" style="margin-top:18px"><div class="t">생긴 일로 찾기</div><div class="r">6가지 상황</div></div>' +
      '<div class="inc6">' + AW.INCIDENTS.map(function (inc) {
        return '<button type="button" class="inctile" data-act="incident" data-arg="' + esc(inc.key) + '">' +
          '<span class="in-ic" style="background:' + esc(inc.tint) + '">' + inc.emoji + "</span><b>" + esc(inc.title) + "</b></button>";
      }).join("") + "</div>";
    /* ⑦ 복지 도구 4칸 초심플 */
    h += '<div class="sect"><div class="t">복지 도구</div></div>' +
      '<div class="tool-grid simple">' +
      '<button type="button" class="ttile" data-act="push" data-arg="schedule"><span class="tic emoji" style="background:var(--honey-pale)">📅</span><h4>2027 접수 일정</h4></button>' +
      '<button type="button" class="ttile" data-act="tab" data-arg="wallet"><span class="tic emoji" style="background:var(--honey-pale)">👛</span><h4>내 복지 지갑</h4>' + (wt.count > 0 ? '<p class="tbal">' + esc(AW.won(wt.remaining)) + '</p>' : '') + '</button>' +
      '<button type="button" class="ttile" data-act="push" data-arg="refund"><span class="tic emoji" style="background:var(--peach)">💰</span><h4>숨은 환급금</h4></button>' +
      '<button type="button" class="ttile" data-act="push" data-arg="faq"><span class="tic emoji" style="background:var(--rose-pale)">❓</span><h4>FAQ·탈락 대응</h4></button>' +
      "</div>";
    /* ⑧ 수시 공고 알림 (슬림) */
    var nUnread = AW.notifUnreadCount ? AW.notifUnreadCount() : 0;
    h += '<button type="button" class="alert-strip" data-act="notif-sheet">' +
      '<span class="aic" aria-hidden="true">🔔</span>' +
      '<span class="atx"><b>🔔 수시 공고 알림</b><small>새 공고가 뜨면 알림함 맨 위로 알려드려요</small></span>' +
      '<span class="ago">' + (nUnread > 0 ? "안 읽음 " + nUnread + " · " : "") + "알림함 보기 →</span></button>";
    /* ⑨ 빠른 검색 */
    h += '<div class="sect"><div class="t">빠른 검색</div><div class="r">눌러서 바로 찾기</div></div>' +
      '<div class="chips" style="margin-top:8px">' + AW.QUICK_SEARCH_TAGS.map(function (t) { return '<button type="button" class="chip" data-act="quick-tag" data-arg="' + esc(t) + '">#' + esc(t) + "</button>"; }).join("") + "</div>" +
      '<div class="note" style="margin-top:4px;font-size:10.5px;color:var(--muted);font-weight:600;line-height:1.5">띄어쓰기 무시 · 초성 검색 (예: ㅎㄱㄷ → 홍길동은행)</div>';
    /* ⑩ 개인정보 안심 안내 (첫 실행 1회) */
    if (!S.privacySeen) {
      h += '<div class="panel" style="margin-top:16px">' +
        '<div class="ph"><span style="width:30px;height:30px;border-radius:50%;background:#fff;display:grid;place-items:center">🔒</span><div style="flex:1"><b style="font-size:14px;color:var(--orange-dark)">처음 오셨나요? 개인정보 안심 안내</b><div style="font-size:11px;color:var(--sub);font-weight:600">회원가입도, 서버 저장도 없어요</div></div>' + pill("1회 안내", "pill-white") + "</div>" +
        '<p style="margin-top:8px;font-size:12px;line-height:1.65;color:var(--ink);font-weight:600">' + esc(AW.CONS.PRIVACY_NOTICE.replace(/휴대폰/g, "기기")) + "</p>" +
        '<p style="margin-top:6px;font-size:11px;line-height:1.55;color:var(--sub);font-weight:600">' + esc(AW.CONS.FINAL_DISCLAIMER) + "</p>" +
        '<button type="button" class="btn-outline" style="margin-top:10px" data-act="dismiss-privacy">확인했어요</button>' +
      "</div>";
    }
    /* ⑪ 분야별 5개 타일 */
    h += '<div class="catgrid">' + AW.CATS.map(function (c) {
      return '<button type="button" class="cattile" data-act="cat-tile" data-arg="' + esc(c.key) + '"><span class="ci" style="background:' + c.bg + ';color:' + c.fg + '">' + c.icon + "</span><span>" + esc(c.tile) + "</span></button>";
    }).join("") + "</div>";
    /* ⑫ 가족 조건 */
    h += '<div class="sect"><div class="t">가족 조건</div><div class="r">본인 · 부모님 · 자녀</div></div>' +
      '<div class="profrow">' + ["me", "mom", "child"].map(function (id) {
        var p = S.profiles.items[id], on = S.profiles.active === id;
        return '<button type="button" class="profc' + (on ? " on" : "") + '" data-act="switch-profile" data-arg="' + id + '">' +
          '<span class="pi">👤</span><b>' + esc(p.label) + "</b><small>" + (AW.profileEmpty(p) ? "미설정" : "설정됨") + "</small></button>";
      }).join("") + "</div>" +
      '<div class="prof-sum">' + esc(prof.label) + " 조건 : " + esc(AW.profileSummary(prof)) + "</div>";
    /* ⑬ 공식 채널 2×2 (오픈채팅 포함) */
    var CH = AW.CHANNELS || {};
    h += '<div class="sect"><div class="t">공식 채널에서 더 보기</div><div class="r">매주 새 복지 소식</div></div>' +
      '<div class="chans2">' +
      '<a class="chan2" href="' + esc(CH.youtube || "#") + '" target="_blank" rel="noopener noreferrer"><i style="background:#FF3B30">▶</i><span class="ct"><b>유튜브</b><small>매주 새 복지 소식</small></span></a>' +
      '<a class="chan2" href="' + esc(CH.naver || "#") + '" target="_blank" rel="noopener noreferrer"><i style="background:#03C75A">N</i><span class="ct"><b>네이버 블로그</b><small>복지 정보 글</small></span></a>' +
      '<a class="chan2" href="' + esc(CH.google || "#") + '" target="_blank" rel="noopener noreferrer"><i style="background:#FF8A2B">B</i><span class="ct"><b>생활혜택 노트</b><small>생활혜택 노트</small></span></a>' +
      '<a class="chan2" href="' + esc(CH.openchat || "https://open.kakao.com/o/gw6xoe3i") + '" target="_blank" rel="noopener noreferrer"><i style="background:#FEE500;color:#3C1E1E">T</i><span class="ct"><b>오픈채팅</b><small>만원의 행복</small></span></a>' +
      "</div>";
    /* ⑭ 푸터 — 확인일 · © 2026 세상의 모든 복지 팀 (실명 0건) */
    h += '<p class="foot-note">민간·공익 정보 큐레이션 앱 · 웹앱 v2.6.0 (v1.6.0 최신 소식 반영) · 확인일 ' + esc(AW.CONS.checkedDate || "2026-12-31") + "<br>" + esc(AW.CONS.FINAL_DISCLAIMER) + "<br>" + esc(AW.CONS.COPYRIGHT) + "</p>";
    h += '<div class="foot-links"><a href="../">공식 홈페이지</a><a href="../privacy.html">개인정보처리방침</a><a href="../terms.html">이용약관</a><button type="button" data-act="push" data-arg="fav">웹앱 안내</button></div>';
    h += "</div>";
    return h;
  }

  /* ═══════════════════════ 찾기(검색) 화면 ═══════════════════════ */
  function selectOpts(list, cur) {
    return list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(cur) ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("");
  }
  function findHTML() {
    var f = S.find.filters;
    var h = "";
    h += '<div style="padding:6px 16px 0"><div class="search in-card">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>' +
      '<input id="q" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="지원금 이름·키워드·초성 검색 (예: 청년, 월세)" aria-label="지원금 검색" value="' + esc(S.find.query) + '" />' +
      '<button type="button" class="q-clear" id="qClear" aria-label="검색어 지우기"' + (S.find.query ? "" : " hidden") + ">✕</button></div></div>";
    h += '<div class="chips" style="padding:10px 16px 0">' + AW.QUICK_SEARCH_TAGS.map(function (t) { return '<button type="button" class="chip sm" data-act="quick-tag" data-arg="' + esc(t) + '">#' + esc(t) + "</button>"; }).join("") + "</div>";
    h += '<div class="finder">' +
      '<div class="finder-head"><span class="finder-title">⏱ 3초 내 지원금 찾기</span><button type="button" class="reset" id="resetBtn" data-act="find-reset" hidden>초기화</button></div>' +
      '<div class="grid2">' +
        '<div class="field sel"><label for="fSido">시·도</label><select id="fSido">' + selectOpts(AW.SIDO_OPTIONS, f.sido) + "</select></div>" +
        '<div class="field sel"><label for="fAge">나이</label><select id="fAge">' + selectOpts(AW.AGE_OPTIONS, f.age) + "</select></div>" +
        '<div class="field sel"><label for="fHouse">가구·특성</label><select id="fHouse">' + selectOpts(AW.HOUSE_OPTIONS, f.household) + "</select></div>" +
        '<div class="field sel"><label for="fIncome">소득</label><select id="fIncome">' + selectOpts(AW.INCOME_OPTIONS, f.income) + "</select></div>" +
      "</div>" +
      '<div class="chips" id="catChips" style="margin-top:10px" role="tablist" aria-label="관심 분야">' + AW.CAT_OPTIONS.map(function (o) { return '<button type="button" class="chip' + ((f.cat || "") === o[0] ? " on" : "") + '" data-act="find-cat" data-arg="' + esc(o[0]) + '">' + esc(o[1]) + "</button>"; }).join("") + "</div>" +
      '<div class="chips wrap" style="margin-top:8px">' +
        '<button type="button" class="chip sm chip-check' + (S.find.onlyNew ? " on" : "") + '" id="tglNew" data-act="find-toggle-new">이번 주 새 지원금 ' + S.newIds.length + "</button>" +
        '<button type="button" class="chip sm chip-check' + (S.find.onlyMatched ? " on" : "") + '" id="tglMatched" data-act="find-toggle-matched">내 조건 맞춤 ' + (profileOrEmpty(AW.activeProfile()) ? 0 : matchedCount()) + "</button>" +
      "</div>" +
      '<div class="msub">조건을 고르면 바로 아래 목록이 바뀌어요 · 상세에서 ♥ 수첩 담기, 사유서 초안까지</div>' +
    "</div>";
    var incOn = S.find.filters.incident ? AW.incidentOf(S.find.filters.incident) : null;
    if (incOn) h += '<div class="inc-on"><span>생긴 일 · <b>' + esc(incOn.emoji + " " + incOn.title) + '</b> 지원금</span><button type="button" data-act="find-incident-clear">✕ 해제</button></div>';
    h += '<div class="result-bar"><div class="rc" id="resultCount">지원금을 불러오는 중…</div><div class="rs" id="resultSub"></div></div>' +
      '<div class="source-seg" id="orgSeg" role="tablist" aria-label="출처 필터">' +
        [["", "전체"], ["GOV", "정부"], ["LOCAL", "지자체"], ["PRIVATE", "민간·사단법인"]].map(function (o) {
          return '<button type="button" data-act="find-org" data-arg="' + o[0] + '" class="' + ((f.org || "") === o[0] ? "on" : "") + '">' + o[1] + "</button>";
        }).join("") +
      "</div>";
    h += '<div class="list" id="list"></div>' +
      '<div class="empty" id="empty" hidden><b>조건에 맞는 지원금이 없어요</b>필터를 하나씩 풀어 보거나 검색어를 짧게 바꿔 보세요.</div>' +
      '<button type="button" class="load-more" id="loadMore" data-act="find-more" hidden>더 보기</button>' +
      '<p class="foot-note">ℹ️ 정부·공공기관 공식 앱이 아닌 <b>참고용</b> 정보예요. 최종 자격·금액은 공식 기관 심사로 결정돼요.<br>' + esc(AW.CONS.COPYRIGHT) + "</p>";
    return h;
  }
  function refreshFind() {
    if (!$("#resultCount")) return;
    var list = S.dataLoaded ? AW.computeFind() : [];
    var q = S.find.query.trim(), f = S.find.filters;
    var active = !!(q || f.sido || f.age || f.household || f.income || f.cat || f.org || f.incident || S.find.onlyNew || S.find.onlyMatched);
    var incF = f.incident ? AW.incidentOf(f.incident) : null;
    var label = !S.dataLoaded ? "지원금을 불러오는 중…" :
      (incF ? incF.title + " 지원금 " : (S.find.onlyNew ? "이번 주 새 지원금 " : (S.find.onlyMatched ? "내 조건 맞춤 지원금 " : (active ? "조건에 맞는 지원금 " : "전체 지원금 "))));
    $("#resultCount").innerHTML = S.dataLoaded ? (label + "<b>" + list.length + "</b>건") : label;
    $("#resultSub").textContent = S.dataDate ? "기준일 " + S.dataDate : "";
    var rb = $("#resetBtn"); if (rb) rb.hidden = !active;
    var empty = $("#empty"); if (empty) {
      empty.hidden = !(S.dataLoaded && list.length === 0);
      if (S.dataError) empty.innerHTML = "<b>지원금 데이터를 불러오지 못했어요</b>네트워크를 확인하고 다시 시도해 주세요.<br><button type=\"button\" class=\"retry\" data-act=\"reload\">다시 불러오기</button>";
    }
    var shown = list.slice(0, S.find.shown);
    var listEl = $("#list"); if (listEl) listEl.innerHTML = shown.map(function (p) { return cardHTML(p); }).join("");
    var rest = list.length - shown.length;
    var btn = $("#loadMore"); if (btn) {
      btn.hidden = rest <= 0;
      if (rest > 0) btn.innerHTML = "더 보기 <span>+" + Math.min(rest, AW.PAGE) + "건</span>";
    }
    $all("#catChips .chip").forEach(function (c) { c.classList.toggle("on", c.getAttribute("data-arg") === (f.cat || "")); });
    $all("#orgSeg button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-arg") === (f.org || "")); });
    var tn = $("#tglNew"); if (tn) tn.classList.toggle("on", S.find.onlyNew);
    var tm = $("#tglMatched"); if (tm) tm.classList.toggle("on", S.find.onlyMatched);
    var qc = $("#qClear"); if (qc) qc.hidden = !S.find.query;
  }

  /* ═══════════════════════ 3초 내 지원금 찾기 (매칭 화면) ═══════════════════════ */
  function chipRow(attr, opts, isOn) {
    return opts.map(function (o) {
      return '<button type="button" class="chip' + (isOn(o[0]) ? " on" : "") + '" data-act="match-set" data-arg="' + esc(attr + ":" + o[0]) + '">' + esc(o[1]) + "</button>";
    }).join("");
  }
  function matchHTML() {
    var p = AW.activeProfile();
    var h = '<div class="match">';
    /* 프로필 탭 */
    h += '<div class="chips wrap" style="margin-top:2px">' + ["me", "mom", "child"].map(function (id) {
      var pr = S.profiles.items[id];
      return '<button type="button" class="chip' + (S.profiles.active === id ? " on" : "") + '" data-act="match-profile" data-arg="' + id + '">' + esc(pr.label) + (AW.profileEmpty(pr) ? "" : " ✓") + "</button>";
    }).join("") + "</div>";
    /* 지갑 크레딧 카드 */
    var wt = AW.wTotals();
    h += '<button type="button" class="mcard credit" data-act="tab" data-arg="wallet">' +
      '<div class="tx"><b>💳 내 복지 지갑 (바우처·급식카드)</b><small>' + (wt.count > 0 ? esc("남은 복지 자금 " + AW.won(wt.remaining) + " · 바우처 " + wt.count + "개 사용 중") : "남은 자금 합계 · 소멸 D-day · 사용처 검색") + "</small></div>" +
      pill("열기 →", "pill-solid") + "</button>";

    /* 나이 */
    h += '<div class="mlabel"><div class="t">나이</div><div class="r">하나만</div></div>' +
      '<div class="chips wrap" style="margin-top:8px">' + AW.AGE_LIST.map(function (a) {
        return '<button type="button" class="chip' + (p.ageBand === a[0] ? " on" : "") + '" data-act="match-set" data-arg="ageBand:' + a[0] + '">' + esc(a[1]) + "</button>";
      }).join("") + "</div>";
    /* 지역 */
    h += '<div class="mlabel"><div class="t">지역</div><div class="r">전국 지원금은 항상 포함</div></div>' +
      '<div class="msub" style="margin-top:6px">① 시·도</div>' +
      '<div class="chips wrap" style="margin-top:6px">' +
        '<button type="button" class="chip' + (!p.sido ? " on" : "") + '" data-act="match-set" data-arg="sido:">전국</button>' +
        AW.REG.sido.map(function (s) { return '<button type="button" class="chip' + (p.sido === s ? " on" : "") + '" data-act="match-set" data-arg="sido:' + esc(s) + '">' + esc(s) + "</button>"; }).join("") +
      "</div>";
    if (p.sido) {
      var sgs = AW.sigunguOf(p.sido);
      h += '<div class="msub" style="margin-top:10px">② 시·군·구 · ' + esc(p.sido) + "</div>" +
        '<div class="chips wrap" style="margin-top:6px">' +
          '<button type="button" class="chip' + (!p.sigungu ? " on" : "") + '" data-act="match-set" data-arg="sigungu:">전체</button>' +
          sgs.map(function (s) { return '<button type="button" class="chip' + (p.sigungu === s ? " on" : "") + '" data-act="match-set" data-arg="sigungu:' + esc(s) + '">' + esc(s) + "</button>"; }).join("") +
        "</div>";
      if (p.sigungu && AW.hasEup(p.sido, p.sigungu)) {
        var eups = AW.eupOf(p.sido, p.sigungu);
        h += '<div class="msub" style="margin-top:10px">③ 읍·면·동 · ' + esc(p.sigungu) + "</div>" +
          '<div class="chips wrap" style="margin-top:6px">' +
            '<button type="button" class="chip' + (!p.eupmyeondong ? " on" : "") + '" data-act="match-set" data-arg="eup:">시·군·구 전체</button>' +
            eups.map(function (e) { return '<button type="button" class="chip' + (p.eupmyeondong === e ? " on" : "") + '" data-act="match-set" data-arg="eup:' + esc(e) + '">' + esc(e) + "</button>"; }).join("") +
          "</div>";
      }
      if (p.sigungu && AW.isPopDecline(p.sido, p.sigungu)) {
        h += '<div class="mnote">지역 특성: ' + esc(p.sigungu) + "은 인구감소·관심지역(행안부 고시)이에요. 인구감소지역 전용 지원금도 함께 찾아드려요.</div>";
      }
    }
    /* 가구 상황 */
    h += '<div class="mlabel"><div class="t">가구 상황</div><div class="r">하나만</div></div>' +
      '<div class="chips wrap" style="margin-top:8px">' + AW.HH_LIST.map(function (x) {
        return '<button type="button" class="chip' + (p.household === x[0] ? " on" : "") + '" data-act="match-set" data-arg="household:' + x[0] + '">' + esc(x[1]) + "</button>";
      }).join("") + "</div>";
    /* 가구원수 */
    h += '<div class="mlabel"><div class="t">가구원수</div><div class="r">2027 중위소득 금액에 반영</div></div>' +
      '<div class="chips wrap" style="margin-top:8px">' + [1, 2, 3, 4].map(function (n) {
        return '<button type="button" class="chip' + (p.householdSize === n ? " on" : "") + '" data-act="match-set" data-arg="householdSize:' + n + '">' + esc(D.median2027.labels[String(n)]) + "</button>";
      }).join("") + "</div>" +
      '<div class="msub">2027 기준 중위소득: 1인 2,736,042 / 2인 4,480,645 / 3인 5,718,091 / 4인 6,929,885원 (보건복지부 고시 제2026-157호 · 2027-01-01 시행)</div>';
    /* 소득·수급 */
    h += '<div class="mlabel"><div class="t">소득 · 수급</div><div class="r">' + (p.householdSize ? p.householdSize + "인 기준 금액" : "4인 이상 기준 금액") + "</div></div>" +
      '<div class="chips wrap" style="margin-top:8px">' + AW.INC_LIST.map(function (b) {
        var band = INC[b[0]];
        return '<button type="button" class="chip' + (p.income === b[0] ? " on" : "") + '" data-act="match-set" data-arg="income:' + b[0] + '">' + esc(AW.MI.chipLabel(band, p.householdSize || 4)) + "</button>";
      }).join("") + "</div>" +
      '<div class="msub">2027년 1월 1일부터 적용 · 보건복지부 고시 제2026-157호(2026-07-29) · 2027-01-01 시행 — 실제 선정은 소득인정액(재산·부채·차량 반영)으로 결정돼요.</div>';
    /* 금융재산 */
    h += '<div class="mlabel"><div class="t">금융재산</div><div class="r">예금·적금·주식·보험 등</div></div>' +
      '<div class="chips wrap" style="margin-top:8px">' + AW.ASSET_LIST.map(function (a) {
        return '<button type="button" class="chip' + (p.asset === a[0] ? " on" : "") + '" data-act="match-set" data-arg="asset:' + a[0] + '">' + esc(a[1]) + "</button>";
      }).join("") + "</div>";
    /* 부채 */
    h += '<div class="mlabel"><div class="t">부채 (대출·차입)</div><div class="r">하나만</div></div>' +
      '<div class="chips wrap" style="margin-top:8px">' + AW.DEBT_LIST.map(function (x) {
        return '<button type="button" class="chip' + (p.debt === x[0] ? " on" : "") + '" data-act="match-set" data-arg="debt:' + x[0] + '">' + esc(x[1]) + "</button>";
      }).join("") + "</div>" +
      '<div class="msub">생계·학자금 부채(금융기관 대출)는 금융재산에서 차감될 수 있어요. 전세·주택대출·임대보증금은 원칙적으로 차감 제외예요.</div>';
    /* 차량 */
    h += '<div class="mlabel"><div class="t">차량</div><div class="r">하나만</div></div>' +
      '<div class="chips wrap" style="margin-top:8px">' + AW.CAR_LIST.map(function (c) {
        return '<button type="button" class="chip' + (p.car === c[0] ? " on" : "") + '" data-act="match-set" data-arg="car:' + c[0] + '">' + esc(c[1]) + "</button>";
      }).join("") + "</div>";
    /* 관심 분야 */
    h += '<div class="mlabel"><div class="t">관심 분야</div><div class="r">여러 개</div></div>' +
      '<div class="chips wrap" style="margin-top:8px">' + AW.CATS.map(function (c) {
        return '<button type="button" class="chip' + (p.interests.indexOf(c.key) !== -1 ? " on" : "") + '" data-act="match-set" data-arg="interests:' + c.key + '">' + esc(c.label) + "</button>";
      }).join("") + "</div>";

    /* 결과 카드 */
    var res = profileOrEmpty(p) ? [] : AW.matchList(p);
    var cnt = res.length;
    var picked = 0;
    ["ageBand", "sido", "household", "householdSize", "income", "asset", "debt", "car"].forEach(function (k) { if (p[k]) picked++; });
    if (p.interests.length) picked++;
    h += '<div class="match-result"><div class="mh"><div><div class="lbl">받을 수 있는 지원금</div>' +
      '<div class="big"><b>' + cnt + '</b><span>건</span></div></div><div>' + pill(p.label + " 조건", "pill-white") + "</div></div>" +
      '<div class="st">' + esc(p.label) + " · 선택한 조건 " + picked + "개<br>" + esc(AW.profileSummary(p)) + "</div>" +
      '<button type="button" class="go" data-act="match-open-results">결과 보기 →</button>' +
      '<div class="mbtns"><button type="button" class="btn-soft" data-act="match-open-results">목록 보기</button><button type="button" class="btn-soft" data-act="match-clear">초기화</button></div>' +
    "</div>";
    h += '<p class="disc">입력한 조건은 이 기기(localStorage)에만 저장돼요 · 서버 전송 없음 · 참고용 안내이며 최종 자격은 공식 기관 심사로 결정돼요.</p>';
    h += "</div>";
    return h;
  }

  /* ═══════════════════════ 지갑 화면 ═══════════════════════ */
  function usageHTML(type) {
    var list = AW.wUsagesOf(type);
    return list.map(function (u) {
      var cat = AW.USECAT[u.category] || AW.USECAT.OTHER;
      var mem = u.memberId ? AW.aliasOf(S.wallet.members.filter(function (m) { return m.id === u.memberId; })[0] || { alias: "" }) + " · " : "";
      return '<div class="urow"><span class="ud">' + esc(u.date.slice(5)) + "</span>" +
        '<span class="um">' + cat[1] + " " + esc(mem + (u.memo || cat[0])) + "</span>" +
        '<span class="ua">-' + esc(AW.won(u.amount)) + "</span>" +
        '<button type="button" class="ux" data-act="w-del-usage" data-arg="' + esc(type + "|" + u.id) + '" aria-label="사용 내역 삭제">✕</button></div>';
    }).join("");
  }
  function voucherCardHTML(type) {
    var e = AW.wEntry(type), rv = AW.wResolve(type), on = e.enabled;
    var h = '<div class="vcard' + (on ? "" : " off") + '" id="v-' + type + '">';
    h += '<div class="vh"><div class="em">' + rv.emoji + '</div><div class="vtitle"><b>' + esc(rv.title) + "</b><small>" + esc(rv.subtitle) + "</small></div>" +
      '<button type="button" class="switch' + (on ? " on" : "") + '" data-act="w-toggle" data-arg="' + type + '" role="switch" aria-checked="' + on + '" aria-label="' + esc(rv.title) + ' 켜기/끄기"></button></div>';
    if (!on) {
      h += '<div class="vbody" style="border-top:0;padding-top:6px"><div class="note">' + esc(rv.amountNote) + "</div></div>";
    } else {
      var rem = e.allocated - AW.wSpent(type);
      var dd = rv.fixedExpiry ? AW.ddayOf(rv.expiryDate, AW.todayD()) : null;
      var ddPill = rv.fixedExpiry
        ? '<span class="pill ' + (dd <= 7 ? "pill-danger" : "pill-warn") + '">' + esc(AW.ddayLabel(dd)) + "</span>"
        : '<span class="pill pill-gray">기간 확인</span>';
      h += '<div class="vbody">';
      h += '<div class="remrow"><div><div class="remlbl">남은 금액</div><div class="rem">' + esc(AW.won(rem)) + '</div></div><div style="text-align:right">' + ddPill +
        (rv.fixedExpiry ? '<div class="note" style="margin-top:2px">' + esc(AW.isoOf(rv.expiryDate)) + " 소멸</div>" : "") + "</div></div>";
      h += '<div class="note">' + esc(rv.amountNote) + "</div>";
      if (e.allocations && e.allocations.length) {
        h += '<div class="alloc">' + e.allocations.map(function (a) {
          var m = S.wallet.members.filter(function (x) { return x.id === a.memberId; })[0];
          return '<div class="arow"><span>' + esc(AW.aliasOf(m || { alias: "" })) + " 배정 " + esc(AW.won(a.amount)) + " · 남은 " + esc(AW.won(AW.wRemainingFor(type, a.memberId))) + "</span></div>";
        }).join("") + "</div>";
      }
      h += '<div class="amtrow"><input type="number" inputmode="numeric" data-w-alloc="' + type + '" value="' + (e.allocated || 0) + '" aria-label="배정 금액" /><button type="button" data-act="w-save-alloc" data-arg="' + type + '">금액 저장</button></div>';
      h += '<div class="chips">' + rv.amountChips.map(function (c) {
        return '<button type="button" class="chip sm" data-act="w-chip-amt" data-arg="' + esc(type + "|" + c.amount) + '">' + esc(c.label) + "</button>";
      }).join("") + "</div>";
      var balUrl = AW.safeUrl(rv.balanceUrl);
      var ph = (rv.phones && rv.phones.length) ? rv.phones[0] : null;
      h += '<div class="acts">' +
        (balUrl ? '<a class="a1" href="' + esc(balUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(rv.balanceLabel) + " ↗</a>" : '<span class="a2" style="flex:1;font-size:11px">' + esc(rv.balanceLabel) + "</span>") +
        (ph ? '<a class="a2" href="' + esc(AW.telUrl(ph.display)) + '">' + esc(ph.label + " " + ph.display) + "</a>" : "") +
      "</div>";
      var us = usageHTML(type);
      h += '<div class="usages"><div class="uhead"><span>사용 내역 ' + AW.wUsagesOf(type).length + '건</span><button type="button" data-act="w-add-usage" data-arg="' + type + '">＋ 사용 내역 추가</button></div>' + us + "</div>";
      var shares = AW.autoSharesFor(type);
      if (shares.length) {
        var total = shares.reduce(function (s, a) { return s + a.amount; }, 0);
        h += '<button type="button" class="inline-add" data-act="w-auto" data-arg="' + type + '">가족 명부로 자동 계산 · ' + shares.length + "명 · 총 " + esc(AW.won(total)) + " → 적용</button>";
      }
      h += '<details><summary>사용 방법 · 주의사항 · 가맹점</summary><ul>' +
        rv.howTo.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") +
        rv.cautions.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") +
        ((rv.phones || []).length > 1 ? rv.phones.slice(1).map(function (p) { return "<li>" + esc(p.label) + " " + esc(p.display) + "</li>"; }).join("") : "") +
        "</ul>" +
        (AW.safeUrl(rv.merchantUrl) ? '<div style="margin-top:8px"><a class="pill pill-honey" href="' + esc(AW.safeUrl(rv.merchantUrl)) + '" target="_blank" rel="noopener noreferrer">' + esc(rv.merchantLabel) + " ↗</a></div>" : "") +
        "</details>";
      h += "</div>";
    }
    h += "</div>";
    return h;
  }
  function membersHTML() {
    var ms = S.wallet.members;
    var h = '<div class="wcard"><div class="wrow"><div class="tx"><h4>👪 가족 명부</h4><small class="sub">자녀·영아별 바우처 금액(교육급여·문화누리·생리용품·스포츠강좌·기저귀·조제분유·첫만남이용권)을 자동으로 합산해요 · 이 기기에만 저장</small></div></div>';
    if (!ms.length) h += '<div class="note" style="margin-top:8px;font-size:11.5px;color:var(--muted);font-weight:600">아직 등록한 가구원이 없어요. 추가하면 바우처 카드에 ‘가족 명부로 자동 계산’ 버튼이 생겨요.</div>';
    h += ms.map(function (m) {
      return '<div class="member-row"><div class="mi">' + esc((AW.aliasOf(m) || "가").charAt(0)) + '</div><div class="mt"><b>' + esc(AW.aliasOf(m)) + "</b><small>" + esc(AW.memberSummary(m)) + "</small></div>" +
        '<button type="button" class="mx" data-act="mem-edit" data-arg="' + esc(m.id) + '" aria-label="가구원 수정">✎</button></div>';
    }).join("");
    h += '<button type="button" class="inline-add" data-act="mem-add">＋ 가구원 추가</button></div>';
    return h;
  }
  function walletHTML() {
    var wt = AW.wTotals();
    var reg = AW.regionObj(S.wallet.region);
    var bw = AW.babyWindowOf(S.wallet.babyBirth);
    var h = '<div class="wallet">';
    h += '<div class="wallet-hero"><div class="lbl">내 전체 남은 자금</div>' +
      '<div class="big">' + esc(AW.won(wt.remaining)) + "</div>" +
      '<div class="cap">사용 중인 바우처 ' + wt.count + "개 · 배정 " + esc(AW.won(wt.allocated)) + " · 사용 " + esc(AW.won(wt.spent)) + "</div>" +
      '<div class="st">' + (wt.count > 0 ? pill("곧 소멸 " + AW.ddayLabel(AW.wExpirySorted()[0] ? AW.wExpirySorted()[0].dday : 0), "pill-white") : pill("바우처를 ON으로 켜 보세요", "pill-white")) + pill("아동급식 " + reg.sido, "pill-white") + "</div></div>";

    /* 출생 60일 D-day */
    h += '<div class="wcard"><div class="wrow"><div class="tx"><h4>🍼 출생 60일 D-day 카운터</h4><small class="sub">아기 생년월일을 넣으면 기저귀·조제분유 신청 마감(출생 60일)을 알려드려요</small></div></div>' +
      '<div class="field" style="margin-top:8px"><input type="date" id="babyBirth" value="' + esc(S.wallet.babyBirth) + '" aria-label="아기 생년월일" /></div>';
    if (bw) {
      h += '<div class="info-note" style="margin-top:8px"><b>' + esc(bw.headline) + "</b><br>신청 마감 " + esc(bw.deadlineLabel) + " (출생일 포함 60일째) · " +
        (bw.within60 ? "D-" + bw.daysLeft + " 남음" : (bw.over2Years ? "기간 지남" : "D+" + (bw.daysLeft === 0 ? "day" : Math.max(0, bw.elapsedDays - 59)) + " 지남")) + "</div>";
    } else {
      h += '<div class="note" style="margin-top:6px;font-size:11px;color:var(--muted);font-weight:600">생년월일을 넣으면 60일째 되는 날(마감일)과 남은 일수를 계산해 드려요.</div>';
    }
    h += "</div>";

    /* 이 가게 쓸 수 있나요? */
    h += '<div class="wcard"><div class="wrow"><div class="tx"><h4>🔎 이 가게 쓸 수 있나요?</h4><small class="sub">상호·업종을 적으면 바우처별로 1초 판정</small></div>' + pill("검색 →", "pill-solid") + "</div>" +
      '<div class="chips" style="margin-top:8px">' + ["GS25", "CU", "교보문고", "올리브영", "다이소", "김밥천국", "파리바게뜨", "스타벅스"].map(function (q) {
        return '<button type="button" class="chip sm" data-act="merchant-from-wallet" data-arg="' + esc(q) + '">' + esc(q) + "</button>";
      }).join("") + "</div></div>";

    /* 아동급식카드 지역 */
    h += '<div class="wcard"><h4>🍱 아동급식카드 지역</h4><div class="sub">지역을 고르면 그 지역 카드 이름·잔액조회·가맹점 조회가 바뀌어요 (현재: ' + esc(reg.sido) + " " + esc(reg.cardName) + ")</div>" +
      '<div class="chips wrap" style="margin-top:8px">' + AW.CMR.map(function (r) {
        return '<button type="button" class="chip sm' + (S.wallet.region === r.sido ? " on" : "") + '" data-act="w-region" data-arg="' + esc(r.sido) + '">' + esc(r.sido) + "</button>";
      }).join("") + "</div></div>";

    h += membersHTML();

    /* 바우처 목록 */
    h += '<div class="sect"><div class="t">내 바우처 ' + wt.count + '종 사용 중</div><div class="r">ON / OFF</div></div>' +
      '<div class="msub">ON으로 켜면 잔액·소멸 D-day가 위 합계에 반영돼요 · 금액은 직접 입력하거나 공식 잔액 확인으로 맞춰 보세요</div>';
    AW.VTYPES.forEach(function (t) { h += voucherCardHTML(t); });

    h += '<p class="disc">요금·잔액·소멸 규칙은 2026-12-24 확인한 공식 안내 기준 참고용이에요. 실제 잔액·소멸일은 각 기관·카드사 안내를 확인하세요.<br>' + esc(AW.CONS.INFO_DISCLAIMER) + "</p>";
    h += "</div>";
    return h;
  }

  /* ═══════════════════════ 체커 · 도구 허브 ═══════════════════════ */
  function toolsHTML() {
    var tools = [
      ["checker", "✅", "var(--honey-pale)", "중복 수급 체커", "받고 있는 혜택 선택 → 새 지원금 중복·주의 즉시 표시", "열기 →"],
      ["refund", "₩", "var(--peach)", "숨은 환급금 체커", "2026 본인부담상한제 1~10분위 상한액 · 예상 환급액 계산", "확인 →"],
      ["merchant", "🔎", "var(--green-pale)", "이 가게 쓸 수 있나요? 사용처 검색", "GS25·CU·교보문고·다이소·김밥천국·파리바게뜨 등 판정", "검색 →"],
      ["draft", "✎", "var(--cocoa-pale)", "AI 사유서 · 신청서 초안", "무료 템플릿 자동 작성 + 복사·공유·인쇄(PDF)", "작성 →"],
      ["schedule", "📅", "var(--rose-pale)", "2027 복지 접수 일정", "월별 칩 1~12월·상시 · 확정/예상 구분", "일정 →"],
      ["faq", "Q", "var(--rose-pale)", "복아힘 FAQ · 탈락 대응", "소득인정액·사적이전소득·차상위/기초/한부모 비교·이의신청 90일", "보기 →"]
    ];
    var h = '<div class="tools">';
    h += '<div class="toollist">' + tools.map(function (t) {
      return '<button type="button" class="tool" data-act="push" data-arg="' + t[0] + '"><div class="ic" style="background:' + t[2] + ';color:var(--orange-dark)">' + t[1] + '</div><div class="tx"><b>' + esc(t[3]) + "</b><small>" + esc(t[4]) + '</small></div><span class="go">' + esc(t[5]) + "</span></button>";
    }).join("") + "</div>";
    /* 2027 중위소득 기준표 */
    h += '<div class="wcard" style="margin-top:14px"><h4>📊 2027 기준 중위소득</h4><div class="sub">' + esc(AW.MI.source) + "</div>" +
      '<div class="rtable" style="margin-top:8px"><div class="tr" style="grid-template-columns:1fr 1.4fr"><span>가구원수</span><span style="text-align:right">2027 월 기준 중위소득 · 생계32%</span></div>' +
      [1, 2, 3, 4].map(function (n) {
        var base = D.median2027.base[String(n)];
        return '<div class="tr" style="grid-template-columns:1fr 1.4fr"><span>' + esc(D.median2027.labels[String(n)]) + '</span><span style="text-align:right">' + esc(base.toLocaleString("ko-KR")) + " · " + esc(Math.floor(base * 32 / 100).toLocaleString("ko-KR")) + "</span></div>";
      }).join("") + "</div>" +
      '<div class="note" style="margin-top:8px;font-size:10.5px;color:var(--muted);font-weight:600">2027 기준 중위소득 · 1인 2,736,042 / 2인 4,480,645 / 3인 5,718,091 / 4인 6,929,885원 · 급여별 선정기준: 생계 32% · 의료 40% · 주거 48% · 교육 50%</div></div>';
    h += '<p class="disc">모든 판정·계산은 참고용 안내이며 법적 효력이 없어요. 실제 지급·자격은 담당 기관의 공식 결정을 따라요.<br>' + esc(AW.CONS.INFO_DISCLAIMER) + "</p>";
    h += "</div>";
    return h;
  }

  /* ═══════════════════════ 사용처 판정 화면 ═══════════════════════ */
  function merchantTypes() {
    var en = AW.wEnabledTypes();
    if (S.merchant.scope === "mine" && en.length) return en;
    return AW.VTYPES;
  }
  function merchantResultsHTML() {
    var q = String(S.merchant.query || "").trim();
    if (q.length < 2) {
      return '<div class="empty" style="margin:14px 0 0"><b>상호·업종을 2글자 이상 적어 주세요</b>예: GS25 · 다이소 · 김밥천국 · 교보문고 · 스타벅스 · 병원 · 학원</div>';
    }
    var rule = AW.findMerchantRule(q);
    var types = merchantTypes();
    var rows = types.map(function (t) { return AW.merchantJudgeOne(t, rule); });
    var meta = (rule ? '<span class="pill pill-honey">' + esc(AW.MTAG[rule.tag] || "") + " · " + esc(rule.name) + "</span>" : '<span class="pill pill-gray">상호 정보 없음</span>') +
      '<span class="msub" style="margin-left:6px;display:inline">‘' + esc(q) + "’ → " + rows.length + "개 바우처 판정</span>";
    return '<div style="margin-top:10px">' + meta + "</div>" + rows.map(function (v) {
      return '<div class="vrow"><div class="vh"><b>' + v.emoji + " " + esc(v.voucherTitle) + '</b><span class="pill lvl-' + v.level + '">' + esc(AW.VERDICT_LABEL[v.level]) + "</span></div>" +
        "<p>" + esc(v.reason) + "</p>" + (v.regionNote ? "<small>" + esc(v.regionNote) + "</small>" : "") + "</div>";
    }).join("");
  }
  function refreshMerchant() {
    var box = $("#mResults"); if (!box) return;
    box.innerHTML = merchantResultsHTML();
    var en = AW.wEnabledTypes();
    var q = String(S.merchant.query || "").trim();
    $all("#mExamples .chip").forEach(function (c) { c.classList.toggle("on", c.getAttribute("data-arg") === q); });
    var sm = $("#mScopeMine"), sa = $("#mScopeAll");
    if (sm) sm.classList.toggle("on", S.merchant.scope === "mine" && en.length > 0);
    if (sa) sa.classList.toggle("on", S.merchant.scope === "all" || en.length === 0);
    if (sm) sm.textContent = "내가 켠 바우처 " + en.length + "개";
    var mc = $("#mqClear"); if (mc) mc.hidden = !S.merchant.query;
  }
  function merchantHTML() {
    var en = AW.wEnabledTypes();
    var reg = AW.regionObj(S.wallet.region);
    var h = '<div class="merchant" style="padding-top:6px">';
    h += '<div class="search in-card">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>' +
      '<input id="mq" type="text" autocomplete="off" placeholder="상호·업종 (예: GS25, 다이소, 김밥천국)" aria-label="상호·업종 검색" value="' + esc(S.merchant.query) + '" />' +
      '<button type="button" class="q-clear" id="mqClear" data-act="merchant-clear" aria-label="검색어 지우기"' + (S.merchant.query ? "" : " hidden") + ">✕</button></div>";
    h += '<div class="chips" id="mExamples" style="margin-top:10px">' + AW.MERCHANT_EXAMPLES.map(function (q) {
      return '<button type="button" class="chip sm" data-act="merchant-example" data-arg="' + esc(q) + '">' + esc(q) + "</button>";
    }).join("") + "</div>";
    h += '<div class="chips wrap" style="margin-top:8px">' +
      '<button type="button" class="chip sm' + (S.merchant.scope === "mine" && en.length > 0 ? " on" : "") + '" id="mScopeMine" data-act="merchant-scope" data-arg="mine">내가 켠 바우처 ' + en.length + "개</button>" +
      '<button type="button" class="chip sm' + (S.merchant.scope === "all" || en.length === 0 ? " on" : "") + '" id="mScopeAll" data-act="merchant-scope" data-arg="all">전체 바우처 ' + AW.VTYPES.length + "개</button>" +
    "</div>";
    h += '<div id="mResults"></div>';
    h += '<a class="big-go" href="' + esc(AW.safeUrl(reg.merchantUrl) || "https://www.bokjiro.go.kr") + '" target="_blank" rel="noopener noreferrer">내 지역 공식 가맹점 지도·검색 바로가기 ↗</a>';
    h += '<p class="disc">내 지역(' + esc(reg.sido) + ") " + esc(reg.cardName) + " 가맹점 조회 — 동네 개별 식당·가맹점까지 100% 확인하세요.<br>※ 판정은 2026-12-24 확인한 공식 안내 기준 참고용이에요. 실제 결제 가능 여부는 그 매장의 가맹점 등록과 카드사·기관 안내를 따르세요.</p>";
    h += "</div>";
    return h;
  }

  /* ═══════════════════════ 숨은 환급금 체커 ═══════════════════════ */
  function refundHTML() {
    var rf = S.refund, RF = D.refund;
    var tier = AW.refundTierOf(rf.tier);
    var cap = AW.refundCapMan(rf.tier, rf.longTerm);
    var est = AW.refundEstimate(rf.tier, rf.copay, rf.longTerm);
    var h = '<div class="refund" style="padding-top:6px">';
    h += '<div class="rhero">' + pill("국민건강보험공단 · 소멸시효 3년", "pill-white") +
      "<h3>병원비 많이 냈다면<br>국가가 돌려줍니다</h3>" +
      "<p>2025년 진료분 226만 2,605명 · 1인 평균 136만 원 환급<br>2026년 진료분 상한액 1분위 90만 ~ 10분위 843만 원</p></div>";
    h += '<div class="mlabel"><div class="t">① 내 건강보험료 분위</div><div class="r">저소득 1분위 → 고소득 10분위</div></div>' +
      '<div class="tier-chips">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) {
        return '<button type="button" class="chip' + (rf.tier === n ? " on" : "") + '" data-act="rf-tier" data-arg="' + n + '">' + n + "분위</button>";
      }).join("") + "</div>" +
      '<div class="chips wrap" style="margin-top:8px"><button type="button" class="chip sm chip-check' + (rf.longTerm ? " on" : "") + '" data-act="rf-longterm">요양병원 120일 초과 입원 포함</button></div>';
    h += '<div class="rcap"><div class="tx"><small>2026년 내 상한액</small><b>' + cap + ' 만 원</b><div class="sub">' + esc(tier.label) + " · " + (rf.longTerm ? "요양병원 120일 초과 입원" : "일반 진료") + '</div></div><span class="pill pill-solid">' + rf.tier + "분위</span></div>";
    h += '<div class="mlabel"><div class="t">② 1년간 낸 병원비</div><div class="r">본인부담금(비급여 제외) · 만 원</div></div>' +
      '<div class="field" style="margin-top:8px"><input id="rfCopay" type="number" inputmode="numeric" value="' + (rf.copay || 0) + '" aria-label="연간 본인부담금(만 원)" /></div>';
    h += '<div class="rres"><small>예상 환급액</small><b>' + est.refundMan + " 만 원</b>" +
      "<p>" + (est.refundMan > 0 ? ("연간 본인부담금 " + est.copayMan + "만 − 상한액 " + est.capMan + "만 = " + est.refundMan + "만 원") : (est.copayMan + "만 원 ≤ 상한액 " + est.capMan + "만 원 — 환급 예상액이 없어요")) + "</p>" +
      '<div class="sub">사전급여로 이미 받은 금액·비급여는 제외하세요. 실제 환급액은 공단 확정액에 따라 달라요.</div></div>';
    h += '<div class="mlabel"><div class="t">2026년 분위별 상한액</div><div class="r">단위: 만 원 · 진료일 2026.1.1~12.31</div></div>' +
      '<div class="rtable"><div class="tr"><span>분위</span><span>일반</span><span>요양병원 120일 초과</span></div>' +
      RF.tiers.map(function (t) {
        var on = rf.tier >= t.min && rf.tier <= t.max;
        return '<div class="tr' + (on ? " on" : "") + '"><span>' + esc(t.label) + "</span><span>" + t.general + "</span><span>" + t.longTerm + "</span></div>";
      }).join("") + "</div>";
    h += '<div class="info-note"><b>상한제 계산에서 빠지는 항목</b><ul>' + RF.excluded.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>";
    h += '<div class="info-note"><b>소멸시효 3년 · 지급동의계좌 등록 시 자동 지급</b><ul>' +
      "<li>진료 다음 해 8월경 안내문이 발송되고 9월경 지급돼요. 지급동의계좌를 등록하지 않으면 직접 신청해야 해요.</li>" +
      "<li>지난 진료분은 3년 안에만 신청할 수 있어요. 2026.10.8부터 제한 보험료가 있으면 환급금에서 우선 공제될 수 있어요.</li>" +
      "<li>사전급여: 같은 병원에서 연 843만 원을 넘으면 요양기관이 공단에 청구해요(요양병원은 사전급여 제외).</li>" +
      "<li>신청: 공단 홈페이지 · 건강보험 1577-1000 · 지사 방문 · 정부24</li></ul></div>";
    h += '<a class="big-go" href="' + esc(AW.safeUrl(RF.url)) + '" target="_blank" rel="noopener noreferrer">국민건강보험공단 홈페이지 열기 ↗</a>';
    h += '<a class="btn-outline" style="margin-top:8px;display:flex;align-items:center;justify-content:center;text-decoration:none" href="tel:' + esc(RF.phone) + '">국민건강보험공단 ' + esc(RF.phone) + " 전화 ☎</a>";
    h += '<p class="disc">※ 2026년 진료분 기준 상한액은 국민건강보험공단·요양급여비용 청구방법 고시(2026.1.1~12.31 적용) 기준 · 확인일 2026-12-20<br>※ 환급금 체커·바우처 사용처 판정·AI 사유서 초안은 참고용 안내이며 법적 효력이 없어요.<br>' + esc(AW.CONS.COPYRIGHT) + "</p>";
    h += "</div>";
    return h;
  }

  /* ═══════════════════════ 중복 수급 체커 ═══════════════════════ */
  function checkerHTML() {
    var sel = S.checker.selected;
    var all = S.dataLoaded ? AW.checkerEvaluateAll(sel) : [];
    var cnt = { CAUTION: 0, CHECK: 0, ALREADY: 0, OK: 0 };
    all.forEach(function (r) { cnt[r.level]++; });
    var relatedN = all.filter(function (r) { return r.level !== "OK"; }).length;
    var shown = S.checker.relatedOnly ? all.filter(function (r) { return r.level !== "OK"; }) : all;
    var h = '<div class="checker" style="padding-top:6px">';
    h += '<div class="mlabel"><div class="t">지금 받고 있는 혜택</div><div class="r">여러 개</div></div>' +
      '<div class="chips wrap" style="margin-top:8px">' + D.checkBenefits.map(function (b) {
        var on = sel.indexOf(b) !== -1;
        return '<button type="button" class="chip chip-check' + (on ? " on" : "") + '" data-act="chk-benefit" data-arg="' + esc(b) + '">' + esc(b) + "</button>";
      }).join("") + "</div>";
    h += '<div class="csum">' + pill("주의 " + cnt.CAUTION, "pill-danger") + pill("확인 " + cnt.CHECK, "pill-warn") + pill("이미 수급 " + cnt.ALREADY, "pill-gray") + pill("영향 없음 " + cnt.OK, "pill-green") + "</div>";
    h += '<div style="display:flex;align-items:center;justify-content:space-between;margin-top:12px"><span class="msub" style="margin:0">관련 항목만 보기 (' + relatedN + "건)</span>" +
      '<button type="button" class="chip sm chip-check' + (S.checker.relatedOnly ? " on" : "") + '" data-act="chk-related">' + (S.checker.relatedOnly ? "켜짐" : "꺼짐") + "</button></div>";
    h += shown.map(function (r) {
      var p = r.p;
      var lvlCls = r.level === "CAUTION" ? "pill-danger" : (r.level === "CHECK" ? "pill-warn" : (r.level === "ALREADY" ? "pill-gray" : "pill-green"));
      var lvlTxt = r.level === "CAUTION" ? "중복·수급 주의" : (r.level === "CHECK" ? "확인 필요" : (r.level === "ALREADY" ? "이미 수급 중" : "영향 없음"));
      return '<div class="ccard"><div class="ch" data-open="' + esc(p.id) + '">' + badgeCat(p.category) + badgeOrg(p.orgType) + '<span style="margin-left:auto">' + pill(lvlTxt, lvlCls) + "</span></div>" +
        '<h3 data-open="' + esc(p.id) + '">' + esc(p.title) + "</h3><p>" + esc(p.overlapNote) + "</p></div>";
    }).join("");
    if (S.dataLoaded && !shown.length) h += '<div class="empty" style="margin:14px 0 0"><b>관련 항목이 없어요</b>받고 있는 혜택을 고르면 중복·주의 지원금이 여기에 모여요.</div>';
    h += '<p class="disc">참고용 판정이에요. 실제 중복 수급 가능 여부는 복지로·주민센터·담당 기관에 확인하세요.<br>' + esc(AW.CONS.INFO_DISCLAIMER) + "</p>";
    h += "</div>";
    return h;
  }

  /* ═══════════════════════ 사유서 · 신청서 초안 ═══════════════════════ */
  function draftProgram() { return S.byId[S.draft.programId] || S.programs[0] || null; }
  function draftHTML() {
    var p = draftProgram(), d = S.draft;
    var h = '<div class="draft" style="padding-top:6px">';
    h += '<div class="warn-note">⚠ AI 초안은 참고용 · 공고문에 맞게 직접 다듬어 제출하세요</div>';
    h += '<div class="source-seg" style="margin:10px 0 0;grid-template-columns:1fr 1fr">' +
      '<button type="button" class="' + (d.mode === "reason" ? "on" : "") + '" data-act="draft-mode" data-arg="reason">사유서 초안</button>' +
      '<button type="button" class="' + (d.mode === "auto" ? "on" : "") + '" data-act="draft-mode" data-arg="auto">신청서 자동 작성</button></div>';
    h += '<div class="mlabel"><div class="t">1. 지원금 선택</div><div class="r">필수</div></div>';
    if (p) {
      h += '<div class="prog-pick"><div class="pph">' + badgeCat(p.category) + badgeOrg(p.orgType) + '<button type="button" class="chg" data-act="draft-pick">변경</button></div>' +
        "<b>" + esc((p.hot ? "★ " : "") + p.title) + "</b><small>" + esc(p.summary) + "</small></div>";
    } else {
      h += '<div class="prog-pick"><div class="pph"><button type="button" class="chg" data-act="draft-pick">지원금 고르기</button></div></div>';
    }
    h += '<div class="mlabel"><div class="t">2. 성함</div><div class="r">선택 · 비우면 [이름]</div></div>' +
      '<div class="field" style="margin-top:6px"><input id="draftName" type="text" autocomplete="off" placeholder="예: 홍길동" value="' + esc(d.name) + '" /></div>';

    if (d.mode === "reason") {
      h += '<div class="mlabel"><div class="t">3. 어떤 상황인가요?</div><div class="r">필수 · 2~3줄</div></div>' +
        '<textarea class="dtextarea" id="draftSit" style="margin-top:6px" placeholder="한부모 가정으로 아이를 키우고 있습니다. 지난달부터 일이 없어 이번 달 월세와 생활비가 부족합니다.">' + esc(d.situation) + "</textarea>";
      h += '<div class="mlabel"><div class="t">4. 글 종류 · 분량</div></div>' +
        '<div class="chips wrap" style="margin-top:8px">' + Object.keys(AW.DRAFT_STYLES).map(function (k) {
          return '<button type="button" class="chip' + (d.style === k ? " on" : "") + '" data-act="draft-style" data-arg="' + k + '">' + esc(AW.DRAFT_STYLES[k].label) + "</button>";
        }).join("") + "</div>" +
        '<div class="chips wrap" style="margin-top:6px">' + Object.keys(AW.DRAFT_LENGTHS).map(function (k) {
          return '<button type="button" class="chip' + (d.length === k ? " on" : "") + '" data-act="draft-length" data-arg="' + k + '">' + esc(AW.DRAFT_LENGTHS[k].label) + "</button>";
        }).join("") + "</div>";
      h += '<button type="button" class="big-go" data-act="draft-build">✎ 초안 만들기 (기본 템플릿 · 무료)</button>' +
        '<div class="msub" style="text-align:center">무료 AI 키를 설정하면 문장이 더 자연스러워져요. 지금은 기본 템플릿으로 작성했어요.</div>';
      if (d.out) {
        h += '<div class="mlabel"><div class="t">5. 완성 초안</div><div class="r">템플릿 · ' + esc(AW.DRAFT_STYLES[d.style].label) + "</div></div>" +
          '<div class="out" id="draftOut">' + esc(d.out) + "</div>" + draftActionsHTML();
      }
    } else {
      h += '<div class="mlabel"><div class="t">3. 추가로 적을 상황 (선택)</div><div class="r">비우면 내 조건으로 자동 작성</div></div>' +
        '<textarea class="dtextarea" id="draftSit" style="margin-top:6px" placeholder="예: 지난달부터 일이 없어 이번 달 월세와 생활비가 부족합니다.">' + esc(d.autoExtra) + "</textarea>" +
        '<div class="msub">내 조건(지역·나이·가구·소득·재산·차량)과 자격 점검, 제출 서류 체크리스트, 심사·지급 안내가 자동으로 들어가요.</div>' +
        '<button type="button" class="big-go" data-act="draft-auto">📄 내 조건으로 신청서 만들기 (무료)</button>';
      if (d.autoOut) {
        h += '<div class="mlabel"><div class="t">4. 완성 신청서 초안</div><div class="r">자동 작성</div></div>' +
          '<div class="out" id="draftOut">' + esc(d.autoOut) + "</div>" + draftActionsHTML();
      }
    }
    h += '<p class="disc">초안은 이 기기에서만 만들어지고 저장돼요 · 서버 전송 없음<br>© 2026 세상의 모든 복지 팀 · 무단 복제·재배포·역공학 금지</p>';
    h += "</div>";
    return h;
  }
  function draftActionsHTML() {
    return '<div class="abtns">' +
      '<button type="button" class="pri" data-act="draft-copy">복사</button>' +
      '<button type="button" data-act="draft-share">공유</button>' +
      '<button type="button" data-act="draft-print">인쇄 (PDF 저장)</button>' +
      '<button type="button" data-act="draft-save">저장 (.txt)</button>' +
      "</div>" +
      '<div class="abtns" style="grid-template-columns:1fr"><button type="button" data-act="' + (S.draft.mode === "reason" ? "draft-build" : "draft-auto") + '">다시 만들기</button></div>';
  }
  function currentDraftText() { return S.draft.mode === "reason" ? S.draft.out : S.draft.autoOut; }

  /* ═══════════════════════ 2027 일정 ═══════════════════════ */
  function schedDateText(it) {
    if (it.startDate && it.endDate) return it.startDate + " ~ " + it.endDate;
    if (it.startDate) return it.startDate + " ~";
    return "상시";
  }
  function scheduleHTML() {
    var prof = AW.activeProfile();
    var counts = AW.scheduleMonthCounts(S.sched.onlyMine, prof);
    var items = AW.scheduleForProfile(S.sched.month, prof, S.sched.onlyMine);
    var alertable = 0;
    D.monthLabels.forEach(function (ml) {
      AW.scheduleForProfile(ml[0], prof, S.sched.onlyMine).forEach(function (x) { if (x.alertable) alertable++; });
    });
    var h = '<div class="sched" style="padding-top:6px">';
    h += '<div class="wcard"><div class="wrow"><div class="tx"><h4>🔔 내 지원금 일정 알림</h4><small class="sub">접수 시작 D-3 · D-day · 마감 임박(D-3)에 알림</small></div>' +
      '<button type="button" class="switch' + (S_schedAlerts ? " on" : "") + '" data-act="sched-alert" role="switch" aria-checked="' + S_schedAlerts + '" aria-label="일정 알림"></button></div>' +
      '<div class="info-note" style="margin-top:8px"><b>알림을 켜면 앞으로 다가오는 ' + alertable + '건의 일정을 알려드려요</b><br>확정 일정과 전년도 기준 예상 일정을 구분해 알려드려요. 예상 일정은 2027년 공고가 나오면 공식 공지를 확인하세요.' +
      '<br><span style="color:var(--muted);font-weight:600">※ 웹앱은 화면을 열었을 때 다가오는 일정을 보여드려요. 백그라운드 푸시 알림은 Android 앱에서 지원돼요.</span></div></div>';
    h += '<div class="mlabel"><div class="t">월별 일정</div><div class="r">2027년 · ' + (S.sched.onlyMine && !AW.profileEmpty(prof) ? esc(prof.label) + " 조건" : "전체") + "</div></div>" +
      '<div class="mchips">' + D.monthLabels.map(function (ml) {
        return '<button type="button" class="chip' + (S.sched.month === ml[0] ? " on" : "") + '" data-act="sched-month" data-arg="' + ml[0] + '">' + esc(ml[1] + " · " + (counts[ml[0]] || 0)) + "</button>";
      }).join("") + "</div>";
    h += '<div class="chips wrap" style="margin-top:8px"><button type="button" class="chip sm chip-check' + (S.sched.onlyMine ? " on" : "") + '" data-act="sched-mine">내 조건에 맞는 것만</button></div>';
    h += items.map(function (it) {
      var sp = it.status === "CONFIRMED" ? "pill-green" : (it.status === "EXPECTED" ? "pill-warn" : (it.status === "NOTICE" ? "pill-gray" : "pill-honey"));
      return '<div class="scard"><div class="sh">' + pill(AW.SCHED_STATUS[it.status] || it.status, sp) + '<span class="org">' + esc(it.org) + "</span></div>" +
        "<h3>" + esc(it.title) + "</h3>" +
        '<div class="date">' + esc(schedDateText(it)) + "</div>" +
        "<p>" + esc(it.note) + "</p>" +
        '<div class="src">출처: ' + esc(it.sourceName) + "</div>" +
        (AW.safeUrl(it.sourceUrl) ? '<a class="off" href="' + esc(AW.safeUrl(it.sourceUrl)) + '" target="_blank" rel="noopener noreferrer">공식 공지 ↗</a>' : "") +
      "</div>";
    }).join("");
    if (!items.length) h += '<div class="empty" style="margin:14px 0 0"><b>이 달에는 해당하는 일정이 없어요</b>다른 달을 눌러 보거나 ‘내 조건에 맞는 것만’을 꺼 보세요.</div>';
    h += '<p class="disc">일정은 보건복지부·한국장학재단·국세청·지자체·국민건강보험공단·고용노동부 공고(2026-12-20 확인) 기준 · 확정/예상 구분 표시 · 최종 일정은 공식 공고를 확인하세요.<br>' + esc(AW.CONS.COPYRIGHT) + "</p>";
    h += "</div>";
    return h;
  }

  /* ═══════════════════════ 복아힘 FAQ ═══════════════════════ */
  function faqHTML() {
    var cat = S.faq.cat;
    var items = cat ? AW.FAQ_ITEMS.filter(function (f) { return f.category === cat; }) : AW.FAQ_ITEMS;
    var counts = {};
    AW.FAQ_CATS.forEach(function (c) { counts[c] = AW.FAQ_ITEMS.filter(function (f) { return f.category === c; }).length; });
    var h = '<div class="faq" style="padding-top:6px">';
    h += '<div class="why" style="margin-top:0"><div class="hi" style="margin-top:0"><div class="hh"><b>왜 떨어졌을까? 어떻게 다시 받을까?</b></div><p>소득인정액 계산·정산·차상위(소득평가·환급)부터 탈락 후 이의신청(90일)·구두·가구·보완자료·환수 예방까지 글자 그대로 정리했어요.</p></div></div>';
    h += '<div class="mlabel"><div class="t">차상위 vs 기초수급 vs 한부모</div><div class="r">2026년 기준</div></div>' +
      '<div class="fcmp"><table><thead><tr><th></th><th>기초수급</th><th>차상위</th><th>한부모</th></tr></thead><tbody>' +
      AW.FAQ_COMPARE.map(function (r) {
        return "<tr><th>" + esc(r.label) + "</th><td>" + esc(r.basic) + "</td><td>" + esc(r.near) + "</td><td>" + esc(r.singleParent) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
    h += '<div class="mlabel"><div class="t">탈락 후 대응 3단계</div><div class="r">이의신청 90일 · 구두 가능</div></div>' +
      '<div class="steps"><ol>' + AW.FAQ_STEPS.map(function (s) { return "<li><b>" + esc(s[0]) + "</b>" + esc(s[1]) + "</li>"; }).join("") + "</ol></div>";
    h += '<div class="mlabel"><div class="t">자주 묻는 질문</div><div class="r">총 ' + AW.FAQ_ITEMS.length + "개</div></div>" +
      '<div class="chips wrap" style="margin-top:8px">' +
        '<button type="button" class="chip sm' + (!cat ? " on" : "") + '" data-act="faq-cat" data-arg="">전체 ' + AW.FAQ_ITEMS.length + "</button>" +
        AW.FAQ_CATS.map(function (c) { return '<button type="button" class="chip sm' + (cat === c ? " on" : "") + '" data-act="faq-cat" data-arg="' + esc(c) + '">' + esc(c) + " " + counts[c] + "</button>"; }).join("") +
      "</div>";
    h += items.map(function (f) {
      var open = !!S.faq.open[f.id];
      return '<div class="qa' + (open ? " open" : "") + '"><button type="button" data-act="faq-q" data-arg="' + esc(f.id) + '" aria-expanded="' + open + '"><span class="q">Q.</span><span>' + esc(f.question) + '</span><span class="ar">' + (open ? "▲" : "▼") + "</span></button>" + (open ? "<p>" + esc(f.answer) + "</p>" : "") + "</div>";
    }).join("");
    h += '<button type="button" class="big-go" data-act="push" data-arg="match">3초 내 지원금 찾기 (내 조건 확인)</button>' +
      '<button type="button" class="btn-outline" style="margin-top:8px" data-act="push" data-arg="refund">숨은 환급금 체커 열기 →</button>';
    h += '<p class="disc">※ 2026년 국민기초생활보장 사업안내·국민기초생활보장법·복지로·지자체 안내 기준(확인일 2026-12-20) · 참고용 정보예요. 최종 판단은 공식 기관 안내를 따르세요.<br>© 2026 세상의 모든 복지 팀 · 무단 복제·재배포·역공학 금지</p>';
    h += "</div>";
    return h;
  }

  /* ═══════════════════════ 내 찜 · 안내 ═══════════════════════ */
  function favHTML() {
    var favs = S.programs.filter(function (p) { return !!S.favs[p.id]; });
    var prof = AW.activeProfile();
    var h = '<div class="favpage" style="padding-top:6px">';
    h += '<div class="mlabel"><div class="t">내 찜 목록</div><div class="r">' + favs.length + "건 · 이 기기에만 저장</div></div>";
    h += favs.length ? '<div class="list" style="padding:0;margin-top:8px">' + favs.map(function (p) { return cardHTML(p); }).join("") + "</div>"
      : '<div class="empty" style="margin:10px 0 0"><b>아직 찜한 지원금이 없어요</b>마음에 드는 지원금의 ♡ 찜하기를 누르면 여기에 모여요.</div>';
    h += '<div class="mlabel"><div class="t">가족 조건</div><div class="r">본인 · 부모님 · 자녀</div></div>' +
      '<div class="profrow">' + ["me", "mom", "child"].map(function (id) {
        var p = S.profiles.items[id], on = S.profiles.active === id;
        return '<button type="button" class="profc' + (on ? " on" : "") + '" data-act="switch-profile" data-arg="' + id + '"><span class="pi">👤</span><b>' + esc(p.label) + "</b><small>" + (AW.profileEmpty(p) ? "미설정" : "설정됨") + "</small></button>";
      }).join("") + "</div>" +
      '<div class="prof-sum">' + esc(prof.label) + " 조건 : " + esc(AW.profileSummary(prof)) + "</div>" +
      '<div class="mbtns"><button type="button" class="btn-soft" data-act="push" data-arg="match">조건 수정</button><button type="button" class="btn-primary" data-act="matched">맞춤 지원금 보기</button></div>';

    h += '<div class="guide-card"><h3>✅ 이 웹앱에서 되는 것</h3><ul class="check-list">' +
      "<li>지원금 <b>" + S.programs.length + "건</b> 검색 · 초성 검색(띄어쓰기 무시) · <b>3초 맞춤 매칭</b>(2027 중위소득 실금액)</li>" +
      "<li><b>내 복지 지갑</b> — 바우처 12종 ON/OFF, 잔액 가계부, 소멸 D-day, 출생 60일 D-day, 가족 명부 자동 합산</li>" +
      "<li><b>이 가게 쓸 수 있나요?</b> — 프랜차이즈·업종 " + AW.merchantRules.length + "개 규칙으로 사용 가능/조건부/불가 판정</li>" +
      "<li><b>숨은 환급금 체커</b>(본인부담상한제 1~10분위) · <b>중복 수급 체커</b>(받고 있는 혜택 11종)</li>" +
      "<li><b>AI 사유서 · 신청서 초안</b> — 무료 템플릿 자동 작성 + 복사 · 공유 · 인쇄(PDF 저장) · TXT 저장</li>" +
      "<li><b>2027 접수 일정</b>(확정/예상 구분) · <b>복아힘 FAQ · 탈락 대응</b></li>" +
      "<li><b>♥ 찜</b> · 가족 조건 3개(본인·부모님·자녀) — 이 기기에만 저장</li>" +
      "<li>🆕 <b>v1.6.0 최신 소식·안내</b> — 보조금24 10,857건 3중 엄격 매칭 · 4탭 개편 · 2027 달라지는 복지 갤러리는 Android 앱 v1.6.0에서! (아래 v1.6.0 APK 다운로드)</li>" +
      "</ul></div>";
    h += '<div class="guide-card"><h3>📲 아이폰 홈 화면에 추가하는 방법</h3><ol class="howto">' +
      '<li><b class="n">1</b><span>Safari로 이 페이지를 엽니다.</span></li>' +
      '<li><b class="n">2</b><span>아래(또는 위) <b>공유</b> 버튼을 누릅니다.</span></li>' +
      '<li><b class="n">3</b><span><b>홈 화면에 추가</b> → 오른쪽 위 <b>추가</b>를 누르면 끝! 오프라인에서도 열려요.</span></li>' +
      "</ol>" +
      '<p style="margin-top:8px">💡 홈 화면에 추가하면 주소창 없이 앱처럼 열리고, 찜·지갑·조건은 이 기기에만 저장돼요. (Android는 Chrome <b>⋮ → 홈 화면에 추가</b> 또는 아래 v1.6.0 APK)</p></div>';
    h += '<div class="guide-card"><h3>🔒 개인정보 · 저장</h3><p>찜 목록 · 가족 조건 · 지갑 · 사유서 설정은 <b>이 기기의 브라우저(localStorage)에만</b> 저장돼요. 로그인·회원가입·광고·서버 저장이 없어요. 지원금 데이터는 공개 JSON을 받아오는 것뿐이라 개인정보를 보내지 않아요.</p></div>';
    h += '<div class="guide-card"><h3>ℹ️ 꼭 알아 두세요</h3><ul class="dot-list">' +
      "<li>정부·공공기관 <b>공식 앱이 아닌</b> 민간·공익 정보 큐레이션 웹앱이에요. 정부24·복지로·보조금24와 무관해요.</li>" +
      "<li>모든 정보는 <b>참고용</b>이며, 최종 자격·금액은 복지로·129·주민센터·담당 기관의 공식 심사로 결정돼요.</li>" +
      "<li><b>업데이트 예정</b> 표시가 붙은 지원금은 아직 공고 전·시행 예정인 제도예요.</li>" +
      "<li>웹앱에서는 백그라운드 푸시 알림(마감 D-day 알림)이 지원되지 않아요 — Android 앱 v1.6.0은 FCM 실시간 푸시(매일 08:00·18:00)를 지원해요.</li>" +
      "</ul>" +
      '<div class="guide-links"><a href="../">공식 홈페이지</a><a href="../apk/AllWelfare-v1.6.0-release.apk" download>v1.6.0 APK 다운로드</a><a href="https://m.onestore.co.kr/v2/ko-kr/app/0001015736" target="_blank" rel="noopener noreferrer">Android 앱(원스토어)</a><a href="../privacy.html">개인정보처리방침</a><a href="../terms.html">이용약관</a></div>' +
      '<p class="copy">© 2026 세상의 모든 복지 팀 · 무단 복제·재배포·역공학 금지<br>본 웹앱의 소스 코드·디자인·문구·이미지는 저작권자의 사전 서면 허가 없이 복제, 수정, 배포, 역공학 또는 상업적으로 이용할 수 없습니다.</p></div>';
    h += "</div>";
    return h;
  }

  /* ═══════════════════════ 12대 숨은 내 돈 (v1.3.0 B안 · 노랑/골드 통일 · 파랑 0) ═══════════════════════ */
  var HIDDEN_MONEY = {
    quick: [
      { emoji: "🏛️", title: "정부24 미환급금 찾기", sub: "국세·지방세·건보·연금·통신 통합 조회", url: "https://www.gov.kr" },
      { emoji: "🏦", title: "어카운트인포", sub: "잠든 통장·카드포인트·휴면예금 현금 입금 · 모바일은 누르면 공식 앱으로 바로 열려요", url: "https://www.payinfo.or.kr/payinfo.html", appUrl: "https://play.google.com/store/apps/details?id=com.kftc.payinfo.android&hl=ko", appUrlIos: "https://apps.apple.com/kr/app/id1225117985" },
      { emoji: "🩺", title: "내보험찾아줌 · The건강보험", sub: "숨은 보험금·병원비 상한 초과 환급", url: "https://cont.insure.or.kr" }
    ],
    items: [
      { emoji: "💸", title: "국세 환급금", one: "홈택스에서 돌려받지 않은 세금 조회", exp: "소멸시효 5년", url: "https://www.hometax.go.kr" },
      { emoji: "🏙️", title: "지방세 환급금", one: "위택스에서 지자체가 돌려줄 세금 조회", exp: "소멸시효 5년", url: "https://www.wetax.go.kr" },
      { emoji: "🏥", title: "병원비 본인부담상한액", one: "1년 병원비가 상한 넘으면 초과금 환급", exp: "소멸시효 3년", url: "https://www.nhis.or.kr" },
      { emoji: "🩺", title: "건강보험료 과오납", one: "더 낸 건보료·자격 변동 환급금 조회", exp: "소멸시효 3년", url: "https://www.nhis.or.kr" },
      { emoji: "👵", title: "국민연금 과오납·미수령 급여", one: "더 낸 연금·받지 않은 연금 조회", exp: "소멸시효 5년", url: "https://www.nps.or.kr" },
      { emoji: "🛠️", title: "고용·산재보험료 과오납", one: "사업장이 더 낸 고용·산재보험료 환급", exp: "소멸시효 3년", url: "https://total.comwel.or.kr" },
      { emoji: "📱", title: "통신비 미환급액", one: "해지·요금제 변경 후 남은 통신비 찾기", exp: "사업자별 상이", url: "https://www.smartchoice.or.kr" },
      { emoji: "📺", title: "유료방송 해지 미환급금", one: "IPTV·케이블 해지 후 남은 요금 찾기", exp: "사업자별 상이", url: "https://www.smartchoice.or.kr" },
      { emoji: "💧", title: "공과금·상하수도·폐차 잔액", one: "지자체에 남은 공과금·폐차 보상금 조회", exp: "지자체별 상이", url: "https://www.wetax.go.kr" },
      { emoji: "😴", title: "휴면예금·휴면보험금", one: "잊고 있던 예금·보험금 찾아 돌려받기", exp: "예금 소멸시효 없음 · 보험금 3년", url: "https://sleepmoney.kinfa.or.kr" },
      { emoji: "💳", title: "카드포인트·장기 미거래 계좌", one: "카드 포인트 현금화·잠든 계좌 한번에", exp: "포인트 5년 · 계좌 12년", url: "https://www.cardpoint.or.kr" },
      { emoji: "🏦", title: "숨은 퇴직연금·미청구 실손보험금", one: "IRP·퇴직연금 찾기 + 안 받은 실손보험금", exp: "소멸시효 3년", url: "https://fine.fss.or.kr" }
    ]
  };
  function hiddenHTML() {
    var h = '<div class="hm" style="padding-top:6px">';
    h += '<div class="hm-hero"><span class="hm-won" aria-hidden="true">₩</span><div class="hm-tx">' +
      "<b>딱 3번이면 끝!</b>" +
      '<span class="hs">아래 큰 버튼 3개만 눌러 보세요</span>' +
      '<div class="hm-chips"><i>수수료 0원</i><i>개인정보 저장 0</i><i>공식 창구만</i></div>' +
      "</div></div>";
    h += HIDDEN_MONEY.quick.map(function (q, i) {
      // v1.4.0(#175419): 공식 앱이 있는 버튼(어카운트인포)은 모바일에서 메인 버튼 자체가 공식 앱으로 바로 열린다 (Android→Play 스토어 · iPhone→App Store · PC→홈페이지)
      var qUrl = q.url;
      if (q.appUrl) {
        var ua = navigator.userAgent || "";
        if (/Android/i.test(ua)) qUrl = q.appUrl;
        else if (/iPhone|iPad|iPod/i.test(ua)) qUrl = q.appUrlIos || q.url;
      }
      var one = '<a class="hm-quick" href="' + esc(qUrl) + '" target="_blank" rel="noopener noreferrer">' +
        '<span class="hq-ic" aria-hidden="true">' + q.emoji + "</span>" +
        '<span class="hq-tx"><b>' + (i + 1) + ". " + esc(q.title) + "</b><small>" + esc(q.sub) + "</small></span>" +
        '<span class="hq-arr" aria-hidden="true">→</span></a>';
      if (q.appUrl) {
        one += '<div class="hm-app"><span>📱 공식 앱 · PC 화면 바로가기</span>' +
          '<a href="' + esc(q.appUrl) + '" target="_blank" rel="noopener noreferrer">Android 앱</a>' +
          (q.appUrlIos ? '<a href="' + esc(q.appUrlIos) + '" target="_blank" rel="noopener noreferrer">iPhone 앱</a>' : "") +
          "</div>";
      }
      return one;
    }).join("");
    h += '<div class="hm-label"><b>12대 숨은 내 돈 목록</b><span>공식 조회 링크만</span></div>';
    h += HIDDEN_MONEY.items.map(function (it) {
      return '<div class="hm-item">' +
        '<span class="hi-ic" aria-hidden="true">' + it.emoji + "</span>" +
        '<div class="hi-tx"><b>' + esc(it.title) + "</b><small>" + esc(it.one) + "</small>" +
        '<span class="hi-exp">' + esc(it.exp) + "</span></div>" +
        '<a class="hi-go" href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer">바로 조회 →</a></div>';
    }).join("");
    h += '<p class="disc">수수료 0원 · 공식 공공·금융 링크만 연결합니다. 주민번호·계좌번호를 입력받아 저장하지 않아요. 소멸시효는 일반 기준이며 공식 안내를 확인하세요.<br>© 2026 세상의 모든 복지 팀 · 무단 복제·재배포·역공학 금지</p>';
    h += "</div>";
    return h;
  }

  /* ═══════════════════════ 달력 (v2.6 · 2027 월간 뷰 · 마감/시작 일정) ═══════════════════════ */
  function calEvents(year, month) {
    var ends = {}, starts = {};
    (AW.SCHED || []).forEach(function (it) {
      var ed = it.endDate ? AW.parseISO(it.endDate) : null;
      var sd = it.startDate ? AW.parseISO(it.startDate) : null;
      if (ed && ed.getFullYear() === year && ed.getMonth() + 1 === month) { (ends[ed.getDate()] = ends[ed.getDate()] || []).push(it); }
      if (sd && sd.getFullYear() === year && sd.getMonth() + 1 === month && it.startDate !== it.endDate) { (starts[sd.getDate()] = starts[sd.getDate()] || []).push(it); }
    });
    return { ends: ends, starts: starts };
  }
  function calDdayText(iso) {
    var d = AW.parseISO(iso); if (!d) return "";
    var n = AW.daysBetween(AW.todayD(), d);
    return n < 0 ? "지남" : (n === 0 ? "오늘" : "D-" + n);
  }
  function calEventRow(it, isEnd) {
    var dday = isEnd ? calDdayText(it.endDate) : "";
    var ed = AW.parseISO(it.endDate);
    var n = ed ? AW.daysBetween(AW.todayD(), ed) : 999;
    var dcls = (n < 0) ? " past" : (n <= 7 ? " soon" : "");
    var openAttr = (it.programId && S.byId[it.programId]) ? 'data-open="' + esc(it.programId) + '"' : 'data-act="push" data-arg="schedule"';
    var st = AW.SCHED_STATUS[it.status] || it.status;
    return '<button type="button" class="cev" ' + openAttr + '>' +
      '<span class="cev-tag ' + (isEnd ? "end" : "start") + '">' + (isEnd ? "마감" : "시작") + '</span>' +
      '<span class="cev-tx"><b>' + esc(it.title) + '</b><small>' + esc(it.org) + " · " + esc(st) + '</small></span>' +
      (dday ? '<span class="cev-dd' + dcls + '">' + esc(dday) + '</span>' : "") +
    '</button>';
  }
  function calendarHTML() {
    var today = AW.todayD();
    var year = 2027;
    var month = Math.max(1, Math.min(12, S.cal.month || 1));
    var daysIn = new Date(year, month, 0).getDate();
    var firstCol = new Date(year, month - 1, 1).getDay();
    var sel = Math.max(1, Math.min(daysIn, S.cal.day || 1));
    var ev = calEvents(year, month);
    var cells = []; for (var i = 0; i < firstCol; i++) cells.push(null);
    for (var d = 1; d <= daysIn; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    var totalSched = (AW.SCHED || []).length;
    var alertsOn = S_schedAlerts;

    var h = '<div class="calend">';
    /* 월간 캘린더 카드 */
    h += '<div class="cal-card">' +
      '<div class="cal-head">' +
        '<button type="button" class="cal-nav" data-act="cal-month" data-arg="-1" aria-label="이전 달">‹</button>' +
        '<b class="cal-title">' + year + '년 ' + month + '월</b>' +
        '<button type="button" class="cal-nav" data-act="cal-month" data-arg="1" aria-label="다음 달">›</button>' +
      '</div>' +
      '<div class="cal-wk">' + ["일", "월", "화", "수", "목", "금", "토"].map(function (w, i) { return '<span class="' + (i === 0 ? "sun" : (i === 6 ? "sat" : "")) + '">' + w + '</span>'; }).join("") + '</div>' +
      '<div class="cal-grid">' + cells.map(function (d) {
        if (d == null) return "<span></span>";
        var isToday = today.getFullYear() === year && today.getMonth() + 1 === month && today.getDate() === d;
        var isSel = d === sel;
        var hasEnd = !!(ev.ends[d] && ev.ends[d].length), hasStart = !!(ev.starts[d] && ev.starts[d].length);
        return '<button type="button" class="cal-day' + (isToday ? " today" : "") + (isSel && !isToday ? " sel" : "") + '" data-act="cal-day" data-arg="' + d + '" aria-label="' + month + '월 ' + d + '일">' +
          '<span class="cd-n">' + d + '</span>' +
          '<span class="cd-dots">' + (hasEnd ? '<i class="dot end"></i>' : "") + (hasStart ? '<i class="dot start"></i>' : "") + '</span>' +
        '</button>';
      }).join("") + '</div>' +
      '<div class="cal-legend"><span><i class="dot end"></i> 마감일</span><span><i class="dot start"></i> 시작일</span></div>' +
    '</div>';
    /* 선택한 날 일정 */
    var dows = ["일", "월", "화", "수", "목", "금", "토"];
    var selDate = new Date(year, month - 1, sel);
    var isTodaySel = today.getFullYear() === year && today.getMonth() + 1 === month && today.getDate() === sel;
    var ends = ev.ends[sel] || [], starts = ev.starts[sel] || [];
    h += '<div class="cal-daycard">' +
      '<div class="cdh"><b>' + month + '월 ' + sel + '일 (' + dows[selDate.getDay()] + ')' + (isTodaySel ? " · 오늘" : "") + '</b><span>' + ((ends.length + starts.length) ? (ends.length + starts.length) + "건" : "") + '</span></div>' +
      ((ends.length + starts.length)
        ? ends.map(function (it) { return calEventRow(it, true); }).join("") + starts.map(function (it) { return calEventRow(it, false); }).join("")
        : '<p class="cal-none">이 날은 예정된 일정이 없어요.</p>') +
    '</div>';
    /* 마감 알림 기준 */
    h += '<div class="cal-alert">' +
      '<div class="ca-h"><b>🔔 마감 알림 기준</b><button type="button" class="switch' + (alertsOn ? " on" : "") + '" data-act="sched-alert" role="switch" aria-checked="' + alertsOn + '" aria-label="마감 알림"></button></div>' +
      '<div class="ca-chips"><i>🔔 7일 전</i><i>🔔 3일 전</i><i>🔔 1일 전</i><i>🔔 당일</i></div>' +
      '<p>수첩에 담은 혜택과 2027 일정을 마감 7일·3일·1일 전과 당일에 알려드려요. (기기 알림 · 서버 저장 0)</p>' +
      '<div class="ca-foot"><button type="button" data-act="push" data-arg="schedule">2027 일정 전체 보기 →</button><span>일정 ' + totalSched + '건</span></div>' +
    '</div>';
    h += '<p class="disc">2027 복지 접수 일정 ' + totalSched + '건 기준 · 확정/예상 구분 표시 · 최종 일정은 공식 공고를 확인하세요.<br>' + esc(AW.CONS.COPYRIGHT) + '</p>';
    h += '</div>';
    return h;
  }

  /* ═══════════════════════ 내 수첩 (v2.6 · 관심 → 준비중 → 신청완료 → 수령완료 · localStorage) ═══════════════════════ */
  function notebookHTML() {
    var prof = AW.activeProfile();
    var all = S.programs.filter(function (p) { return AW.noteHas(p.id); });
    var counts = AW.noteCounts();
    var list = noteFilter ? all.filter(function (p) { return (AW.noteStageOf(p.id) || "interest") === noteFilter; }) : all;
    list.sort(function (a, b) {
      return (AW.noteStageIdx(AW.noteStageOf(b.id) || "interest") - AW.noteStageIdx(AW.noteStageOf(a.id) || "interest")) || ((b.hot ? 1 : 0) - (a.hot ? 1 : 0)) || a.title.localeCompare(b.title, "ko");
    });
    var h = '<div class="notebook">';
    /* 가족(내 조건) 칩 */
    h += '<div class="nb-family">' + ["me", "mom", "child"].map(function (id) {
        var p = S.profiles.items[id], on = S.profiles.active === id;
        return '<button type="button" class="nb-person' + (on ? " on" : "") + '" data-act="switch-profile" data-arg="' + id + '"><span class="np-ic">👤</span><b>' + esc(p.label) + '</b></button>';
      }).join("") +
      '<button type="button" class="nb-person nb-add" data-act="mem-add"><span class="np-ic">＋</span><b>가족</b></button></div>';
    /* 내 조건 카드 */
    h += '<div class="nb-cond"><div class="nb-cond-h"><b>' + esc(prof.label) + ' 조건</b><button type="button" data-act="push" data-arg="match">조건 수정</button></div>' +
      '<p>' + esc(AW.profileEmpty(prof) ? "아직 조건을 넣지 않았어요 — 조건을 넣으면 맞는 지원금만 보여드려요." : AW.profileSummary(prof)) + '</p></div>';
    /* 진행 단계 요약 = 필터 */
    h += '<div class="nb-stages">' + AW.NOTE_STAGES.map(function (st) {
        var on = noteFilter === st.key;
        return '<button type="button" class="nb-st' + (on ? " on" : "") + '" data-act="note-filter" data-arg="' + st.key + '"><span>' + st.emoji + ' ' + esc(st.label) + '</span><b>' + (counts[st.key] || 0) + '</b></button>';
      }).join("") + '</div>';
    if (!all.length) {
      h += '<div class="nb-empty"><div class="nb-empty-ic" aria-hidden="true">📖</div><b>아직 담은 혜택이 없어요</b><p>관심 있는 혜택을 담으면 마감 전에 알려드려요.</p>' +
        '<button type="button" class="nb-go" data-act="push" data-arg="match">맞춤 혜택 보러 가기</button>' +
        '<button type="button" class="nb-go2" data-act="tab" data-arg="find">혜택 찾아보기</button></div>';
    } else {
      h += '<div class="nb-list">' + list.map(function (p) {
        var stage = AW.noteStageOf(p.id) || "interest";
        var cur = AW.noteStageIdx(stage);
        var dl = p.deadlineLabel ? '<span class="nb-dl">' + esc(p.deadlineLabel) + '</span>' : "";
        return '<div class="nb-item">' +
          '<button type="button" class="nb-main" data-open="' + esc(p.id) + '">' +
            '<span class="nb-badges">' + badgeList(p) + dl + '</span>' +
            '<b class="nb-t">' + esc(p.title) + '</b>' +
            '<small>' + esc(p.org) + ' · ' + esc(regionShort(p)) + '</small>' +
          '</button>' +
          '<div class="nb-prog" role="group" aria-label="진행 단계">' + AW.NOTE_STAGES.map(function (st, i) {
            return '<button type="button" class="nb-step' + (i === cur ? " on" : "") + (i < cur ? " done" : "") + '" data-act="note-stage" data-arg="' + esc(p.id + "|" + st.key) + '" aria-pressed="' + (i === cur) + '">' + esc(st.label) + '</button>';
          }).join("") +
          '<button type="button" class="nb-x" data-act="note-del" data-arg="' + esc(p.id) + '" aria-label="수첩에서 빼기">✕</button></div>' +
        '</div>';
      }).join("") + '</div>';
      if (!list.length) h += '<div class="empty" style="margin:10px 0 0"><b>이 단계에 담긴 혜택이 없어요</b>다른 단계를 눌러 보세요.</div>';
    }
    h += '<div class="nb-foot"><button type="button" class="btn-outline" data-act="push" data-arg="fav">웹앱 안내 · 저장 방식</button></div>';
    h += '<p class="disc">내 수첩·내 조건·가족 명부는 이 기기(localStorage)에만 저장돼요 · 로그인 0 · 서버 저장 0<br>' + esc(AW.CONS.COPYRIGHT) + '</p>';
    h += '</div>';
    return h;
  }

  var screens = { home: homeHTML, find: findHTML, match: matchHTML, wallet: walletHTML, tools: toolsHTML,
    merchant: merchantHTML, refund: refundHTML, checker: checkerHTML, draft: draftHTML, schedule: scheduleHTML, faq: faqHTML, fav: favHTML, hidden: hiddenHTML,
    calendar: calendarHTML, notebook: notebookHTML };

  /* ═══════════════════════ 상세 시트 ═══════════════════════ */
  function sheetHTML(p) {
    var oLv = AW.OVERLAP[p.overlapLevel] ? p.overlapLevel : "CHECK";
    var docs = p.documents || [], tips = p.rejectionTips || [];
    var applyUrl = AW.safeUrl(p.applyUrl), offUrl = AW.safeUrl(p.officialUrl);
    var h = "";
    h += '<div class="sheet-head"><div class="badges">' + badgeList(p) + "</div>" +
      '<h2 id="sheetTitle">' + esc(p.title) + "</h2>" +
      '<div class="sheet-org">' + esc(p.org) + " · " + esc(regionLabel(p)) + "</div></div>";
    var phS = AW.progPhase(p);
    if (phS.key === "ended") {
      var ey = phS.endedOn ? phS.endedOn.getFullYear() : 2026, wOnS = AW.isWatched(p.id);
      h += '<div class="waitbox"><div class="wt">⏳ ' + ey + " 시즌 마감 · " + (ey + 1) + " 새 공고 대기 중</div>" +
        '<div class="ws">' + esc(AW.waitPeriodLabel(phS)) + " · 공식 2027 일정이 나오면 자동으로 갱신돼요</div>" +
        '<div class="wr">원본 기간: ' + esc(p.applyPeriod || p.deadlineLabel || "-") + "</div>" +
        '<button type="button" class="watch-btn big' + (wOnS ? " on" : "") + '" data-watch2027="' + esc(p.id) + '" aria-pressed="' + (wOnS ? "true" : "false") + '">' + watchBtnLabel(wOnS) + "</button>" +
        '<div class="wnote">웹앱은 백그라운드 푸시가 지원되지 않아, 앱을 열 때 맨 위 알림함으로 바로 알려드려요.</div></div>';
    }
    if (p.tentative) h += '<div class="soon-note">🕒 업데이트 예정 — 아직 공고 전인 시행 예정 제도예요. 확정 공고가 나오면 이 내용이 업데이트돼요.</div>';
    if (p.eventBased && !p.tentative) h += '<div class="event-note">ℹ️ 출산·질병·사고·실직 등 해당 상황이 있을 때 신청하는 지원금이에요.</div>';
    if (p.deadlineLabel || p.deadline) h += '<div style="margin-top:10px"><span class="badge badge-dday">⏰ ' + esc(p.deadlineLabel || p.deadline) + "</span></div>";
    h += '<div class="sheet-sum">' + esc(p.summary) + "</div>";
    h += '<div class="sec"><h4>💰 지원 내용</h4><div class="box"><p>' + esc(p.benefit) + "</p></div></div>";
    h += '<div class="sec"><h4>✅ 자격 조건</h4><div class="box"><p>' + esc(p.eligibility) + "</p>" +
      (p.incomeNote ? '<p class="subline"><b>소득 기준</b>' + esc(p.incomeNote) + "</p>" : "") + "</div></div>";
    h += '<div class="sec"><h4>🔁 중복 수급 주의</h4><div class="overlap ' + oLv + '"><b>' + esc(AW.OVERLAP[oLv] || oLv) + "</b><br>" + esc(p.overlapNote) + "</div></div>";
    h += '<div class="sec"><h4>📄 필요 서류</h4><div class="box"><ul>' + docs.map(function (d) { return "<li>" + esc(d) + "</li>"; }).join("") + "</ul></div></div>";
    h += '<div class="sec"><h4>📝 신청 방법</h4><div class="box kv">';
    h += "<span>신청 방법</span><div>" + esc(p.applyMethod) + "</div>";
    h += "<span>신청 기간</span><div>" + esc(p.applyPeriod) + (p.deadlineLabel ? '<em class="tag">' + esc(p.deadlineLabel) + "</em>" : "") + "</div>";
    if (p.reviewPeriod) h += "<span>심사 기간</span><div>" + esc(p.reviewPeriod) + "</div>";
    if (p.paymentTiming) h += "<span>지급 시기</span><div>" + esc(p.paymentTiming) + "</div>";
    if (p.applyEmail) h += "<span>이메일</span><div>" + esc(p.applyEmail) + "</div>";
    if (p.applyFax) h += "<span>팩스</span><div>" + esc(p.applyFax) + "</div>";
    h += "</div></div>";
    if (tips.length) h += '<div class="sec"><h4>💡 탈락 대비 팁</h4><div class="box"><ul>' + tips.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul></div></div>";
    h += '<div class="sec"><h4>📍 출처 · 확인일</h4><div class="box src">' +
      "<p>" + esc(p.sourceName) + "</p>" +
      '<p class="subline">확인일 ' + esc(p.checkedDate) + " · 지역 " + esc(regionLabel(p)) + "</p>" +
      (applyUrl ? '<p class="url"><a href="' + esc(applyUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(applyUrl) + "</a></p>" : "") +
      (offUrl && offUrl !== applyUrl ? '<p class="url"><a href="' + esc(offUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(offUrl) + "</a></p>" : "") +
      "</div></div>";
    h += '<p class="sheet-disc">참고용 정보예요. 최종 자격·금액은 공식 기관의 심사로 결정돼요.</p>';
    return h;
  }
  function sheetActionsHTML(p) {
    var on = !!S.favs[p.id];
    var url = AW.safeUrl(p.applyUrl) || AW.safeUrl(p.officialUrl);
    return '<button type="button" class="btn-fav' + (on ? " on" : "") + '" data-fav="' + esc(p.id) + '" aria-pressed="' + on + '">' + favLabel(on) + "</button>" +
      '<button type="button" class="btn-draft" data-act="sheet-draft" data-arg="' + esc(p.id) + '">✎ 사유서</button>' +
      (url ? '<a class="btn-go" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">공식 사이트 ↗</a>' : "");
  }
  function curKey() { return S.sub ? ("sub:" + S.sub) : ("tab:" + S.tab); }
  function showSheet(kind, arg, html, actions) {
    var first = (sheetKind !== kind);
    sheetKind = kind; sheetArg = arg || null;
    $("#sheetScroll").innerHTML = html;
    $("#sheetActions").innerHTML = actions || "";
    $("#sheetScroll").scrollTop = 0;
    $("#backdrop").classList.add("on"); $("#sheet").classList.add("open");
    document.body.classList.add("locked");
    if (first) { try { history.pushState({ sheet: kind, id: arg || null, key: curKey() }, ""); } catch (e) {} }
  }
  function hideSheetDom() {
    $("#backdrop").classList.remove("on"); $("#sheet").classList.remove("open");
    document.body.classList.remove("locked"); sheetKind = null; sheetArg = null;
  }
  function closeSheet(fromPop) {
    if (!sheetKind) return;
    hideSheetDom();
    if (!fromPop) { try { history.back(); } catch (e) {} }
  }
  function openSheet(id) {
    var p = S.byId[id]; if (!p) return;
    showSheet("program", id, sheetHTML(p), sheetActionsHTML(p));
  }
  function updateSheetActions() {
    if (sheetKind === "program" && sheetArg && S.byId[sheetArg]) $("#sheetActions").innerHTML = sheetActionsHTML(S.byId[sheetArg]);
  }

  /* ── AI 답변 시트 ── */
  function openAISheet(q) {
    var ans = AW.aiAnswerOf(q);
    S.ai.answer = ans;
    var h = '<div class="sheet-head"><div class="badges"><span class="badge badge-hot">복지 AI · 앱 DB 검색</span><span class="badge badge-event">무료 · 오프라인 · 질문 저장 안 함</span></div>' +
      '<h2 id="sheetTitle">“' + esc(q) + '”</h2></div>' +
      '<div class="sheet-sum">' + esc(ans.conclusion) + "</div>";
    if (ans.intents && ans.intents.length) {
      h += '<div class="chips wrap" style="margin-top:8px">' + ans.intents.map(function (it) {
        return '<span class="ai-intent">#' + esc(it.label) + "</span>";
      }).join("") + "</div>";
    }
    if (ans.programs.length && !ans.recommendedFallback) {
      h += '<div class="sec"><h4>⚡ 핵심 요약</h4><div class="ai-kv">';
      h += '<div><small>💰 핵심 금액·지원 내용</small><p>' + esc(ans.amount) + "</p></div>";
      h += '<div><small>🎯 대상</small><p>' + esc(ans.target) + "</p></div>";
      h += '<div><small>📍 신청처</small><p>' + esc(ans.org) + (ans.applyWhere ? " · " + esc(ans.applyWhere) : "") + "</p></div>";
      h += '<div><small>🗓 신청 기간</small><p>' + esc(ans.applyPeriod || "-") + (ans.deadlineLabel ? " · " + esc(ans.deadlineLabel) : "") + "</p></div>";
      h += "</div>";
      if (ans.note) h += '<div class="ai-note">⚠️ ' + esc(ans.note) + "</div>";
      h += "</div>";
      h += '<div class="sec"><h4>' + (ans.recommendedFallback ? ('📌 이런 복지를 먼저 확인해 보세요 (상황별 TOP ' + ans.programs.length + ')') : ('📌 관련 지원금 ' + ans.programs.length + '건 <span style="color:var(--muted);font-weight:700">· 전체 ' + (ans.total || ans.programs.length) + '건 중 핵심</span>')) + '</h4>' + ans.programs.map(function (p) {
        return '<button type="button" class="ai-prog" data-act="sheet-prog" data-arg="' + esc(p.id) + '">' +
          '<div class="tx"><b>' + esc(p.title) + "</b><small>" + esc(p.org) + " · " + esc((CAT[p.category] || {}).label || "") + (p.deadlineLabel ? " · " + esc(p.deadlineLabel) : "") + "</small>" +
          "<em>" + esc(AW.aiBrief(p.benefit || p.summary, 66)) + "</em></div>" +
          '<span class="go">상세 →</span></button>';
      }).join("") + "</div>";
      if (!ans.recommendedFallback) h += '<button type="button" class="big-go" data-act="ai-find-more" data-arg="' + esc(q) + '" style="margin-top:8px">찾기에서 ‘' + esc(q) + "’ 전체 결과 보기 →</button>";
    } else {
      h += '<div class="sec"><h4>💡 이렇게 물어보세요</h4><div class="box"><p>예: “한부모가족 지원금 뭐 있어?”, “홍길동은행 긴급생계비 받을 수 있어?”, “청년 월세 지원 받을 수 있나요?”처럼 조건이나 지원금 이름을 넣어 물어보세요.</p></div></div>';
    }
    if (ans.faq) {
      h += '<div class="sec"><h4>💬 관련 FAQ · ' + esc(ans.faq.category) + '</h4><div class="box"><p><b>' + esc(ans.faq.question) + "</b></p><p>" + esc(ans.faq.answer) + "</p></div></div>";
    }
    h += '<div class="sec"><h4>📍 출처</h4><div class="box src"><p>' + esc(ans.sourceNote) + "</p></div></div>" +
      '<div class="sec"><h4>💬 다른 질문 해보기</h4><div class="chips wrap" style="margin-top:2px">' + AW.SUGGESTED_QUESTIONS.filter(function (x) { return x !== q; }).map(function (x) {
        return '<button type="button" class="chip sm" data-act="ai-chip" data-arg="' + esc(x) + '">' + esc(x) + "</button>";
      }).join("") + "</div></div>" +
      '<p class="sheet-disc">앱 DB(' + S.programs.length + '건 + 복아힘 FAQ)에서만 찾았어요 · 유료 AI 키 없이 기기 안에서 계산 · 질문 내용은 저장하지 않아요. 참고용 정보이며 최종 자격은 공식 기관 심사로 결정돼요.</p>';
    showSheet("ai", q, h, '<button type="button" class="btn-fav" data-act="close-sheet">닫기</button><button type="button" class="btn-go" data-act="sheet-match">3초 내 조건으로 찾기 →</button>');
  }

  /* ── 지원금 선택 시트 (사유서) ── */
  function pickerHTML() {
    return '<div class="sheet-head"><h2 id="sheetTitle">지원금 선택</h2><div class="sheet-org">' + S.programs.length + "건에서 골라 보세요</div></div>" +
      '<div class="search in-card" style="margin-top:10px">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>' +
      '<input id="pickQ" type="text" autocomplete="off" placeholder="이름·키워드·초성 검색" aria-label="지원금 검색" /></div>' +
      '<div id="pickList" style="margin-top:10px"></div>';
  }
  function renderPickList(q) {
    var box = $("#pickList"); if (!box) return;
    var list = S.programs;
    if (q && q.trim()) { var qq = q.trim(); list = S.programs.filter(function (p) { return AW.searchMatches(p, qq); }); }
    list = list.slice().sort(function (a, b) { return ((b.hot ? 1 : 0) - (a.hot ? 1 : 0)) || a.title.localeCompare(b.title, "ko"); }).slice(0, 60);
    box.innerHTML = list.map(function (p) {
      return '<button type="button" class="tool" style="margin-top:6px" data-act="draft-set-prog" data-arg="' + esc(p.id) + '">' +
        '<div class="tx"><b>' + esc(p.title) + "</b><small>" + esc(p.org) + " · " + esc((CAT[p.category] || {}).label || "") + "</small></div>" +
        '<span class="go">선택</span></button>';
    }).join("") || '<div class="empty"><b>검색 결과가 없어요</b>다른 검색어로 찾아보세요.</div>';
  }
  function openPicker() {
    showSheet("picker", null, pickerHTML(), '<button type="button" class="btn-fav" data-act="close-sheet" style="flex:1">닫기</button>');
    renderPickList("");
  }

  /* ── 사용 내역 추가 시트 ── */
  function usageSheetHTML() {
    var ud = S.uDraft, rv = AW.wResolve(ud.type);
    var h = '<div class="sheet-head"><h2 id="sheetTitle">사용 내역 추가</h2><div class="sheet-org">' + rv.emoji + " " + esc(rv.title) + " · 남은 " + esc(AW.won(AW.wRemaining(ud.type))) + "</div></div>";
    h += '<div class="sec"><h4>금액 (원)</h4><div class="field"><input id="uAmt" type="number" inputmode="numeric" placeholder="예: 9500" /></div></div>';
    h += '<div class="sec"><h4>메모</h4><div class="field"><input id="uMemo" type="text" placeholder="예: 김밥천국 점심" /></div></div>';
    h += '<div class="sec"><h4>날짜</h4><div class="field"><input id="uDate" type="date" value="' + esc(AW.isoOf(AW.todayD())) + '" /></div></div>';
    h += '<div class="sec"><h4>종류</h4><div class="chips wrap" style="margin-top:6px">' + Object.keys(AW.USECAT).map(function (k) {
      return '<button type="button" class="chip sm' + (ud.cat === k ? " on" : "") + '" data-act="u-cat" data-arg="' + k + '">' + AW.USECAT[k][1] + " " + AW.USECAT[k][0] + "</button>";
    }).join("") + "</div></div>";
    if (S.wallet.members.length) {
      h += '<div class="sec"><h4>가구원 (선택)</h4><div class="chips wrap" style="margin-top:6px">' +
        '<button type="button" class="chip sm' + (!ud.memberId ? " on" : "") + '" data-act="u-member" data-arg="">공통</button>' +
        S.wallet.members.map(function (m) {
          return '<button type="button" class="chip sm' + (ud.memberId === m.id ? " on" : "") + '" data-act="u-member" data-arg="' + esc(m.id) + '">' + esc(AW.aliasOf(m)) + "</button>";
        }).join("") + "</div></div>";
    }
    h += '<p class="sheet-disc">사용 내역은 이 기기에만 저장돼요. 공식 잔액은 ‘공식 잔액 확인’으로 조회하세요.</p>';
    return h;
  }
  function renderUsageSheet() {
    showSheet("usage", S.uDraft.type, usageSheetHTML(),
      '<button type="button" class="btn-fav" data-act="close-sheet" style="flex:1">취소</button><button type="button" class="btn-go" data-act="u-save">추가하기</button>');
  }

  /* ── 가구원 시트 ── */
  function memberSheetHTML() {
    var m = S.memberDraft;
    function chips(field, list) {
      return list.map(function (x) {
        var key = Array.isArray(x) ? x[0] : x, lab = Array.isArray(x) ? x[1] : x;
        return '<button type="button" class="chip sm' + (String(m[field]) === String(key) ? " on" : "") + '" data-act="mem-set" data-arg="' + field + ":" + esc(key) + '">' + esc(lab) + "</button>";
      }).join("");
    }
    var h = '<div class="sheet-head"><h2 id="sheetTitle">' + (m.id ? "가구원 수정" : "가구원 추가") + '</h2><div class="sheet-org">자녀·영아별 바우처 금액 자동 합산에 쓰여요</div></div>';
    h += '<div class="sec"><h4>이름·별칭 (선택)</h4><div class="field"><input id="memAlias" type="text" maxlength="12" placeholder="예: 첫째" value="' + esc(m.alias) + '" /></div></div>';
    h += '<div class="sec"><h4>관계</h4><div class="chips wrap" style="margin-top:6px">' + chips("relation", Object.keys(AW.REL).map(function (k) { return [k, AW.REL[k]]; })) + "</div></div>";
    h += '<div class="sec"><h4>생년월일</h4><div style="display:grid;grid-template-columns:1.3fr 1fr 1fr;gap:6px">' +
      '<div class="field"><input id="memYear" type="number" inputmode="numeric" placeholder="년(예: 2013)" value="' + (m.birthYear || "") + '" /></div>' +
      '<div class="field"><input id="memMonth" type="number" inputmode="numeric" placeholder="월" value="' + (m.birthMonth || "") + '" /></div>' +
      '<div class="field"><input id="memDay" type="number" inputmode="numeric" placeholder="일" value="' + (m.birthDay || "") + '" /></div>' +
      "</div><div class=\"msub\">연·월·일을 모두 넣으면 영아(만 2세 미만)·출생 60일 D-day를 정확히 계산해요.</div></div>";
    h += '<div class="sec"><h4>학교급</h4><div class="chips wrap" style="margin-top:6px">' + chips("schoolLevel", Object.keys(AW.SCHOOL).map(function (k) { return [k, AW.SCHOOL[k]]; })) + "</div></div>";
    h += '<div class="sec"><h4>성별 (자녀)</h4><div class="chips wrap" style="margin-top:6px">' + chips("sex", Object.keys(AW.SEX).map(function (k) { return [k, AW.SEX[k]]; })) + "</div></div>";
    h += '<div class="sec"><div class="chips wrap">' +
      '<button type="button" class="chip sm chip-check' + (m.disabled ? " on" : "") + '" data-act="mem-toggle" data-arg="disabled">장애</button>' +
      '<button type="button" class="chip sm chip-check' + (m.lowPopulationRegion ? " on" : "") + '" data-act="mem-toggle" data-arg="lowPopulationRegion">인구감소지역</button>' +
      "</div></div>";
    return h;
  }
  function renderMemberSheet() {
    var acts = (S.memberDraft && S.memberDraft.id ? '<button type="button" class="btn-fav" data-act="mem-del" style="flex:1;color:var(--danger)">삭제</button>' : '<button type="button" class="btn-fav" data-act="close-sheet" style="flex:1">취소</button>') +
      '<button type="button" class="btn-go" data-act="mem-save">저장</button>';
    showSheet("member", S.memberDraft.id || null, memberSheetHTML(), acts);
  }
  function syncMemberInputs() {
    if (!S.memberDraft) return;
    var a = $("#memAlias"); if (a) S.memberDraft.alias = a.value.slice(0, 12);
    var y = $("#memYear"); if (y) S.memberDraft.birthYear = parseInt(AW.digitsOnly(y.value), 10) || 0;
    var mo = $("#memMonth"); if (mo) S.memberDraft.birthMonth = parseInt(AW.digitsOnly(mo.value), 10) || 0;
    var da = $("#memDay"); if (da) S.memberDraft.birthDay = parseInt(AW.digitsOnly(da.value), 10) || 0;
  }

  /* ── 인앱 알림함 시트 (v2.2) ── */
  function watchBtnLabel(on) { return on ? "✓ 알림 신청됨" : "🔔 2027 알림받기"; }
  function syncWatchButtons(id) {
    var on = AW.isWatched(id);
    $all('[data-watch2027="' + id + '"]').forEach(function (b) {
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.innerHTML = watchBtnLabel(on);
      var it = b.closest(".witem"); if (it) it.classList.toggle("watched", on);
    });
    var wn = $("#waitWatchN"); if (wn) wn.textContent = AW.watchCount() + "건";
  }
  function notifRowHTML(it) {
    var tags = "";
    if (it.gold) tags += '<span class="ntag gold">' + esc(it.gold) + "</span>";
    if (it.tag) tags += '<span class="ntag ' + esc(it.tagCls || "new") + '">' + esc(it.tag) + "</span>";
    return '<button type="button" class="nrow' + (it.read ? " read" : "") + (it.group === "watchopen" ? " hotopen" : "") + '" data-act="notif-open" data-arg="' + esc(it.id) + '">' +
      '<span class="nic" aria-hidden="true">' + esc(it.icon) + "</span>" +
      '<span class="ntx">' + (tags ? '<span class="ntags">' + tags + "</span>" : "") + "<b>" + esc(it.title) + (it.read ? "" : '<i class="ndot" aria-label="안 읽음"></i>') + "</b>" +
      "<small>" + esc(it.body) + "</small><em>" + esc(it.meta) + "</em></span>" +
      '<span class="narr" aria-hidden="true">→</span></button>';
  }
  function waitRowHTML(w) {
    var p = w.p, ph = w.ph, priv = p.orgType === "PRIVATE";
    return '<div class="witem' + (w.watched ? " watched" : "") + '">' +
      '<button type="button" class="wmain" data-open="' + esc(p.id) + '">' +
        '<span class="wttl">' + (priv ? '<span class="ntag gold">민간·핵심</span>' : "") + esc(p.title) + "</span>" +
        '<span class="wsub">⏳ 2027 새 공고 대기 · ' + esc(AW.waitPeriodLabel(ph)) + "</span>" +
        '<span class="wref">원본 기간: ' + esc(AW.progRefText(p)) + "</span>" +
      "</button>" +
      '<button type="button" class="watch-btn wbtn' + (w.watched ? " on" : "") + '" data-watch2027="' + esc(p.id) + '" aria-pressed="' + (w.watched ? "true" : "false") + '">' + watchBtnLabel(w.watched) + "</button>" +
    "</div>";
  }
  function wait2027HTML() {
    var list = AW.notifWaitList();
    if (!list.length) return "";
    var watchedN = list.filter(function (w) { return w.watched; }).length;
    var privN = list.filter(function (w) { return w.p.orgType === "PRIVATE"; }).length;
    return '<details class="wait2027" id="wait2027Box"><summary>' +
      '<span class="ws-t">⏳ 2027 새 공고 대기 중 <b>' + list.length + "건</b></span>" +
      '<span class="ws-s">민간·기업·사단법인 ' + privN + '건 먼저 · 🔔 알림 신청 <b id="waitWatchN">' + watchedN + "건</b></span>" +
      "</summary>" +
      '<div class="wnote" style="margin:8px 2px 0">웹앱은 백그라운드 푸시가 지원되지 않아, 앱을 열 때 맨 위 알림함으로 바로 알려드려요.</div>' +
      '<div class="wlist">' + list.map(waitRowHTML).join("") + "</div></details>";
  }
  function notifCondHTML() {
    var prof = AW.activeProfile();
    if (AW.profileEmpty(prof)) {
      return '<button type="button" class="notif-cta" data-act="notif-go-match">3초 내 조건 고르면 나한테 맞는 알림만 떠요 →</button>';
    }
    var on = !!S.notifMine;
    return '<div class="notif-cond">' +
      '<button type="button" class="nchip' + (on ? " on" : "") + '" data-act="notif-mine" data-arg="on" aria-pressed="' + on + '">내 조건만</button>' +
      '<button type="button" class="nchip' + (!on ? " on" : "") + '" data-act="notif-mine" data-arg="off" aria-pressed="' + (!on) + '">전체 보기</button>' +
      '<span class="ncsub">' + esc(AW.profileSummary(prof)) + " 기준</span></div>";
  }
  function notifSheetHTML() {
    var items = AW.notifAll();
    var unread = items.filter(function (x) { return !x.read; }).length;
    var mineOn = AW.notifMineOn();
    var ns = AW.notifNewSummary();
    var h = '<div class="sheet-head"><div class="badges"><span class="badge badge-hot">🔔 알림함</span><span class="badge badge-event">기기에서 자동 계산 · 백그라운드 푸시 0</span></div>' +
      '<h2 id="sheetTitle">알림</h2><div class="sheet-org">안 읽은 알림 ' + unread + "건" + (mineOn ? " · 내 조건만" : "") + " · 지원금 " + S.programs.length + "건·2027 일정·지갑 D-day 기준</div></div>";
    h += notifCondHTML();
    if (!items.length) {
      h += '<div class="empty" style="margin:16px 0 0"><b>새 알림이 없어요</b>' + (mineOn ? "내 조건에 맞는 알림이 지금은 없어요 — ‘전체 보기’로 바꾸면 모든 알림을 볼 수 있어요." : "지원금 데이터를 불러오는 중이거나 지금 챙길 알림이 없어요.") + "</div>";
    }
    var waitDone = false, hasPrivate = items.some(function (x) { return x.group === "private"; });
    AW.NOTIF_GROUPS.forEach(function (g) {
      var list = items.filter(function (x) { return x.group === g.key; });
      if (list.length) {
        var gUnread = list.filter(function (x) { return !x.read; }).length;
        h += '<div class="sec"><h4>' + esc(g.icon) + " " + esc(g.label) + " " + list.length + "건" +
          (gUnread ? ' · <span style="color:var(--danger)">안 읽음 ' + gUnread + "건</span>" : "") + "</h4>";
        if (g.key === "private") h += '<div class="gnote">💛 민간·기업·사단법인 공고는 자동신청이 안 되는 경우가 많아요 — 열리면 바로 챙기세요!</div>';
        h += list.map(notifRowHTML).join("");
        if (g.key === "private") {
          h += '<button type="button" class="notif-all-link" data-act="notif-newlist">새 지원금 ' + ns.total + "건 모아 보기 (진행 " + ns.active + " · 지난 회차 " + ns.ended + ") →</button>";
          if (ns.ended) h += '<div class="notif-note">이미 지난 2026 회차 ' + ns.ended + "건은 알림에서 뺐어요 — 2027 새 회차가 열리면 자동으로 다시 알려드려요!</div>";
        }
        h += "</div>";
      }
      if (!waitDone && (g.key === "private" || (g.key === "watchopen" && !hasPrivate))) { h += wait2027HTML(); waitDone = true; }
    });
    if (!waitDone) h += wait2027HTML();
    h += '<p class="sheet-disc">알림은 이 기기에서 지원금 ' + S.programs.length + '건·2027 일정·지갑 D-day로 자동 계산해요. 웹앱은 백그라운드 푸시가 지원되지 않아, 앱을 열 때 맨 위 알림함으로 바로 알려드려요. 읽음·알림 신청 상태는 이 기기에만 저장돼요.</p>';
    return h;
  }
  function refreshNotifBadge() {
    var n = AW.notifUnreadCount();
    $all(".bell-chip").forEach(function (b) {
      var badge = b.querySelector(".nbadge");
      if (badge) { badge.textContent = n > 99 ? "99+" : String(n); badge.hidden = n === 0; }
      b.setAttribute("aria-label", n ? "알림 " + n + "건 안 읽음 · 알림함 열기" : "알림함 열기");
    });
  }
  function bellHTML() {
    var n = AW.notifUnreadCount();
    return '<button type="button" class="bell-chip" data-act="notif-sheet" aria-label="' + (n ? "알림 " + n + "건 안 읽음 · 알림함 열기" : "알림함 열기") + '">🔔' +
      '<span class="nbadge"' + (n ? "" : " hidden") + ">" + (n > 99 ? "99+" : n) + "</span></button>";
  }
  function openNotifSheet() {
    showSheet("notif", null, notifSheetHTML(),
      '<button type="button" class="btn-fav" data-act="notif-read-all">모두 읽음</button><button type="button" class="btn-go" data-act="close-sheet">닫기</button>');
  }
  function openNotifItem(id) {
    var items = AW.notifAll(), it = null;
    for (var i = 0; i < items.length; i++) if (items[i].id === id) { it = items[i]; break; }
    if (!it) return;
    AW.notifMarkRead(id);
    var t = it.target || {};
    if (t.type === "program" && S.byId[t.programId]) {
      refreshNotifBadge();
      openSheet(t.programId);
      return;
    }
    hideSheetDom();
    refreshNotifBadge();
    if (t.type === "wallet") {
      S.tab = "wallet"; S.sub = null;
      try { history.replaceState({ key: "tab:wallet" }, ""); } catch (e) {}
      render(false);
      var el = document.getElementById("v-" + t.voucherType);
      if (el) setTimeout(function () {
        var y = el.getBoundingClientRect().top + window.scrollY - 66;
        window.scrollTo(0, Math.max(0, y));
      }, 80);
      return;
    }
    if (t.type === "schedule") {
      S.sched.month = t.month; S.tab = "home"; S.sub = "schedule";
      try { history.replaceState({ key: "sub:schedule" }, ""); } catch (e) {}
      render(false);
      return;
    }
    if (t.type === "newlist") {
      S.tab = "find"; S.sub = null; S.find.query = ""; S.find.filters = AW.freshFindFilters(); S.find.onlyNew = true; S.find.onlyMatched = false;
      try { history.replaceState({ key: "tab:find" }, ""); } catch (e) {}
      render(false);
      return;
    }
  }

  /* ═══════════════════════ 렌더 · 라우터 ═══════════════════════ */
  function topbarHTML() {
    var favN = Object.keys(S.favs).length;
    var right = '<div class="right">' + bellHTML() +
      '<button type="button" class="fav-chip" data-act="tab" data-arg="notebook" aria-label="내 수첩 열기">♥ <span>' + favN + "</span></button></div>";
    if (S.sub) {
      var meta = SUB_META[S.sub] || ["", ""];
      return '<div class="left"><button type="button" class="back" data-act="back" aria-label="뒤로 가기">←</button>' +
        '<div class="brand-t"><b>' + esc(meta[0]) + "</b><small>" + esc(meta[1]) + "</small></div></div>" + right;
    }
    if (S.tab === "home") {
      return '<div class="left"><div class="brand-ic">복</div><div class="brand-t"><b>세상의 모든 복지</b></div></div>' +
        '<div class="right">' + bellHTML() + '<span class="pill pill-honey">무료 · 광고 0</span></div>';
    }
    var t = TAB_META[S.tab] || ["", ""];
    var tsub = String(t[1]).replace("{N}", S.programs.length);
    return '<div class="left"><div class="brand-ic" style="background:linear-gradient(135deg,#FF9F1C,#FF8A2B)">복</div><div class="brand-t"><b>' + esc(t[0]) + "</b><small>" + esc(tsub) + "</small></div></div>" + right;
  }
  function refreshFavBadge() {
    var n = Object.keys(S.favs).length;
    var badge = $("#tabNoteN"); if (badge) { badge.textContent = n; badge.hidden = n === 0; }
  }
  function render(keepScroll) {
    var y = keepScroll ? window.scrollY : 0;
    $("#topbar").innerHTML = topbarHTML();
    var key = S.sub || S.tab;
    var fn = screens[key] || screens.home;
    $("#main").innerHTML = fn();
    $all("#tabbar button").forEach(function (b) {
      var on = !S.sub && b.getAttribute("data-tab") === S.tab;
      b.classList.toggle("on", on);
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    refreshFavBadge();
    refreshNotifBadge();
    if (key === "find") refreshFind();
    if (key === "merchant") refreshMerchant();
    if (keepScroll) window.scrollTo(0, y); else window.scrollTo(0, 0);
  }
  function tabFromHash() {
    var hsh = String(location.hash || "").replace(/^#\/?/, "").toLowerCase();
    if (!hsh) return null;
    if (hsh.indexOf("incident-") === 0) { var k = hsh.slice(9); if (AW.incidentOf(k)) return ["find", k]; }
    if (hsh === "calendar") return ["calendar", null];
    if (hsh === "notebook") return ["notebook", null];
    if (hsh === "find") return ["find", null];
    if (hsh === "home") return ["home", null];
    return null;
  }
  function goTab(tab) {
    if (sheetKind) hideSheetDom();
    S.tab = tab || "home"; S.sub = null;
    try { history.replaceState({ key: "tab:" + S.tab }, "", "#" + S.tab); } catch (e) {}
    render(false);
  }
  function push(sub) {
    if (sheetKind) hideSheetDom();
    S.sub = sub;
    try { history.pushState({ key: "sub:" + sub }, ""); } catch (e) {}
    render(false);
  }
  function back() { try { history.back(); } catch (e) { S.sub = null; render(true); } }
  function openSubFromSheet(sub) {
    hideSheetDom(); S.sub = sub;
    try { history.replaceState({ key: "sub:" + sub }, ""); } catch (e) {}
    render(false);
  }
  function applyKey(key) {
    if (!key) return;
    if (key.indexOf("sub:") === 0) { S.sub = key.slice(4); }
    else if (key.indexOf("tab:") === 0) { S.tab = key.slice(4); S.sub = null; }
    render(true);
  }

  /* ═══════════════════════ 액션 ═══════════════════════ */
  function toggleFav(id) {
    var p = S.byId[id]; if (!p) return;
    var on;
    if (S.favs[id]) { delete S.favs[id]; on = false; } else { S.favs[id] = 1; on = true; }
    AW.writeJSON(K.fav, Object.keys(S.favs));
    if (on) { AW.noteAdd(id); } else { AW.noteRemove(id); }
    toast(on ? "♥ 내 수첩에 담았어요 · 이 기기에만 저장돼요" : "찜을 해제했어요");
    render(true);
    updateSheetActions();
  }
  function runFindQuery(q) {
    S.tab = "find"; S.sub = null;
    S.find.query = q; S.find.filters = AW.freshFindFilters(); S.find.onlyNew = false; S.find.onlyMatched = false;
    try { history.replaceState({ key: "tab:find" }, ""); } catch (e) {}
    render(false);
  }
  function askAI() {
    var q = String(S.ai.query || "").trim();
    if (!q) { toast("궁금한 지원금을 적어 주세요"); return; }
    if (!S.dataLoaded) { toast("지원금 데이터를 불러오는 중이에요"); return; }
    openAISheet(q);
  }
  function setProfileField(field, value) {
    var p = AW.activeProfile();
    if (field === "interests") {
      var i = p.interests.indexOf(value);
      if (i !== -1) p.interests.splice(i, 1); else p.interests.push(value);
    } else if (field === "sido") {
      p.sido = value || null; p.sigungu = null; p.eupmyeondong = null;
    } else if (field === "sigungu") {
      p.sigungu = value || null; p.eupmyeondong = null;
    } else {
      p[field] = (value === "" ? null : value);
    }
    AW.saveProfiles();
    render(true);
  }
  function refreshFindAfterStateChange() { refreshFind(); }

  function clearFindFilters() {
    S.find.query = ""; S.find.filters = AW.freshFindFilters(); S.find.onlyNew = false; S.find.onlyMatched = false;
    S.find.shown = AW.PAGE;
    render(false);
  }

  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(t).then(function () { return true; }, function () { return legacyCopy(t); });
    }
    return Promise.resolve(legacyCopy(t));
  }
  function legacyCopy(t) {
    try {
      var ta = document.createElement("textarea");
      ta.value = t; ta.style.position = "fixed"; ta.style.top = "-1000px"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.focus(); ta.select();
      var ok = document.execCommand("copy"); ta.remove(); return ok;
    } catch (e) { return false; }
  }
  function printText(t) {
    $("#printArea").innerHTML = "<pre>" + esc(t) + "</pre>";
    try { window.print(); } catch (e) { toast("인쇄는 브라우저 메뉴의 ‘인쇄’를 이용해 주세요"); }
  }
  function saveTxt(t) {
    try {
      var p = draftProgram();
      var blob = new Blob(["\ufeff" + t], { type: "text/plain;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = AW.draftFileName(p ? p.title : "복지") + ".txt";
      document.body.appendChild(a); a.click();
      setTimeout(function () { try { URL.revokeObjectURL(a.href); a.remove(); } catch (e) {} }, 800);
      toast("파일로 저장했어요");
    } catch (e) { toast("저장을 지원하지 않는 브라우저예요"); }
  }

  var ACT = {
    "tab": function (a) { goTab(a); },
    "open-manwon": function () { try { window.open("../#blessing", "_blank", "noopener"); } catch (e) {} },
    "story-suggest": function () { /* <a href="../board.html?tab=suggest"> 기본 이동 */ },
    "scroll-ai": function () { var el = document.getElementById("aiCard"); if (el) { var y = el.getBoundingClientRect().top + window.scrollY - 62; window.scrollTo({ top: Math.max(0, y), behavior: "smooth" }); try { var inp = document.getElementById("aiQ"); if (inp) inp.focus({ preventScroll: true }); } catch (e) {} } },
    "push": function (a) { push(a); },
    "back": function () { back(); },
    "quick-tag": function (a) { runFindQuery(a); },
    "cat-tile": function (a) { S.tab = "find"; S.sub = null; S.find.query = ""; S.find.filters = AW.freshFindFilters(); S.find.filters.cat = a; S.find.onlyNew = false; S.find.onlyMatched = false; try { history.replaceState({ key: "tab:find" }, ""); } catch (e) {} render(false); },
    "open-count": function () {
      var p = AW.activeProfile();
      if (AW.profileEmpty(p)) { push("match"); return; }
      S.tab = "find"; S.sub = null; S.find.query = ""; S.find.filters = AW.freshFindFilters(); S.find.onlyNew = false; S.find.onlyMatched = true;
      try { history.replaceState({ key: "tab:find" }, ""); } catch (e) {} render(false);
    },
    "open-new": function () {
      S.tab = "find"; S.sub = null; S.find.query = ""; S.find.filters = AW.freshFindFilters(); S.find.onlyNew = true; S.find.onlyMatched = false;
      try { history.replaceState({ key: "tab:find" }, ""); } catch (e) {} render(false);
    },
    "matched": function () {
      S.tab = "find"; S.sub = null; S.find.query = ""; S.find.filters = AW.freshFindFilters(); S.find.onlyNew = false; S.find.onlyMatched = true;
      try { history.replaceState({ key: "tab:find" }, ""); } catch (e) {} render(false);
    },
    "switch-profile": function (a) { S.profiles.active = a; AW.saveProfiles(); render(true); },
    "dismiss-privacy": function () { S.privacySeen = true; AW.writeStr(K.seen, "1"); render(true); },
    "ai-ask": function () { askAI(); },
    "ai-chip": function (a) { S.ai.query = a; askAI(); },
    "ai-find-more": function (q) {
      hideSheetDom();
      S.tab = "find"; S.sub = null; S.find.query = q; S.find.filters = AW.freshFindFilters(); S.find.onlyNew = false; S.find.onlyMatched = false;
      try { history.replaceState({ key: "tab:find" }, ""); } catch (e) {}
      render(false);
    },
    "notif-sheet": function () { openNotifSheet(); },
    "notif-mine": function (a) {
      S.notifMine = (a !== "off");
      refreshNotifBadge();
      showSheet("notif", null, notifSheetHTML(),
        '<button type="button" class="btn-fav" data-act="notif-read-all">모두 읽음</button><button type="button" class="btn-go" data-act="close-sheet">닫기</button>');
    },
    "notif-go-match": function () { push("match"); },
    "notif-open": function (id) { openNotifItem(id); },
    "notif-read-all": function () {
      AW.notifMarkRead(AW.notifAll().map(function (x) { return x.id; }));
      refreshNotifBadge();
      showSheet("notif", null, notifSheetHTML(),
        '<button type="button" class="btn-fav" data-act="notif-read-all">모두 읽음</button><button type="button" class="btn-go" data-act="close-sheet">닫기</button>');
      toast("모두 읽음으로 표시했어요");
    },
    "notif-newlist": function () {
      hideSheetDom(); refreshNotifBadge();
      S.tab = "find"; S.sub = null; S.find.query = ""; S.find.filters = AW.freshFindFilters(); S.find.onlyNew = true; S.find.onlyMatched = false;
      try { history.replaceState({ key: "tab:find" }, ""); } catch (e) {}
      render(false);
    },
    "close-sheet": function () { closeSheet(false); },
    "sheet-prog": function (a) { openSheet(a); },
    "sheet-match": function () { openSubFromSheet("match"); },
    "sheet-draft": function (a) {
      S.draft.programId = a; S.draft.mode = "reason"; S.draft.out = ""; S.draft.autoOut = ""; AW.saveDraftReq();
      openSubFromSheet("draft");
    },
    "reload": function () { AW.loadData().catch(function () {}); },

    /* 매칭 */
    "match-profile": function (a) { S.profiles.active = a; AW.saveProfiles(); render(true); },
    "match-set": function (a) {
      var idx = a.indexOf(":"); var field = a.slice(0, idx), val = a.slice(idx + 1);
      var p = AW.activeProfile();
      if (field === "interests") { setProfileField(field, val); return; }
      if (field === "householdSize") { p.householdSize = (p.householdSize === parseInt(val, 10)) ? null : parseInt(val, 10); AW.saveProfiles(); render(true); return; }
      var cur = (field === "eupmyeondong") ? p.eupmyeondong : p[field];
      var next = (field === "eup" ? "" : val);
      if (field === "eup") {
        p.eupmyeondong = (p.eupmyeondong === (val || null)) ? null : (val || null);
        AW.saveProfiles(); render(true); return;
      }
      if (cur === (val === "" ? null : val)) val = ""; // 다시 누르면 해제
      setProfileField(field, val);
    },
    "match-clear": function () {
      var id = S.profiles.active, old = AW.activeProfile();
      S.profiles.items[id] = AW.newProfile(id, old.label); AW.saveProfiles(); render(true); toast("조건을 초기화했어요");
    },
    "match-open-results": function () {
      var p = AW.activeProfile();
      if (AW.profileEmpty(p)) { toast("조건을 하나 이상 골라 주세요"); return; }
      S.tab = "find"; S.sub = null; S.find.query = ""; S.find.filters = AW.freshFindFilters(); S.find.onlyNew = false; S.find.onlyMatched = true;
      try { history.replaceState({ key: "tab:find" }, ""); } catch (e) {} render(false);
    },

    /* 찾기 */
    "find-cat": function (a) { S.find.filters.cat = (S.find.filters.cat === a) ? "" : a; S.find.shown = AW.PAGE; refreshFind(); },
    "find-org": function (a) { S.find.filters.org = a; S.find.shown = AW.PAGE; refreshFind(); },
    "find-toggle-new": function () { S.find.onlyNew = !S.find.onlyNew; S.find.shown = AW.PAGE; refreshFind(); },
    "find-toggle-matched": function () {
      if (AW.profileEmpty(AW.activeProfile())) { toast("먼저 3초 찾기에서 조건을 넣어 주세요"); push("match"); return; }
      S.find.onlyMatched = !S.find.onlyMatched; S.find.shown = AW.PAGE; refreshFind();
    },
    "find-more": function () { S.find.shown += AW.PAGE; refreshFind(); },
    "find-reset": function () { clearFindFilters(); },

    /* 지갑 */
    "w-toggle": function (t) {
      var e = AW.wEntry(t);
      e.enabled = !e.enabled;
      if (e.enabled && e.allocated <= 0) e.allocated = (AW.VSPEC[t] || {}).defaultAmount || 0;
      AW.saveWallet(); render(true);
      toast(e.enabled ? "켰어요 · 남은 금액과 소멸 D-day가 합계에 반영돼요" : "꺼두었어요");
    },
    "w-region": function (s) { S.wallet.region = s; AW.saveWallet(); render(true); },
    "w-chip-amt": function (a) {
      var i = a.indexOf("|"); var t = a.slice(0, i), amt = parseInt(a.slice(i + 1), 10) || 0;
      var e = AW.wEntry(t); e.allocated = amt; e.allocations = []; AW.saveWallet(); render(true); toast("배정 금액을 " + AW.won(amt) + "으로 바꿨어요");
    },
    "w-save-alloc": function (t) {
      var inp = document.querySelector('[data-w-alloc="' + t + '"]');
      var amt = parseInt(AW.digitsOnly(inp ? inp.value : "0"), 10) || 0;
      var e = AW.wEntry(t); e.allocated = amt; e.allocations = []; AW.saveWallet(); render(true); toast("배정 금액을 저장했어요");
    },
    "w-auto": function (t) {
      var shares = AW.autoSharesFor(t);
      if (!shares.length) { toast("가족 명부에 해당하는 가구원이 없어요"); return; }
      AW.wEntry(t).enabled = true; AW.wApplyAllocations(t, shares);
      render(true); toast("가족 명부로 " + shares.length + "명 금액을 자동 배정했어요");
    },
    "w-add-usage": function (t) { S.uDraft = { type: t, cat: "OTHER", memberId: "" }; renderUsageSheet(); },
    "u-cat": function (c) { S.uDraft.cat = c; renderUsageSheet(); },
    "u-member": function (m) { S.uDraft.memberId = m; renderUsageSheet(); },
    "u-save": function () {
      var amtEl = $("#uAmt"), memoEl = $("#uMemo"), dateEl = $("#uDate");
      var amt = parseInt(AW.digitsOnly(amtEl ? amtEl.value : "0"), 10) || 0;
      if (amt <= 0) { toast("사용 금액을 적어 주세요"); return; }
      var t = S.uDraft.type;
      S.wallet.usages.unshift({ id: "u" + Date.now() + Math.floor(Math.random() * 999), type: t, amount: amt,
        memo: (memoEl ? memoEl.value : "").slice(0, 40), date: (dateEl && dateEl.value) || AW.isoOf(AW.todayD()), createdAt: Date.now(),
        memberId: S.uDraft.memberId || "", category: S.uDraft.cat || "OTHER" });
      AW.saveWallet(); closeSheet(false); render(true); toast("사용 내역을 추가했어요");
    },
    "w-del-usage": function (a) {
      var i = a.indexOf("|"); var id = a.slice(i + 1);
      S.wallet.usages = S.wallet.usages.filter(function (u) { return u.id !== id; });
      AW.saveWallet(); render(true); toast("사용 내역을 삭제했어요");
    },
    "mem-add": function () { S.memberDraft = { id: null, alias: "", relation: "CHILD", birthYear: 0, birthMonth: 0, birthDay: 0, schoolLevel: "GENERAL", sex: "UNKNOWN", disabled: false, lowPopulationRegion: false }; renderMemberSheet(); },
    "mem-edit": function (id) {
      var m = S.wallet.members.filter(function (x) { return x.id === id; })[0]; if (!m) return;
      S.memberDraft = JSON.parse(JSON.stringify(m)); renderMemberSheet();
    },
    "mem-set": function (a) {
      syncMemberInputs();
      var i = a.indexOf(":"); var f = a.slice(0, i), v = a.slice(i + 1);
      S.memberDraft[f] = v; renderMemberSheet();
    },
    "mem-toggle": function (f) { syncMemberInputs(); S.memberDraft[f] = !S.memberDraft[f]; renderMemberSheet(); },
    "mem-save": function () {
      syncMemberInputs();
      var m = S.memberDraft;
      m.birthYear = AW.clamp(m.birthYear || 0, 0, 2100); m.birthMonth = AW.clamp(m.birthMonth || 0, 0, 12); m.birthDay = AW.clamp(m.birthDay || 0, 0, 31);
      if (m.id) {
        S.wallet.members = S.wallet.members.map(function (x) { return x.id === m.id ? m : x; });
      } else {
        m.id = "m" + Date.now(); S.wallet.members.push(m);
      }
      AW.saveWallet(); S.memberDraft = null; closeSheet(false); render(true); toast("가구원을 저장했어요");
    },
    "mem-del": function () {
      var id = S.memberDraft && S.memberDraft.id; if (!id) return;
      S.wallet.members = S.wallet.members.filter(function (x) { return x.id !== id; });
      AW.saveWallet(); S.memberDraft = null; closeSheet(false); render(true); toast("가구원을 삭제했어요");
    },

    /* 사용처 */
    "merchant-from-wallet": function (q) { S.merchant.query = q; S.merchant.scope = "mine"; push("merchant"); },
    "merchant-example": function (q) { S.merchant.query = q; var el = $("#mq"); if (el) el.value = q; refreshMerchant(); },
    "merchant-scope": function (s) { S.merchant.scope = s; refreshMerchant(); },
    "merchant-clear": function () { S.merchant.query = ""; var el = $("#mq"); if (el) el.value = ""; refreshMerchant(); },

    /* 환급금 */
    "rf-tier": function (n) { S.refund.tier = parseInt(n, 10) || 4; render(true); },
    "rf-longterm": function () { S.refund.longTerm = !S.refund.longTerm; render(true); },

    /* 중복 체커 */
    "chk-benefit": function (b) {
      var i = S.checker.selected.indexOf(b);
      if (i !== -1) S.checker.selected.splice(i, 1); else S.checker.selected.push(b);
      AW.saveTools(); render(true);
    },
    "chk-related": function () { S.checker.relatedOnly = !S.checker.relatedOnly; AW.saveTools(); render(true); },

    /* 사유서 */
    "draft-mode": function (m) { S.draft.mode = m; AW.saveDraftReq(); render(true); },
    "draft-style": function (k) { S.draft.style = k; AW.saveDraftReq(); render(true); },
    "draft-length": function (k) { S.draft.length = k; AW.saveDraftReq(); render(true); },
    "draft-pick": function () { openPicker(); },
    "draft-set-prog": function (id) { if (!S.byId[id]) return; S.draft.programId = id; S.draft.out = ""; S.draft.autoOut = ""; AW.saveDraftReq(); closeSheet(false); render(true); toast("지원금을 골랐어요"); },
    "draft-build": function () {
      var p = draftProgram(); if (!p) { toast("지원금을 먼저 골라 주세요"); return; }
      var nm = $("#draftName"), st = $("#draftSit");
      if (nm) S.draft.name = nm.value; if (st) S.draft.situation = st.value;
      AW.saveDraftReq();
      S.draft.out = AW.buildDraft({ program: p, style: S.draft.style, length: S.draft.length, name: S.draft.name, situation: S.draft.situation });
      render(true);
      var out = $("#draftOut"); if (out) out.scrollIntoView({ behavior: "smooth", block: "start" });
      toast("초안을 만들었어요 · 복사·공유·인쇄(PDF)로 저장하세요");
    },
    "draft-auto": function () {
      var p = draftProgram(); if (!p) { toast("지원금을 먼저 골라 주세요"); return; }
      var nm = $("#draftName"), st = $("#draftSit");
      if (nm) S.draft.name = nm.value; if (st) S.draft.autoExtra = st.value;
      AW.saveDraftReq();
      S.draft.autoOut = AW.buildAutoDoc(p, AW.activeProfile(), S.draft.name, S.draft.autoExtra);
      render(true);
      var out = $("#draftOut"); if (out) out.scrollIntoView({ behavior: "smooth", block: "start" });
      toast("내 조건으로 신청서 초안을 만들었어요");
    },
    "draft-copy": function () { var t = currentDraftText(); if (!t) return; copyText(t).then(function (ok) { toast(ok ? "초안을 복사했어요" : "복사에 실패했어요 — 길게 눌러 선택해 복사해 주세요"); }); },
    "draft-share": function () {
      var t = currentDraftText(); if (!t) return;
      if (navigator.share) { navigator.share({ title: "세상의 모든 복지 — 초안", text: t }).catch(function () {}); }
      else copyText(t).then(function (ok) { toast(ok ? "공유를 지원하지 않아 복사했어요" : "공유를 지원하지 않아요"); });
    },
    "draft-print": function () { var t = currentDraftText(); if (!t) return; printText(t); },
    "draft-save": function () { var t = currentDraftText(); if (!t) return; saveTxt(t); },

    /* 일정 */
    "sched-month": function (n) { S.sched.month = parseInt(n, 10) || 0; render(true); },
    "sched-mine": function () { S.sched.onlyMine = !S.sched.onlyMine; AW.writeStr(K.sched, S.sched.onlyMine ? "1" : "0"); render(true); },
    "sched-alert": function () { S_schedAlerts = !S_schedAlerts; AW.writeStr("aw_sched_alert_v1", S_schedAlerts ? "1" : "0"); render(true); toast(S_schedAlerts ? "알림을 켰어요 · 화면을 열면 다가오는 일정을 보여드려요" : "알림을 껐어요"); },

    /* 생긴 일로 찾기 · 달력 · 내 수첩 (v2.6) */
    "incident": function (a) {
      S.tab = "find"; S.sub = null; S.find.query = ""; S.find.filters = AW.freshFindFilters(); S.find.filters.incident = a;
      S.find.onlyNew = false; S.find.onlyMatched = false; S.find.shown = AW.PAGE;
      try { history.replaceState({ key: "tab:find" }, "", "#find"); } catch (e) {}
      render(false);
    },
    "find-incident-clear": function () { S.find.filters.incident = ""; S.find.shown = AW.PAGE; render(true); },
    "cal-month": function (a) {
      var m = (S.cal.month || 1) + (parseInt(a, 10) || 0);
      if (m < 1) m = 12; if (m > 12) m = 1;
      S.cal.month = m;
      var days = new Date(2027, m, 0).getDate(); if (S.cal.day > days) S.cal.day = 1;
      render(true);
    },
    "cal-day": function (a) { S.cal.day = parseInt(a, 10) || 1; render(true); },
    "note-filter": function (a) { noteFilter = (noteFilter === a) ? "" : a; render(true); },
    "note-stage": function (a) {
      var i = a.indexOf("|"); var id = a.slice(0, i), st = a.slice(i + 1);
      AW.noteSetStage(id, st); render(true);
      var lb = ""; AW.NOTE_STAGES.forEach(function (x) { if (x.key === st) lb = x.label; });
      toast("진행 단계를 '" + lb + "'로 바꿨어요");
    },
    "note-del": function (a) { AW.noteRemove(a); render(true); toast("수첩에서 뺐어요"); },

    /* FAQ */
    "faq-cat": function (c) { S.faq.cat = c || ""; render(true); },
    "faq-q": function (id) { S.faq.open[id] = !S.faq.open[id]; render(true); }
  };

  /* ═══════════════════════ 이벤트 연결 ═══════════════════════ */
  var qTimer = null, mqTimer = null;
  function bindEvents() {
    document.addEventListener("click", function (e) {
      var favBtn = e.target.closest("[data-fav]");
      if (favBtn) { e.preventDefault(); e.stopPropagation(); toggleFav(favBtn.getAttribute("data-fav")); return; }
      var watchBtn = e.target.closest("[data-watch2027]");
      if (watchBtn) {
        e.preventDefault(); e.stopPropagation();
        var wid = watchBtn.getAttribute("data-watch2027");
        var won = AW.toggleWatch(wid);
        syncWatchButtons(wid);
        toast(won ? "2027 새 공고가 열리면 알림함 맨 위로 알려드려요" : "2027 알림을 해제했어요");
        return;
      }
      var actEl = e.target.closest("[data-act]");
      if (actEl) {
        var act = actEl.getAttribute("data-act"), arg = actEl.getAttribute("data-arg") || "";
        if (ACT[act]) { ACT[act](arg, actEl, e); }
        return;
      }
      var openEl = e.target.closest("[data-open]");
      if (openEl) { openSheet(openEl.getAttribute("data-open")); return; }
      var tabBtn = e.target.closest("#tabbar button[data-tab]");
      if (tabBtn) { goTab(tabBtn.getAttribute("data-tab")); return; }
    });

    document.addEventListener("input", function (e) {
      var el = e.target;
      if (el.id === "q") {
        S.find.query = el.value; S.find.shown = AW.PAGE;
        var qc = $("#qClear"); if (qc) qc.hidden = !el.value;
        clearTimeout(qTimer); qTimer = setTimeout(refreshFind, 120);
      } else if (el.id === "mq") {
        S.merchant.query = el.value;
        clearTimeout(mqTimer); mqTimer = setTimeout(refreshMerchant, 100);
      } else if (el.id === "aiQ") {
        S.ai.query = el.value;
      } else if (el.id === "draftName") {
        S.draft.name = el.value;
      } else if (el.id === "draftSit") {
        if (S.draft.mode === "reason") S.draft.situation = el.value; else S.draft.autoExtra = el.value;
      } else if (el.id === "rfCopay") {
        S.refund.copay = parseInt(AW.digitsOnly(el.value), 10) || 0;
      } else if (el.id === "pickQ") {
        renderPickList(el.value);
      }
    });

    document.addEventListener("change", function (e) {
      var el = e.target;
      if (el.id === "fSido") { S.find.filters.sido = el.value; S.find.shown = AW.PAGE; refreshFind(); }
      else if (el.id === "fAge") { S.find.filters.age = el.value; S.find.shown = AW.PAGE; refreshFind(); }
      else if (el.id === "fHouse") { S.find.filters.household = el.value; S.find.shown = AW.PAGE; refreshFind(); }
      else if (el.id === "fIncome") { S.find.filters.income = parseInt(el.value, 10) || 0; S.find.shown = AW.PAGE; refreshFind(); }
      else if (el.id === "rfCopay") { S.refund.copay = parseInt(AW.digitsOnly(el.value), 10) || 0; setTimeout(function () { render(true); }, 0); }
      else if (el.id === "babyBirth") { S.wallet.babyBirth = el.value; AW.saveWallet(); setTimeout(function () { render(true); }, 0); }
      else if (el.hasAttribute && el.hasAttribute("data-w-alloc")) { /* 저장 버튼으로 반영 */ }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && sheetKind) closeSheet(false);
      if (e.key === "Enter" && e.target && (e.target.id === "aiQ")) { e.preventDefault(); askAI(); }
      if (e.key === "Enter" && e.target && (e.target.id === "q")) { e.preventDefault(); e.target.blur(); refreshFind(); }
    });

    $("#backdrop").addEventListener("click", function () { closeSheet(false); });

    window.addEventListener("popstate", function (e) {
      var st = e.state || {};
      var wasSheet = !!sheetKind;
      if (wasSheet) hideSheetDom();
      if (!st.key) { if (wasSheet) return; S.tab = "home"; S.sub = null; render(true); return; }
      if (st.key === curKey()) { return; }
      applyKey(st.key);
    });
  }

  /* ═══════════════════════ iOS 안내 배너 ═══════════════════════ */
  function maybeShowIosTip() {
    var ua = navigator.userAgent || "";
    var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    var standalone = (window.navigator.standalone === true) || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
    var dismissed = AW.readStr(K.tip, "") === "1";
    if (isIOS && !standalone && !dismissed) {
      setTimeout(function () { var t = $("#iosTip"); if (t) t.hidden = false; }, 900);
    }
  }

  /* ═══════════════════════ 시작 ═══════════════════════ */
  function init() {
    AW.loadState();
    bindEvents();
    var tipX = $("#iosTipClose");
    if (tipX) tipX.addEventListener("click", function () { $("#iosTip").hidden = true; AW.writeStr(K.tip, "1"); });
    var hr = tabFromHash();
    if (hr) {
      S.tab = hr[0];
      if (hr[1]) { S.find.filters = AW.freshFindFilters(); S.find.filters.incident = hr[1]; }
    }
    var td0 = AW.todayD();
    if (td0.getFullYear() === 2027) { S.cal.month = td0.getMonth() + 1; S.cal.day = td0.getDate(); }
    try { history.replaceState({ key: "tab:" + S.tab }, "", location.hash || ("#" + S.tab)); } catch (e) {}
    render(false);
    window.addEventListener("hashchange", function () {
      var h2 = tabFromHash(); if (!h2) return;
      if (h2[0] === S.tab && S.sub == null && !h2[1]) return;
      S.tab = h2[0]; S.sub = null;
      if (h2[1]) { S.find.filters = AW.freshFindFilters(); S.find.filters.incident = h2[1]; }
      render(false);
    });
    maybeShowIosTip();
    AW.onData = function () { render(true); };
    AW.onDataError = function () { if (S.tab === "find" || S.tab === "home") render(true); };
    AW.loadData().catch(function () {});
    // v2.3: 원격 3탭 새 소식 팝업 (../data/popup_notice.json · 새 popupId 면 1회)
    try { if (AW.startPopupNotice) AW.startPopupNotice(); } catch (e) {}
  }

  window.AW_UI = { render: render, goTab: goTab, push: push };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(function () {});
    });
  }
})();
