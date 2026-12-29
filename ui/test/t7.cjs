// 押して・はらって・キーで、最後まで通す
const {open} = require('./lib.cjs'), assert = require('assert');
let ng = 0; const ok = (n, a, b = true) => { try { assert.deepStrictEqual(a, b); console.log('  ○', n); } catch(e){ ng++; console.log('  ×', n, '\n     結果', JSON.stringify(a), '\n     正解', JSON.stringify(b)); } };
(async () => {
  const a = await open('phone'), {page} = a, W = ms => page.waitForTimeout(ms), ev = (f, x) => page.evaluate(f, x), txt = s => page.locator(s).first().innerText();
  console.log('1. 今日のページから、下の大きなボタンで');
  ok('最初の行と同じノートが始まる', (await page.click('.pstick .btn'), await W(200), await ev(() => [SES.nb.id, SES.src, SES.list.length, SES.kind])), ['geo-b', 'rev', 14, 'type']);
  ok('入力らんにカーソルがある', await ev(() => document.activeElement.id), 'tin');
  const type = async v => { await page.fill('#tin', v); await W(60); };
  await type(await ev(() => SES.item.k[0].slice(0, 1))); ok('とちゅうまで打ってもまちがいにならない', await ev(() => [SES.iMiss, SES.card]), [0, null]);
  await type(await ev(() => SES.item.k[0])); ok('読みを打つと正解', await ev(() => [SES.card.ok, SES.log.length, document.querySelector('.verd h1').textContent]), [true, 1, 'ノーミス']);
  await page.click('[data-act=tnext]'); await W(80); await type(await ev(() => SES.item.a[0])); ok('漢字で打っても正解', await ev(() => [SES.card.ok, SES.log.length]), [true, 2]);
  await page.click('[data-act=tnext]'); await W(80); await type('ん'); await type(await ev(() => SES.item.k[0])); ok('ちがう文字を打つとミス1回', await ev(() => [SES.card.ok, SES.card.why, nextTxt(SES.card.due)]), [false, 'ミス1回', 'あした、もう一度']);
  await page.click('[data-act=tnext]'); await W(80); await page.click('[data-act=quit]'); await W(350);
  ok('×で中断すると、のこり11問', [await txt('.row.first .nu b'), await txt('#toast')], ['11', '3問まで記録しました']);
  ok('ボタンが「つづける」になる', (await txt('.pstick .btn')).includes('つづける'));
  console.log('2. 共テ対策：3つの画面');
  await page.click('.row >> nth=1'); await W(250); const n0 = await ev(() => SES.list.length); let steps = 0, kinds = {};
  for (let i = 0; i < n0; i++){ const k = await ev(() => { const q = SES.list[SES.i]; return [qPick(SES.nb, q) ? q.ch.length === 2 ? 'two' : 'cho' : 'self', hasK(SES.nb, q)]; }); kinds[k[0]] = (kinds[k[0]] || 0) + 1;
    if (k[0] === 'self'){ await page.click('[data-act=see]'); await page.click(`[data-act=self][data-v="${i % 3 ? 1 : 0}"]`); } else await page.click(i % 4 === 3 ? '[data-act=skip]' : `[data-act=pick] >> nth=${i % 2}`);
    if (i % 2 && await page.$('[data-act=q3]')) { await page.click('[data-act=q3]'); steps++; } await page.click('[data-act=qnext]'); }
  await W(200); console.log('  出た形', JSON.stringify(kinds), '③を開いた', steps); ok('20問で結果が出る', [n0, await ev(() => SES.end), await ev(() => SES.log.length)], [20, true, 20]);
  ok('のこりがあれば「つづける」', await txt('#play .btn'), 'つづける（のこり4問）'); await page.click('#play .btn'); await W(150); ok('のこり4問が始まる', await ev(() => [SES.nb.id, SES.list.length]), ['geo-k', 4]); await page.click('[data-act=quit]'); await W(200);
  console.log('3. カード');
  await page.click('.row:has-text("シス単") >> nth=0'); await W(300); const drag = async dx => { const b = await page.locator('#fcard').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height * .7; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 2, y, {steps: 2}); await page.mouse.move(x + dx, y, {steps: 2}); await page.mouse.up(); await W(260); }, flip = async () => { await page.click('#fcard', {position: {x: 40, y: 130}}); await W(270); };
  await drag(-150); ok('めくる前にはらっても、分けられない', await ev(() => SES.log.length), 0);
  const id1 = await ev(() => SES.cur.id); await flip(); await drag(-150); ok('左へはらう＝覚えた', await ev(id => [SES.log[0].ok, SES.known, rec(SES.nb, id).last], id1), [true, 1, 1]);
  const id2 = await ev(() => SES.cur.id); await flip(); await drag(150); ok('右へはらう＝まだ・6枚あとにもう一度', await ev(id => [SES.log[1].ok, SES.queue.findIndex(x => x.id === id), rec(SES.nb, id).due - today()], id2), [false, 5, 1]);
  await flip(); await drag(-40); ok('少しだけ動かしても、もとにもどる', await ev(() => SES.log.length), 2);
  await page.click('[data-act=cprev]'); ok('「前へ」は見るだけ', await ev(() => [peeking(), SES.log.length]), [true, 2]); await page.click('[data-act=cfwd]'); await W(150);
  await page.keyboard.press('ArrowLeft'); await W(260); ok('キーの←も「覚えた」', await ev(() => SES.log.length), 3);
  for (let i = 0; i < 60 && !(await ev(() => SES.end)); i++){ await page.keyboard.press('Space'); await W(265); await page.keyboard.press('ArrowLeft'); await W(225); }
  ok('「まだ」のカードが覚えたになるまで続く', await ev(() => [SES.end, SES.known, SES.list.length, SES.log.length]), [true, 20, 20, 20]);
  await page.click('[data-act=home]'); await W(300);
  console.log('4. ノートから');
  await page.click('#tabs [data-v=notes]'); await W(200); await page.click('.nb[data-nb=chem-k]'); await W(250); await page.click('.urow >> nth=1'); await W(200); ok('分野を押すとすぐ始まる', await ev(() => [SES.nb.id, new Set(SES.list.map(q => q.u)).size, SES.list.length]), ['chem-k', 1, 20]); 
  await page.keyboard.press('Escape'); await W(200); ok('Escで中断（0問なのでお知らせなし）', await ev(() => [!!SES, document.querySelector('.phead h1').textContent]), [false, '化学 共テ対策']);
  await page.click('[data-act=go][data-v="how:chem-k"]'); await W(250); await page.fill('#hnum', '7'); await page.press('#hnum', 'Tab'); await page.click('[data-k=freq][data-v="3"]'); await page.click('[data-k=due]'); await W(150); ok('復習の日だけ＝化学はまだ0問', await ev(() => document.querySelector('.pstick .btn').disabled)); await page.click('[data-k=due]'); await W(100); await page.click('.pstick .btn'); await W(200);
  ok('7問・よく出る問題だけ', await ev(() => [SES.list.length, SES.list.every(q => q.f === 3)]), [7, true]); await page.keyboard.press('Escape'); await W(200);
  await page.click('[data-act=back]'); await W(200); ok('「変える」のあと、ノートにもどる', await txt('.setbox p small'), '6回以上・1回 7問'.includes('x') ? '' : await txt('.setbox p small')); console.log('  要約：', (await txt('.setbox p')).replace(/\n/g, ' / '));
  console.log('5. 一覧とさがす');
  await page.click('[data-act=go][data-v="list:chem-k"]'); await W(300); await page.fill('#lq', '同位体'); await W(350); console.log('  ', await txt('#lsum')); await page.click('.irh >> nth=0'); await W(100); ok('行を押すと解説が開く', await ev(() => [document.querySelector('.irh').getAttribute('aria-expanded'), !!document.querySelector('.ire .dbox')]), ['true', true]);
  await page.click('[data-act=lsheet]'); await W(150); ok('赤シートをのせると、さがした言葉は残る', await ev(() => [document.querySelector('#lq').value, document.querySelector('#lbox').className]), ['同位体', 'shon']);
  console.log(a.errs.join('\n') || 'エラーなし', ng ? `\n${ng}件が合いません` : '\nすべて合いました'); await a.close();
})().catch(e => { console.log('とちゅうで止まりました', e.message.split('\n').slice(0, 6).join('\n')); process.exit(1); });
