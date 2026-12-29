// 問題の数が増えたとき：読みこむ前の数も、前に開いたときの本当の数になる（問題データだけを入れかえても、画面の版は変えなくてよい）
const {open} = require('./lib.cjs'); let bad = 0; const ok = (n, v, x) => { console.log((v ? '○ ' : '× ') + n + (x === undefined ? '' : '  ' + x)); if (!v) bad++; };
(async () => {
  const a = await open('phone', {ls: {}}), {page} = a, real = await page.evaluate(() => Object.fromEntries(NBS.map(nb => [nb.id, itemsOf(nb).length]))), said = await page.evaluate(() => ({...TOTAL}));
  ok('読んだあとの数は、データの数と同じ', JSON.stringify(Object.entries(real).sort()) === JSON.stringify(Object.entries(said).sort()), JSON.stringify(said));
  await page.evaluate(() => { const o = {...TOTAL, 'chem-k': 9999}; store.set('dojo-n', JSON.stringify(o)); }); await page.route('**/enc/kyote_chem*', async r => { await new Promise(z => setTimeout(z, 2500)); r.continue(); });
  await page.reload(); await page.waitForFunction('typeof NBS !== "undefined"'); const before = await page.evaluate(() => [!!DATA['chem-k'], nbTotal(NB['chem-k'])]); ok('読みこむ前は、覚えておいた数を見せる', !before[0] && before[1] === 9999, before.join());
  await page.waitForFunction("DATA['chem-k']", null, {timeout: 60000}); const after = await page.evaluate(() => [nbTotal(NB['chem-k']), store.json('dojo-n', {})['chem-k'], DATA['chem-k'].items.length]); ok('読みこんだら、本当の数に直る', after[0] === after[2] && after[1] === after[2], after.join());
  if (a.errs.length){ console.log(a.errs.join('\n')); bad++; } await a.close(); console.log(bad ? bad + '件おかしい' : 'すべて正しい');
})();
