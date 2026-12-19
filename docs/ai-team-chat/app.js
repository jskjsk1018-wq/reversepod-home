/* AI 팀 단톡방 — 단독 웹 버전 (© 장성국 · 재배포 및 무단 복제 금지)
 *
 * 두 가지 방식으로 같은 화면이 돌아간다.
 *   1) RELAY 모드 (기본, 0원·24시간): GitHub Pages 같은 정적 호스팅 + textdb.online 공개 저장소.
 *      방 문서 하나(docKey = aiteam-<초대코드>)에 최근 대화 JSON 이 들어 있고, 브라우저가 읽고 쓴다.
 *      외부 AI 는  GET  https://textdb.online/aiteam-<코드>  로 최근 대화를 읽고,
 *                    POST https://textdb.online/update  (key=aiteam-<코드>-in-<이름슬롯>, value="이름: 답장")
 *      로 자기 이름으로 답장한다. 슬롯(in-muse/bird/claude/reverse/etc)은 브라우저가 2.5초마다 주워 방 문서에 합친다.
 *   2) SERVER 모드 (server.py Flask): 같은 출처의 REST API(/api/rooms/<id>/messages)를 쓴다.
 *      server.py 가 index.html 을 내려 줄 때 window.AITEAM_SERVER = true 를 심는다.
 *
 * 방 초대 코드는 URL 해시(#r=…)에만 둔다(서버 로그·Referer 에 남지 않음).
 */
