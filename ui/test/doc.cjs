// 設計書にのせる絵を撮る（2倍の細かさ）
const {open} = require('./lib.cjs'), fs = require('fs');
const OUT = '/home/user/app/shot/doc'; fs.mkdirSync(OUT, {recursive: true});
const helpers = () => { window.closePlayIf = () => { if (SES){ SES.end = true; closePlay(); } }; window.st = (id, list, o) => { closePlayIf(); startSes(NB[id], list, o || {src: 'note', label: '確認'}); }; };
(async () => {
  for (const dev of ['phone', 'land']){
    const a = await open(dev, {scale: 2, root: process.env.ROOT || '/home/user/app/site14'}), {page} = a, W = ms => page.waitForTimeout(ms), snap = async n => { await W(700); await page.screenshot({path: `${OUT}/${dev}-${n}.png`}); };
    const go = (d, tab) => page.evaluate(([d, tab]) => { if (tab){ NAV.tab = tab; NAV.st[tab].length = 1; } if (d) go(d); else render(true); }, [d, tab]);
    await page.evaluate(helpers);
    await snap('today'); await go('', 'notes'); await snap('notes'); await go('', 'rec'); await snap('rec');
    await go('note:geo-k', 'notes'); await snap('note'); await go('how:geo-k', 'notes'); await snap('how'); await go('list:geo-b', 'notes'); await snap('list'); await go('amount', 'today'); await snap('amount');
    // 共テ対策：①問題 → ②答えと解説 → ③過去問（元の画像は閉じたまま）
    const ids = await page.evaluate(() => itemsOf(NB['geo-k']).filter(it => it.ty === 'choice4' && it.kk && it.q.length < 46).slice(0, 14).map(it => it.id));
    console.log(dev, ids.length);
    for (const [i, id] of ids.slice(1, 2).entries()){
      await page.evaluate(id => { const L = itemsOf(NB['geo-k']), it = L.find(x => x.id === id); st('geo-k', [it, ...L.filter(x => x !== it).slice(0, 19)]); }, id); await snap('q' + i + 'a');
      await page.evaluate(() => { const it = SES.item, b = [...document.querySelectorAll('.cho')]; b[0].click(); }); await snap('q' + i + 'b');
      if (dev === 'phone' && await page.$('[data-act=q3]')){ await page.click('[data-act=q3]'); await snap('q' + i + 'c'); }
    }
    // 単語カード・打って答える・はなまる
    await page.evaluate(() => st('sys', itemsOf(NB.sys).slice(180, 200))); await snap('card'); await page.click('#fcard', {position: {x: 50, y: 150}}); await snap('cardb');
    await page.evaluate(() => { setOf(NB['geo-b']).style = 'hide'; setOf(NB['geo-b']).input = 'touch'; st('geo-b', itemsOf(NB['geo-b']).slice(100, 120)); }); await snap('type'); await page.click('[data-act=give]'); await W(500); await snap('typed');
    await page.evaluate(() => { closePlayIf(); NAV.tab = 'today'; render(true); });
    await page.evaluate(() => { for (const nb of NBS){ for (const id of remRev(nb).slice(0, nb.id === 'sys' ? -4 : undefined)){ record(nb, id, true); logDay(nb, true); } logSec(200); } render(); runRow(NB.sys, 'rev'); for (const it of SES.list) answered(it, it !== SES.list[0]); finishSes(); }); await W(1900); await snap('hana');
    console.log(a.errs.join('\n') || 'エラーなし'); await a.close();
  }
})();
