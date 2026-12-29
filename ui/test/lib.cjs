// 画面の確認用の道具（手もとのサーバーで開く）
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = '/home/user/app/site', README = '/mnt/project-files/app/dojo-src/README.md', FONTS = '/tmp/ui/fonts.css';
const MIME = {'.html':'text/html; charset=utf-8', '.json':'application/json', '.bin':'application/octet-stream', '.png':'image/png', '.js':'text/javascript', '.webmanifest':'application/json', '.txt':'text/plain'};
const serve = (root = ROOT) => new Promise(r => { const s = http.createServer((q, a) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, p); fs.readFile(f, (e, b) => { if (e){ a.writeHead(404); return a.end(); } a.writeHead(200, {'content-type': MIME[path.extname(f)] || 'application/octet-stream'}); a.end(b); }); }).listen(0, '127.0.0.1', () => r({port: s.address().port, close: () => s.close()})); });
let RAWKEY = null;
function rawKey(){   // README のパスワードから鍵を作る（表示も保存もしない）
  if (RAWKEY) return RAWKEY;
  const pw = fs.readFileSync(README, 'utf8').match(/^- パスワード：(.+)$/m)[1].trim(), m = JSON.parse(fs.readFileSync('/home/user/kyote-anki/enc/meta.json', 'utf8'));
  return RAWKEY = crypto.pbkdf2Sync(pw.normalize('NFKC').trim(), Buffer.from(m.salt, 'base64'), m.iter, 32, 'sha256').toString('base64');
}
const DEV = {
  phone: {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 1}, short: {viewport: {width: 390, height: 664}, isMobile: true, hasTouch: true, deviceScaleFactor: 1},
  small: {viewport: {width: 360, height: 640}, isMobile: true, hasTouch: true, deviceScaleFactor: 1}, se: {viewport: {width: 320, height: 568}, isMobile: true, hasTouch: true, deviceScaleFactor: 1},
  land: {viewport: {width: 1080, height: 810}, isMobile: true, hasTouch: true, deviceScaleFactor: 1}, port: {viewport: {width: 810, height: 1080}, isMobile: true, hasTouch: true, deviceScaleFactor: 1},
  pc: {viewport: {width: 1366, height: 768}, deviceScaleFactor: 1}, wide: {viewport: {width: 1920, height: 1080}, deviceScaleFactor: 1}, turn: {viewport: {width: 844, height: 390}, isMobile: true, hasTouch: true, deviceScaleFactor: 1}
};
async function open(dev = 'phone', o = {}){
  const srv = o.srv || await serve(o.root), br = o.browser || await chromium.launch(), ctx = await br.newContext({...DEV[dev], ...(o.scale ? {deviceScaleFactor: o.scale} : {}), locale: 'ja-JP', timezoneId: 'Asia/Tokyo', ...(o.ctx || {})});
  const css = fs.readFileSync(FONTS, 'utf8');
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({contentType: 'text/css', body: css})); await ctx.route(/fonts\.gstatic\.com/, r => { const u = r.request().url(), f = '/tmp/ui/fontcache/' + crypto.createHash('md5').update(u).digest('hex'); if (!fs.existsSync(f)) try { require('child_process').execFileSync('curl', ['-sSf', '-o', f, u]); } catch(e){ return r.abort(); } return r.fulfill({contentType: 'font/woff2', headers: {'access-control-allow-origin': '*'}, body: fs.readFileSync(f)}); });
  const key = o.locked ? null : rawKey(), ls = o.ls || {};
  await ctx.addInitScript(([k, ls, mode]) => { try { if (sessionStorage.getItem('t-init')) return; sessionStorage.setItem('t-init', '1'); if (k) localStorage.setItem('kyote-dojo-key', k); if (mode) localStorage.setItem('dojo-proto', mode); for (const [a, b] of Object.entries(ls)) localStorage.setItem(a, typeof b === 'string' ? b : JSON.stringify(b)); } catch(e){} }, [key, ls, o.mode === undefined ? 's' : o.mode]);
  const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(1, 4).join('\n'))); page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  if (o.now) await page.clock.setFixedTime(new Date(o.now));
  await page.goto(`http://127.0.0.1:${srv.port}/${o.path || ''}`);
  if (!o.locked && o.wait !== false) await page.waitForFunction('typeof READY !== "undefined" && READY', null, {timeout: 60000}).catch(e => errs.push('not ready'));
  return {page, ctx, br, srv, errs, port: srv.port, shot: (n, x) => page.screenshot({path: `/home/user/app/shot/${n}.png`, ...x}), close: async () => { await br.close(); srv.close(); }};
}
module.exports = {open, serve, rawKey, DEV};