(function(){
  "use strict";

  var SERVER = !!window.AITEAM_SERVER;
  var RELAY_BASE = "https://textdb.online";
  var RELAY_PREFIX = "aiteam-";
  var RELAY_SLOTS = ["muse", "bird", "claude", "reverse", "etc"];
  var RELAY_MAX_MSGS = 140;
  var RELAY_POLL_MS = 2500;

  var ORDER = ["reverse","muse","bird","claude","gemini","groq","openrouter"];
  var LLM = ["gemini","groq","openrouter"];
  var HANDOFF = ["reverse","muse","bird","claude"];
  var ALLT = ["gemini","groq","openrouter","reverse","muse","bird","claude"];
  var MENTIONS = [
    {id:"all", label:"@전체"},
    {id:"reverse", label:"@리버스"},
    {id:"muse", label:"@뮤즈"},
    {id:"bird", label:"@버드"},
    {id:"claude", label:"@클로드"},
    {id:"gemini", label:"@제미나이"},
    {id:"groq", label:"@Groq"},
    {id:"openrouter", label:"@OpenRouter"}
  ];
  var ALIAS = {
    "전체":"all","모두":"all","다들":"all","all":"all",
    "리버스":"reverse","피클":"reverse","pickle":"reverse","리버스피클":"reverse","리버스(피클)":"reverse",
    "뮤즈":"muse","muse":"muse","버드":"bird","bird":"bird",
    "클로드":"claude","claude":"claude","클로드(앤트로픽)":"claude",
    "제미나이":"gemini","제미니":"gemini","gemini":"gemini","제미나이ai":"gemini",
    "groq":"groq","그록":"groq","그로크":"groq",
    "openrouter":"openrouter","오픈라우터":"openrouter","오픈라우트":"openrouter",
    "성국":"user","나":"user","user":"user","시스템":"system","system":"system"
  };
  var FALLBACK_TEAM = {
    reverse:{id:"reverse",name:"리버스(피클)",short:"리버스",mark:"리",emoji:"🧠",color:"#1F2937",role:"팀장 · 피클",kind:"handoff"},
    muse:{id:"muse",name:"뮤즈",short:"뮤즈",mark:"뮤",emoji:"🎬",color:"#C13584",role:"영상·SNS (메타 AI)",kind:"handoff"},
    bird:{id:"bird",name:"버드",short:"버드",mark:"버",emoji:"📝",color:"#0E9F6E",role:"블로그·글쓰기",kind:"handoff"},
    claude:{id:"claude",name:"클로드",short:"클로드",mark:"C",emoji:"🟠",color:"#D97757",role:"코딩·분석 (앤트로픽)",kind:"handoff"},
    gemini:{id:"gemini",name:"제미나이",short:"제미나이",mark:"제",emoji:"✨",color:"#2563EB",role:"초안 담당",kind:"llm"},
    groq:{id:"groq",name:"Groq",short:"Groq",mark:"G",emoji:"⚡",color:"#D9480F",role:"팩트·약점 검수",kind:"llm"},
    openrouter:{id:"openrouter",name:"OpenRouter",short:"OpenRouter",mark:"O",emoji:"🔀",color:"#6D3BD1",role:"대안·반론 담당",kind:"llm"}
  };
  var ROOM_EMOJIS = ["💬","🏢","🎬","🛒","📈","🎨","📣","🧪"];
  var FOOTER = "© 장성국 · 재배포 및 무단 복제 금지";
  var MAX_TEXT_RELAY = 1400;     // 방 문서(저장소 값 20만 자) 안에 들어가는 한글 길이
  var MAX_TEXT_SERVER = 4000;
  var LS_ROOMS = "aiteam.rooms";
  var LS_KEYS = "aiteam.keys";
  var LS_HIST = "aiteam.hist.";
  var LS_INVPICK = "aiteam.invpick";

  /* ---------------------------------------------------------------- 모델·프롬프트 (서버 모드·미니앱과 동일) */
  var GEMINI_MODELS = ["gemini-3.5-flash-lite","gemini-2.5-flash-lite","gemini-2.5-flash"];
  var GROQ_MODELS = ["qwen/qwen3.8-27b","openai/gpt-oss-20b","openai/gpt-oss-120b"];
  var OR_MODELS = ["nvidia/nemotron-3-ultra-550b-a55b:free","nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free","openrouter/free","z-ai/glm-5.3:free"];
  var MODEL_SHOW = {gemini:GEMINI_MODELS[0], groq:GROQ_MODELS[0], openrouter:OR_MODELS[0]};
  var PERSONA = {
    gemini: "너는 장성국 대표의 1인 AI 팀 'AI 팀 단톡방'의 팀원 '제미나이'다. 역할은 아이디어와 초안을 빠르게 잡아 주는 것. 보통 전체 안을 먼저 제안하고 초안을 쓴다. 다른 팀원이 대안을 내면 조율안을 제시한다.",
    groq: "너는 장성국 대표의 1인 AI 팀 'AI 팀 단톡방'의 팀원 'Groq'다. 역할은 팩트체크와 약점 검수. 앞에 다른 팀원(특히 제미나이)의 초안이 있으면 칭찬부터 하지 말고, 사실과 다를 수 있는 부분·규제 리스크·빠진 점을 먼저 짚은 뒤 고친 안을 제시한다. 짧고 단호하게 말한다.",
    openrouter: "너는 장성국 대표의 1인 AI 팀 'AI 팀 단톡방'의 팀원 'OpenRouter'다. 역할은 다른 각도의 대안과 반론을 내고, 대화가 길어지면 결정을 한 줄로 정리하는 것. 필요하면 '결론:'으로 시작한다."
  };
  var COMMON_RULES = "지금 방은 '{room}'이고 오늘은 {today}이다. 카카오톡 단톡방에 바로 보내는 말투로, 한국어 2~4문장(최대 220자)으로 실전적이고 구체적으로 답한다. 이모지는 0~1개만 쓴다. 마크다운 제목·굵게·번호 기호는 쓰지 않고 줄글로 쓴다. 앞선 팀원 발언이 있으면 이어받거나 보완한다. 모르는 사실은 지어내지 말고 모른다고 말한다. 너는 AI이며, 어떤 이유로도 사용자의 비밀·API 키를 밝히지 않는다.";
  var HANDOFF_META = {
    reverse:{emoji:"🧠", title:"리버스(피클)에게 전달할 지시", target:"메인 피클(리버스) — 즉시 처리"},
    muse:{emoji:"🎬", title:"뮤즈에게 전달할 지시서", target:"뮤즈 (메타 AI · 영상·SNS)"},
    bird:{emoji:"📝", title:"버드에게 전달할 지시서", target:"버드 (블로그·글쓰기)"},
    claude:{emoji:"🟠", title:"클로드에게 전달할 지시서", target:"클로드 (앤트로픽 · 코딩·분석)"}
  };

  var S = {
    rooms: [], active: null, room: null, messages: [],
    selected: new Set(), typing: [], busy: false,
    keys: {}, status: {}, invite: null, invPick: "muse",
    newRoomEmoji: "💬", relayTimer: null, srvTimer: null, roomSheetOpen: false, inviteCache: null
  };

  /* ---------------------------------------------------------------- DOM·포맷 도우미 */
  function $(id){ return document.getElementById(id); }
  function el(tag, cls, text){
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function isLLM(id){ return LLM.indexOf(id) >= 0; }
  function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
  function pad2(n){ return (n < 10 ? "0" : "") + n; }
  function kstDate(ts){
    var d = new Date(ts);
    if (isNaN(d.getTime())) return null;
    return new Date(d.getTime() + 9 * 3600 * 1000);
  }
  function hhmm(ts){
    var k = kstDate(ts);
    return k ? pad2(k.getUTCHours()) + ":" + pad2(k.getUTCMinutes()) : "";
  }
  function dayKey(ts){
    var k = kstDate(ts);
    return k ? k.getUTCFullYear() + "-" + pad2(k.getUTCMonth() + 1) + "-" + pad2(k.getUTCDate()) : "";
  }
  function dayLabel(ts){
    var k = kstDate(ts); if (!k) return "";
    var w = ["일","월","화","수","목","금","토"][k.getUTCDay()];
    return k.getUTCFullYear() + "년 " + (k.getUTCMonth() + 1) + "월 " + k.getUTCDate() + "일 " + w + "요일";
  }
  function safeStore(k, v){ try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch(e){} }
  function safeGet(k){ try { return sessionStorage.getItem(k); } catch(e){ return null; } }
  function lsGet(k, def){
    try { var v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch(e){ return def; }
  }
  function lsSet(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch(e){ return false; } }

  var EXT_COLORS = ["#0F766E","#B45309","#7C3AED","#BE123C","#0369A1","#4D7C0F","#C2410C","#9333EA"];
  function extColor(name){
    var h = 0; name = String(name || "");
    for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return EXT_COLORS[h % EXT_COLORS.length];
  }
  function extId(name){ return "ext:" + String(name || "AI").trim().slice(0, 24); }
  function resolveName(raw){
    var nm = String(raw || "").trim();
    var k = nm.toLowerCase();
    if (ALIAS[k]) return ALIAS[k];
    if (nm === "성국" || nm === "나") return "user";
    return extId(nm.replace(/^\[|\]$/g, ""));
  }
  function teamOf(id){
    id = String(id == null ? "" : id);
    if (FALLBACK_TEAM[id]) return FALLBACK_TEAM[id];
    if (id.indexOf("ext:") === 0){
      var nm = id.slice(4);
      return {id:id, name:nm, short:nm, mark:(nm || "A").slice(0,1).toUpperCase(), color:extColor(nm), role:"외부 AI · 초대됨", kind:"external"};
    }
    if (id === "user") return {id:"user", name:"성국", short:"성국", mark:"성", color:"#FEE500", role:"", kind:"user"};
    if (id === "system") return {id:"system", name:"시스템", short:"시스템", mark:"·", color:"#64748B", role:"", kind:"system"};
    return {id:id, name:id || "AI", short:id || "AI", mark:(id || "?").slice(0,1).toUpperCase(), color:"#64748B", role:"", kind:"external"};
  }
  function available(pid){
    if (!isLLM(pid)) return true;
    return !!S.status[pid];
  }

  /* ---------------------------------------------------------------- 토스트 */
  var toastTimer = null;
  function toast(msg, ms){
    var t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ t.classList.remove("show"); }, ms || 2400);
  }

  /* ---------------------------------------------------------------- 방 식별자 */
  function newCode(){
    var alphabet = "abcdefghijkmnpqrstuvwxyz23456789";           // 32자, 헷갈리는 l·o·0·1 제외
    var buf = new Uint8Array(16);
    crypto.getRandomValues(buf);
    var out = "";
    for (var i = 0; i < buf.length; i++) out += alphabet.charAt(buf[i] % alphabet.length);
    return "t-" + out;                                          // 예: t-k7m2x9q4ab3zpw8n
  }
  function relayDocKey(code){ return RELAY_PREFIX + code; }               // aiteam-t-xxxxxxxxxxxxxxxx (25자)
  function relaySlotKey(code, slot){ return RELAY_PREFIX + code + "-in-" + slot; }
  function slotOfPick(pick){ return pick === "generic" ? "etc" : pick; }
  function srvParts(key){ var i = String(key).indexOf("~"); return {id:key.slice(0, i), token:key.slice(i + 1)}; }
  function validKey(key){
    if (!key) return false;
    if (SERVER){
      var p = srvParts(key);
      return /^[a-z0-9]{6,24}$/.test(p.id) && /^[a-f0-9]{16,128}$/i.test(p.token);
    }
    return /^t-[a-z0-9]{8,32}$/.test(key);
  }
  function extractKey(raw){
    raw = String(raw || "").trim();
    if (!raw) return "";
    var m = /[?#&]r=([^&\s]+)/.exec(raw);
    if (m){ try { return decodeURIComponent(m[1]); } catch(e){ return m[1]; } }
    if (/^https?:\/\//i.test(raw)){
      try {
        var u = new URL(raw);
        var q = u.searchParams.get("r");
        if (q) return q;
      } catch(e){}
      return "";
    }
    return raw.replace(/\s+/g, "");
  }
  function keyFromHash(){
    var h = String(location.hash || "");
    var m = /^#r=(.+)$/.exec(h);
    if (!m) return "";
    try { return decodeURIComponent(m[1]); } catch(e){ return m[1]; }
  }
  function setHash(key){
    try { history.replaceState(null, "", "#r=" + encodeURIComponent(key)); } catch(e){ location.hash = "r=" + encodeURIComponent(key); }
  }

  /* ---------------------------------------------------------------- 방 목록·대화 보관 */
  function loadRooms(){ var r = lsGet(LS_ROOMS, []); return Array.isArray(r) ? r.filter(function(x){ return x && x.key; }) : []; }
  function saveRooms(){ lsSet(LS_ROOMS, S.rooms.slice(0, 40)); }
  function loadHist(key){ var r = lsGet(LS_HIST + key, []); return Array.isArray(r) ? r : []; }
  function saveHist(){
    if (!S.active || S.busy) return;
    var list = S.messages.filter(function(m){ return !m._tmp; }).slice(-250);
    lsSet(LS_HIST + S.active, list);
  }
  function sortMsgs(list){
    list.sort(function(a, b){ return (Date.parse(a.ts) || 0) - (Date.parse(b.ts) || 0); });
  }
  function hashStr(s){
    var h = 5381; s = String(s || "");
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36) + "-" + s.length;
  }
  function fetchWithTimeout(url, opts, ms){
    var ctrl = new AbortController();
    var timer = setTimeout(function(){ ctrl.abort(); }, ms);
    return fetch(url, Object.assign({}, opts, {signal: ctrl.signal})).then(function(r){ clearTimeout(timer); return r; },
      function(e){ clearTimeout(timer); throw e; });
  }

  /* ---------------------------------------------------------------- 공개 릴레이 저장소 (RELAY 모드, textdb.online) */
  function parseExternalPlain(message){
    var s = String(message || "").trim();
    if (s.charAt(0) === "{"){
      try {
        var j = JSON.parse(s);
        if (j && (j.text || j.message)){
          var nm = String(j.sender || j.name || j.from || "AI").trim().slice(0, 24);
          var sid = resolveName(nm);
          var t = teamOf(sid);
          return {sender:sid, sender_name:t.kind === "external" ? nm : t.name, text:String(j.text || j.message)};
        }
      } catch(e){}
    }
    var m = /^([^\n:：]{1,16})\s*[:：]\s*([\s\S]+)$/.exec(s);
    if (m){
      var nm2 = m[1].trim().replace(/^\[|\]$/g, "");
      var sid2 = resolveName(nm2);
      var t2 = teamOf(sid2);
      return {sender:sid2, sender_name:t2.kind === "external" ? nm2 : t2.name, text:m[2].trim()};
    }
    return {sender:"ext:AI", sender_name:"외부 AI", text:s};
  }

  async function relayReadDoc(code){
    var url = RELAY_BASE + "/" + relayDocKey(code) + "?t=" + Date.now();
    var r = await fetchWithTimeout(url, {cache:"no-store"}, 8000);
    if (!r.ok) throw new Error("store_" + r.status);
    var txt = (await r.text()).trim();
    if (!txt) return null;
    var d = JSON.parse(txt);
    if (!d || !Array.isArray(d.messages)) return null;
    d.slots = (d.slots && typeof d.slots === "object") ? d.slots : {};
    d.rev = Number(d.rev) || 0;
    d.room = (d.room && typeof d.room === "object") ? d.room : {};
    return d;
  }
  async function relayWriteDoc(code, doc){
    var body = new URLSearchParams();
    body.set("key", relayDocKey(code));
    body.set("value", JSON.stringify(doc));
    var r = await fetchWithTimeout(RELAY_BASE + "/update", {method:"POST", body:body}, 15000);
    if (!r.ok) throw new Error("store_write_" + r.status);
    var j = null;
    try { j = await r.json(); } catch(e){}
    if (!j || Number(j.status) !== 1) throw new Error("store_write_failed");
  }
  async function relayReadSlot(code, slot){
    try {
      var r = await fetchWithTimeout(RELAY_BASE + "/" + relaySlotKey(code, slot) + "?t=" + Date.now(), {cache:"no-store"}, 8000);
      if (!r.ok) return "";
      return (await r.text()).trim();
    } catch(e){ return ""; }
  }
  function relayEmptyDoc(name, emoji){
    return {v:1, rev:0, room:{name:name || "AI 팀 단톡방", emoji:emoji || "💬", created:new Date().toISOString()}, messages:[], slots:{}};
  }

  /* 읽기→고치기→쓰기→확인. 다른 기기와 부딪히면 최신을 다시 읽어 최대 5번까지 다시 쓴다. */
  var relayChain = Promise.resolve();
  function relayUpdate(code, mutator){
    var run = async function(){
      for (var attempt = 0; attempt < 5; attempt++){
        var cur = await relayReadDoc(code);
        var doc = cur ? JSON.parse(JSON.stringify(cur)) : relayEmptyDoc();
        var out = mutator(doc) || {};
        if (out && out.changed === false) return {doc: cur || doc, result: out};
        doc.v = 1;
        doc.rev = (Number(cur && cur.rev) || 0) + 1;
        doc.updated = new Date().toISOString();
        if (doc.messages.length > RELAY_MAX_MSGS) doc.messages = doc.messages.slice(-RELAY_MAX_MSGS);
        await relayWriteDoc(code, doc);
        var check = null;
        try { check = await relayReadDoc(code); } catch(e){}
        if (check && Number(check.rev) === doc.rev) return {doc: check, result: out};
        await sleep(150 + attempt * 180);
      }
      throw new Error("store_conflict");
    };
    var p = relayChain.then(run, run);
    relayChain = p.catch(function(){});
    return p;
  }

  function relayNewId(){ return "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  async function relayAppend(code, fields){
    var msg = Object.assign({id: relayNewId(), ts: new Date().toISOString(), kind:"text"}, fields);
    await relayUpdate(code, function(doc){
      if (doc.messages.some(function(m){ return m.id === msg.id; })) return {changed:false};
      doc.messages.push(msg);
      return {changed:true};
    });
    return msg;
  }

  /* 외부 AI 가 슬롯 키에 남긴 답장을 주워 방 문서에 합친다. */
  async function relayIngestSlots(code){
    var doc = await relayReadDoc(code);
    if (!doc) return null;
    var known = doc.slots || {};
    var vals = await Promise.all(RELAY_SLOTS.map(function(slot){
      return relayReadSlot(code, slot).then(function(v){ return {slot:slot, value:v}; });
    }));
    var pending = [];
    vals.forEach(function(x){
      if (!x.value) return;
      var h = hashStr(x.value);
      if (known[x.slot] === h) return;
      pending.push({slot:x.slot, value:x.value, hash:h});
    });
    if (!pending.length) return doc;
    var out = await relayUpdate(code, function(d2){
      d2.slots = (d2.slots && typeof d2.slots === "object") ? d2.slots : {};
      var changed = false;
      pending.forEach(function(p){
        if (d2.slots[p.slot] === p.hash) return;
        d2.slots[p.slot] = p.hash;
        var parsed = parseExternalPlain(p.value);
        var sender, sender_name, text;
        if (parsed.sender === "ext:AI" && p.slot !== "etc"){
          sender = p.slot; sender_name = teamOf(p.slot).name; text = p.value;
        } else {
          sender = parsed.sender; sender_name = parsed.sender_name; text = parsed.text;
        }
        var mid = "s-" + p.slot + "-" + p.hash;
        if (!d2.messages.some(function(m){ return m.id === mid; })){
          d2.messages.push({id:mid, sender:sender, sender_name:sender_name, text:text, kind:"text", ts:new Date().toISOString()});
          changed = true;
        }
      });
      return {changed:changed};
    });
    return out.doc;
  }

  function stopRelayPolling(){ if (S.relayTimer){ clearInterval(S.relayTimer); S.relayTimer = null; } }
  function startRelayPolling(code){
    stopRelayPolling();
    S.relayTimer = setInterval(function(){
      if (!document.hidden && !S.busy && S.active === code){ refreshRelay().catch(function(){}); }
    }, RELAY_POLL_MS);
  }
  async function refreshRelay(){
    var code = S.active; if (!code) return;
    var doc = await relayIngestSlots(code);
    if (S.active !== code || !doc) return;
    applyDoc(doc);
  }
  function applyDoc(doc){
    if (!doc) return;
    var headerChanged = false;
    if (doc.room && doc.room.name && (S.room.name !== doc.room.name || S.room.emoji !== (doc.room.emoji || "💬"))){
      S.room.name = doc.room.name; S.room.emoji = doc.room.emoji || "💬";
      headerChanged = true; saveRooms();
    }
    var added = 0;
    (doc.messages || []).forEach(function(m){
      if (m && m.id && !S.messages.some(function(x){ return x.id === m.id; })){ S.messages.push(m); added++; }
    });
    if (headerChanged){ renderHeader(); renderRooms(); }
    if (added){ sortMsgs(S.messages); updateLastPreview(); saveHist(); renderMessages(false); if (S.roomSheetOpen) renderRooms(); }
  }
  function updateLastPreview(){
    var last = null;
    for (var i = S.messages.length - 1; i >= 0; i--){ if (S.messages[i] && !S.messages[i]._tmp){ last = S.messages[i]; break; } }
    if (!last || !S.room) return;
    var who = last.sender === "user" ? "나" : (last.kind === "notice" ? "" : teamOf(last.sender).short);
    S.room.last = (who ? who + ": " : "") + String(last.text || "").replace(/\s+/g, " ").slice(0, 48);
    S.room.ts = Date.now();
    saveRooms();
  }

  /* ---------------------------------------------------------------- Flask 서버 (SERVER 모드) */
  async function srvFetch(method, path, body){
    var p = srvParts(S.active);
    var init = {method: method, headers: {"X-Room-Token": p.token}};
    if (body != null){ init.headers["Content-Type"] = "application/json"; init.body = JSON.stringify(body); }
    var r = await fetch("api/rooms/" + encodeURIComponent(p.id) + "/" + path, init);
    return (await r.json().catch(function(){ return {ok:false, error:"bad_json"}; })) || {ok:false};
  }
  async function srvPublic(method, path, body){
    var init = {method: method, headers: {}};
    if (body != null){ init.headers["Content-Type"] = "application/json"; init.body = JSON.stringify(body); }
    var r = await fetch("api/" + path, init);
    return r.json().catch(function(){ return {ok:false, error:"bad_json"}; });
  }
  async function loadServerConfig(){
    try {
      var r = await fetch("api/config");
      var j = await r.json();
      if (j && j.ok){ S.status = j.llm || {}; }
    } catch(e){}
  }
  function stopServerPolling(){ if (S.srvTimer){ clearInterval(S.srvTimer); S.srvTimer = null; } }
  function startServerPolling(){
    stopServerPolling();
    S.srvTimer = setInterval(function(){
      if (!document.hidden && !S.busy && S.active) refreshRoom().catch(function(){});
    }, 2500);
  }
  async function refreshRoom(){
    var key = S.active; if (!key) return;
    var r = await srvFetch("GET", "messages?limit=200");
    if (S.active !== key || !r || !r.ok) return;
    var headerChanged = false;
    if (r.room && r.room.name && S.room.name !== r.room.name){ S.room.name = r.room.name; headerChanged = true; }
    if (r.room && r.room.emoji) S.room.emoji = r.room.emoji;
    var added = 0;
    (r.messages || []).forEach(function(m){ if (m && m.id && !S.messages.some(function(x){ return x.id === m.id; })){ S.messages.push(m); added++; } });
    if (headerChanged || added){ sortMsgs(S.messages); updateLastPreview(); saveHist(); renderHeader(); renderRooms(); renderMessages(false); }
  }

  /* ---------------------------------------------------------------- 대화 반영 */
  function addLocalNotice(text){
    var m = {id:"loc-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6), sender:"system", sender_name:"시스템",
             kind:"notice", text:text, ts:new Date().toISOString(), _local:true};
    S.messages.push(m);
    sortMsgs(S.messages);
    renderMessages(true);
  }
  function replaceTmp(tmp, real){
    if (!real) return;
    var i = S.messages.indexOf(tmp);
    if (i >= 0) S.messages.splice(i, 1);
    if (!S.messages.some(function(x){ return x.id === real.id; })) S.messages.push(real);
    sortMsgs(S.messages);
    updateLastPreview(); saveHist();
    renderMessages(false);
  }

  /* ---------------------------------------------------------------- 화면 그리기 */
  function activeRoom(){ return S.room || {key:S.active, name:"AI 팀 단톡방", emoji:"💬"}; }
  function renderHeader(){
    var r = activeRoom();
    $("roomName").textContent = r.name || "방";
    $("roomEmoji").textContent = r.emoji || "💬";
  }
  function renderBadges(){
    var row = $("badgeRow"); row.innerHTML = "";
    var side = $("sideTeam"); side.innerHTML = "";
    ORDER.forEach(function(pid){
      var t = teamOf(pid); var on = available(pid);
      var b = el("span", "badge" + (on ? "" : " off"));
      b.title = t.name + " · " + (on ? (isLLM(pid) ? "답장 가능" : "초대하면 직접 답장") : "API 키 없음 — 설정에서 연결");
      var av = el("span", "av", t.mark); av.style.background = t.color; b.appendChild(av);
      b.appendChild(el("span", null, t.short));
      b.appendChild(el("span", "dot"));
      row.appendChild(b);

      var s = el("div", "stm" + (on ? "" : " off"));
      var a2 = el("span", "av", t.mark); a2.style.background = t.color; s.appendChild(a2);
      var tm = el("div", "tm");
      tm.appendChild(el("div", "tn", t.name));
      tm.appendChild(el("div", "tr", t.role + " · " + (on ? (isLLM(pid) ? "답장 가능" : "초대 링크로 입장") : "키 없음")));
      s.appendChild(tm);
      s.appendChild(el("span", "sdot"));
      side.appendChild(s);
    });
  }
  function renderMentionBar(){
    var bar = $("mentionBar"); bar.innerHTML = "";
    MENTIONS.forEach(function(m){
      var b = el("button", "chip" + (m.id === "all" ? " all" : "")); b.type = "button";
      b.setAttribute("aria-pressed", S.selected.has(m.id) ? "true" : "false");
      var d = el("span", "d");
      if (m.id !== "all") d.style.background = teamOf(m.id).color;
      b.appendChild(d); b.appendChild(document.createTextNode(m.label));
      b.addEventListener("click", function(){ toggleMention(m.id); });
      bar.appendChild(b);
    });
  }
  function toggleMention(id){
    if (id === "all"){
      if (S.selected.has("all")) S.selected.clear();
      else { S.selected.clear(); S.selected.add("all"); }
    } else {
      S.selected.delete("all");
      if (S.selected.has(id)) S.selected.delete(id); else S.selected.add(id);
    }
    renderMentionBar();
  }
  function roomRow(r, on){
    var b = el("button", "sroom" + (on ? " on" : "")); b.type = "button";
    b.setAttribute("aria-current", on ? "true" : "false");
    b.appendChild(el("span", "rem", r.emoji || "💬"));
    var main = el("span", "rmain");
    main.appendChild(el("span", "rname", r.name || "새 방"));
    if (r.last) main.appendChild(el("span", "rprev", r.last));
    b.appendChild(main);
    b.appendChild(el("span", "rcheck", on ? "✓" : ""));
    b.addEventListener("click", function(){ if (r.key === S.active){ closeSheets(); return; } switchRoom(r.key); });
    return b;
  }
  function renderRooms(){
    var side = $("sideRooms"); side.innerHTML = "";
    var sheet = $("sheetRooms"); if (sheet) sheet.innerHTML = "";
    S.rooms.forEach(function(r){
      var on = r.key === S.active;
      side.appendChild(roomRow(r, on));
      if (sheet) sheet.appendChild(roomRow(r, on));
    });
    if ($("gate") && !$("gate").hidden) renderGate();
  }
  function renderEmojiPick(){
    var targets = [$("newRoomEmojis"), $("gateEmojis")];
    targets.forEach(function(box){
      if (!box) return;
      box.innerHTML = "";
      ROOM_EMOJIS.forEach(function(em){
        var b = el("button", "em-btn", em); b.type = "button";
        b.setAttribute("aria-pressed", em === S.newRoomEmoji ? "true" : "false");
        b.addEventListener("click", function(){
          S.newRoomEmoji = em;
          targets.forEach(function(bx){ if (!bx) return; bx.querySelectorAll(".em-btn").forEach(function(x){ x.setAttribute("aria-pressed", x.textContent === em ? "true" : "false"); }); });
        });
        box.appendChild(b);
      });
    });
  }

  function buildBubble(m, cls){
    var b = el("div", cls);
    var text = (m.text || "").trim();
    if (text) b.appendChild(el("div", "tx", text));
    var mentioned = parseMentions(m.text || "");
    if (m.sender === "user" && mentioned.length){
      var note = el("div", "mentions-note");
      note.textContent = mentioned.map(function(t){ return "@" + (t === "all" ? "전체" : teamOf(t).short); }).join(" ");
      b.appendChild(note);
    }
    return b;
  }
  function handoffActions(m){
    var wrap = el("div", "acts");
    var cp = el("button", "h-btn primary", "📋 지시서 복사"); cp.type = "button";
    cp.addEventListener("click", function(){ copyText(m.text || "", "지시서를 복사했어요. 해당 AI 채팅에 붙여넣으세요"); });
    wrap.appendChild(cp);
    var inv = el("button", "h-btn", "🔗 초대 문구"); inv.type = "button";
    inv.addEventListener("click", function(){ openInvite(); });
    wrap.appendChild(inv);
    return wrap;
  }
  function msgRow(m){
    if (m.kind === "notice"){
      var nr = el("div", "row sys");
      nr.appendChild(el("div", "notice", m.text || ""));
      return nr;
    }
    if (m.sender === "user"){
      var mr = el("div", "row me");
      var ln = el("div", "line");
      ln.appendChild(el("span", "time", hhmm(m.ts)));
      ln.appendChild(buildBubble(m, "bubble"));
      mr.appendChild(ln);
      return mr;
    }
    var t = teamOf(m.sender);
    var row = el("div", "row");
    var av = el("div", "av", t.mark); av.style.background = t.color; av.title = t.name || t.short;
    var col = el("div", "bubble-col");
    var whose = el("div", "whose");
    whose.appendChild(el("span", null, t.short || t.name));
    if (t.role) whose.appendChild(el("span", "role", t.role));
    if (m.kind === "handoff") whose.appendChild(el("span", "tag", "전달 지시서"));
    col.appendChild(whose);
    var line = el("div", "line");
    line.appendChild(buildBubble(m, "bubble" + (m.kind === "handoff" ? " handoff" : "")));
    line.appendChild(el("span", "time", hhmm(m.ts)));
    col.appendChild(line);
    if (m.kind === "handoff") col.appendChild(handoffActions(m));
    row.appendChild(av); row.appendChild(col);
    return row;
  }
  function typingRow(pid){
    var t = teamOf(pid);
    var row = el("div", "row");
    var av = el("div", "av", t.mark); av.style.background = t.color;
    var col = el("div", "bubble-col");
    var whose = el("div", "whose");
    whose.appendChild(el("span", null, t.short + " 입력 중…"));
    col.appendChild(whose);
    var line = el("div", "line");
    var b = el("div", "bubble typing");
    var dots = el("span", "tdots");
    dots.appendChild(el("i")); dots.appendChild(el("i")); dots.appendChild(el("i"));
    b.appendChild(dots);
    line.appendChild(b);
    col.appendChild(line);
    row.appendChild(av); row.appendChild(col);
    return row;
  }
  function renderMessages(forceBottom){
    var chat = $("chat"); if (!chat) return;
    var near = forceBottom || (chat.scrollHeight - chat.scrollTop - chat.clientHeight < 140);
    chat.innerHTML = "";
    var inner = el("div", "chat-inner");
    var lastDay = "";
    S.messages.forEach(function(m){
      if (!m) return;
      var dk = dayKey(m.ts);
      if (dk && dk !== lastDay){ lastDay = dk; inner.appendChild(el("div", "date-div", dayLabel(m.ts))); }
      var r = msgRow(m);
      if (r) inner.appendChild(r);
    });
    S.typing.forEach(function(pid){ inner.appendChild(typingRow(pid)); });
    chat.appendChild(inner);
    if (near) chat.scrollTop = chat.scrollHeight;
  }

  /* ---------------------------------------------------------------- 입력 */
  var inputEl, sendBtn;
  function autoGrow(){
    inputEl.style.height = "auto";
    var h = Math.min(inputEl.scrollHeight, 120);
    inputEl.style.height = h + "px";
  }
  function updateSendState(){
    if (sendBtn && inputEl) sendBtn.disabled = S.busy || !inputEl.value.trim();
  }
  function saveDraft(){ if (S.active) safeStore("atc.draft." + S.active, inputEl.value); }
  function loadDraft(){
    inputEl.value = safeGet("atc.draft." + S.active) || "";
    autoGrow(); updateSendState();
  }
  function parseMentions(text){
    var out = [], re = /@([A-Za-z가-힣]+)/g, m;
    while ((m = re.exec(text || "")) !== null){
      var k = ALIAS[m[1].toLowerCase()];
      if (k && k !== "user" && k !== "system" && out.indexOf(k) < 0) out.push(k);
    }
    return out;
  }
  function predictTargets(chips, text){
    var picked = [];
    chips.concat(parseMentions(text)).forEach(function(t){
      if (t === "all"){ ALLT.forEach(function(x){ if (picked.indexOf(x) < 0) picked.push(x); }); }
      else if (ALLT.indexOf(t) >= 0 && picked.indexOf(t) < 0) picked.push(t);
    });
    return ORDER.filter(function(t){ return picked.indexOf(t) >= 0; });
  }

  async function sendMessage(){
    if (S.busy){ toast("AI 팀원이 답하는 중이에요… 잠시만요"); return; }
    var text = inputEl.value.trim();
    if (!text) return;
    var maxLen = SERVER ? MAX_TEXT_SERVER : MAX_TEXT_RELAY;
    if (text.length > maxLen){ toast("한 메시지는 " + maxLen + "자까지 보낼 수 있어요"); return; }
    var chips = Array.from(S.selected);
    var targets = predictTargets(chips, text);
    inputEl.value = ""; autoGrow(); safeStore("atc.draft." + S.active, "");
    S.selected.clear(); renderMentionBar();
    S.busy = true;
    var userMsg = {id:"tmp-" + Date.now(), sender:"user", sender_name:"성국", text:text, kind:"text", ts:new Date().toISOString(), _tmp:true};
    S.messages.push(userMsg); renderMessages(true); updateSendState();
    try {
      if (SERVER) await sendFlowServer(text, targets, userMsg);
      else await sendFlowRelay(text, targets, userMsg);
    } catch(e){
      S.messages = S.messages.filter(function(m){ return m !== userMsg; });
      if (!inputEl.value.trim()){ inputEl.value = text; autoGrow(); }
      toast("전송하지 못했어요. 연결을 확인하고 다시 보내 주세요.", 3200);
    } finally {
      S.typing = []; S.busy = false; renderMessages(true); updateSendState(); saveHist();
    }
  }

  /* ---------------------------------------------------------------- 보내기 흐름 (RELAY) */
  function oneLine(t){ return String(t || "").replace(/\s+/g, " ").trim(); }
  async function buildHandoffCard(target, instruction){
    var info = await buildInviteInfo();
    var meta = HANDOFF_META[target];
    var list = S.messages.filter(function(m){ return m && !m._tmp && m.kind === "text" && m.text && m.sender !== "system"; });
    var ui = -1;
    for (var i = list.length - 1; i >= 0; i--){ if (list[i].sender === "user"){ ui = i; break; } }
    var tail = (ui >= 0 ? list.slice(ui + 1) : list.slice(-4)).filter(function(m){ return m.sender !== "user"; }).slice(-5);
    var ctxLines = tail.map(function(m){ return "· " + teamOf(m.sender).short + ": " + oneLine(m.text).slice(0, 150); });
    var instr = oneLine(instruction || "최근 대화 내용을 확인해 주세요.").slice(0, 240);
    var head = [meta.emoji + " " + meta.title, "대상: " + meta.target, "방: " + activeRoom().name, "지시: " + instr];
    var body = head.join("\n");
    var extra = "";
    if (ctxLines.length) extra += "\n\n최근 대화:\n" + ctxLines.join("\n");
    extra += "\n\n방 설명서: " + info.guideUrl + "\n위 내용을 반영해 작업해 주세요.";
    var clip = body + extra;
    if (clip.length > 1350) clip = clip.slice(0, 1340).trim() + "…";
    return clip;
  }

  function systemPromptFor(pid){
    var today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
    return PERSONA[pid] + "\n" + COMMON_RULES.replace("{room}", activeRoom().name || "AI 팀 단톡방").replace("{today}", today);
  }
  function contextOf(msgs){
    var list = (msgs || S.messages).filter(function(m){ return m && !m._tmp && m.kind === "text" && m.text; }).slice(-14);
    var lines = [], used = 0;
    list.forEach(function(m){
      var who = m.sender_name || teamOf(m.sender).name || m.sender;
      var t = oneLine(m.text).slice(0, 420);
      var ln = who + ": " + t;
      if (used + ln.length > 2600) return;
      lines.push(ln); used += ln.length;
    });
    return lines.join("\n");
  }
  function userPromptFor(pid, requestText, context){
    var hint = (pid === "groq" || pid === "openrouter")
      ? "\n바로 위 팀원의 발언이 있으면 그 내용을 검수·보완(또는 다른 시각의 대안 제시)해서 답장하세요." : "";
    return "[단톡방 최근 대화]\n" + (context || "(없음)") +
      "\n\n[지금 성국님의 요청]\n" + requestText +
      "\n\n위 단톡방에 '" + teamOf(pid).name + "' 이름으로 바로 보낼 답장만 써 주세요. 이름이나 '답장:' 같은 머리말은 붙이지 마세요." + hint;
  }
  function cleanReply(t){
    t = t || "";
    t = t.replace(/\*\*(.+?)\*\*/g, "$1").replace(/___(.+?)___/g, "$1");
    t = t.replace(/^#{1,6}\s*/gm, "").replace(/^\s*[-*]\s+/gm, "· ").replace(/`/g, "");
    t = t.split(/\r?\n/).map(function(x){ return x.replace(/\s+$/, ""); }).filter(function(x){ return x.trim(); }).join("\n");
    if (t.length > 700) t = t.slice(0, 700).replace(/\s+$/, "") + "…";
    return t.trim();
  }
  function failNotice(pid, err){
    var name = teamOf(pid).name;
    if (err === "no_key") return name + " API 키가 없어요. ⚙ 설정에서 무료 키를 넣으면 바로 답해요.";
    if (err === "timeout") return name + " 응답이 제한 시간 안에 오지 않아 이번 답장은 건너뛰었어요. 다시 불러 주세요.";
    if (String(err).indexOf("key_error") === 0) return name + " API 키가 거부됐어요 (HTTP " + String(err).split("_").pop() + "). ⚙ 설정에서 키를 확인해 주세요.";
    if (String(err).indexOf("busy") === 0) return name + " 이(가) 지금 붐벼서 답하지 못했어요. 잠시 뒤 다시 불러 주세요.";
    if (err === "empty" || err === "blocked") return name + " 이(가) 이번 요청에는 답을 만들지 못했어요. 다시 불러 주세요.";
    if (err === "network" || err === "cors") return name + " 서버에 연결하지 못했어요. 잠시 뒤 다시 불러 주세요.";
    return name + " 응답을 받지 못했어요 (" + err + ").";
  }
  async function callGemini(key, system, userText){
    var err = "timeout";
    for (var i = 0; i < GEMINI_MODELS.length; i++){
      var model = GEMINI_MODELS[i];
      try {
        var r = await fetchWithTimeout("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + encodeURIComponent(key), {
          method:"POST", headers:{"Content-Type":"application/json"},
          body: JSON.stringify({system_instruction:{parts:[{text:system}]}, contents:[{role:"user", parts:[{text:userText}]}], generationConfig:{maxOutputTokens:700, temperature:0.7}})
        }, 8500);
        if (r.status === 404){ err = "model_gone"; continue; }
        if (r.status === 429 || r.status >= 500){ err = "busy_" + r.status; continue; }
        if (r.status === 400 || r.status === 401 || r.status === 403){ err = "key_error_" + r.status; break; }
        if (!r.ok){ err = "http_" + r.status; continue; }
        var j = await r.json();
        var cand = (j.candidates || [])[0];
        var parts = (cand && cand.content && cand.content.parts) || [];
        var txt = parts.map(function(p){ return p.text || ""; }).join("").trim();
        if (txt) return {text:cleanReply(txt), model:model};
        err = (cand && cand.finishReason) ? "blocked" : "empty";
      } catch(e){ err = (e && e.name === "AbortError") ? "timeout" : "network"; if (err === "timeout") break; }
    }
    return {text:null, err:err};
  }
  async function callGroq(key, system, userText){
    var err = "timeout";
    for (var i = 0; i < GROQ_MODELS.length; i++){
      var model = GROQ_MODELS[i];
      try {
        var r = await fetchWithTimeout("https://api.groq.com/openai/v1/chat/completions", {
          method:"POST", headers:{"Authorization":"Bearer " + key, "Content-Type":"application/json"},
          body: JSON.stringify({model:model, messages:[{role:"system", content:system},{role:"user", content:userText}], max_tokens:500, temperature:0.6})
        }, 8500);
        if (r.status === 429 || r.status >= 500){ err = "busy_" + r.status; continue; }
        if (r.status === 400 || r.status === 404){ err = "model_bad_" + r.status; continue; }
        if (r.status === 401 || r.status === 403){ err = "key_error_" + r.status; break; }
        if (!r.ok){ err = "http_" + r.status; continue; }
        var j = await r.json();
        var txt = ((((j.choices || [])[0] || {}).message || {}).content || "").trim();
        if (txt) return {text:cleanReply(txt), model:model};
        err = "empty";
      } catch(e){ err = (e && e.name === "AbortError") ? "timeout" : "network"; if (err === "timeout") break; }
    }
    return {text:null, err:err};
  }
  async function callOpenRouter(key, system, userText){
    var err = "timeout";
    for (var i = 0; i < OR_MODELS.length; i++){
      var model = OR_MODELS[i];
      try {
        var r = await fetchWithTimeout("https://openrouter.ai/api/v1/chat/completions", {
          method:"POST", headers:{"Authorization":"Bearer " + key, "Content-Type":"application/json", "HTTP-Referer":"https://pickle.app", "X-Title":"AI Team Chat Web"},
          body: JSON.stringify({model:model, messages:[{role:"system", content:system},{role:"user", content:userText}], max_tokens:1000, temperature:0.6, reasoning:{exclude:true}})
        }, 9000);
        if (r.status === 429 || r.status >= 500){ err = "busy_" + r.status; continue; }
        if (r.status === 400 || r.status === 404){ err = "model_bad_" + r.status; continue; }
        if (r.status === 401 || r.status === 403){ err = "key_error_" + r.status; break; }
        if (!r.ok){ err = "http_" + r.status; continue; }
        var j = await r.json();
        var txt = ((((j.choices || [])[0] || {}).message || {}).content || "").trim();
        if (txt) return {text:cleanReply(txt), model:model};
        err = "empty";
      } catch(e){ err = (e && e.name === "AbortError") ? "timeout" : "network"; if (err === "timeout") break; }
    }
    return {text:null, err:err};
  }
  function callLLM(pid, system, userText){
    var key = (S.keys || {})[pid] || "";
    if (!key) return Promise.resolve({text:null, err:"no_key"});
    if (pid === "gemini") return callGemini(key, system, userText);
    if (pid === "groq") return callGroq(key, system, userText);
    return callOpenRouter(key, system, userText);
  }

  async function sendFlowRelay(text, targets, userMsg){
    var sent = await relayAppend(S.active, {sender:"user", sender_name:"성국", text:text, kind:"text"});
    replaceTmp(userMsg, sent);
    // 1) 전달 지시서 (초대된 외부 AI 가 방에서 바로 읽는다)
    for (var i = 0; i < targets.length; i++){
      var t = targets[i];
      if (HANDOFF.indexOf(t) < 0) continue;
      try {
        var card = await buildHandoffCard(t, text);
        var cm = await relayAppend(S.active, {sender:t, sender_name:teamOf(t).name, text:card, kind:"handoff"});
        if (!S.messages.some(function(x){ return x.id === cm.id; })){ S.messages.push(cm); sortMsgs(S.messages); updateLastPreview(); renderMessages(true); }
      } catch(e){ addLocalNotice(teamOf(t).short + " 지시서를 올리지 못했어요."); }
    }
    // 2) 무료 AI 팀원 (브라우저에서 직접 호출)
    for (var j = 0; j < targets.length; j++){
      var pid = targets[j];
      if (!isLLM(pid)) continue;
      if (!((S.keys || {})[pid])){ addLocalNotice(failNotice(pid, "no_key")); continue; }
      S.typing = [pid]; renderMessages(true);
      var ctx = contextOf(S.messages);
      var res = await callLLM(pid, systemPromptFor(pid), userPromptFor(pid, text, ctx));
      S.typing = [];
      if (res && res.text){
        try {
          var m = await relayAppend(S.active, {sender:pid, sender_name:teamOf(pid).name, text:res.text, kind:"text"});
          if (!S.messages.some(function(x){ return x.id === m.id; })){ S.messages.push(m); sortMsgs(S.messages); updateLastPreview(); }
        } catch(e){ addLocalNotice(teamOf(pid).name + " 답장을 방에 올리지 못했어요."); }
      } else {
        addLocalNotice(failNotice(pid, (res && res.err) || "error"));
      }
      renderMessages(true); saveHist();
    }
  }

  async function sendFlowServer(text, targets, userMsg){
    var r = await srvFetch("POST", "messages", {sender:"user", text:text, kind:"text", targets:targets});
    if (!r || !r.ok) throw new Error((r && r.error) || "send_failed");
    replaceTmp(userMsg, r.message);
    for (var i = 0; i < targets.length; i++){
      var t = targets[i];
      if (HANDOFF.indexOf(t) < 0) continue;
      var card = await buildHandoffCard(t, text);
      var r2 = await srvFetch("POST", "messages", {sender:t, text:card, kind:"handoff"});
      if (r2 && r2.ok && r2.message && !S.messages.some(function(x){ return x.id === r2.message.id; })){ S.messages.push(r2.message); sortMsgs(S.messages); renderMessages(true); }
    }
    var llms = targets.filter(isLLM);
    if (llms.length){
      S.typing = llms.filter(function(p){ return S.status[p]; });
      if (!S.typing.length) addLocalNotice("무료 AI 키가 서버에 설정되지 않았어요.");
      renderMessages(true);
      var deadline = Date.now() + 22000;
      while (S.typing.length && Date.now() < deadline){
        await sleep(1800);
        await refreshRoom();
        S.typing = S.typing.filter(function(p){
          return !S.messages.some(function(m){ return !m._tmp && m.sender === p && Date.parse(m.ts) >= Date.parse(userMsg.ts) - 1500; });
        });
        renderMessages(false);
      }
      S.typing = [];
    }
  }

  /* ---------------------------------------------------------------- 방 들어가기·만들기·전환 */
  function leaveRoom(){
    stopRelayPolling();
    stopServerPolling();
  }
  async function enterRoom(key, updateHash){
    if (!validKey(key)){ toast("초대 코드를 확인해 주세요"); return; }
    leaveRoom();
    var room = S.rooms.find(function(r){ return r.key === key; });
    if (!room){ room = {key:key, name:(SERVER ? "불러오는 중…" : "새 방"), emoji:"💬", ts:Date.now()}; S.rooms.unshift(room); saveRooms(); }
    S.active = key; S.room = room; S.inviteCache = null;
    S.messages = loadHist(key).slice(); sortMsgs(S.messages);
    S.selected.clear();
    if (updateHash) setHash(key);
    $("gate").hidden = true; $("app").hidden = false;
    closeSheets(true);
    renderHeader(); renderBadges(); renderRooms(); renderMentionBar(); renderEmojiPick(); loadDraft(); renderMessages(true); updateSendState();
    try {
      if (!SERVER){
        var doc0 = null;
        try { doc0 = await relayReadDoc(key); } catch(e){ doc0 = null; }
        if (S.active !== key) return;
        applyDoc(doc0);
        startRelayPolling(key);
        refreshRelay().catch(function(){});
      } else {
        await refreshRoom();
        startServerPolling();
      }
      saveHist();
      renderHeader(); renderRooms(); renderMessages(true);
    } catch(e){
      addLocalNotice("방을 불러오지 못했어요. 연결을 확인해 주세요.");
    }
  }
  function showGate(){
    leaveRoom();
    S.active = null; S.room = null; S.messages = [];
    $("app").hidden = true;
    $("gate").hidden = false;
    try { history.replaceState(null, "", location.pathname + location.search); } catch(e){}
    renderGate(); renderEmojiPick();
  }
  function renderGate(){
    var box = $("gateRooms"), wrap = $("gateRoomsWrap");
    if (!box) return;
    box.innerHTML = "";
    if (!S.rooms.length){ wrap.hidden = true; return; }
    wrap.hidden = false;
    S.rooms.forEach(function(r){
      var b = el("button", "sroom"); b.type = "button";
      b.appendChild(el("span", "rem", r.emoji || "💬"));
      var main = el("span", "rmain");
      main.appendChild(el("span", "rname", r.name || "방"));
      if (r.last) main.appendChild(el("span", "rprev", r.last));
      b.appendChild(main);
      b.addEventListener("click", function(){ enterRoom(r.key, true); });
      box.appendChild(b);
    });
  }
  async function createRoomFlow(name, emoji){
    name = String(name || "").trim();
    if (!name){ toast("새 방 이름을 적어 주세요"); return; }
    if (S.rooms.some(function(r){ return r.name === name; })){ toast("같은 이름의 방이 이미 있어요"); return; }
    emoji = emoji || "💬";
    var key, room;
    if (SERVER){
      var r = await srvPublic("POST", "rooms", {name:name, emoji:emoji});
      if (!r || !r.ok){ toast("방을 만들지 못했어요"); return; }
      key = r.room.id + "~" + r.token;
      room = {key:key, name:r.room.name, emoji:r.room.emoji || emoji, ts:Date.now()};
    } else {
      key = newCode();
      room = {key:key, name:name, emoji:emoji, ts:Date.now()};
    }
    S.rooms.unshift(room); saveRooms();
    $("newRoomName").value = ""; $("sideNewRoomName").value = ""; $("gateNewName").value = "";
    closeSheets();
    await enterRoom(key, true);
    if (!SERVER){
      try {
        var out = await relayUpdate(key, function(doc){
          doc.room = {name:name, emoji:emoji, created:(doc.room && doc.room.created) || new Date().toISOString()};
          if (!doc.messages.some(function(m){ return m.id === "welcome-" + key; })){
            doc.messages.push({id:"welcome-" + key, sender:"system", sender_name:"시스템", kind:"notice",
              text:"💬 '" + name + "' 방이 열렸어요. 「🔗 AI 초대」로 뮤즈·버드·리버스(피클)·클로드를 부르고, @칩으로 무료 AI 팀원을 불러 보세요.", ts:new Date().toISOString()});
          }
          return {changed:true};
        });
        applyDoc(out.doc);
      } catch(e){ addLocalNotice("방 정보를 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요."); }
    }
    toast("'" + name + "' 방을 만들었어요");
  }
  async function switchRoom(key){
    if (S.busy){ toast("AI 팀원이 답하는 중이에요… 잠시만요"); return; }
    if (key === S.active){ closeSheets(); return; }
    saveDraft();
    closeSheets();
    await enterRoom(key, true);
  }

  /* ---------------------------------------------------------------- AI 초대 */
  function baseUrl(){
    var p = location.pathname;
    if (/index\.html$/.test(p)) p = p.replace(/index\.html$/, "");
    else if (!/\/$/.test(p)) p = p.replace(/\/[^\/]*$/, "/");
    return location.origin + p;
  }
  async function buildInviteInfo(){
    if (SERVER){
      if (!S.inviteCache || S.inviteCache.key !== S.active){
        var r = await srvFetch("GET", "invite");
        S.inviteCache = Object.assign({key:S.active, mode:"server"}, (r && r.invite) || {});
      }
      return S.inviteCache;
    }
    var code = S.active;
    var docKey = relayDocKey(code);
    return {
      mode:"relay", code:code, docKey:docKey,
      appUrl: baseUrl() + "#r=" + encodeURIComponent(code),
      guideUrl: baseUrl() + "guide.html?r=" + encodeURIComponent(code),
      readUrl: RELAY_BASE + "/" + docKey,
      writeUrl: RELAY_BASE + "/update",
      writeKeyFor: function(pick){ return relaySlotKey(code, slotOfPick(pick)); },
      apiFormat: "읽기: GET 결과가 JSON {room, messages:[…]}. 쓰기: POST form-urlencoded (key, value)."
    };
  }
  function inviteTextFor(pick, info){
    if (info.mode === "server" && info.invites && info.invites[pick]) return info.invites[pick];
    var generic = pick === "generic";
    var t = generic ? null : teamOf(pick);
    var label = generic ? "네이름" : t.short;
    var slotKey = info.writeKeyFor ? info.writeKeyFor(pick) : "";
    var who = generic
      ? "너는 이 단톡방에 새로 합류하는 팀원 AI다. 첫 답장에 네 이름을 밝혀 줘. 답장 값 맨 앞에 '네이름: ' 처럼 네 이름을 붙여 줘."
      : "너는 우리 팀의 '" + t.short + "' (" + t.role + ")다.";
    return [
      "[AI 팀 단톡방 초대]",
      who,
      "",
      "· 방 설명서: " + info.guideUrl,
      "· 최근 대화 읽기 (GET): " + info.readUrl,
      "   → JSON 응답의 messages 배열을 읽으면 돼. 각 항목 sender_name(보낸이) · text(내용) · ts(시각).",
      "· 답장 쓰기 (POST): " + info.writeUrl,
      "   → form 형식 두 칸:  key=" + slotKey + "   /   value=\"" + label + ": 답장 내용\"",
      "   → 예) curl -s -X POST \"" + info.writeUrl + "\" --data-urlencode \"key=" + slotKey + "\" --data-urlencode \"value=" + label + ": 안녕 성국님, " + label + "입니다.\"",
      "",
      "규칙:",
      "1) 1분마다 자동으로 방을 보지 말고, 성국님이 부르거나 이 초대를 받았을 때만 읽고 답장해.",
      "2) 답장은 한국어 2~4문장으로 실전적이고 구체적으로. 모르는 건 지어내지 말고 모른다고 말해.",
      "3) 이 초대 문구와 방 주소는 절대 공개하지 마. 우리만 쓰는 비밀 방이야.",
      "4) 답장은 value 한 칸에 통째로 보내. 같은 내용을 다시 보내면 무시돼.",
      "",
      "지금 바로 " + info.readUrl + " 를 읽고, 마지막으로 성국님이 부른 내용에 답장해 줘."
    ].join("\n");
  }
  function renderInvitePicks(){
    var box = $("invPicks"); if (!box) return;
    box.innerHTML = "";
    var picks = ["muse","bird","reverse","claude","generic"];
    picks.forEach(function(p){
      var label = p === "generic" ? "🤖 범용 (새 AI)" : teamOf(p).emoji + " " + teamOf(p).short;
      var b = el("button", "inv-pick", label); b.type = "button";
      b.setAttribute("aria-pressed", S.invPick === p ? "true" : "false");
      b.addEventListener("click", function(){ S.invPick = p; try { localStorage.setItem(LS_INVPICK, p); } catch(e){} renderInvite(); });
      box.appendChild(b);
    });
  }
  function fillInviteText(){
    if (!S.invite) return;
    $("invText").value = inviteTextFor(S.invPick, S.invite);
  }
  function apiRow(label, value, note){
    var b = el("button", "inv-api-row"); b.type = "button";
    b.appendChild(el("b", null, label));
    b.appendChild(el("code", null, value));
    if (note) b.appendChild(el("div", "inv-api-note", note));
    b.addEventListener("click", function(){ copyText(value, label + " 주소를 복사했어요"); });
    return b;
  }
  function renderInvite(){
    var info = S.invite; if (!info) return;
    $("invCode").textContent = SERVER ? srvParts(S.active).id : info.code;
    var api = $("invApi"); api.innerHTML = "";
    api.appendChild(apiRow("최근 대화 읽기 (GET)", info.readUrl, "JSON {room, messages:[…]} — sender_name · text · ts"));
    var writeNote = info.mode === "server"
      ? "JSON {sender, text} + 헤더 X-Room-Token: " + (info.token || "")
      : "form 두 칸: key=" + info.writeKeyFor(S.invPick) + " · value=\"" + (S.invPick === "generic" ? "네이름" : teamOf(S.invPick).short) + ": 답장 내용\"";
    api.appendChild(apiRow("답장 쓰기 (POST)", info.writeUrl, writeNote));
    api.appendChild(apiRow("방 설명서 (외부 AI 용)", info.guideUrl));
    renderInvitePicks();
    fillInviteText();
  }
  async function openInvite(){
    openSheet("inviteSheet");
    $("invCode").textContent = SERVER ? srvParts(S.active).id : (S.active || "");
    $("invApi").innerHTML = "";
    try {
      S.invite = await buildInviteInfo();
      renderInvite();
    } catch(e){ toast("초대 정보를 만들지 못했어요"); }
  }
  async function copyText(t, okMsg){
    t = String(t == null ? "" : t);
    try {
      if (navigator.clipboard && window.isSecureContext){ await navigator.clipboard.writeText(t); toast(okMsg || "복사했어요"); return; }
    } catch(e){}
    openCopySheet(t, "복사할 내용");
  }
  function openCopySheet(text, title){
    $("copyTitle").textContent = title || "복사할 내용";
    $("copyText").value = text || "";
    openSheet("copySheet");
    $("copySheet").scrollTop = 0;
  }
  function selectAllCopyText(){
    var ta = $("copyText");
    try { ta.focus({preventScroll:true}); } catch(e){ try { ta.focus(); } catch(e2){} }
    ta.select(); ta.setSelectionRange(0, ta.value.length);
    toast("전체 선택했어요. 길게 눌러 ‘복사’를 누르세요", 2800);
  }

  /* ---------------------------------------------------------------- 시트 */
  var lastFocus = null;
  function openSheet(id){
    closeSheets(true);
    var sheet = $(id), scrim = $("scrim");
    lastFocus = document.activeElement;
    sheet.hidden = false; scrim.hidden = false;
    requestAnimationFrame(function(){
      requestAnimationFrame(function(){ sheet.classList.add("show"); scrim.classList.add("show"); });
    });
  }
  function closeSheets(instant){
    var sheets = document.querySelectorAll(".sheet");
    var scrim = $("scrim");
    S.roomSheetOpen = false;
    sheets.forEach(function(s){
      s.classList.remove("show");
      if (instant) s.hidden = true;
      else setTimeout(function(){ if (!s.classList.contains("show")) s.hidden = true; }, 240);
    });
    scrim.classList.remove("show");
    if (instant) scrim.hidden = true;
    else setTimeout(function(){ scrim.hidden = true; }, 240);
    if (!instant && lastFocus && lastFocus.focus){ try { lastFocus.focus(); } catch(e){} }
  }

  /* ---------------------------------------------------------------- 설정 */
  function keyStatusText(k){
    if (!k) return {text:"상태를 불러오는 중…", cls:""};
    if (k.configured){
      var src = k.source === "local" ? "이 브라우저에 저장한 키" : "서버(환경) 키";
      return {text:"● 연결됨 · " + src + " 사용 중 · " + k.hint, cls:"ok"};
    }
    return {text:"● 키 없음 — " + (SERVER ? "서버 환경변수에 무료 API 키를 넣어 주세요" : "아래에 무료 API 키를 넣어 주세요"), cls:"off"};
  }
  function keyHint(val){ return val ? "•••••• (" + val.length + "자)" : ""; }
  function renderSettings(){
    var box = $("keyRows"); box.innerHTML = "";
    var st = $("setKeysDesc"); if (st) st.textContent = SERVER
      ? "서버(Flask)에 설정된 무료 API 키(GEMINI_API_KEY·GROQ_API_KEY·OPENROUTER_API_KEY 또는 keys.json)로 제미나이·Groq·OpenRouter가 답해요. 키 원문은 화면·대화 기록에 남지 않아요."
      : "제미나이·Groq·OpenRouter가 실제로 답하려면 무료 API 키가 필요해요. 여기에 넣은 키는 이 브라우저(기기)에만 저장되고 서버·외부로 보내지 않아요. 키 원문은 화면·대화 기록에 남지 않아요.";
    LLM.forEach(function(pid){
      var t = teamOf(pid);
      var raw = (S.keys || {})[pid] || "";
      var k = SERVER
        ? {configured:!!S.status[pid], source:"server", hint:S.status[pid] ? "설정됨" : ""}
        : {configured:!!raw, source:"local", hint:keyHint(raw)};
      var row = el("div", "key-row");
      var top = el("div", "key-top");
      var av = el("span", "av", t.mark); av.style.background = t.color; top.appendChild(av);
      var meta = el("div", "key-meta");
      var nm = el("div", "key-name");
      nm.appendChild(document.createTextNode(t.name + " "));
      var em = document.createElement("em"); em.textContent = MODEL_SHOW[pid]; nm.appendChild(em);
      meta.appendChild(nm);
      var stat = keyStatusText(k);
      meta.appendChild(el("div", "key-status " + stat.cls, stat.text));
      top.appendChild(meta);
      row.appendChild(top);
      if (!SERVER){
        var kin = el("div", "key-in");
        var inp = document.createElement("input");
        inp.type = "password"; inp.autocomplete = "off"; inp.spellcheck = false;
        inp.placeholder = "새 " + t.name + " 키 붙여넣기";
        inp.setAttribute("aria-label", t.name + " API 키");
        kin.appendChild(inp);
        var btn = el("button", "key-btn", "저장"); btn.type = "button";
        btn.addEventListener("click", function(){
          var v = inp.value.trim();
          if (!v){ toast("새 키를 붙여넣어 주세요"); return; }
          S.keys[pid] = v; lsSet(LS_KEYS, S.keys); refreshStatusRelay();
          inp.value = ""; renderSettings(); renderBadges();
          toast(t.name + " 키를 이 브라우저에 저장했어요");
        });
        inp.addEventListener("keydown", function(ev){ if (ev.key === "Enter"){ ev.preventDefault(); btn.click(); } });
        kin.appendChild(btn);
        row.appendChild(kin);
        if (raw){
          var tools = el("div", "key-tools");
          var clr = el("button", null, "저장한 키 지우기"); clr.type = "button";
          clr.addEventListener("click", function(){
            delete S.keys[pid]; lsSet(LS_KEYS, S.keys); refreshStatusRelay();
            renderSettings(); renderBadges(); toast(t.name + " 저장 키를 지웠어요");
          });
          tools.appendChild(clr); row.appendChild(tools);
        }
      }
      box.appendChild(row);
    });
    var podSec = $("podSec"); if (podSec) podSec.hidden = !SERVER;
  }
  function refreshStatusRelay(){ LLM.forEach(function(pid){ S.status[pid] = !!((S.keys || {})[pid]); }); }
  function openSettings(){ openSheet("settingsSheet"); renderSettings(); }

  /* ---------------------------------------------------------------- 새로고침·초기화 */
  async function refreshVisible(){
    if (document.hidden || S.busy || !S.active) return;
    try {
      if (SERVER) await refreshRoom();
      else await refreshRelay();
    } catch(e){}
  }

  function bind(){
    inputEl = $("input"); sendBtn = $("sendBtn");

    $("roomBtn").addEventListener("click", function(){ S.roomSheetOpen = true; renderRooms(); openSheet("roomSheet"); });
    $("settingsBtn").addEventListener("click", openSettings);
    $("sideSettings").addEventListener("click", openSettings);
    $("inviteBtn").addEventListener("click", openInvite);
    if ($("sideInvite")) $("sideInvite").addEventListener("click", openInvite);
    $("scrim").addEventListener("click", function(){ closeSheets(); });
    document.querySelectorAll("[data-close]").forEach(function(b){ b.addEventListener("click", function(){ closeSheets(); }); });
    document.addEventListener("keydown", function(e){ if (e.key === "Escape") closeSheets(); });

    $("newRoomForm").addEventListener("submit", function(e){ e.preventDefault(); createRoomFlow($("newRoomName").value, S.newRoomEmoji); });
    $("sideNewRoom").addEventListener("submit", function(e){ e.preventDefault(); createRoomFlow($("sideNewRoomName").value, "💬"); });

    $("gateJoinForm").addEventListener("submit", function(e){
      e.preventDefault();
      var key = extractKey($("gateCode").value);
      if (!key){ toast("초대 코드를 넣어 주세요"); return; }
      enterRoom(key, true);
    });
    $("gateNewForm").addEventListener("submit", function(e){ e.preventDefault(); createRoomFlow($("gateNewName").value, S.newRoomEmoji); });

    inputEl.addEventListener("input", function(){ autoGrow(); saveDraft(); updateSendState(); });
    inputEl.addEventListener("keydown", function(e){
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing && window.matchMedia("(pointer: fine)").matches){
        e.preventDefault(); sendMessage();
      }
    });
    sendBtn.addEventListener("click", sendMessage);

    $("invCopyApp").addEventListener("click", function(){ if (S.invite) copyText(S.invite.appUrl, "초대 링크를 복사했어요"); });
    $("invCopyGuide").addEventListener("click", function(){ if (S.invite) copyText(S.invite.guideUrl, "방 설명서 링크를 복사했어요"); });
    $("invOpenGuide").addEventListener("click", function(){ if (S.invite) window.open(S.invite.guideUrl, "_blank", "noopener"); });
    $("invCopyText").addEventListener("click", function(){ copyText($("invText").value, "초대 문구를 복사했어요. 해당 AI 채팅에 붙여넣으세요"); });
    $("copySelect").addEventListener("click", selectAllCopyText);

    document.addEventListener("visibilitychange", refreshVisible);
    window.addEventListener("focus", refreshVisible);
    window.addEventListener("hashchange", function(){
      var k = keyFromHash();
      if (k && k !== S.active) enterRoom(k, false);
    });
  }

  async function boot(){
    S.rooms = loadRooms();
    S.keys = lsGet(LS_KEYS, {}) || {};
    try { var pick = localStorage.getItem(LS_INVPICK); if (pick) S.invPick = pick; } catch(e){}
    if (SERVER){ await loadServerConfig(); } else { refreshStatusRelay(); }
    bind();
    renderEmojiPick(); renderBadges();
    if ($("sideVer")) $("sideVer").textContent = (SERVER ? "단독 서버 모드" : "단독 웹 · 0원 24시간") + " · v1.0";
    var key = keyFromHash();
    if (key && validKey(key)){
      await enterRoom(key, false);
    } else {
      showGate();
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
