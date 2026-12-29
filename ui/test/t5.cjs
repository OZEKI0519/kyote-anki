// 記録の決まりが正しいかを確かめる（本番用の作りで、前のアプリの記録を入れて開く）
const {open} = require('./lib.cjs'), assert = require('assert');
let ng = 0; const ok = (n, a, b) => { try { assert.deepStrictEqual(a, b); console.log('  ○', n); } catch(e){ ng++; console.log('  ×', n, '\n     結果', JSON.stringify(a), '\n     正解', JSON.stringify(b)); } };
const day = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / 864e5), T = day(2026, 12, 29);
(async () => {
  const oldLS = {
    'geo-dojo-stats': {}, 'geo-kt-stats': {}, 'en-dojo-srs': {'sys-0001': {st: 2, due: T - 1, ok: 2, ng: 0, last: 1}, 'sys-0002': {st: 0, due: T, ok: 1, ng: 1, last: 0}, 'eng-0001': {st: 1, due: T + 1, ok: 1, ng: 0, last: 1}},
    'vocab-settings-sys': {units: ['1〜100'], num: '50', dir: 'rev'}, 'geo-kt-settings': {v: 1, units: null, freq: '2', kind: 'all', num: '30'}, 'sys-listen': {rate: 1.5, recAt: 777, src: 'rec'}, 'en-dojo-migrated': '1'
  };
  const a = await open('phone', {root: '/home/user/app/rel', mode: null, now: '2026-12-29T10:00:00+09:00', wait: false, ls: oldLS}), {page} = a;
  await page.waitForFunction('typeof READY !== "undefined" && READY', null, {timeout: 30000});
  const ev = (f, x) => page.evaluate(f, x);
  console.log('1. 前のアプリの記録'); 
  ok('シス単の記録が読める', await ev(() => [rec(NB.sys, 'sys-0001'), rec(NB.sys, 'sys-0002')]), [{st: 2, due: T - 1, ok: 2, ng: 0, last: 1}, {st: 0, due: T, ok: 1, ng: 1, last: 0}]);
  ok('共テ英単語とシス単を分けて数える', await ev(() => [recIds(NB.en).length, recIds(NB.sys).length]), [1, 2]);
  ok('今日の復習はシス単2語', await ev(() => TODAY.rev), {sys: ['sys-0002', 'sys-0001']});
  ok('前の出し方が残る', await ev(() => [setOf(NB.sys).num, setOf(NB.sys).dir, setOf(NB['geo-k']).num, setOf(NB['geo-k']).freq, LS.rate, LS.recAt]), ['50', 'rev', '30', '2', 1.5, 777]);
  ok('最初の範囲のままなら、全範囲に広げる', await ev(() => setOf(NB.sys).units), null);
  ok('切りかわりのお知らせが1回出る', await ev(() => !!document.querySelector('.dlg h2') && document.querySelector('.dlg h2').textContent), '画面が新しくなりました'); await page.click('.dlg [data-d=ok]');
  console.log('2. 次の日づけ');
  ok('はじめて正解→3日後', await ev(() => { const r = record(NB['geo-k'], itemsOf(NB['geo-k'])[0].id, true); return [r.st, r.due - today(), r.last]; }), [1, 3, 1]);
  ok('まちがい→あした', await ev(() => { const r = record(NB['geo-k'], itemsOf(NB['geo-k'])[1].id, false); return [r.st, r.due - today(), r.last]; }), [0, 1, 0]);
  ok('同じ日にやり直して正解しても、あしたのまま', await ev(() => { const r = record(NB['geo-k'], itemsOf(NB['geo-k'])[1].id, true); return [r.st, r.due - today(), r.last, r.ok, r.ng]; }), [0, 1, 0, 1, 1]);
  ok('日が来る前に正解しても、日づけは変わらない', await ev(() => { const r = record(NB.en, 'eng-0001', true); return [r.st, r.due - today(), r.ok]; }), [1, 1, 2]);
  ok('3→7→14→30→60→60日', await ev(() => { const id = itemsOf(NB['geo-k'])[2].id; let d = today(), o = []; for (let i = 0; i < 7; i++){ const r = record(NB['geo-k'], id, true, d); o.push(r.due - d); d = r.due; } return o; }), [3, 7, 14, 30, 60, 60, 60]);
  ok('3回続けてできたら定着', await ev(() => { const id = itemsOf(NB['geo-k'])[3].id; let d = today(), o = []; for (let i = 0; i < 4; i++){ const r = record(NB['geo-k'], id, true, d); o.push(LV[lvOf(r)]); d = r.due; } return o; }), ['覚えた', '覚えた', '定着', '定着']);
  ok('教科書も同じ決まり', await ev(() => { const id = itemsOf(NB['geo-b'])[0].id, r = record(NB['geo-b'], id, true); return [r.st, r.due - today(), rawOf(NB['geo-b'])[id].length]; }), [1, 3, 5]);
  console.log('3. 1日の上限と順番');
  const many = await ev(() => { const nb = NB['geo-k'], R = rawOf(nb), t = today(); for (const k of Object.keys(R)) delete R[k]; const E = rawOf(NB.sys); for (const k of Object.keys(E)) delete E[k]; const B = rawOf(NB['geo-b']); for (const k of Object.keys(B)) delete B[k];
    itemsOf(nb).slice(0, 250).forEach((it, i) => putRec(nb, it.id, {st: i % 5 ? 1 : 0, due: t - i % 7, ok: 1, ng: 0, last: i % 5 ? 1 : 0})); buildToday(); const ids = TODAY.rev['geo-k']; const wrong = ids.filter(id => rec(nb, id).last === 0).length, f = ids.filter(id => rec(nb, id).last === 1).map(id => itemOf(nb, id).f); return {n: ids.length, wrong, desc: f.every((x, i) => !i || x <= f[i - 1]), over: overN(), left: revLeft()}; });
  ok('250問たまっても100問、まちがえた50問が先、よく出る順、150問はあしたへ', many, {n: 100, wrong: 50, desc: true, over: 150, left: 100});
  ok('もう20問', await ev(() => { addMore(20); return [TODAY.rev['geo-k'].length, overN()]; }), [120, 130]);
  ok('新しい問題：地理10・シス単10', await ev(() => { const o = {}; for (const k in TODAY.neu) o[k] = TODAY.neu[k].length; return o; }), {'geo-k': 10, sys: 10});
  ok('数を5にへらす・情報Iを足す', await ev(() => { AMT.neu.sys = 5; AMT.neu['info-b'] = 5; fillNew(); const o = {}; for (const k in TODAY.neu) o[k] = TODAY.neu[k].length; return o; }), {'geo-k': 10, 'info-b': 5, sys: 5});
  ok('シス単を1500番から', await ev(() => { AMT.from.sys = 1500; fillNew(); return TODAY.neu.sys.map(id => itemOf(NB.sys, id).n); }), [1500, 1501, 1502, 1503, 1504]);
  console.log('4. 日の変わり目（朝4時）');
  await page.clock.setFixedTime(new Date('2026-12-30T03:59:00+09:00')); ok('3:59はまだ29日', await ev(() => today()), T);
  await page.clock.setFixedTime(new Date('2026-12-30T04:01:00+09:00')); ok('4:01で30日', await ev(() => today()), T + 1);
  ok('一覧が作り直される', await ev(() => { document.dispatchEvent(new Event('visibilitychange')); return [TODAY.d - today(), TODAY.rev['geo-k'].length]; }), [0, 100]);
  console.log('5. 記録を移す');
  const code = await ev(() => exportCode()); console.log('  コードの長さ', code.length, '文字（250問の記録）');
  const b = await open('phone', {root: '/home/user/app/rel', mode: null, now: '2026-12-30T10:00:00+09:00', wait: false, srv: a.srv}); await b.page.waitForFunction('READY', null, {timeout: 30000});
  ok('もう1台に全部入る', await b.page.evaluate(async c => { const r = await importCode(c); return [r.n, recIds(NB['geo-k']).length]; }, code), [250, 250]);
  ok('2回入れても変わらない', await b.page.evaluate(async c => { const r = await importCode(c); return [r.n, r.d]; }, code), [0, 0]);
  ok('新しいほうが残る', await b.page.evaluate(async c => { const id = itemsOf(NB['geo-k'])[0].id; record(NB['geo-k'], id, false); await importCode(c); const r = rec(NB['geo-k'], id); return [r.last, r.due - today()]; }, code), [0, 1]);
  ok('こわれたコードは断る', await b.page.evaluate(async () => { const o = []; for (const c of ['', 'abc', 'KD1.AAAA', 'KD0.e30=']) try { await importCode(c); o.push('ok'); } catch(e){ o.push('断る'); } return o; }), ['断る', '断る', '断る', '断る']);
  console.log((a.errs.concat(b.errs).join('\n') || 'エラーなし'), ng ? `\n${ng}件が合いません` : '\nすべて合いました'); await b.br.close(); await a.close();
})();
