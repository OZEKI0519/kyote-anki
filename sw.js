// オフライン対応：ネットから最新を取り、つながらないときは保存しておいたものを使う（データは暗号化されたまま保存）
const CACHE = "kyote-dojo-v13";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png",
  "enc/meta.json", "enc/geo.bin", "enc/kyote.bin", "enc/en.bin", "enc/sys.bin", "enc/sysaudio.bin", "enc/info.bin", "enc/kyote_info.bin", "enc/kyote_chem.bin", "enc/kyote_koku.bin"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE && k !== "kyote-audio") await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  const same = url.origin === location.origin, font = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!same && !font) return;
  if (/\/enc\/audio_/.test(url.pathname)) return;   // 音声は大きいので、アプリ側が別の場所（kyote-audio）に保存する
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const net = fetch(req).then(r => { if (r.ok || r.type === "opaque") c.put(req, r.clone()); return r; });
    const timeout = new Promise(res => setTimeout(res, 4000));   // 電波が弱いときは4秒でキャッシュへ
    try { const r = await Promise.race([net, timeout]); if (r) return r; } catch (err) {}
    return (await c.match(req, {ignoreSearch: true})) || net;
  })());
});
