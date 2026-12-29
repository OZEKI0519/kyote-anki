// 打って答える画面：続けて打つ間、入力らんがいつも選ばれているか（キーボードが閉じないか）。時間つき・解説なし・解説あり
const {open} = require('./lib.cjs'); let bad = 0; const ok = (n, v, x) => { console.log((v ? '○ ' : '× ') + n + (x === undefined ? '' : '  ' + x)); if (!v) bad++; };
(async () => {
  for (const dev of ['phone', 'land']){
    const a = await open(dev), {page} = a, W = ms => page.waitForTimeout(ms);
    await page.evaluate(() => { window.FL = []; addEventListener('focusout', e => FL.push((e.target.id || e.target.className || 'もとの入力らん') + '→' + (e.relatedTarget ? e.relatedTarget.id || '前' : 'なし')), true); });
    const go = o => page.evaluate(o => { if (SES){ SES.end = true; closePlay(); } const nb = NB['geo-b']; Object.assign(setOf(nb), {style: 'hide', input: 'touch', time: 'all'}, o); startSes(nb, itemsOf(nb).slice(100, 106), {src: 'note', label: '確認', ...(o.time && o.time !== 'all' ? {limit: +o.time} : {})}); FL.length = 0; }, o);
    const type = () => page.evaluate(() => { const t = document.querySelector('#tin'); t.value = SES.item.a[0]; t.dispatchEvent(new Event('input', {bubbles: true})); }), at = () => page.evaluate(() => ({at: document.activeElement.id, n: SES.words, tin: document.querySelectorAll('#tin').length, bars: document.querySelectorAll('.pbar').length, fl: FL.join(' '), v: (document.querySelector('#tin') || {}).value}));
    await go({detail: false}); let s = await at(); ok(dev + '：始めると、入力らんが選ばれている', s.at === 'tin', JSON.stringify(s));
    await type(); await W(60); await type(); await W(60); s = await at(); ok(dev + '：解説なしで2問続けても、選ばれたまま', s.at === 'tin' && s.n === 2 && s.tin === 1 && s.bars === 1 && s.v === '' && !/なし/.test(s.fl), JSON.stringify(s));
    await go({detail: true}); await type(); await W(80); s = await at(); ok(dev + '：解説ありなら、入力らんは消えてキーボードも閉じる', s.at !== 'tin' && s.tin === 0, JSON.stringify(s));
    await page.click('[data-act=tnext]'); s = await at(); ok(dev + '：「次の問題へ」を押すと、また選ばれる', s.at === 'tin' && s.n === 1, JSON.stringify(s));
    await go({detail: false, time: '60'}); s = await at(); ok(dev + '：時間つきは、3・2・1の間も選ばれている', s.at === 'tin', JSON.stringify(s)); await W(2100); s = await at(); ok(dev + '：始まっても、選ばれたまま', s.at === 'tin' && s.tin === 1 && !/なし/.test(s.fl), JSON.stringify(s));
    await type(); await W(60); s = await at(); ok(dev + '：時間つきで続けても、選ばれたまま', s.at === 'tin' && s.n === 1 && !/なし/.test(s.fl), JSON.stringify(s)); await a.shot('t11-' + dev);
    if (a.errs.length) console.log(a.errs.join('\n')); await a.close();
  }
  console.log(bad ? bad + '件おかしい' : 'すべて正しい');
})();
