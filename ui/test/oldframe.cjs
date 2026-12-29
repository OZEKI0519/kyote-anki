// いまの claude.ai 版（前の画面）を、本物の表示の仕組みで開く：記録が端末に残るか、枠の場所（オリジン）は何か
const {spawn} = require('node:child_process'), {once} = require('node:events'), fs = require('node:fs'), readline = require('node:readline');
const C = JSON.parse(process.env.EMU), {chromium} = require(C.playwright + '/index.js');
process.env.NO_PROXY ??= '127.0.0.1,localhost'; delete process.env.NODE_OPTIONS; process.env.WS_NO_BUFFER_UTIL = process.env.WS_NO_UTF_8_VALIDATE = '1';
(async () => {
  const runs = JSON.parse(process.env.RUNS);
  for (const [name, src, extra] of runs){
    const serve = spawn(C.command, ['serve', src, '--shell-dir', C.shellDir, '--runtime-dir', C.runtimeDir, '--uuid', process.env.UUID || '00000000-0000-4000-8000-000000000000', ...extra], {stdio: ['ignore', 'pipe', 'inherit']}), ended = once(serve, 'exit');
    try {
      const line = await new Promise((res, rej) => { readline.createInterface({input: serve.stdout}).once('line', res); serve.once('exit', () => rej(new Error('serve did not start'))); }), ready = JSON.parse(line);
      const b = await chromium.connectOverCDP(ready.cdp), page = await b.contexts()[0].newPage(); await page.goto(ready.shellUrl); let f; for (let i = 0; i < 60; i++){ f = page.frames().find(f => f.url().startsWith(ready.contentOrigin + '/')); if (f) break; await page.waitForTimeout(250); } await page.waitForTimeout(2500);
      f = page.frames().find(f => f.url().startsWith(ready.contentOrigin + '/')) || page.frames()[1];
      console.log('==', name, extra.join(' ')); console.log('  枠', page.frames().map(f => f.url().replace(/\?.*/, '?…').slice(0, 160)).join(' | '));
      console.log('  ', await f.evaluate(() => { let ls = '', ss = '', idb = !!self.indexedDB; try { localStorage.setItem('zz', '1'); ls = localStorage.getItem('zz') + ' keys=' + localStorage.length; } catch(e){ ls = 'だめ ' + e.name; } try { sessionStorage.setItem('zz', '1'); ss = sessionStorage.getItem('zz'); } catch(e){ ss = 'だめ ' + e.name; } return JSON.stringify({origin: self.origin, loc: location.origin, ls, ss, idb, claude: typeof window.claude, keys: window.claude ? Object.keys(window.claude) : []}); }));
      console.log('  sandbox', await page.evaluate(() => [...document.querySelectorAll('iframe')].map(i => (i.getAttribute('sandbox') || '(なし)') + ' allow=' + (i.getAttribute('allow') || '').slice(0, 120)).join(' | ')));
      const marks = await page.evaluate('(window.__frameEmulator?.diag()?.marks ?? []).map(m => m.ev)'); console.log('  印', marks.join(' '));
    } catch(e){ console.log(name, String(e.stack || e).slice(0, 600)); }
    finally { serve.kill('SIGTERM'); await Promise.race([ended, new Promise(r => setTimeout(r, 10000))]); }
  }
  process.exit(0);
})();
