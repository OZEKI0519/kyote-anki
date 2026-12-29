/* ========== 記録の保存先（claude.ai 版だけ：Claude のほうにも保存して、端末を変えても同じ記録にする） ========== */
/* GitHub 版には window.claude がないので、これまでどおり端末の中だけに保存する */
const SP = () => PROTO ? PMODE + '-' : '';   // 試作では、見本ごとに別の名前で置く
const SYNC = {
  state: 'local', on: false, col: null, snap: null, srv: {}, dirty: new Set(), delta: store.json('dojo-days-d', {}), timer: 0, last: 0, busy: false, wait: null,
  touch(k){ if (!SYNC.col) return; SYNC.dirty.add(['conf', 'days', 'today'].includes(k) ? k : 'rec-' + k); SYNC.later(4000); },
  day(nb, ok, sec){
    if (SYNC.state === 'local') return;
    const x = SYNC.delta[today()] ??= {n:0, ok:0, s:0, b:{}}; x.s += sec;
    if (nb){ const b = x.b[nb] ??= [0, 0]; x.n++; b[0]++; if (ok){ x.ok++; b[1]++; } }
    store.set('dojo-days-d', JSON.stringify(SYNC.delta)); SYNC.touch('days');
  },
  // 10秒に1回まで。先に決まっている送り時は、のばさない
  later(ms){ if (!SYNC.on || SYNC.busy) return; const at = Math.max(Date.now() + ms, SYNC.last + 10000); if (SYNC.timer && SYNC.at0 <= at) return; clearTimeout(SYNC.timer); SYNC.at0 = at; SYNC.timer = setTimeout(SYNC.flush, at - Date.now()); },
  async flush(){
    clearTimeout(SYNC.timer); SYNC.timer = 0;
    if (!SYNC.on || SYNC.busy || !SYNC.dirty.size) return;
    SYNC.busy = true;
    for (const k of [...SYNC.dirty]){
      SYNC.dirty.delete(k); let sent = null;
      try {
        let doc;
        if (k === 'conf') doc = {v:1, t:AMT.t, amt:{cap:AMT.cap, neu:AMT.neu, from:AMT.from, exam:AMT.exam}};
        else if (k === 'today') doc = {v:1, ...TODAY};
        else if (k === 'days'){ sent = SYNC.delta; SYNC.delta = {}; doc = {v:1, d:packDays()}; }
        else doc = {v:1, r:packRec(NB[k.slice(4)])};
        await SYNC.col.doc(SP() + k).set(doc);
        if (sent) store.set('dojo-days-d', JSON.stringify(SYNC.delta));
        SYNC.state = 'sync'; SYNC.at = Date.now();
      } catch(e){
        if (sent){ mergeDays(sent, SYNC.delta, true); SYNC.delta = sent; }
        SYNC.dirty.add(k);
        const c = e && e.code; SYNC.state = 'err';
        if (['invalid_argument', 'quota_exceeded', 'revoked', 'not_granted', 'capability_disabled', 'capability_removed', 'transform_error'].includes(c)){ SYNC.on = false; break; }
        SYNC.last = Date.now() + 20000; break;   // 混んでいる・つながらないとき：20秒以上あけて送り直す
      }
    }
    SYNC.busy = false; SYNC.last = Math.max(SYNC.last, Date.now());
    if (SYNC.dirty.size) SYNC.later(8000);
    if (typeof syncLabel === 'function') syncLabel();
  }
};
/* 記録を短い形に：{id:[段, 次の日, 正解, まちがい, 最後]} */
const packRec = nb => Object.fromEntries(recIds(nb).map(id => { const r = rec(nb, id); return [id, [r.st, r.due, r.ok, r.ng, r.last, ...(r.ld == null ? [] : [r.ld])]]; }));
const packDays = () => JSON.parse(JSON.stringify(DAYS));
const okRec = a => Array.isArray(a) && a.length >= 5 && a.slice(0, 4).every(Number.isFinite) && a[0] >= 0 && a[0] < GAP.length && (a[4] === 0 || a[4] === 1 || a[4] === null);
const unpack = a => { const r = {st:a[0], due:a[1], ok:a[2], ng:a[3], last:a[4]}; if (Number.isFinite(a[5])) r.ld = a[5]; else if (lastDay(r) > today()) r.ld = 0; return r; };   // 最後に解いた日が先の日になるのは、前のアプリの記録だけ
/* 新しいほうを残す：最後に解いた日、同じ日なら答えた回数の多いほう */
const newer = (a, b) => lastDay(b) - lastDay(a) || (b.ok + b.ng) - (a.ok + a.ng);
function mergeRecs(nb, m){
  let n = 0; if (!m || typeof m !== 'object') return 0;
  for (const [id, a] of Object.entries(m)){
    if (!okRec(a) || (nb.pre && !id.startsWith(nb.pre))) continue;
    const b = unpack(a), cur = rec(nb, id);
    if (!cur || newer(cur, b) > 0){ putRec(nb, id, b); n++; }
  }
  if (n) store.set(nb.rk, JSON.stringify(rawOf(nb)));
  return n;
}
/* 1日ごとの記録を合わせる。add＝足す、そうでなければ大きいほうを残す */
function mergeDays(into, from, add){
  let n = 0;
  for (const [d, x] of Object.entries(from || {})){
    if (!/^\d+$/.test(d) || !x || !x.b) continue;
    const y = into[d] ??= {n:0, ok:0, s:0, b:{}}, was = JSON.stringify(y);
    for (const [k, v] of Object.entries(x.b)){
      if (!NB[k] || !Array.isArray(v)) continue;
      const w = y.b[k] ??= [0, 0];
      if (add){ w[0] += +v[0] || 0; w[1] += +v[1] || 0; } else if ((+v[0] || 0) > w[0]){ w[0] = +v[0]; w[1] = +v[1] || 0; }
    }
    y.n = Object.values(y.b).reduce((s, v) => s + v[0], 0); y.ok = Object.values(y.b).reduce((s, v) => s + v[1], 0);
    y.s = Math.round(add ? y.s + (+x.s || 0) : Math.max(y.s, +x.s || 0)); if (x.h) y.h = 1;
    if (JSON.stringify(y) !== was) n++;
  }
  return n;
}
function mergeConf(v){
  if (!v || !v.amt || !(v.t > AMT.t)) return false;
  Object.assign(AMT, {cap: +v.amt.cap || 0, neu: v.amt.neu || {}, from: v.amt.from || {sys:1}, exam: String(v.amt.exam || ''), t: v.t});
  store.set('dojo-plan', JSON.stringify(AMT)); return true;
}
/* 今日の一覧は、先に作ったほうにそろえる（どの端末でも同じ一覧にする） */
function mergeToday(v){
  if (v.d !== today() || !v.rev || !v.neu || !(v.t0 > 0)) return false;
  const c = TODAY && TODAY.d === v.d ? TODAY : null; if (c && !(v.t0 < c.t0 || (v.t0 === c.t0 && v.mt > c.mt))) return false;
  TODAY = {d: v.d, t0: v.t0, mt: v.mt, rev: v.rev, neu: v.neu}; store.set('dojo-today', JSON.stringify(TODAY)); return true;
}
/* claude.ai の保存場所につなぐ。最初の返事が来るまでは、こちらから書きこまない */
function syncStart(onChange){
  const api = window.claude;
  if (!api || typeof api.use !== 'function'){ SYNC.wait = Promise.resolve(); return; }
  SYNC.state = 'wait';
  SYNC.wait = new Promise(async done => {
    let db = null, id = null;
    try { const [d, u] = await Promise.all([api.use('db'), api.use('user')]); db = d; id = u && await u.id(); } catch(e){}
    if (!db || !id){ SYNC.state = 'local'; SYNC.delta = {}; store.del('dojo-days-d'); done(); return; }
    SYNC.col = db.collection('data/users/' + id);
    SYNC.col.onSnapshot(snap => { SYNC.snap = snap; const ch = syncRead(); if (SYNC.on) done(); if (ch) onChange(ch); },
      e => { SYNC.on = false; SYNC.state = e && e.code === 'revoked' ? 'local' : 'err'; done(); });
  });
}
/* 届いた記録を、この端末の記録と合わせる。変わった数を返す */
function syncRead(){
  const snap = SYNC.snap, P = SP(); if (!snap) return 0;
  let ch = 0; SYNC.srv = {};
  for (const ds of snap.docs){
    if (!ds.id.startsWith(P)) continue; const v = JSON.parse(JSON.stringify(ds.data() || null)); if (!v) continue;   // 届いたものは書きかえられないので、写しを使う
    const k = ds.id.slice(P.length); SYNC.srv[k] = v;
    if (k === 'conf') ch += mergeConf(v) ? 1 : 0;
    else if (k === 'today') ch += mergeToday(v) ? 1 : 0;
    else if (k === 'days'){ const s = {}; mergeDays(s, v.d, true); mergeDays(s, SYNC.delta, true); const n = mergeDays(DAYS, s); if (n) saveDays(); ch += n; }
    else if (k.startsWith('rec-') && NB[k.slice(4)]) ch += mergeRecs(NB[k.slice(4)], v.r);
  }
  if (!snap.metadata.fromCache && !SYNC.on){
    SYNC.on = true; SYNC.state = 'sync'; SYNC.at = Date.now();
    // こちらにしかない記録があれば送る
    for (const nb of NBS){ const m = (SYNC.srv['rec-' + nb.id] || {}).r || {}; if (recIds(nb).some(i => { const r = rec(nb, i), a = m[i]; return !okRec(a) || newer(unpack(a), r) > 0; })) SYNC.dirty.add('rec-' + nb.id); }
    if (Object.keys(SYNC.delta).length || (Object.keys(DAYS).length && !SYNC.srv.days)) SYNC.dirty.add('days');
    const st = SYNC.srv.today; if (TODAY && TODAY.d === today() && !(st && st.d === TODAY.d && st.t0 === TODAY.t0 && st.mt >= TODAY.mt)) SYNC.dirty.add('today');
    if (AMT.t && !(SYNC.srv.conf && SYNC.srv.conf.t >= AMT.t)) SYNC.dirty.add('conf');
    SYNC.later(1500);
  }
  if (ch && READY) topUp();
  return ch;
}
addEventListener('pagehide', () => SYNC.flush());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') SYNC.flush(); });

