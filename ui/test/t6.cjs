// 記録の合わせ方（Claude の保存場所の代わりの、まねの保存場所を使う）と、保存できない端末での動き
const {open} = require('./lib.cjs'), assert = require('assert');
let ng = 0; const ok = (n, a, b) => { try { assert.deepStrictEqual(a, b); console.log('  ○', n); } catch(e){ ng++; console.log('  ×', n, '\n     結果', JSON.stringify(a), '\n     正解', JSON.stringify(b)); } };
const T = Math.floor(Date.UTC(2026, 11, 29) / 864e5), W = ms => new Promise(r => setTimeout(r, ms));
const DB = {docs: {}, subs: [], sets: 0, fail: null};   // まねの保存場所
const mock = async (page, delay = 200) => {
  await page.exposeFunction('__set', async (path, v) => { DB.sets++; if (DB.fail) return DB.fail; if (JSON.stringify(v).length > 256 * 1024) return 'invalid_argument'; DB.docs[path] = JSON.parse(JSON.stringify(v)); for (const s of DB.subs) s(); return ''; });
  await page.exposeFunction('__all', () => DB.docs);
  await page.addInitScript(delay => { const cbs = [], ice = o => { if (o && typeof o === 'object'){ Object.values(o).forEach(ice); Object.freeze(o); } return o; }; window.__push = async () => { const all = await window.__all(); for (const [pre, cb] of cbs) cb({docs: Object.entries(all).filter(([k]) => k.startsWith(pre + '/')).map(([k, v]) => ({id: k.slice(pre.length + 1), data: () => ice(JSON.parse(JSON.stringify(v)))})), metadata: {fromCache: false}}); };
    const gate = delay < 0 ? new Promise(r => window.__go = r) : null; window.claude = {use: async n => { await (gate || new Promise(r => setTimeout(r, delay))); return n === 'user' ? {id: async () => 'u1'} : {collection: pre => ({onSnapshot: cb => { cb({docs: [], metadata: {fromCache: true}}); cbs.push([pre, cb]); setTimeout(window.__push, delay); }, doc: id => ({set: async v => { const e = await window.__set(pre + '/' + id, v); if (e) throw Object.assign(new Error(e), {code: e}); }})})}; }}; }, delay);
  DB.subs.push(() => { page.evaluate(() => window.__push && window.__push()).catch(() => {}); });
};
const {chromium} = require('playwright'), fs = require('fs'), lib = require('./lib.cjs');
async function dev(srv, br, ls, opt = {}){
  const ctx = await br.newContext({viewport: {width: 390, height: 844}, locale: 'ja-JP', timezoneId: 'Asia/Tokyo'}), page = await ctx.newPage(), errs = []; await ctx.route(/fonts\./, r => r.abort());
  page.on('pageerror', e => errs.push(e.message + (e.stack || '').split('\n').slice(1, 3).join(' '))); await page.clock.setFixedTime(new Date('2026-12-29T10:00:00+09:00'));
  if (!opt.nostore) await ctx.addInitScript(([k, ls]) => { if (sessionStorage.getItem('i')) return; sessionStorage.setItem('i', 1); localStorage.setItem('kyote-dojo-key', k); for (const [a, b] of Object.entries(ls)) localStorage.setItem(a, typeof b === 'string' ? b : JSON.stringify(b)); }, [lib.rawKey(), ls]);
  else await ctx.addInitScript(() => { for (const s of ['localStorage', 'sessionStorage']) Object.defineProperty(window, s, {get(){ throw new DOMException('denied', 'SecurityError'); }}); });
  if (opt.db !== false) await mock(page, opt.delay); await page.goto(`http://127.0.0.1:${srv.port}/`); return {ctx, page, errs, ready: () => page.waitForFunction('typeof READY !== "undefined" && READY', null, {timeout: 30000})};
}
(async () => {
  const srv = await lib.serve(process.env.REL || '/home/user/app/rel'), br = await chromium.launch();
  console.log('1. 2台の記録が合う');
  const A = await dev(srv, br, {'dojo-ui': '2', 'geo-kt-stats': {}, 'en-dojo-migrated': '1', 'en-dojo-srs': {'sys-0001': {st: 1, due: T, ok: 1, ng: 0, last: 1}}, 'geo-dojo-stats': {}}); await A.ready(); await W(2600);
  ok('1台目の記録が送られる', Object.keys(DB.docs).sort(), ['data/users/u1/days', 'data/users/u1/rec-sys', 'data/users/u1/today']);
  const B = await dev(srv, br, {'dojo-ui': '2'}); await B.ready(); await W(500);
  ok('2台目に届く', await B.page.evaluate(() => [recIds(NB.sys), TODAY.rev, SYNC.state]), [['sys-0001'], {sys: ['sys-0001']}, 'sync']);
  await B.page.evaluate(() => { record(NB.sys, 'sys-0001', true); saveRec(NB.sys); logDay(NB.sys, true); record(NB.sys, 'sys-0002', false); saveRec(NB.sys); logDay(NB.sys, false); SYNC.last = 0; SYNC.later(0); }); await W(900);
  ok('2台目で解いた分が1台目に届く', await A.page.evaluate(() => [rec(NB.sys, 'sys-0001').st, rec(NB.sys, 'sys-0002').last, DAYS[today()].n, DAYS[today()].ok, revLeft()]), [2, 0, 2, 1, 0]);
  await A.page.evaluate(() => { record(NB['geo-k'], itemsOf(NB['geo-k'])[0].id, true); saveRec(NB['geo-k']); logDay(NB['geo-k'], true); SYNC.last = 0; SYNC.later(0); }); await W(900);
  ok('同じ日の数は足し算になる', await B.page.evaluate(() => [DAYS[today()].n, DAYS[today()].ok, DAYS[today()].b]), [3, 2, {sys: [2, 1], 'geo-k': [1, 1]}]);
  ok('1台目も同じ', await A.page.evaluate(() => [DAYS[today()].n, DAYS[today()].ok]), [3, 2]);
  ok('今日の一覧も同じもの', await B.page.evaluate(() => JSON.stringify([TODAY.t0, TODAY.rev, TODAY.neu])), await A.page.evaluate(() => JSON.stringify([TODAY.t0, TODAY.rev, TODAY.neu])));
  ok('2台目にも「おわり」が出る', await B.page.evaluate(() => { render(); return document.querySelector('.row.done b').textContent; }), 'シス単');
  console.log('2. 決めた量も合う');
  await A.page.clock.setFixedTime(new Date('2026-12-29T10:05:00+09:00')); await A.page.evaluate(() => { AMT.neu.sys = 30; AMT.cap = 50; saveAmt(); refreshNew(); SYNC.last = 0; SYNC.later(0); }); await W(900);
  ok('上限と新しく覚える数', await B.page.evaluate(() => [AMT.neu.sys, AMT.cap, TODAY.neu.sys.length]), [30, 50, 30]);
  const err2 = await B.page.evaluate(() => { try { AMT.neu.sys = 20; AMT.from.sys = 2; saveAmt(); refreshNew(); (TODAY.rev.sys ??= []).push('sys-0009'); AMT.neu.sys = 30; AMT.from.sys = 1; saveAmt(); refreshNew(); TODAY.rev.sys.pop(); return ''; } catch(e){ return e.message; } });
  ok('届いたあとで、2台目でも量を変えられる', err2, '');
  console.log('3. つながらないとき');
  DB.fail = 'unavailable'; await B.page.evaluate(() => { record(NB.sys, 'sys-0003', true); saveRec(NB.sys); logDay(NB.sys, true); SYNC.last = 0; SYNC.later(0); }); await W(700);
  ok('こちらの記録は残り、あとで送り直す', await B.page.evaluate(() => [!!rec(NB.sys, 'sys-0003'), SYNC.state, SYNC.dirty.has('rec-sys'), SYNC.dirty.has('days'), Object.values(SYNC.delta)[0].n]), [true, 'err', true, true, 1]);
  DB.fail = null; await B.page.evaluate(() => { SYNC.last = 0; return SYNC.flush(); }); await W(500);
  ok('送り直して合う（二重に数えない）', await A.page.evaluate(() => [!!rec(NB.sys, 'sys-0003'), DAYS[today()].n]), [true, 4]);
  console.log('  送った回数', DB.sets);
  console.log('4. 端末に保存できない（学校のiPadなど）・Claudeの保存場所だけある');
  const C = await dev(srv, br, {}, {nostore: true}); await C.page.waitForSelector('#gate:not([hidden])');
  await C.page.fill('#gatePw', fs.readFileSync('/mnt/project-files/app/dojo-src/README.md', 'utf8').match(/^- パスワード：(.+)$/m)[1].trim()); await C.page.click('#gateForm .btn'); await C.ready(); await W(500);
  ok('記録が読めて、注意も出ない', await C.page.evaluate(() => [!!rec(NB.sys, 'sys-0003'), AMT.neu.sys, SYNC.state, !!document.querySelector('.warn')]), [true, 30, 'sync', false]);
  const D = await dev(srv, br, {}, {nostore: true, db: false}); await D.page.waitForSelector('#gate:not([hidden])'); await D.page.fill('#gatePw', 'ちがう'); await D.page.click('#gateForm .btn'); await D.page.waitForFunction(() => document.querySelector('#gateMsg').textContent.includes('ちがい'));
  await D.page.fill('#gatePw', fs.readFileSync('/mnt/project-files/app/dojo-src/README.md', 'utf8').match(/^- パスワード：(.+)$/m)[1].trim()); await D.page.click('#gateForm .btn'); await D.ready();
  ok('どこにも保存できないときは、注意を出して動く', await D.page.evaluate(() => { record(NB.sys, 'sys-0001', true); saveRec(NB.sys); render(); return [!!document.querySelector('.warn'), !!document.querySelector('.pstick .btn')]; }), [true, true]);
  console.log('5. 入れかえた最初の日：記録のない端末を先に開き、前の画面の記録がある端末をあとで開く');
  const idk = await A.page.evaluate(() => itemsOf(NB['geo-k']).slice(20, 32).map(x => x.id)), idb = await A.page.evaluate(() => itemsOf(NB['geo-b']).slice(0, 6).map(x => x.id)); await A.ctx.close(); await B.ctx.close(); await C.ctx.close(); DB.docs = {}; DB.subs = []; DB.sets = 0;
  const old = {'geo-kt-stats': Object.fromEntries(idk.map((id, i) => [id, {st: i % 3 ? 1 : 0, due: T - i % 4, ok: i % 3 ? 1 : 0, ng: i % 3 ? 0 : 1, last: i % 3 ? 1 : 0}])), 'geo-dojo-stats': Object.fromEntries(idb.map(id => [id, [0, 1, 0]])), 'en-dojo-srs': {'sys-0100': {st: 1, due: T, ok: 1, ng: 0, last: 1}, 'sys-0101': {st: 2, due: T + 5, ok: 2, ng: 0, last: 1}}, 'en-dojo-migrated': '1'};
  const P = await dev(srv, br, {}); await P.ready(); await W(2300); ok('記録のない端末では、復習は0問', await P.page.evaluate(() => [revLeft(), overN()]), [0, 0]);
  const Q = await dev(srv, br, old); await Q.ready(); await W(2600); ok('あとで開いた端末に、前の画面の記録の復習19問が、その日のうちに並ぶ', await Q.page.evaluate(() => [revLeft(), overN()]), [19, 0]);
  await W(1200); ok('先に開いた端末にも、同じ19問が届く', await P.page.evaluate(() => [revLeft(), overN()]), [19, 0]); const list = d => d.page.evaluate(() => NBS.map(nb => [nb.id, (TODAY.rev[nb.id] || []).join(), (TODAY.neu[nb.id] || []).join()].join('|')).join('\n'));
  ok('2台の一覧が、問題も順番も同じ', await list(P), await list(Q));
  const n1 = DB.sets; await W(5000); ok('送り合いが続かない', DB.sets - n1, 0); console.log('  送った回数', DB.sets);
  A.errs.push(...P.errs, ...Q.errs);
  console.log('6. 前の画面の教科書の記録（日づけがない）と、新しい画面で解いた記録が、別々の端末にあるとき');
  await P.ctx.close(); await Q.ctx.close(); DB.docs = {}; DB.subs = []; DB.sets = 0;
  // 3問とも：1台目は「前にできた」、2台目は「前にまちがえた」。2台目で今日、1問目を正解、2問目をまちがえる。3問目は解かない
  const far = await (async () => { const X = await dev(srv, br, {}); await X.ready(); const r = await X.page.evaluate(() => itemsOf(NB['geo-b']).map(x => x.id).filter(id => hashOf(id) % 14 > 8).slice(0, 3)); await X.ctx.close(); DB.docs = {}; DB.subs = []; return r; })();
  const R1 = await dev(srv, br, {'geo-dojo-stats': Object.fromEntries(far.map(id => [id, [3, 0, 1]])), 'en-dojo-migrated': '1'}); await R1.ready(); await W(2600);
  const R2 = await dev(srv, br, {'geo-dojo-stats': Object.fromEntries(far.map(id => [id, [0, 1, 0]])), 'en-dojo-migrated': '1'}, {delay: -1});   // つながる前に解く
  await R2.ready(); await R2.page.evaluate(([a, b]) => { const nb = NB['geo-b']; record(nb, a, true); record(nb, b, false); saveRec(nb); window.__go(); }, far); await W(4500);
  const want = [[1, T + 3], [0, T + 1]], got = d => d.page.evaluate(ids => ids.map(id => { const r = rec(NB['geo-b'], id); return [r.st, r.due]; }), far);
  ok('今日解いた答えのほうが残る（2台目）', (await got(R2)).slice(0, 2), want); ok('1台目にも、今日解いた答えが届く', (await got(R1)).slice(0, 2), want);
  ok('解いていない問題は、2台とも同じ記録になる', (await got(R1))[2], (await got(R2))[2]);
  A.errs.push(...R1.errs, ...R2.errs);

  console.log([A, B, C, D].flatMap(x => x.errs).join('\n') || 'エラーなし', ng ? `\n${ng}件が合いません` : '\nすべて合いました'); await br.close(); srv.close(); process.exit(0);
})();
