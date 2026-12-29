// スマホなどの大きさで、解く画面を撮る
const {open} = require('./lib.cjs'), {execFileSync} = require('child_process');
const dev = process.argv[2] || 'phone';
(async () => {
  const a = await open(dev), {page} = a, S = [], W = ms => page.waitForTimeout(ms);
  const snap = async n => { await W(300); await a.shot(`${dev}-${n}`); S.push(n); const o = await page.evaluate(() => { const r = [], vw = innerWidth, vh = innerHeight; for (const e of document.querySelectorAll('.lscroll,.fcard .in')) if (e.scrollWidth > e.clientWidth + 1) r.push('横にはみ出し ' + e.className); for (const e of document.querySelectorAll('#play button,#play summary')){ const b = e.getBoundingClientRect(); if (!b.width || e.closest('.vh')) continue; if (b.height < 43.5 && !e.matches('.sayb.s')) r.push('小さい ' + Math.round(b.width) + '×' + Math.round(b.height) + ' ' + e.textContent.trim().slice(0, 14)); if (b.right > vw + 1) r.push('右にはみ出し ' + e.textContent.trim().slice(0, 20)); if (e.closest('.pfoot,.lfoot') && b.bottom > vh + 1) r.push('下にはみ出し'); } return [...new Set(r)]; }); if (o.length) console.log(n, o.join(' | ')); };
  const start = (id, pick) => page.evaluate(([id, pick]) => { closePlayIf(); const nb = NB[id], f = new Function('it', 'return ' + pick), its = itemsOf(nb).filter(f).slice(0, 5); startSes(nb, its, {src: 'note', label: '確認'}); }, [id, pick]);
  await page.evaluate(() => { window.closePlayIf = () => { if (SES){ SES.end = true; closePlay(); } }; });
  // 正誤
  await start('geo-k', "it.ty==='tf' && it.img && it.kk"); await snap('01tf'); await page.click('.ans >> nth=0'); await snap('02tf-ans'); if (await page.$('[data-act=q3]')){ await page.click('[data-act=q3]'); await snap('03tf-kako'); }
  // 4択
  await start('geo-k', "it.ty==='choice4' && it.img && it.kk"); await snap('04c4'); await page.click('.cho >> nth=1'); await snap('05c4-ans'); await page.evaluate(() => document.querySelectorAll('.lscroll').forEach(e => e.scrollTop = 9999)); await snap('06c4-ans-b');
  // 組合せ・並べ替え・一問一答
  await start('geo-k', "it.ty==='combo' && it.kk"); await snap('07combo');
  await start('geo-k', "it.ty==='qa' && it.kk"); await snap('08qa'); await page.click('[data-act=see]'); await snap('09qa-see'); await page.click('[data-act=self] >> nth=1'); await snap('10qa-kako');
  await start('info-k', "it.ty==='order'"); await snap('11order');
  await start('koku-k', "it.ty==='choice4'"); await snap('12koku'); await page.click('.cho >> nth=0'); await snap('13koku-ans');
  await start('chem-k', "it.q.length>110"); await snap('14long');
  console.log(a.errs.join('\n') || 'エラーなし'); await a.close();
  const wide = dev === 'land' || dev === 'pc' || dev === 'port', per = wide ? 2 : 4, P = S.map(n => `../shot/${dev}-${n}.png`);
  for (let i = 0, k = 1; i < P.length; i += per, k++) execFileSync('python3', ['sheet.py', `../shot/play-${dev}-${k}.png`, ...P.slice(i, i + per)]);
  console.log(S.map((n, i) => (i % per ? '' : `\n${i / per + 1}: `) + n).join(' '));
})();
