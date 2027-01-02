/* 세상의 모든 복지 — 아이폰(iOS) 웹앱(PWA) v2.6.1 (실사 2열 반반 카드 · 4탭 · 달력 · 내 수첩) 서비스 워커
 * 0원 정적 캐시 · 네트워크 우선 + 캐시 폴백
 * 개인정보·계정·서버 저장 없음. 지원금 데이터는 웹앱 전용 ./data/benefits_pwa.json(306건 · 2026-12-31)을 읽는다.
 * (공용 all-welfare/data/benefits.json 195건은 Android·홈페이지용으로 그대로 둔다)
 */
var CACHE = 'allwelfare-pwa-v15';
var SHELL = [
  './',
  './index.html',
  './data.js',
  './app.js',
  './ui.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon-180.png',
  './img/hero_welfare.jpg',
  './img/manwon_story.jpg',
  './img/hidden_money_story.jpg',
  './img/hidden_money_real.jpg',
  './img/story_2027.jpg',
  './img/mascot_bok1.png',
  './data/benefits_pwa.json'
];
var NET_TIMEOUT_MS = 4500;

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(
        SHELL.map(function (url) {
          // 하나가 실패해도 나머지 캐시는 그대로 진행
          return cache.add(new Request(url, { cache: 'reload' })).catch(function () {});
        })
      );
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE && k.indexOf('allwelfare-pwa-') === 0; })
            .map(function (k) { return caches.delete(k); })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

function fetchWithTimeout(request) {
  return new Promise(function (resolve, reject) {
    var timer = setTimeout(function () { reject(new Error('timeout')); }, NET_TIMEOUT_MS);
    fetch(request).then(function (res) {
      clearTimeout(timer);
      resolve(res);
    }, function (err) {
      clearTimeout(timer);
      reject(err);
    });
  });
}

function isCacheable(res) {
  return res && res.ok && res.type === 'basic';
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return; // 외부 공식 사이트 링크는 건드리지 않는다

  var isData = url.pathname.indexOf('/data/benefits_pwa.json') !== -1;
  var isNav = req.mode === 'navigate';

  event.respondWith(
    fetchWithTimeout(req).then(function (res) {
      if (isCacheable(res)) {
        var copy = res.clone();
        var key = (isData || isNav) ? url.pathname : req;
        caches.open(CACHE).then(function (cache) { cache.put(key, copy); }).catch(function () {});
      }
      return res;
    }).catch(function () {
      // 오프라인 · 느린 네트워크 → 캐시 폴백
      var lookup = (isData || isNav) ? caches.match(url.pathname) : caches.match(req, { ignoreSearch: true });
      return lookup.then(function (hit) {
        if (hit) return hit;
        if (isNav) {
          return caches.match(req, { ignoreSearch: true }).then(function (h2) {
            return h2 || caches.match('./index.html').then(function (shell) {
              return shell || offlinePage();
            });
          });
        }
        return caches.match(req, { ignoreSearch: true }).then(function (h3) {
          return h3 || new Response('offline', { status: 504 });
        });
      });
    })
  );
});

function offlinePage() {
  return new Response('오프라인 상태예요. 네트워크가 연결되면 다시 열려요.', {
    status: 503,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

// 앱 → 서비스워커: 새 버전 즉시 적용 요청
self.addEventListener('message', function (event) {
  if (event.data === 'skipWaiting') self.skipWaiting();
});