/* ========== 記録を移す（文字のコード） ========== */
const streamTo = async (buf, S) => new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(S)).arrayBuffer());
async function exportCode(){
  const o = {v:1, app:'kyote-dojo', at:Date.now(), r:{}, d:DAYS, t:AMT.t, amt:{cap:AMT.cap, neu:AMT.neu, from:AMT.from, exam:AMT.exam}};
  for (const nb of NBS){ const r = packRec(nb); if (Object.keys(r).length) o.r[nb.id] = r; }
  const raw = new TextEncoder().encode(JSON.stringify(o));
  try { return 'KD1.' + b64e(await streamTo(raw, new CompressionStream('deflate-raw'))); } catch(e){ return 'KD0.' + b64e(raw); }
}
async function importCode(txt){
  const m = String(txt).replace(/\s+/g, '').match(/KD([01])\.([A-Za-z0-9+/=]+)/);
  if (!m) throw new Error('code');
  let u = b64d(m[2]);
  if (m[1] === '1'){ if (typeof DecompressionStream === 'undefined') throw new Error('old'); u = await streamTo(u, new DecompressionStream('deflate-raw')); }
  const o = JSON.parse(new TextDecoder().decode(u));
  if (o.app !== 'kyote-dojo') throw new Error('code');
  let n = 0;
  for (const nb of NBS) if (o.r && o.r[nb.id]){ const k = mergeRecs(nb, o.r[nb.id]); if (k){ n += k; SYNC.touch(nb.id); } }
  const d = mergeDays(DAYS, o.d); if (d){ saveDays(); SYNC.touch('days'); }
  if (mergeConf(o)) SYNC.touch('conf');
  return {n, d};
}
