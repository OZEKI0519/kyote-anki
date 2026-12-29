// はじめて開くとき・パスワード・見本の切りかえ・画像・音声・圏外
const {open} = require('./lib.cjs'), fs = require('fs'), {execFileSync} = require('child_process');
const pw = () => fs.readFileSync('/mnt/project-files/app/dojo-src/README.md', 'utf8').match(/^- パスワード：(.+)$/m)[1].trim();
let bad = 0; const ok = (n, c, x = '') => { console.log((c ? '○ ' : '× ') + n + (c ? '' : '　' + x)); if (!c) bad++; };
const only = process.argv[2];
(async () => {
  for (const dev of ['phone', 'land']) if (!only || only === dev){
    const a = await open(dev, {locked: true, mode: null}), {page} = a, W = ms => page.waitForTimeout(ms), S = [];
    const snap = async n => { await W(350); await a.shot(`${dev}-first-${n}`); S.push(`../shot/${dev}-first-${n}.png`); };
    await page.waitForSelector('#gate:not([hidden])'); await snap('1gate');
    await page.fill('#gatePw', 'ちがう'); await page.click('#gateForm .btn'); await page.waitForFunction(() => document.querySelector('#gateMsg').textContent.length > 3 && !/確かめ/.test(document.querySelector('#gateMsg').textContent), null, {timeout: 20000}).catch(() => {}); await snap('2wrong');
    ok(dev + ' ちがうパスワードでは開かない', await page.isVisible('#gate') && (await page.textContent('#gateMsg')).length > 3, await page.textContent('#gateMsg')); console.log('   ', await page.textContent('#gateMsg'));
    await page.fill('#gatePw', pw()); await page.click('#gateForm .btn'); await page.waitForSelector('.dlg', {timeout: 30000}); await snap('3pick');
    ok(dev + ' 正しいパスワードで、見本を選ぶ案内が出る', /試作/.test(await page.textContent('.dlg')));
    await page.click('.dlg [data-d=n]'); await page.waitForFunction('typeof READY !== "undefined" && READY', null, {timeout: 60000}); await W(500); await snap('4new');
    ok(dev + ' はじめての日：新しい問題が先に出る', /新しく覚える/.test(await page.textContent('.sec h2')), await page.textContent('.pane'));
    await page.evaluate(() => { NAV.tab = 'notes'; render(true); }); await snap('5notes'); await page.evaluate(() => { NAV.tab = 'rec'; render(true); }); await snap('6rec');
    await page.evaluate(() => { NAV.tab = 'today'; render(true); }); await page.click('.pstick .btn'); await snap('7start');
    await page.evaluate(() => { for (const it of SES.list) answered(it, true); finishSes(); }); await snap('8result'); await page.evaluate(() => closePlay()); await snap('9after');
    await page.reload(); await page.waitForFunction('typeof READY !== "undefined" && READY', null, {timeout: 60000}); await W(300);
    ok(dev + ' 開き直しても、案内もパスワードも出ない', !(await page.$('.dlg')) && !(await page.isVisible('#gate')));
    ok(dev + ' 開き直しても、記録が残っている', await page.evaluate(() => Object.keys(DAYS).length === 1 && NBS.reduce((s, nb) => s + recIds(nb).length, 0) > 0));
    await page.evaluate(() => document.querySelectorAll('.pscroll').forEach(e => e.scrollTop = 99999)); await page.click('[data-act=protopick]'); await snap('Apick2'); await page.click('.dlg [data-d=s]'); await W(1200); await snap('Bsample');
    ok(dev + ' 見本に切りかえると、記録が別になる', await page.evaluate(() => Object.keys(DAYS).length > 10));
    ok(dev + ' エラーなし', !a.errs.length, a.errs.join('\n')); await a.close();
    const per = dev === 'land' ? 2 : 4; for (let i = 0, k = 1; i < S.length; i += per, k++) execFileSync('python3', ['sheet.py', `../shot/first-${dev}-${k}.png`, ...S.slice(i, i + per)]);
  }
  console.log(bad ? `${bad}件 うまくいっていません` : 'すべて正しい');
})();
