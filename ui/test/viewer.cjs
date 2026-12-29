// 本物の表示の仕組み（claude.ai と同じ枠）で開いて、パスワード → 見本 → 問題 → 保存先 → 別の端末 → 音声 → 画像 を確かめる
const {spawn} = require('node:child_process'), {once} = require('node:events'), fs = require('node:fs'), path = require('node:path'), readline = require('node:readline');
const C = JSON.parse(process.env.EMU), {chromium} = require(C.playwright + '/index.js');
const W = +process.env.VW || 390, H = +process.env.VH || 844, TAG = process.env.TAG || 'phone', SOURCE = process.env.SRC || '/home/user/app/pub', LONG = process.env.LONG !== '0';
const PW = fs.readFileSync('/mnt/project-files/app/dojo-src/README.md', 'utf8').match(/^- パスワード：(.+)$/m)[1].trim(), bare = t => String(t).replace(/\?[^\s:)]*/g, '').split(PW).join('…');
process.env.NO_PROXY ??= '127.0.0.1,localhost'; delete process.env.NODE_OPTIONS; process.env.WS_NO_BUFFER_UTIL = process.env.WS_NO_UTF_8_VALIDATE = '1';
const out = fs.mkdtempSync(path.join(C.workDir, 'look-'));
let bad = 0; const ok = (n, c, x = '') => { console.log((c ? '○ ' : '× ') + n + (c ? '' : '　' + bare(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 500))); if (!c) bad++; };
(async () => {
  const serve = spawn(C.command, ['serve', SOURCE, '--shell-dir', C.shellDir, '--runtime-dir', C.runtimeDir, '--caps', 'db,user,ui', '--cap-config', 'ui={"claims":"all"}', ...(process.env.EXTRA ? process.env.EXTRA.split(' ') : [])], {stdio: ['ignore', 'pipe', 'inherit']}), ended = once(serve, 'exit');
  try {
    const line = await new Promise((res, rej) => { readline.createInterface({input: serve.stdout}).once('line', res); serve.once('exit', () => rej(new Error('serve did not start'))); }), ready = JSON.parse(line);
    const b = await chromium.connectOverCDP(ready.cdp), page = await b.contexts()[0].newPage(), errs = []; { const c = await page.context().newCDPSession(page), {windowId} = await c.send('Browser.getWindowForTarget'); await c.send('Browser.setWindowBounds', {windowId, bounds: {width: Math.max(W, 500) + 40, height: H + 200}}).catch(e => console.log('窓', e.message)); }   // 窓が小さいと、下のほうの押した場所がとどかない
    await page.setViewportSize({width: W, height: H});
    page.on('console', m => { const u = m.location().url || ''; if (m.type() === 'error' && !/Unrecognized Content-Security-Policy/.test(m.text()) && !/fonts\.frame\.claudeusercontent/.test(u)) errs.push(bare(m.text()).slice(0, 300) + ' [' + bare(u).slice(0, 120) + ']'); }); page.on('pageerror', e => errs.push('uncaught: ' + bare(e.stack || e).slice(0, 500)));
    const w = ms => page.waitForTimeout(ms), shot = n => page.screenshot({path: `${out}/${TAG}-${n}.png`});
    const frame = async () => { for (let i = 0; i < 160; i++){ const f = page.frames().find(f => f.url().startsWith(ready.contentOrigin + '/_f/')); if (f) try { if (await f.evaluate("typeof PAGES !== 'undefined'")) return f; } catch(e){} await w(250); } throw new Error('frame not found'); };
    const enter = async f => { await f.waitForSelector('#gate:not([hidden])', {timeout: 20000}); await f.fill('#gatePw', PW); await f.click('#gateForm .btn'); await f.waitForSelector('.dlg', {timeout: 30000}); };
    await page.goto(ready.shellUrl); let f = await frame(); await f.waitForSelector('#gate:not([hidden])', {timeout: 20000}); await w(800); await shot('1gate'); ok('パスワードの画面が出る', true);
    await enter(f); await w(400); await shot('2pick'); ok('見本を選ぶ案内が出る', /試作/.test(await f.textContent('.dlg')));
    await f.click('.dlg [data-d=s]'); await f.waitForFunction('READY', null, {timeout: 90000}); await w(700); await shot('3today');
    ok('8冊とも読みこめる', await f.evaluate('NBS.every(nb => DATA[nb.id]) && !LOADFAIL.length'), await f.evaluate('LOADFAIL.map(n => n.id).join()'));
    ok('保存場所につながる', await f.evaluate("SYNC.on && SYNC.state === 'sync'"), await f.evaluate("SYNC.state + ' ' + SYNC.on")); if (!LONG) return;
    await w(14000); ok('見本の記録が送られる', await f.evaluate('SYNC.dirty.size === 0 && Object.keys(SYNC.srv).length >= 7'), await f.evaluate('JSON.stringify([SYNC.state, [...SYNC.dirty], Object.keys(SYNC.srv)])'));
    console.log('   保存したもの', await f.evaluate("SYNC.snap.docs.map(d => d.id + ' ' + Math.round(JSON.stringify(d.data()).length / 102.4) / 10 + 'KB').join(', ')"));
    const st = () => f.evaluate("({n: DAYS[today()] ? DAYS[today()].n : 0, left: revLeft(), t0: TODAY.t0, rec: NBS.map(nb => recIds(nb).length).join(), state: SYNC.state, dirty: SYNC.dirty.size})"), before = await st();
    await f.click('.pstick .btn'); await w(500); await shot('4play'); await f.evaluate('(SES.list.forEach((it, i) => answered(it, i % 5 !== 2)), finishSes())'); await w(500); await shot('5result');
    await f.evaluate('(closePlay(), SYNC.last = 0, SYNC.later(0))'); await w(2500); const a = await st(); ok('解いた分が保存される', a.n > before.n && !a.dirty && a.state === 'sync', a);
    // もう1台の端末のつもりで、端末の中の記録を全部消して開き直す
    await f.evaluate('localStorage.clear()'); await page.goto('about:blank'); await page.goto(ready.shellUrl); f = await frame(); await enter(f); await f.click('.dlg [data-d=s]'); await f.waitForFunction('READY', null, {timeout: 90000}); await w(1500);
    const z = await st(); ok('別の端末で開いても、同じ記録と同じ一覧が出る', ['n', 'left', 't0', 'rec'].every(k => z[k] === a[k]), [a, z]); await shot('6second');
    await f.evaluate("(AMT.neu.sys = 20, saveAmt(), refreshNew(), render(), 1)"); ok('届いたあとで、1日の量を変えられる', await f.evaluate('TODAY.neu.sys.length === 20'));
    await f.evaluate("(NAV.tab = 'notes', render(true))"); await w(400); await shot('7notes');
    if (await f.evaluate("DATA['chem-k'].chaps.length")){ await f.evaluate("go('note:chem-k')"); await w(300); await f.click('[data-act=nby][data-v=chap]'); await w(200); await shot('7chap'); const c = await f.evaluate("({all: DATA['chem-k'].items.length, rows: document.querySelectorAll('.urow').length})"); await f.click('.urow[data-v="c:13"]'); await w(200); const q = await f.evaluate("({n: SES.list.length, s: [...new Set(SES.list.map(x => x.s))].join()})"); ok('化学を、セミナー化学の章でえらんで始められる', c.all === 1298 && c.rows === 20 && q.s === '13' && q.n > 0, [c, q]); await f.evaluate('(SES.end = true, closePlay(), 1)'); await f.evaluate("(NAV.st.notes.length = 1, render(true))"); await w(200); }
    await f.evaluate("go('listen')"); await w(500); await shot('8listen');
    await f.click('#lsplay'); await f.waitForFunction('RA.el && !RA.el.paused && RA.el.currentTime > 0', null, {timeout: 90000}).then(() => ok('音声が鳴る', true), async () => ok('音声が鳴る', false, await f.evaluate('JSON.stringify([RA.msg, RA.step, !!RA.el])'))); await shot('9playing');
    await f.evaluate("(lsStop(), NAV.tab = 'rec', render(true))"); await w(400); await shot('Arec');
    await f.evaluate("(() => { const nb = NB['geo-k'], its = itemsOf(nb).filter(q => q.img && q.img.length && q.ty === 'choice4').slice(0, 1); startSes(nb, its, {src: 'note', label: '確認'}); })()"); await f.click('#play details.fold summary');
    await f.waitForFunction("(() => { const i = document.querySelector('#play details.fold img'); return i && i.complete && i.naturalWidth > 200; })()", null, {timeout: 30000}).then(() => ok('過去問の画像が出る', true), () => ok('過去問の画像が出る', false)); await w(300); await shot('Bimage');
    console.log('印', (await page.evaluate('(window.__frameEmulator?.diag()?.marks ?? []).map(m => m.ev)')).slice(0, 30).join(' ')); console.log('エラー', errs.length); errs.slice(0, 12).forEach(e => console.log('  ', e));
  } catch(e){ console.log(bare(e.stack || e).slice(0, 1500)); bad++; }
  finally { console.log('画面', out); console.log(bad ? `${bad}件 うまくいっていません` : 'すべて正しい'); serve.kill('SIGTERM'); await Promise.race([ended, new Promise(r => setTimeout(r, 10000))]); process.exit(0); }
})();
