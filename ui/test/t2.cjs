// スマホの大きさで、全部のページを撮る
const {open} = require('./lib.cjs'), {execFileSync} = require('child_process');
const dev = process.argv[2] || 'phone';
(async () => {
  const a = await open(dev), {page} = a, S = [], W = ms => page.waitForTimeout(ms);
  const snap = async (n, full) => { await W(260); if (full) await page.evaluate(() => { const s = [...document.querySelectorAll('.pscroll,.lscroll')]; }); await a.shot(`${dev}-${n}`); S.push(n); const o = await page.evaluate(() => { const r = []; const vw = innerWidth; for (const e of document.querySelectorAll('.pscroll,.lscroll,.fcard .in')) if (e.scrollWidth > e.clientWidth + 1) r.push('横にはみ出し ' + e.className); for (const e of document.querySelectorAll('button,select,summary,label.gh')){ const b = e.getBoundingClientRect(); if (!b.width || e.closest('.vh')) continue; if (b.height < 43.5 && !e.matches('.sayb.s')) r.push('小さい ' + Math.round(b.width) + '×' + Math.round(b.height) + ' ' + e.className + ' ' + e.textContent.trim().slice(0, 14)); if (b.right > vw + 1) r.push('右にはみ出し ' + e.textContent.trim().slice(0, 20)); } return [...new Set(r)]; }); if (o.length) console.log(n, o.join(' | ')); };
  const go = (d, tab) => page.evaluate(([d, tab]) => { if (tab){ NAV.tab = tab; NAV.st[tab].length = 1; } if (d) go(d); else render(true); }, [d, tab]);
  const bottom = () => page.evaluate(() => document.querySelectorAll('.pscroll').forEach(e => e.scrollTop = 99999));
  await snap('01today'); await bottom(); await snap('02today-b');
  await go('mada', 'today'); await snap('03mada'); await go('amount', 'today'); await snap('04amount'); await bottom(); await snap('05amount-b');
  await go('', 'notes'); await snap('06notes'); await bottom(); await snap('07notes-b');
  for (const [i, id] of ['geo-b', 'geo-k', 'sys'].entries()){ await go('note:' + id, 'notes'); await snap('1' + i + 'note-' + id); }
  for (const [i, id] of ['geo-b', 'geo-k', 'sys'].entries()){ await go('how:' + id, 'notes'); await snap('2' + i + 'how-' + id); await bottom(); await snap('2' + i + 'how-' + id + '-b'); }
  for (const [i, id] of ['geo-b', 'geo-k', 'sys'].entries()){ await go('list:' + id, 'notes'); await snap('3' + i + 'list-' + id); }
  await go('find', 'notes'); await page.fill('#fq', '扇状地'); await W(300); await snap('35find');
  await go('listen', 'notes'); await snap('36listen'); await bottom(); await snap('37listen-b');
  await go('', 'rec'); await snap('40rec'); await bottom(); await snap('41rec-b'); await go('settings', 'rec'); await snap('42settings'); await go('move', 'rec'); await snap('43move');
  console.log(a.errs.join('\n') || 'エラーなし'); await a.close();
  const wide = dev === 'land' || dev === 'pc' || dev === 'port', per = wide ? 2 : 4, P = S.map(n => `../shot/${dev}-${n}.png`);
  for (let i = 0, k = 1; i < P.length; i += per, k++) execFileSync('python3', ['sheet.py', `../shot/sheet-${dev}-${k}.png`, ...P.slice(i, i + per)]);
  console.log(S.map((n, i) => (i % per ? '' : `\n${i / per + 1}: `) + n).join(' '));
})();
