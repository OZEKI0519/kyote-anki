// オフライン対応：まずネットから最新を取り、つながらないときは保存しておいたものを使う
const CACHE = "kyote-anki-v1";
const SHELL = ["./", "index.html", "style.css", "app.js", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png", "data/index.json"];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(SHELL);
    try {
      const idx = await (await fetch("data/index.json", {cache: "no-cache"})).json();
      await c.addAll(idx.files.map(f => "data/" + encodeURIComponent(f)));
    } catch (e) {}
    self.skipWaiting();
  })());
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; });
    // 電波が弱いときに待たされないよう、4秒でキャッシュに切り替える
    const timeout = new Promise(res => setTimeout(res, 4000));
    try {
      const r = await Promise.race([net, timeout]);
      if (r) return r;
    } catch (err) {}
    const hit = await c.match(req, {ignoreSearch: true});
    return hit || net;
  })());
});
