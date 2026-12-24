/* ================================================================
   세상의 모든 복지 — 0원 방문 · 클릭 카운터 (Firebase Firestore REST)
   · 저장하는 것은 날짜별 숫자 카운터뿐 — 쿠키 · IP · 개인정보 수집/저장 0
   · 같은 탭 안에서의 새로고침 중복 집계는 sessionStorage 1회 플래그로 완화
     (새 탭 · 새 방문은 정상 집계)
   · 어떤 실패가 나도 홈페이지 기능에 영향 없음 (조용히 무시)
   ================================================================ */
(function () {
  "use strict";
  if (window.__awStatsCounter) return;
  window.__awStatsCounter = true;

  var PROJECT = "all-welfare-board";
  var KEY = "AIzaSyB1yIB2Sh3TlKUnGBVejCqi1xloAuGcdrk";
  var DOCS = "https://firestore.googleapis.com/v1/projects/" + PROJECT + "/databases/(default)/documents";
  var FIELDS = ["page_views", "board_views", "onestore_clicks", "apk_clicks"];
  var STORE_ID = "0001015736"; /* 원스토어 앱 ID */

  var page = (location.pathname.split("/").pop() || "index.html").toLowerCase();

  function kstDay(offset) {
    var ms = Date.now() + 9 * 3600 * 1000 - (offset || 0) * 86400000;
    return new Date(ms).toISOString().slice(0, 10);
  }
  function docName(path) {
    return "projects/" + PROJECT + "/databases/(default)/documents/" + path;
  }
  function getDoc(path) {
    return fetch(DOCS + "/" + path + "?key=" + KEY, { cache: "no-store" }).then(function (r) {
      if (r.status === 404) return null;
      if (!r.ok) throw new Error("GET " + r.status);
      return r.json();
    });
  }
  function sessionOnce(key) {
    try {
      if (sessionStorage.getItem(key)) return false;
      sessionStorage.setItem(key, "1");
      return true;
    } catch (e) { return true; }
  }

  /* 일별 문서(stats_daily/YYYY-MM-DD)와 누적 문서(stats_meta/total)를
     한 번의 :commit 으로 원자적으로 +1 (둘 다 되거나 둘 다 실패) */
  function commit(paths, docs, field) {
    var writes = paths.map(function (path, i) {
      if (docs[i]) {
        return {
          transform: {
            document: docName(path),
            fieldTransforms: [{ fieldPath: field, increment: { integerValue: "1" } }]
          }
        };
      }
      var fields = {};
      FIELDS.forEach(function (f) {
        fields[f] = { integerValue: f === field ? "1" : "0" };
      });
      return {
        update: { name: docName(path), fields: fields },
        currentDocument: { exists: false }
      };
    });
    return fetch(DOCS + ":commit?key=" + KEY, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ writes: writes }),
      keepalive: true
    }).then(function (r) {
      if (!r.ok) {
        return r.text().then(function (t) { throw new Error("commit " + r.status + " " + t.slice(0, 180)); });
      }
      return r.json();
    });
  }

  function bump(field) {
    if (FIELDS.indexOf(field) < 0) return;
    var paths = ["stats_daily/" + kstDay(0), "stats_meta/total"];
    Promise.all(paths.map(getDoc)).then(function (docs) {
      return commit(paths, docs, field);
    }).catch(function () {
      /* 동시 첫 생성 같은 경쟁 조건이면 한 번 다시 시도 */
      return new Promise(function (res) { setTimeout(res, 500); })
        .then(function () { return Promise.all(paths.map(getDoc)); })
        .then(function (docs) { return commit(paths, docs, field); });
    }).catch(function () { /* 조용히 무시 */ });
  }

  /* ── 방문 집계 ── */
  if (page === "board.html") {
    if (sessionOnce("aw_bv_v1")) bump("board_views");
  } else if (page === "" || page === "index.html") {
    if (sessionOnce("aw_pv_v1")) bump("page_views");

    /* index.html 안의 #board 게시판 영역을 실제로 본 경우도 게시판 방문으로 집계 */
    var boardCounted = false;
    function countBoardView() {
      if (boardCounted) return;
      boardCounted = true;
      if (sessionOnce("aw_bv_v1")) bump("board_views");
    }
    function initBoardWatch() {
      var sec = document.getElementById("board");
      if (!sec) return;
      if (location.hash === "#board") countBoardView();
      if ("IntersectionObserver" in window) {
        var io = new IntersectionObserver(function (entries) {
          for (var i = 0; i < entries.length; i++) {
            if (entries[i].isIntersecting) { countBoardView(); io.disconnect(); break; }
          }
        }, { threshold: 0.15 });
        io.observe(sec);
      }
      window.addEventListener("hashchange", function () {
        if (location.hash === "#board") countBoardView();
      });
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initBoardWatch);
    else initBoardWatch();
  }

  /* ── 클릭 집계 (원스토어 버튼 · APK 다운로드) ──
     캡처 단계에서 모든 <a> 클릭을 감지 — 페이지의 기존 클릭 동작은 건드리지 않음 */
  document.addEventListener("click", function (ev) {
    var t = ev.target;
    var a = t && t.closest ? t.closest("a[href]") : null;
    if (!a) return;
    var href = a.getAttribute("href") || "";
    if (href.indexOf("onestore.co.kr") >= 0 && href.indexOf(STORE_ID) >= 0) {
      bump("onestore_clicks");
    } else if (/\.apk(\?|#|$)/i.test(href) || a.hasAttribute("download")) {
      bump("apk_clicks");
    }
  }, true);
})();
