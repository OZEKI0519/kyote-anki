// 画像（開く・大きく）・音声（読みこみ・番号から・次の語）・圏外・前のアプリの古い記録
const {open, serve} = require('./lib.cjs'), fs = require('fs');
let bad = 0; const ok = (n, c, x = '') => { console.log((c ? '○ ' : '× ') + n + (c ? '' : '　' + x)); if (!c) bad++; };
const SITE = '/home/user/app/site', REL = '/home/user/app/rel';
(async () => {
  // 1. 画像
  { const a = await open('phone'), {page} = a, W = ms => page.waitForTimeout(ms);
    await page.evaluate(() => { const nb = NB['geo-k'], its = itemsOf(nb).filter(q => q.img && q.img.length && q.ty === 'choice4').slice(0, 1); startSes(nb, its, {src: 'note', label: '確認'}); });
    ok('元の過去問は、はじめは閉じている', await page.evaluate(() => { const d = document.querySelector('#play details.fold'); return d && !d.open; }));
    await page.click('#play details.fold summary'); await page.waitForFunction(() => { const i = document.querySelector('#play details.fold img'); return i && i.complete && i.naturalWidth > 200; }, null, {timeout: 30000}).then(() => ok('押すと画像が出る', true), e => ok('押すと画像が出る', false, e.message));
    await W(200); await a.shot('phone-60fold'); await page.click('#play details.fold img'); await W(500);
    ok('画像を押すと、大きく開く', await page.isVisible('#zoom') && await page.evaluate(() => { const i = document.querySelector('#zoom img'); return i.complete && i.naturalWidth > 200; })); await a.shot('phone-61zoom');
    await page.click('#zoom .gh'); ok('閉じるで、問題にもどる', !(await page.isVisible('#zoom')) && await page.isVisible('#play .cho'));
    ok('画像：エラーなし', !a.errs.length, a.errs.join('\n')); await a.close(); }
  // 2. 音声（GitHub版：保存してから聞く）
  { const a = await open('phone', {root: REL}), {page} = a, W = ms => page.waitForTimeout(ms);
    if (await page.$('.dlg')) await page.click('.dlg [data-d=ok]');
    await page.evaluate(() => { NAV.tab = 'notes'; go('listen'); }); await W(300); await a.shot('phone-62listen');
    await page.fill('#lsjump', '250'); await page.click('[data-act=lsgo]'); await page.waitForFunction(() => RA.el && !RA.el.paused && RA.el.currentTime > 0, null, {timeout: 90000}).then(() => ok('番号を入れると、音声が読みこまれて鳴る', true), e => ok('番号を入れると、音声が読みこまれて鳴る', false, e.message));
    await W(700); const at = await page.evaluate(() => ({n: LS.recAt, w: document.querySelector('#lsnow .w').textContent, no: document.querySelector('#lsnow .no').textContent, t: RA.el.currentTime, exp: null}));
    ok('250番から鳴る', at.n === 250 && /^250番/.test(at.no), JSON.stringify(at)); await a.shot('phone-63playing');
    await page.click('[data-act=lsnext]'); await W(500); ok('次の単語へ進む', await page.evaluate(() => LS.recAt === 251)); await page.click('[data-act=lsprev]'); await W(400); await page.click('[data-act=lsprev]'); await W(400); ok('前の単語へもどる', await page.evaluate(() => LS.recAt === 249), String(await page.evaluate(() => LS.recAt)));
    await page.evaluate(() => { const r = document.querySelector('#lsrate'); r.value = 2; r.dispatchEvent(new Event('input')); }); ok('速さが変わる', await page.evaluate(() => RA.el.playbackRate === 2 && document.querySelector('#lsratev').textContent === '2.00倍'));
    await page.evaluate(() => { NAV.tab = 'today'; NAV.st.today = ['today']; render(true); }); await W(300); ok('今日のページにもどっても鳴りつづける', await page.evaluate(() => !RA.el.paused && /読んでいます/.test(document.querySelector('#pillbox').textContent))); await page.evaluate(() => document.querySelectorAll('.pscroll').forEach(e => e.scrollTop = 99999)); await a.shot('phone-64pill');
    const seen = await page.evaluate(async () => { const s = new Set(); const t = Date.now(); while (Date.now() - t < 6000){ s.add(LS.recAt); await new Promise(r => setTimeout(r, 200)); } return [...s]; }); ok('鳴っている語に合わせて番号が進む', seen.length >= 2, seen.join());
    await page.click('#pillbox .pp'); await W(200); ok('まるいボタンで止まる', await page.evaluate(() => RA.el.paused));
    // 3. 圏外
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); await W(2500);
    const cached = await page.evaluate(async () => { const r = {}; for (const k of await caches.keys()) r[k] = (await (await caches.open(k)).keys()).length; return r; }); console.log('   保存された場所', JSON.stringify(cached));
    await a.ctx.setOffline(true); await page.reload(); await page.waitForFunction('typeof READY !== "undefined" && READY', null, {timeout: 60000}).then(() => ok('圏外でも開く', true), e => ok('圏外でも開く', false, e.message));
    ok('圏外でも、全部のノートを読める', await page.evaluate(() => NBS.every(nb => DATA[nb.id]) && !LOADFAIL.length), await page.evaluate(() => LOADFAIL.map(n => n.id).join()));
    await page.evaluate(() => { NAV.tab = 'notes'; go('listen'); }); await page.waitForFunction(() => RA.el, null, {timeout: 60000}).then(() => ok('圏外でも、保存した音声を聞ける', true), e => ok('圏外でも、保存した音声を聞ける', false, e.message));
    await a.ctx.setOffline(false); const er = a.errs.filter(e => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e)); ok('音声・圏外：エラーなし', !er.length, er.join('\n')); await a.close(); }
  // 4. 前のアプリの教科書の記録（数が3つの古い形）
  { const now = Date.now(), srv = await serve(REL), p = await open('phone', {srv, root: REL}), ids = await p.page.evaluate(() => itemsOf(NB['geo-b']).slice(0, 40).map(i => i.id)); await p.br.close();
    const st = {}; ids.forEach((id, i) => { st[id] = [i % 3 ? 2 : 0, i % 3 ? 0 : 1, i % 3 ? 1 : 0]; });
    const srv2 = await serve(REL), a = await open('phone', {srv: srv2, root: REL, ls: {'geo-dojo-stats': st, 'geo-dojo-settings': {range: null, mode: 'hide'}}}), {page} = a;
    const r = await page.evaluate(ids => { const nb = NB['geo-b'], t = today(), R = ids.map(id => rec(nb, id)); return {n: recIds(nb).length, ng: R.filter(x => x.last === 0 && x.due === t).length, ok: R.filter(x => x.last === 1).map(x => x.due - t), t}; }, ids);
    ok('古い記録が全部のこる', r.n === 40, JSON.stringify(r)); ok('前回まちがえた問題は、今日の復習に出る', r.ng === 14, JSON.stringify(r)); ok('前回できた問題は、2週間に分かれる', Math.min(...r.ok) >= 0 && Math.max(...r.ok) <= 14 && new Set(r.ok).size > 6, JSON.stringify(r.ok));
    ok('画面が変わったことを1回だけ知らせる', !!(await page.$('.dlg'))); await page.waitForTimeout(300); await a.shot('phone-65new'); await page.click('.dlg [data-d=ok]'); await page.reload(); await page.waitForFunction('READY', null, {timeout: 60000}); await page.waitForTimeout(300); ok('2回目は出ない', !(await page.$('.dlg')));
    ok('引きつぎ：エラーなし', !a.errs.length, a.errs.join('\n')); await a.close(); srv.close(); }
  console.log(bad ? `${bad}件 うまくいっていません` : 'すべて正しい');
})().catch(e => { console.error(e); process.exit(1); });
