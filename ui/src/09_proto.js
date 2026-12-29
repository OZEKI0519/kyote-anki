/* ========== 試作だけの部分（本番のアプリには入れない） ========== */
/* s＝2週間使ったあとの見本、n＝はじめての日。記録は見本ごとに別の場所に置く */
const protoPick = force => new Promise(res => {
  if (!force && (PMODE === 's' || PMODE === 'n')) return res();
  const set = async m => { if (m !== PMODE) await protoSpace(m); res(); };
  dialog(`<h2>${force ? '見本を選び直す' : '「今日のページ」の試作です'}</h2><p>${force ? '見本ごとに、別の記録を使います。' : '問題は本物です。記録は練習用なので、いま使っているアプリの記録は変わりません。'}どちらで試しますか？</p>
    <div class="stack"><button class="btn" type="button" data-d="s">2週間使ったあとの見本</button><button class="btn w" type="button" data-d="n">はじめて開いた日</button>${force ? '<button class="qt" type="button" data-d="x" style="justify-content:center">やめる</button>' : ''}</div>`, {s: () => set('s'), n: () => set('n'), must: !force});
});
ACT.protopick = () => protoPick(true);
/* 記録の置き場所を切りかえて、読み直す */
async function protoSpace(m){
  while (SYNC.busy) await new Promise(r => setTimeout(r, 100));
  clearTimeout(SYNC.timer); SYNC.timer = 0; rawStore.set('dojo-proto', m); PMODE = m;
  const put = (o, v) => { for (const k of Object.keys(o)) delete o[k]; Object.assign(o, v); };
  put(RAW, {}); put(SETS, {}); put(DAYS, store.json('dojo-days', {})); put(AMT, Object.assign(amtDef(), store.json('dojo-plan', {})));
  TODAY = store.json('dojo-today', null); SYNC.delta = store.json('dojo-days-d', {}); SYNC.dirty.clear(); SYNC.on = false; CAL.y = CAL.sel = 0;
  syncRead(); if (!READY) return;
  migrate(); protoSample(); refreshNew(); ensureToday();
  NAV.tab = 'today'; NAV.st = {today: ['today'], notes: ['notes'], rec: ['rec']}; render(true); toast(m === 's' ? '2週間使ったあとの見本です' : 'はじめて開いた日です');
}
/* 決まった乱数（どの端末でも同じ見本になる） */
const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/* 本物の決まりで16日分を解いたことにして、見本の記録を作る */
function protoSample(){
  if (PMODE !== 's' || NBS.some(nb => recIds(nb).length)) return;
  const R = seeded(20261229), T = today(), plan = {'geo-k': 10, sys: 15, 'info-k': 5, 'koku-k': 5, 'geo-b': 5};
  Object.assign(AMT, {neu: {...plan}, t: Date.now()}); store.set('dojo-plan', JSON.stringify(AMT));
  for (let d = T - 16; d < T; d++){
    const half = d === T - 9 || d === T - 2, x = {n:0, ok:0, s:0, b:{}};
    if (d === T - 5 || d === T - 12) continue;   // 休んだ日
    for (const nb of NBS){
      if (!DATA[nb.id]) continue;
      const due = recIds(nb).filter(id => rec(nb, id).due <= d), hard = {'geo-k': .8, sys: .85, 'info-k': .88, 'koku-k': .76, 'geo-b': .84}[nb.id] || .8;
      const neu = DATA[nb.id].items.filter(it => !rec(nb, it.id)).sort(newSort(nb)).slice(0, half ? 0 : plan[nb.id] || 0).map(it => it.id);
      for (const id of [...(half ? due.slice(0, Math.ceil(due.length / 2)) : due), ...neu]){
        const r = rec(nb, id), u = hashOf(unitKey(nb, itemOf(nb, id))) % 100 / 100, ok = R() < hard + (r ? .08 : -.1) - (u < .25 ? .18 : 0);
        record(nb, id, ok, d); const b = x.b[nb.id] ??= [0, 0]; b[0]++; x.n++; if (ok){ b[1]++; x.ok++; } x.s += Math.round(PACE[kindOf(nb)] * (.7 + R() * .5));
      }
    }
    if (!half) x.h = 1; if (x.n) DAYS[d] = x;
  }
  for (const nb of NBS) saveRec(nb); saveDays(); SYNC.touch('days'); SYNC.touch('conf');
}
