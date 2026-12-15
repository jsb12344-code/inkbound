// 오프라인 캐시 서비스 워커 (v9: 아케이드 9+1종 미니게임 전면 개편 + Web Audio 효과음/이펙트 엔진)
const CACHE_NAME = "inkbound-pwa-v9";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./assets/icon.svg",
  "./styles/main.css",
  "./src/data/genres.js",
  "./src/core/metaProgression.js",
  "./src/core/gameJuice.js",
  "./src/core/koreanHumanizer.js",
  "./src/core/proseStitcher.js",
  "./src/core/state.js",
  "./src/core/choiceEngine.js",
  "./src/core/evaluator.js",
  "./src/modes/arena2dMode.js",
  "./src/modes/minigameSuite.js",
  "./src/modes/minigameRouter.js",
  "./src/modes/narrativeMode.js",
  "./src/modes/tacticalMode.js",
  "./src/platform/shareAndDrive.js",
  "./src/app.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
