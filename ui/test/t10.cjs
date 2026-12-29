// 指でのスワイプ：カードのどこを触っても、左右にはらえるか。たてに動かしたときは、中身が送られるだけか
const {open} = require('./lib.cjs'); let bad = 0; const ok = (n, v, x) => { console.log((v ? '○ ' : '× ') + n + (x === undefined ? '' : '  ' + x)); if (!v) bad++; };
(async () => {
  for (const dev of ['phone', 'port']){
    const a = await open(dev), {page} = a, W = ms => page.waitForTimeout(ms), cdp = await page.context().newCDPSession(page);
    const swipe = async (x, y, dx, dy, n = 12) => { await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x, y}]}); for (let i = 1; i <= n; i++){ await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: x + dx * i / n, y: y + dy * i / n}]}); await W(12); } await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); await W(520); };
    const tap = async (x, y) => { await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x, y}]}); await W(30); await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); await W(450); };
    await page.evaluate(() => { window.LOGP = []; addEventListener('pointercancel', e => LOGP.push('取り消し ' + e.target.className), true); startSes(NB.sys, itemsOf(NB.sys).slice(180, 200), {src: 'note', label: '確認'}); }); await W(400);
    const st = () => page.evaluate(() => ({id: SES.item && SES.item.id, known: SES.known, log: SES.log.length, open: !!SES.open || !!document.querySelector('#fcard.b, #fcard .bk'), cancel: LOGP.length}));
    const b = await page.locator('#fcard').boundingBox(), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    let s0 = await st(); await tap(b.x + 60, b.y + b.height - 120); let html = await page.evaluate(() => document.querySelector('#fcard').textContent.length);
    ok(dev + '：押すとめくれる', html > 60, html + '文字');
    s0 = await st(); await swipe(cx + 40, cy, -170, 6); let s1 = await st(); ok(dev + '：まん中を左へはらうと「覚えた」', s1.known === s0.known + 1 && s1.log === s0.log + 1, JSON.stringify(s1));
    await tap(b.x + 60, b.y + b.height - 120); s0 = await st(); await swipe(cx - 40, b.y + 60, 170, -4); s1 = await st(); ok(dev + '：上のほうを右へはらうと「まだ」', s1.known === s0.known && s1.log === s0.log + 1, JSON.stringify(s1));
    await tap(b.x + 60, b.y + b.height - 120); s0 = await st(); await swipe(cx, cy + 90, 8, -180); s1 = await st(); ok(dev + '：たてに動かしても、答えにならない', s1.log === s0.log && s1.id === s0.id, JSON.stringify(s1));
    s0 = await st(); await swipe(cx, cy, 14, 2); s1 = await st(); ok(dev + '：少しだけ動かしても、答えにならない', s1.log === s0.log, JSON.stringify(s1));
    // 教科書のカード
    await page.evaluate(() => { SES.end = true; closePlay(); setOf(NB['geo-b']).style = 'card'; startSes(NB['geo-b'], itemsOf(NB['geo-b']).filter(i => i.c).slice(0, 6), {src: 'note', label: '確認'}); }); await W(400);
    await tap(b.x + 60, b.y + b.height - 150); s0 = await st(); await swipe(cx + 40, cy - 60, -170, 5); s1 = await st(); ok(dev + '：教科書のカードも、左へはらえる', s1.known === s0.known + 1, JSON.stringify(s1));
    if (a.errs.length) console.log(a.errs.join('\n')); await a.close();
  }
  console.log(bad ? bad + '件おかしい' : 'すべて正しい');
})();
