// オフライン対応：ネットから最新を取り、つながらないときは保存しておいたものを使う（データは暗号化されたまま保存）
const CACHE = "kyote-dojo-v14";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png",
  "enc/meta.json", "enc/geo.bin", "enc/kyote.bin", "enc/en.bin", "enc/sys.bin", "enc/sysaudio.bin", "enc/info.bin", "enc/kyote_info.bin", "enc/kyote_chem.bin", "enc/kyote_koku.bin"];
self.addEventListener("install", e => {
  // no-cache：ブラウザに残っている古いファイルを使わず、変わっていないかをサーバーに確かめてから保存する
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: "no-cache"})))).then(() => self.skipWaiting()));
});
// 前の版の保存場所から、文字の形（フォント）と一度見た過去問の画像を移してから消す。新しい版に変わったすぐあとに圏外へ行っても、見た目と画像が残る
async function carry(from, to){
  for (const r of await from.keys()) if (/fonts\.(googleapis|gstatic)\.com\/|\/enc\/kkp_/.test(r.url) && !(await to.match(r))) await to.put(r, await from.match(r));
}
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    for (const k of await caches.keys()) if (k !== CACHE && k !== "kyote-audio"){ try { await carry(await caches.open(k), c); } catch (err) {} await caches.delete(k); }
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
