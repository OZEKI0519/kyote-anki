// カード・打つ画面・結果を撮る
const {open} = require('./lib.cjs'), {execFileSync} = require('child_process');
const dev = process.argv[2] || 'phone';
(async () => {
  const a = await open(dev), {page} = a, S = [], W = ms => page.waitForTimeout(ms);
  const snap = async n => { await W(330); await a.shot(`${dev}-${n}`); S.push(n); const o = await page.evaluate(() => { const r = [], vw = innerWidth, vh = innerHeight; for (const e of document.querySelectorAll('.lscroll,.fcard .in')) if (e.scrollWidth > e.clientWidth + 1) r.push('横にはみ出し ' + e.className); for (const e of document.querySelectorAll('#play button,#play summary')){ const b = e.getBoundingClientRect(); if (!b.width || e.closest('.vh')) continue; if (b.height < 43.5 && !e.matches('.sayb.s')) r.push('小さい ' + Math.round(b.width) + '×' + Math.round(b.height) + ' ' + e.textContent.trim().slice(0, 14)); if (b.right > vw + 1) r.push('右にはみ出し ' + e.textContent.trim().slice(0, 20)); if (e.closest('.pfoot,.lfoot') && b.bottom > vh + 1) r.push('下にはみ出し'); } return [...new Set(r)]; }); if (o.length) console.log(n, o.join(' | ')); };
  await page.evaluate(() => { window.closePlayIf = () => { if (SES){ SES.end = true; closePlay(); } }; window.st = (id, list, o) => { closePlayIf(); startSes(NB[id], list, o || {src: 'note', label: '確認'}); }; });
  const drag = async dx => { const b = await page.locator('#fcard').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 2, y, {steps: 3}); await page.mouse.move(x + dx, y, {steps: 3}); };
  // 英単語カード
  await page.evaluate(() => st('sys', itemsOf(NB.sys).slice(180, 186))); await snap('01card'); await page.click('#fcard', {position: {x: 50, y: 150}}); await snap('02card-b'); await drag(-150); await snap('03card-drag'); await page.mouse.up(); await W(300);
  await page.click('#fcard', {position: {x: 50, y: 150}}); await W(350); await drag(150); await snap('04card-ng'); await page.mouse.up(); await W(300); await page.click('[data-act=cprev]'); await snap('05card-prev'); await page.click('[data-act=cfwd]');
  await page.evaluate(() => { SETS.en = {...setOf(NB.en), dir: 'rev'}; st('en', itemsOf(NB.en).filter(w => w.e2).slice(0, 4)); }); await snap('06en-rev'); await page.click('#fcard', {position: {x: 50, y: 150}}); await snap('07en-rev-b');
  // 教科書カード
  await page.evaluate(() => { setOf(NB['geo-b']).style = 'card'; st('geo-b', itemsOf(NB['geo-b']).filter(i => i.c).slice(0, 4)); }); await snap('08book-card'); await page.click('#fcard', {position: {x: 50, y: 150}}); await snap('09book-card-b');
  // 打つ
  await page.evaluate(() => { setOf(NB['geo-b']).style = 'hide'; setOf(NB['geo-b']).input = 'touch'; st('geo-b', itemsOf(NB['geo-b']).slice(100, 103)); }); await snap('10type'); await page.click('[data-act=hint]'); await snap('11type-hint'); await page.click('[data-act=give]'); await W(500); await snap('12type-give');
  await page.evaluate(() => { const t = document.querySelector('#tin'); t.value = SES.item.a[0]; t.dispatchEvent(new Event('input')); }); await snap('13type-done'); 
  await page.evaluate(() => { setOf(NB['info-b']).input = 'key'; st('info-b', itemsOf(NB['info-b']).slice(100, 103)); }); await page.keyboard.press('z'); await snap('14type-key');
  await page.evaluate(() => { const S = SES; }); 
  // 結果
  await page.evaluate(() => { closePlayIf(); NAV.tab = 'today'; render(true); }); await page.click('.pstick .btn'); await W(300);
  await page.evaluate(() => { const n = SES.list.length; for (let i = 0; i < n; i++){ const it = SES.list[i]; answered(it, i % 4 !== 1, i % 4 === 1 ? 'ミス1回' : ''); if (i % 4 !== 1) SES.perfect++; SES.words++; } SES.correct = 120; SES.miss = 9; SES.keys = {k: 3, s: 2}; finishSes(); }); await snap('15result');
  await page.evaluate(() => { closePlay(); }); await snap('16today-after');
  await page.evaluate(() => { for (const nb of NBS){ for (const id of remRev(nb).slice(0, nb.id === 'sys' ? -4 : undefined)){ record(nb, id, true); logDay(nb, true); } logSec(200); } render(); runRow(NB.sys, 'rev'); for (const it of SES.list) answered(it, it !== SES.list[0]); finishSes(); }); await W(1900); await snap('17hana');
  await page.evaluate(() => { for (const nb of NBS){ for (const id of remNew(nb)){ record(nb, id, true); logDay(nb, true); } } closePlay(); }); await snap('18today-done');
  console.log(a.errs.join('\n') || 'エラーなし'); await a.close();
  const wide = dev === 'land' || dev === 'pc' || dev === 'port', per = wide ? 2 : 4, P = S.map(n => `../shot/${dev}-${n}.png`);
  for (let i = 0, k = 1; i < P.length; i += per, k++) execFileSync('python3', ['sheet.py', `../shot/card-${dev}-${k}.png`, ...P.slice(i, i + per)]);
  console.log(S.map((n, i) => (i % per ? '' : `\n${i / per + 1}: `) + n).join(' '));
})();
