// 本物用の版を claude.ai と同じ枠で開く：前の画面の記録が残っている端末 → 記録のない2台目 → 前の画面の記録がある3台目 の順に、記録・一覧・保存・音声・画像を確かめる
// 前の画面の記録は t14.cjs が作る /tmp/oldrec.json を使う
const {spawn} = require('node:child_process'), {once} = require('node:events'), fs = require('node:fs'), path = require('node:path'), readline = require('node:readline');
const C = JSON.parse(process.env.EMU), {chromium} = require(C.playwright + '/index.js');
const W = +process.env.VW || 1080, H = +process.env.VH || 810, TAG = process.env.TAG || 'rel', SOURCE = process.env.SRC || '/home/user/app/pubrel';
const PW = fs.readFileSync('/mnt/project-files/app/dojo-src/README.md', 'utf8').match(/^- パスワード：(.+)$/m)[1].trim(), bare = t => String(t).replace(/\?[^\s:)]*/g, '').split(PW).join('…');
const OLD = JSON.parse(fs.readFileSync('/tmp/oldrec.json', 'utf8'));
process.env.NO_PROXY ??= '127.0.0.1,localhost'; delete process.env.NODE_OPTIONS; process.env.WS_NO_BUFFER_UTIL = process.env.WS_NO_UTF_8_VALIDATE = '1';
const out = fs.mkdtempSync(path.join(C.workDir, 'look-'));
let bad = 0; const ok = (n, c, x = '') => { console.log((c ? '○ ' : '× ') + n + (c ? '' : '　' + bare(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 600))); if (!c) bad++; };
(async () => {
  const serve = spawn(C.command, ['serve', SOURCE, '--shell-dir', C.shellDir, '--runtime-dir', C.runtimeDir, '--uuid', process.env.UUID || '00000000-0000-4000-8000-000000000000', '--caps', 'db,user,ui', '--cap-config', 'ui={"claims":"all"}'], {stdio: ['ignore', 'pipe', 'inherit']}), ended = once(serve, 'exit');
  try {
    const line = await new Promise((res, rej) => { readline.createInterface({input: serve.stdout}).once('line', res); serve.once('exit', () => rej(new Error('serve did not start'))); }), ready = JSON.parse(line);
    const b = await chromium.connectOverCDP(ready.cdp), page = await b.contexts()[0].newPage(), errs = []; b.contexts()[0].setDefaultTimeout(9000);
    { const c = await page.context().newCDPSession(page), {windowId} = await c.send('Browser.getWindowForTarget'); await c.send('Browser.setWindowBounds', {windowId, bounds: {width: Math.max(W, 500), height: H + 140}}); } await page.setViewportSize({width: W, height: H});
    page.on('console', m => { const u = m.location().url || ''; if (m.type() === 'error' && !/Unrecognized Content-Security-Policy/.test(m.text()) && !/fonts\.frame\.claudeusercontent/.test(u)) errs.push(bare(m.text()).slice(0, 300) + ' [' + bare(u).slice(0, 120) + ']'); }); page.on('pageerror', e => errs.push('uncaught ' + bare(e.stack || e).slice(0, 400)));
    const w = ms => page.waitForTimeout(ms), shot = n => page.screenshot({path: `${out}/${TAG}-${n}.png`});
    const frame = async () => { for (let i = 0; i < 160; i++){ const f = page.frames().find(f => f.url().startsWith(ready.contentOrigin + '/_f/')); if (f) try { if (await f.evaluate("typeof PAGES !== 'undefined'")) return f; } catch(e){} await w(250); } throw new Error('frame not found'); };
    const openAs = async ls => { let f = await frame(); await f.evaluate(ls => { const k = localStorage.getItem('kyote-dojo-key'); localStorage.clear(); if (k) localStorage.setItem('kyote-dojo-key', k); for (const [a, v] of Object.entries(ls)) localStorage.setItem(a, v); }, ls); await page.goto('about:blank'); await page.goto(ready.shellUrl); f = await frame(); await f.waitForFunction('READY', null, {timeout: 90000}); await w(1200); return f; };
    const recs = f => f.evaluate("JSON.stringify(NBS.map(nb => [nb.id, recIds(nb).sort().map(id => { const r = rec(nb, id); return [id, r.st, r.due, r.ok, r.ng, r.last]; })]))"), list = f => f.evaluate("NBS.map(nb => [nb.id, (TODAY.rev[nb.id] || []).join(), (TODAY.neu[nb.id] || []).join()].join('|')).join('\\n')");
    await page.goto(ready.shellUrl); let f = await frame(); await f.waitForSelector('#gate:not([hidden])', {timeout: 20000}); await w(500); await shot('1gate'); await f.fill('#gatePw', PW); await f.click('#gateForm .btn'); await f.waitForFunction('READY', null, {timeout: 90000}); await w(800);
    ok('パスワードを入れると、8冊とも読みこめる', await f.evaluate('NBS.every(nb => DATA[nb.id]) && !LOADFAIL.length')); ok('化学は1,353問', await f.evaluate("DATA['chem-k'].items.length") === 1353, await f.evaluate("DATA['chem-k'].items.length"));
    ok('試作の印や見本は出ない', await f.evaluate("!document.querySelector('.dlg [data-d=s]') && typeof PROTO === 'undefined' || !window.PROTO"));
    ok('保存場所につながる', await f.evaluate("SYNC.on && SYNC.state === 'sync'"), await f.evaluate("SYNC.state + ' ' + SYNC.on")); ok('記録のない端末では、復習は0問', await f.evaluate('revLeft() + overN()') === 0); await w(4500);
    // 2台目：前の画面で36問解いた記録が残っている iPad
    f = await openAs(OLD); ok('前の画面の記録がある端末で、パスワードを入れ直さず、お知らせが出る', await f.isVisible('.dlg')); await shot('2notice'); await f.click('.dlg [data-d=ok]'); await w(300);
    const want = await f.evaluate("NBS.reduce((s, nb) => s + recIds(nb).filter(id => rec(nb, id).due <= today()).length, 0)"), a = await f.evaluate('[revLeft(), overN()]'); ok(`復習の日が来た${want}問が、今日の一覧に全部入る`, want > 0 && a[0] === want && a[1] === 0, [want, a]); await shot('3today');
    const J = k => JSON.parse(OLD[k] || '{}'), R = Object.fromEntries(JSON.parse(await recs(f)).map(([id, l]) => [id, l])), bad1 = [['geo-k', 'geo-kt-stats'], ['chem-k', 'chem-kt-stats']].flatMap(([nb, k]) => Object.entries(J(k)).filter(([id, v]) => { const r = R[nb].find(x => x[0] === id); return !r || r[1] !== v.st || r[2] !== v.due || r[3] !== v.ok || r[4] !== v.ng || r[5] !== v.last; }));
    const voc = Object.entries(J('en-dojo-srs')).filter(([id, v]) => { const r = [...R.sys, ...R.en].find(x => x[0] === id); return !r || r[1] !== v.st || r[2] !== v.due || r[3] !== v.ok || r[4] !== v.ng; }); ok('記録が1問ずつ同じ（共テ対策・化学・英単語）', !bad1.length && !voc.length, [bad1, voc]);
    await f.click('.pstick .btn'); await w(500); await shot('4play'); await f.evaluate('(SES.list.forEach((it, i) => answered(it, i % 5 !== 2)), finishSes())'); await w(500); await shot('5result'); await f.evaluate('(closePlay(), SYNC.last = 0, SYNC.later(0))'); await w(9000);
    ok('解いた分がClaudeの保存場所に入る', await f.evaluate("SYNC.state === 'sync' && !SYNC.dirty.size"), await f.evaluate("JSON.stringify([SYNC.state, [...SYNC.dirty]])")); const r2 = await recs(f), l2 = await list(f), n2 = await f.evaluate('[revLeft(), DAYS[today()].n]');
    // 3台目：記録のない学校のパソコン
    f = await openAs({}); await w(1500); ok('別の端末にも、同じ記録が届く', await recs(f) === r2); ok('別の端末でも、今日の一覧が同じ', await list(f) === l2); ok('のこりの数と、今日解いた数も同じ', JSON.stringify(await f.evaluate('[revLeft(), DAYS[today()].n]')) === JSON.stringify(n2), n2); await shot('6second'); const dl = await f.$('.dlg [data-d=ok]'); if (dl){ console.log('   3台目のお知らせ：' + (await f.textContent('.dlg')).replace(/\s+/g, ' ').trim().slice(0, 160)); await dl.click(); await w(300); }
    await f.evaluate("go('listen')"); await w(400); await f.click('#lsplay'); await f.waitForFunction('RA.el && !RA.el.paused && RA.el.currentTime > 0', null, {timeout: 90000}).then(() => ok('音声が鳴る', true), async () => ok('音声が鳴る', false, await f.evaluate('JSON.stringify([RA.msg, RA.step, !!RA.el])')));
    await f.evaluate("(lsStop(), NAV.tab = 'notes', render(true))"); await w(300); await shot('7notes');
    await f.evaluate("(() => { const nb = NB['geo-k'], its = itemsOf(nb).filter(q => q.img && q.img.length && q.ty === 'choice4').slice(0, 1); startSes(nb, its, {src: 'note', label: '確認'}); })()"); await f.click('#play details.fold summary');
    await f.waitForFunction("(() => { const i = document.querySelector('#play details.fold img'); return i && i.complete && i.naturalWidth > 200; })()", null, {timeout: 30000}).then(() => ok('過去問の画像が出る', true), () => ok('過去問の画像が出る', false)); await shot('8image');
    ok('エラーがない', !errs.length, errs.slice(0, 5).join(' / '));
  } catch(e){ console.log(bare(e.stack || e).slice(0, 1500)); bad++; }
  finally { console.log('画面', out); console.log(bad ? `${bad}件 うまくいっていません` : 'すべて正しい'); serve.kill('SIGTERM'); await Promise.race([ended, new Promise(r => setTimeout(r, 10000))]); process.exit(0); }
})();
