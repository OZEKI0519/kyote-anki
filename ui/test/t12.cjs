// 化学の「セミナー化学の章でえらぶ」。章のデータがあるときと、ないときの両方で見る
const {open} = require('./lib.cjs'); let bad = 0; const ok = (n, v, x) => { console.log((v ? '○ ' : '× ') + n + (x === undefined ? '' : '  ' + x)); if (!v) bad++; };
const UNITS22 = ['str','bond','state','thermo','acid','redox','cell','rate','nonm','gas','metal','ion','ind','life','hc','oxy','aro','ana','lip','sug','pro','syn'];
(async () => {
  for (const dev of ['phone', 'land']){
    const a = await open(dev, {ls: {}}), {page} = a, W = ms => page.waitForTimeout(ms), go = d => page.evaluate(d => { NAV.tab = 'notes'; NAV.st.notes.length = 1; go(d); }, d);
    await go('note:chem-k'); await W(300); ok(dev + '：分野と章の切りかえが出る', await page.locator('[data-act=nby]').count() === 2); await page.click('[data-act=nby][data-v=chap]'); await W(200);
    const rows = await page.evaluate(() => [...document.querySelectorAll('.urow')].map(e => e.dataset.v)); ok('章が20行', rows.length === 20 && rows.every(r => r.startsWith('c:')), rows.length + '行'); await a.shot('t12-' + dev + '-note');
    await page.click('.urow[data-v="c:13"]'); await W(200); const r = await page.evaluate(() => ({s: [...new Set(SES.list.map(x => x.s))], n: SES.list.length, label: SES.label})); ok('13章だけが出る', r.s.length === 1 && r.s[0] === '13', JSON.stringify(r)); await page.evaluate(() => { SES.end = true; closePlay(); });
    await go('how:chem-k'); await W(200); await page.click('[data-act=hopen]'); await W(200); ok('章のえらぶ所が出る', await page.locator('[data-act=hchap]').count() === 20);
    await page.click('[data-act=hchap][data-v="8"]'); await page.click('[data-act=hchap][data-v="13"]'); await W(200);
    let s = await page.evaluate(() => { const nb = NB['chem-k'], p = poolOf(nb); return {ch: setOf(nb).chaps, n: p.length, s: [...new Set(p.map(x => x.s))].sort(), txt: rangeTxt(nb), on: document.querySelectorAll('[data-act=hrng][aria-checked=true]').length, foot: document.querySelector('.note b').textContent}; }); ok('2つの章でしぼれる（分野の印は消える）', s.s.join() === '13,8' && s.on === 0 && +s.foot.replace(',', '') === s.n, JSON.stringify(s));
    await page.locator('[data-act=hchap][data-v="8"]').scrollIntoViewIfNeeded(); await W(200); await a.shot('t12-' + dev + '-how');
    await page.click('[data-act=hrng][data-v="acid"]'); await W(200); s = await page.evaluate(() => { const nb = NB['chem-k'], p = poolOf(nb); return {ch: setOf(nb).chaps, u: setOf(nb).units, s: [...new Set(p.map(x => x.u))]}; }); ok('分野を押すと、分野の選び方にもどる', !s.ch.length && s.s.join() === 'acid', JSON.stringify(s));
    await page.click('[data-act=hrng][data-v="*"]'); await W(200); s = await page.evaluate(() => ({u: setOf(NB['chem-k']).units, n: poolOf(NB['chem-k']).length})); ok('「ぜんぶ」で全部にもどる', s.u === null && s.n === await page.evaluate(() => itemsOf(NB['chem-k']).length), JSON.stringify(s));
    await go('list:chem-k'); await W(300); await page.selectOption('#lu', 'c:13'); await W(300); s = await page.evaluate(() => ({t: document.querySelector('#lsum').textContent, n: listOf(NB['chem-k']).every(x => x.s === '13')})); ok('一覧も章でしぼれる', s.n && /問/.test(s.t), s.t);
    if (a.errs.length){ console.log(a.errs.join('\n')); bad++; } await a.close();
  }
  // 前のアプリで「全部の分野」（22分野）を選んでいた人には、新しい2分野も入る。一部だけの人は変わらない
  for (const [n, units, want] of [['全部を選んでいた人', UNITS22, true], ['一部だけ選んでいた人', ['acid', 'redox'], false]]){ const a = await open('phone', {mode: 's', ls: {'chem-kt-settings': {v: 1, units, freq: '1', kind: 'all', num: '20'}, 'ps-chem-kt-settings': {v: 1, units, freq: '1', kind: 'all', num: '20'}}}); const s = await a.page.evaluate(() => { const nb = NB['chem-k'], p = poolOf(nb); return {n: p.length, all: itemsOf(nb).length, u: [...new Set(p.map(x => x.u))].length, has: p.some(x => x.u === 'first')}; }); ok(n, want ? s.n === s.all && s.has : !s.has && s.u === 2, JSON.stringify(s)); await a.close(); }
  { const a = await open('phone'); const s = await a.page.evaluate(() => { DATA['chem-k'].chaps = []; NAV.tab = 'notes'; NAV.st.notes.length = 1; go('note:chem-k'); return {seg: document.querySelectorAll('[data-act=nby]').length, n: poolOf(NB['chem-k']).length}; }); ok('章のデータがないときは、切りかえは出ない', s.seg === 0 && s.n > 1000, JSON.stringify(s)); await a.close(); }
  console.log(bad ? bad + '件おかしい' : 'すべて正しい');
})();
