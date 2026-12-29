/* ========== 小さな道具 ========== */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const comma = n => Number(n).toLocaleString('ja-JP');
const hashOf = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
/* 保存できない環境（プライベートブラウズなど）でも止まらないようにする */
const kst = (s, op, ...a) => { try { return window[s][op](...a); } catch(e){ return null; } };
const PROTO = document.documentElement.hasAttribute('data-proto');   // 試作のときだけ true
const MEM = {};   // 保存できないときも、開いているあいだは覚えておく
const rawStore = {
  get: k => kst('localStorage', 'getItem', k) ?? MEM[k] ?? null,
  set(k, v){ MEM[k] = v; try { localStorage.setItem(k, v); delete MEM[k]; return true; } catch(e){ store.bad = true; return false; } },
  del(k){ delete MEM[k]; kst('localStorage', 'removeItem', k); }
};
let PMODE = PROTO ? rawStore.get('dojo-proto') || '' : '';
const PK = k => PROTO ? `p${PMODE}-${k}` : k;   // 試作の記録は、名前を変えて別に置く
const store = {
  get: k => rawStore.get(PK(k)), set: (k, v) => rawStore.set(PK(k), v), del: k => rawStore.del(PK(k)),
  json(k, d){ try { return JSON.parse(store.get(k) || 'null') ?? d; } catch(e){ return d; } }
};

/* ========== パスワードと暗号化データ ========== */
/* 問題データと画像は AES-GCM で暗号化して置いてある。パスワードから PBKDF2 で鍵を作って復号する。 */
const KEY_STORE = 'kyote-dojo-key';
let CRYPTO_KEY = null, META = null;
const b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const b64e = u => { u = new Uint8Array(u); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
const encPath = p => 'enc/' + p.replace(/^data\//, '').replace(/\//g, '_').replace(/\.json$/, '') + '.bin';
async function decryptBuf(key, buf){
  const u = new Uint8Array(buf);
  return crypto.subtle.decrypt({name: 'AES-GCM', iv: u.slice(0, 12)}, key, u.slice(12));
}
/* claude.ai に置いた版は .bin を置けないので、同じ暗号データを base64 の .b64.txt で読む */
const ENC_TXT = !/(\.github\.io|^localhost|^127\.0\.0\.1)$/.test(location.hostname);
async function fetchEnc(p){
  const r = await fetch(ENC_TXT ? p.replace(/\.bin$/, '.b64.txt') : p, {cache: 'no-cache'});
  if (!r.ok) throw new Error(p + ' ' + r.status);
  return ENC_TXT ? b64d((await r.text()).trim()) : await r.arrayBuffer();
}
async function getData(path){
  return JSON.parse(new TextDecoder().decode(await decryptBuf(CRYPTO_KEY, await fetchEnc(encPath(path)))));
}
async function tryKey(raw){
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  if (new TextDecoder().decode(await decryptBuf(key, b64d(META.check))) !== 'kyote-anki-ok') throw new Error('bad');
  return key;
}
async function deriveRaw(pw){
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw.normalize('NFKC').trim()), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({name: 'PBKDF2', salt: b64d(META.salt), iterations: META.iter, hash: 'SHA-256'}, base, 256);
}
async function unlock(){
  META = await (await fetch('enc/meta.json', {cache: 'no-cache'})).json();
  const saved = kst('localStorage', 'getItem', KEY_STORE) || kst('sessionStorage', 'getItem', KEY_STORE);
  if (saved){ try { CRYPTO_KEY = await tryKey(b64d(saved)); return; } catch(e){ kst('localStorage', 'removeItem', KEY_STORE); kst('sessionStorage', 'removeItem', KEY_STORE); } }
  $('#gate').hidden = false; $('#app').hidden = true;
  if (window === window.top) setTimeout(() => $('#gatePw').focus(), 50);   // 枠の中では、押すまで入力らんを選べない
  await new Promise(resolve => $('#gateForm').addEventListener('submit', async e => {
    e.preventDefault();
    $('#gateMsg').textContent = '確かめています…';
    try {
      const raw = await deriveRaw($('#gatePw').value);
      CRYPTO_KEY = await tryKey(raw);
      kst($('#gateKeep').checked ? 'localStorage' : 'sessionStorage', 'setItem', KEY_STORE, b64e(raw));
      $('#gateMsg').textContent = ''; $('#gate').hidden = true; $('#app').hidden = false;
      if (document.activeElement) document.activeElement.blur();
      resolve();
    } catch(err){ $('#gateMsg').textContent = 'パスワードがちがいます'; $('#gatePw').select(); }
  }));
}
$('#gateShow').addEventListener('change', e => { $('#gatePw').type = e.target.checked ? 'text' : 'password'; });

/* ========== ノート（科目 × 教材） ========== */
/* rk＝成績の保存名、sk＝出し方の保存名。前のアプリと同じ名前なので、記録はそのまま引きつがれる */
const NBS = [
  {id:'geo-b',  sub:'geo',  kind:'book', t:'地理',  k:'教科書',   ch:'地', u:'問', f:'data/geo.json',        rk:'geo-dojo-stats',  sk:'geo-dojo-settings'},
  {id:'geo-k',  sub:'geo',  kind:'kt',   t:'地理',  k:'共テ対策', ch:'地', u:'問', f:'data/kyote.json',      rk:'geo-kt-stats',    sk:'geo-kt-settings'},
  {id:'info-b', sub:'info', kind:'book', t:'情報I', k:'教科書',   ch:'情', u:'問', f:'data/info.json',       rk:'info-dojo-stats', sk:'info-dojo-settings'},
  {id:'info-k', sub:'info', kind:'kt',   t:'情報I', k:'共テ対策', ch:'情', u:'問', f:'data/kyote_info.json', rk:'info-kt-stats',   sk:'info-kt-settings'},
  {id:'chem-k', sub:'chem', kind:'kt',   t:'化学',  k:'共テ対策', ch:'化', u:'問', f:'data/kyote_chem.json', rk:'chem-kt-stats',   sk:'chem-kt-settings'},
  {id:'koku-k', sub:'koku', kind:'kt',   t:'国語',  k:'共テ対策', ch:'国', u:'問', f:'data/kyote_koku.json', rk:'koku-kt-stats',   sk:'koku-kt-settings'},
  {id:'en',     sub:'eng',  kind:'voc',  t:'英語',  k:'共テ英単語', ch:'英', u:'語', f:'data/en.json',       rk:'en-dojo-srs',     sk:'vocab-settings-en',  pre:'eng-'},
  {id:'sys',    sub:'eng',  kind:'voc',  t:'英語',  k:'シス単',   ch:'英', u:'語', f:'data/sys.json',        rk:'en-dojo-srs',     sk:'vocab-settings-sys', pre:'sys-'}
];
const NB = Object.fromEntries(NBS.map(n => [n.id, n]));
const TOTAL = Object.assign({'geo-b':1669, 'geo-k':981, 'info-b':720, 'info-k':346, 'chem-k':1441, 'koku-k':1126, en:1223, sys:2027}, store.json('dojo-n', {}));   // 読みこむ前に見せる数。問題が増えても合うように、読んだときの数を端末に覚えておく
const nbName = nb => nb.kind === 'voc' ? nb.k : nb.t + ' ' + nb.k;
const nbShort = nb => nb.kind === 'voc' ? nb.k : nb.kind === 'book' ? nb.t + 'の教科書' : nb.t;
const FTXT = {
  geo:  {3:'20年で6回以上出たテーマ', 2:'20年で3〜5回出たテーマ', 1:'20年で1〜2回出たテーマ', t3:'6回以上', t2:'3回以上', note:'そのテーマが20年分（2007〜2026年度）で出た回数'},
  info: {t3:'3回以上', t2:'2回以上', note:'そのテーマが共テ4回分（2025・2026年度の本試験と追再試験）のうち何回に出たか'},
  chem: {t3:'6回以上', t2:'3回以上', note:'そのテーマが過去問23回分のうち何回に出たか'},
  koku: {t3:'よく出る', t2:'時々出る', note:'過去問23回分での出方と、覚える大切さ'}
};

/* ---------- 問題データ：使うときに読みこむ（起動のあと、裏で順に読む） ---------- */
const DATA = {}, LOADING = {};
function loadNb(nb){
  return LOADING[nb.id] ??= getData(nb.f).then(o => {
    const src = nb.kind === 'book' ? o[nb.sub] : o, D = {items: src.items, byId: new Map(), pos: new Map(), units: [], chaps: [], raw: src};
    src.items.forEach((it, i) => { D.byId.set(it.id, it); D.pos.set(it.id, i); });
    if (nb.kind === 'book'){
      const walk = (ns, path) => ns.forEach(n => n.ch ? walk(n.ch, [...path, n]) : D.units.push({id:n.id, name:n.name, pg:n.pg, path}));
      walk(src.tree, []); D.topics = src.topics; D.tree = src.tree;
    } else if (nb.kind === 'kt'){
      D.units = src.units.map(u => ({id:u.id, name:u.name}));
      D.chaps = (src.chaps || []).map(c => ({id:c.id, name:c.name, items:src.items.filter(q => q.s === c.id)})).filter(c => c.items.length);   // 問題集の章（化学だけ）
    }
    else D.units = src.units.map(u => ({id:u, name:u}));
    const by = {}; for (const it of src.items) (by[unitKey(nb, it)] ??= []).push(it);
    D.units.forEach(u => { u.items = by[u.id] || []; });
    D.units = D.units.filter(u => u.items.length);
    D.unit = new Map(D.units.map(u => [u.id, u]));
    DATA[nb.id] = D; if (TOTAL[nb.id] !== D.items.length){ TOTAL[nb.id] = D.items.length; store.set('dojo-n', JSON.stringify(TOTAL)); }
    if (nb.kind === 'kt') newUnits(nb); return D;
  }).catch(e => { delete LOADING[nb.id]; throw e; });
}
const unitKey = (nb, it) => nb.kind === 'book' ? it.s : it.u;
const itemsOf = nb => DATA[nb.id] ? DATA[nb.id].items : [];
const itemOf = (nb, id) => DATA[nb.id] && DATA[nb.id].byId.get(id);
const unitName = (nb, id) => { const u = DATA[nb.id] && DATA[nb.id].unit.get(id); return u ? u.name : id; };
const unitFull = (nb, id) => { const u = DATA[nb.id] && DATA[nb.id].unit.get(id); return !u ? id : u.path ? u.path.map(p => p.short || p.name).concat(u.name).join(' ') : u.name; };
const nbTotal = nb => DATA[nb.id] ? DATA[nb.id].items.length : TOTAL[nb.id];

/* ========== 日づけ：朝4時に変わる（夜ふかしの分は前の日に入る） ========== */
const DAY = 864e5;
const today = () => { const d = new Date(Date.now() - 4 * 36e5); return Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / DAY); };
const dayObj = n => { const d = new Date(n * DAY); return {y:d.getUTCFullYear(), m:d.getUTCMonth() + 1, d:d.getUTCDate(), w:d.getUTCDay()}; };
const dayNo = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / DAY);
const WD = '日月火水木金土';

/* ========== 成績 ========== */
/* 復習の間かく：まちがえた→翌日、正解→3日後・7日後・14日後・30日後・60日後 */
const GAP = [1, 3, 7, 14, 30, 60];
const RAW = {};
const rawOf = nb => RAW[nb.rk] ??= store.json(nb.rk, {});
/* 教科書は [正解, まちがい, 最後, 段, 次の日]、ほかは {st, due, ok, ng, last} で保存している（前のアプリと同じ形）。
   次の日と段から「最後に解いた日」が出せない記録だけ、ld（6つ目の数）に入れておく。前のアプリの教科書の記録は、日づけがわからないので 0 */
function rec(nb, id){
  const r = rawOf(nb)[id]; if (!r) return null;
  return nb.kind === 'book' ? {ok:r[0], ng:r[1], last:r[2], st:r[3] ?? 0, due:r[4] ?? 0, ...(r[5] == null ? {} : {ld:r[5]})} : r;
}
function putRec(nb, id, r){
  const ld = r.ld == null ? null : r.ld;
  rawOf(nb)[id] = nb.kind === 'book' ? [r.ok, r.ng, r.last, r.st, r.due, ...(ld == null ? [] : [ld])] : {st:r.st, due:r.due, ok:r.ok, ng:r.ng, last:r.last, ...(ld == null ? {} : {ld})};
}
const saveRec = nb => { store.set(nb.rk, JSON.stringify(rawOf(nb))); SYNC.touch(nb.id); };
const recIds = nb => { const k = Object.keys(rawOf(nb)); return nb.pre ? k.filter(x => x.startsWith(nb.pre)) : k; };
const lastDay = r => r.ld ?? (r.last === 0 ? r.due - 1 : r.due - GAP[clamp(r.st, 0, GAP.length - 1)]);
/* その日の1回目の答えだけが次の日づけを決める。早めに解いて正解しても、日づけは変わらない */
function record(nb, id, ok, day){
  const t = day ?? today(), old = rec(nb, id), r = old ? {...old} : {st:0, due:0, ok:0, ng:0, last:null};
  if (ok){ r.ok++; if (!old || r.due <= t){ r.st = Math.min((r.st || 0) + 1, GAP.length - 1); r.due = t + GAP[r.st]; r.last = 1; delete r.ld; } else if (r.ld != null) r.ld = t; }
  else { r.ng++; r.st = 0; r.due = t + 1; r.last = 0; delete r.ld; }
  putRec(nb, id, r);
  return r;
}
/* 0＝これから、1＝まだ（前回まちがえた）、2＝覚えた（前回できた）、3＝定着（3回続けてできた） */
const LV = ['これから', 'まだ', '覚えた', '定着'];
const lvOf = r => !r ? 0 : r.last === 0 ? 1 : r.st >= 3 ? 3 : 2;
function levels(nb, items){
  const c = [0, 0, 0, 0];
  if (items) for (const it of items) c[lvOf(rec(nb, it.id))]++;
  else { for (const id of recIds(nb)) if (!DATA[nb.id] || DATA[nb.id].byId.has(id)) c[lvOf(rec(nb, id))]++; c[0] = Math.max(0, nbTotal(nb) - c[1] - c[2] - c[3]); }
  return c;
}
/* 前のアプリの記録を、新しい形にそろえる（1回だけ） */
function migrate(){
  const t = today();
  // さらに前の「共テ暗記」の英単語
  if (!store.get('en-dojo-migrated')){
    const old = store.json('kyote-anki-v1', null), ER = rawOf(NB.sys);
    if (old && old.p) for (const [id, p] of Object.entries(old.p)){
      if (!/^eng-/.test(id) || ER[id]) continue;
      const [y, m, d] = String(p.due || '').split('-').map(Number);
      ER[id] = {st: clamp((p.lv ?? -1) + 1, 0, GAP.length - 1), due: y ? dayNo(y, m, d) : t, ok: p.c || 0, ng: (p.n || 0) - (p.c || 0), last: p.last ?? null};
    }
    store.set(NB.sys.rk, JSON.stringify(ER)); store.set('en-dojo-migrated', '1');
  }
  // 教科書の記録に復習の日をつける。まちがえた問題は今日、できた問題は2週間に散らす
  for (const nb of NBS.filter(n => n.kind === 'book')){
    const R = rawOf(nb); let n = 0;
    for (const id of Object.keys(R)){ const r = R[id]; if (!Array.isArray(r)){ delete R[id]; continue; } if (r.length < 5 || r[4] == null){ R[id] = r[2] === 0 ? [r[0], r[1], 0, 0, t, 0] : [r[0], r[1], 1, 1, t + hashOf(id) % 14, 0]; n++; }
      else if (r.length === 5 && lastDay(rec(nb, id)) > t){ r[5] = 0; n++; } }
    if (n) store.set(nb.rk, JSON.stringify(R));
  }
  // カレンダー：記録に残っている「最後に解いた日」から、これまでの日を作る
  if (!store.get('dojo-days')){
    for (const nb of NBS.filter(n => n.kind !== 'book')) for (const id of recIds(nb)){   // 教科書の古い記録には日づけがない
      const r = rec(nb, id); if (r.last == null) continue;
      const d = lastDay(r); if (d > t || d < t - 400) continue;
      const x = DAYS[d] ??= {n:0, ok:0, s:0, b:{}}, b = x.b[nb.id] ??= [0, 0];
      x.n++; b[0]++; if (r.last === 1){ x.ok++; b[1]++; }
    }
    saveDays();
  }
}
/* ---------- 1日ごとの記録（はなまるとカレンダー） ---------- */
/* {日: {n:解いた数, ok:正解, s:秒, h:はなまる, b:{ノート:[数, 正解]}}} */
const DAYS = store.json('dojo-days', {});
const saveDays = () => { store.set('dojo-days', JSON.stringify(DAYS)); };
const dayOf = () => DAYS[today()] ??= {n:0, ok:0, s:0, b:{}};
function logDay(nb, ok){
  const x = dayOf(), b = x.b[nb.id] ??= [0, 0];
  x.n++; b[0]++; if (ok){ x.ok++; b[1]++; }
  saveDays(); SYNC.day(nb.id, ok, 0);
}
function logSec(sec){ const x = dayOf(); x.s = Math.round((x.s + sec) * 10) / 10; saveDays(); SYNC.day(null, false, sec); }
/* 1問にかかる時間（自分の速さで直していく） */
const PACE = Object.assign({quiz:20, card:6, type:15}, store.json('dojo-pace', {}));
function pace(kind, sec){ PACE[kind] = +(PACE[kind] * .96 + clamp(sec, 1, 90) * .04).toFixed(2); store.set('dojo-pace', JSON.stringify(PACE)); }
const kindOf = nb => nb.kind === 'kt' ? 'quiz' : nb.kind === 'voc' ? 'card' : setOf(nb).style === 'card' ? 'card' : 'type';
const secOf = (nb, n) => n * PACE[kindOf(nb)];
const minTxt = s => s < 50 ? '1分以内' : `約${Math.max(1, Math.round(s / 60))}分`;

/* ========== 1日の量（決まりの設定） ========== */
const amtDef = () => ({v:1, cap:100, neu:{'geo-k':10, sys:10}, from:{sys:1}, exam:'2028-01-15', t:0});
const AMT = Object.assign(amtDef(), store.json('dojo-plan', {}));
const saveAmt = () => { AMT.t = Date.now(); store.set('dojo-plan', JSON.stringify(AMT)); SYNC.touch('conf'); };
const examLeft = () => { const [y, m, d] = String(AMT.exam || '').split('-').map(Number); return y ? dayNo(y, m, d) - today() : null; };

/* ========== 出し方（ノートごと） ========== */
const TOUCH = window.matchMedia && matchMedia('(hover: none) and (pointer: coarse)').matches;
const SETS = {};
function setOf(nb){
  if (SETS[nb.id]) return SETS[nb.id];
  const o = store.json(nb.sk, {}) || {};
  let d;
  if (nb.kind === 'book'){
    if (o.v !== 2){ delete o.style; delete o.secs; o.v = 2; }
    d = {v:2, style:'hide', time:'all', imp:'all', weak:false, due:false, num:'20', detail:true, book:false, input: TOUCH ? 'touch' : 'key', secs:null};
  } else if (nb.kind === 'kt') d = {v:1, units:null, chaps:[], freq:'1', kind:'all', num:'20', due:false, weak:false, card:true, img:true};
  else {
    d = {units:null, from:null, to:null, dir:'fwd', num:'20', due:false, weak:false, say:true, order:nb.id === 'sys'};
    // 前のアプリの最初の範囲（シス単 1〜100、共テ英単語の最初の3つ）のままなら、全範囲に広げる（1回だけ）
    if (!o.w2){ if (o.units && !o.from && o.units.length === (nb.id === 'sys' ? 1 : 3) && (nb.id === 'sys' ? o.units[0] === '1〜100' : o.units[0] === '6回以上①')) o.units = null; o.w2 = 1; }
  }
  return SETS[nb.id] = Object.assign(d, o);
}
const saveSet = nb => store.set(nb.sk, JSON.stringify(setOf(nb)));
const rngKey = nb => nb.kind === 'book' ? 'secs' : 'units';
/* 選んでいる範囲（null か全部なら「全範囲」） */
function selUnits(nb){
  const all = DATA[nb.id].units.map(u => u.id), s = setOf(nb)[rngKey(nb)];
  if (!s) return all;
  return all.filter(u => s.includes(u));
}

/* あとから増えた分野（add）は、それまで全部の分野を選んでいた人にだけ足す */
function newUnits(nb){
  const S = setOf(nb), us = DATA[nb.id].raw.units, all = us.map(u => u.id), known = S.known || us.filter(u => !u.add).map(u => u.id);
  if (S.units && known.every(u => S.units.includes(u) || !all.includes(u))) S.units = null; S.known = all;
}
/* 範囲に入っているか。問題集の章を選んでいれば章で、なければ分野でしぼる（1つだけ始めるときの章は c:番号） */
const selChaps = nb => DATA[nb.id].chaps.filter(c => (setOf(nb).chaps || []).includes(c.id));
function inRange(nb, units){
  const ch = units ? units.filter(u => u.startsWith('c:')).map(u => u.slice(2)) : selChaps(nb).map(c => c.id), s = new Set(ch.length ? ch : units || selUnits(nb));
  return ch.length ? it => s.has(it.s) : it => s.has(unitKey(nb, it));
}

/* 出し方に合う問題 */
const impOk = (it, imp) => imp === 'all' || (imp === 'D' ? it.i === 'D' : it.i !== 'L');
const RECALL = nb => nb.sub === 'koku';   // 4択の問題も「自分で思い出す」形で出せる科目
const kindOk = (nb, q, k) => k === 'all' || (k === 'qa' ? q.ty === 'qa' || (RECALL(nb) && q.ty === 'choice4') : q.ty !== 'qa' && q.ty !== 'order');
const isDue = r => !!r && r.due <= today();
function poolOf(nb, units, loose){
  const S = setOf(nb), D = DATA[nb.id], inR = inRange(nb, units);
  return D.items.filter(it => {
    if (nb.kind === 'voc' && !units && S.from){ if (!(it.n >= S.from && it.n <= (S.to || S.from))) return false; }
    else if (!inR(it)) return false;
    if (nb.kind === 'book' && !impOk(it, S.imp)) return false;
    if (nb.kind === 'kt' && (it.f < +S.freq || !kindOk(nb, it, S.kind))) return false;
    if (loose) return true;
    const r = rec(nb, it.id);
    return (!S.due || isDue(r)) && (!S.weak || (!!r && r.last === 0));
  });
}
const orderedOf = nb => { const S = setOf(nb); return nb.kind === 'book' ? !!S.book : nb.kind === 'voc' ? !!S.order : false; };
const byPos = nb => (a, b) => DATA[nb.id].pos.get(a.id) - DATA[nb.id].pos.get(b.id);
const arrange = (nb, list) => orderedOf(nb) ? [...list].sort(byPos(nb)) : shuffle(list);
/* はじめて見る問題の順：共テ＝よく出る順、教科書＝本文の太字を先に教科書の順、共テ英単語＝出た回数順、シス単＝番号順 */
function newRank(nb, it){
  if (nb.kind === 'kt') return -it.f;
  if (nb.kind === 'book') return it.i === 'D' ? 0 : 1;
  return nb.id === 'en' ? -(it.c || 0) : 0;
}
const newSort = nb => (a, b) => newRank(nb, a) - newRank(nb, b) || byPos(nb)(a, b);
/* 復習の日が来た問題 → はじめての問題 → のこり、の順にえらぶ */
function pick(nb, pool, num){
  const n = num === 'all' ? pool.length : +num || 20;
  if (orderedOf(nb) && nb.kind === 'book') return pool.slice(0, n);
  const due = pool.filter(it => isDue(rec(nb, it.id))).sort((a, b) => rec(nb, a.id).due - rec(nb, b.id).due);
  const neu = pool.filter(it => !rec(nb, it.id)).sort(newSort(nb));
  const rest = shuffle(pool.filter(it => { const r = rec(nb, it.id); return r && !isDue(r); })).sort((a, b) => rec(nb, a.id).due - rec(nb, b.id).due);
  return arrange(nb, [...due, ...neu, ...rest].slice(0, n));
}

/* ========== 今日のページの中身 ========== */
/* {d:日, t0:作った時刻, mt:変えた時刻, rev:{ノート:[id]}, neu:{ノート:[id]}}。復習の一覧は、その日に1回だけ決める */
let TODAY = store.json('dojo-today', null);
const saveToday = () => { TODAY.mt = Date.now(); store.set('dojo-today', JSON.stringify(TODAY)); SYNC.touch('today'); };
function dueAll(){
  const t = today(), a = [];
  NBS.forEach((nb, i) => { for (const id of recIds(nb)){
    if (DATA[nb.id] && !DATA[nb.id].byId.has(id)) continue;
    const r = rec(nb, id); if (r.due > t) continue;
    const it = itemOf(nb, id);
    a.push({nb, id, r, f: it ? (nb.kind === 'kt' ? it.f : nb.kind === 'book' ? (it.i === 'D' ? 3 : 1) : Math.min(3, Math.ceil((it.c || 0) / 3))) : 2});
  } });
  return a;
}
/* 上限をこえるとき：まちがえた問題 → よく出る問題 → 古い順 */
const rankDue = (a, b) => (a.r.last === 0 ? 0 : 1) - (b.r.last === 0 ? 0 : 1) || b.f - a.f || a.r.due - b.r.due || hashOf(a.id) - hashOf(b.id);
function newIds(nb, n, skip){
  const D = DATA[nb.id]; if (!D || n <= 0) return [];
  const from = nb.id === 'sys' ? (AMT.from.sys || 1) : 0;
  return D.items.filter(it => !rec(nb, it.id) && !skip.has(it.id) && (!from || it.n >= from)).sort(newSort(nb)).slice(0, n).map(it => it.id);
}
/* keep＝とちゅうで作り直すとき。もう終わった分は残して、上限までの残りを入れ直す */
function buildToday(keep){
  const t = today(), old = keep && TODAY && TODAY.d === t ? TODAY : null, rev = {}; let n = 0;
  if (old) for (const nb of NBS) for (const id of old.rev[nb.id] || []) if (rec(nb, id) && !isDue(rec(nb, id))){ (rev[nb.id] ??= []).push(id); n++; }
  const list = dueAll().sort(rankDue), take = AMT.cap ? list.slice(0, Math.max(0, AMT.cap - n)) : list;
  TODAY = {d: t, t0: old ? old.t0 : Date.now(), mt: 0, rev, neu: old ? old.neu : {}};
  for (const x of take) (TODAY.rev[x.nb.id] ??= []).push(x.id);
  fillNew(); saveToday();
}
function fillNew(){
  const was = JSON.stringify(TODAY.neu);
  for (const nb of NBS){
    const want = AMT.neu[nb.id] || 0, got = (TODAY.neu[nb.id] || []).filter(id => rec(nb, id) ? lastDay(rec(nb, id)) >= TODAY.d : DATA[nb.id] && DATA[nb.id].byId.has(id));   // 別の端末で前から解いていた問題は、新しい問題ではないので外す
    const done = got.filter(id => rec(nb, id)), rest = got.filter(id => !rec(nb, id) && (nb.id !== 'sys' || (itemOf(nb, id) || {}).n >= (AMT.from.sys || 1)));
    const stay = new Set([...done, ...rest].slice(0, Math.max(want, done.length))), keep = got.filter(id => stay.has(id));
    const a = [...keep, ...newIds(nb, want - keep.length, stay)];
    if (a.length) TODAY.neu[nb.id] = a; else delete TODAY.neu[nb.id];
  }
  return JSON.stringify(TODAY.neu) !== was;
}
let READY = false;   // 問題データをひととおり読み終えた（読めなかったものがあっても進む）
const ready = () => READY;
function ensureToday(){ if (!TODAY || TODAY.d !== today() || !TODAY.rev || !TODAY.neu){ if (!ready()) return false; buildToday(); } return true; }
const remRev = nb => (TODAY.rev[nb.id] || []).filter(id => isDue(rec(nb, id)));
const remNew = nb => (TODAY.neu[nb.id] || []).filter(id => !rec(nb, id));
/* 今日の一覧に入りきらず、あしたへ回した数 */
function overN(){ const s = new Set(); for (const nb of NBS) for (const id of TODAY.rev[nb.id] || []) s.add(id); return dueAll().filter(x => !s.has(x.id)).length; }
function addMore(n){
  const s = new Set(); for (const nb of NBS) for (const id of TODAY.rev[nb.id] || []) s.add(id);
  for (const x of dueAll().filter(x => !s.has(x.id)).sort(rankDue).slice(0, n)) (TODAY.rev[x.nb.id] ??= []).push(x.id);
  saveToday();
}
/* 別の端末の記録が届いたあと：復習の日が来ているのに一覧にない問題を、上限まで足す（入れかえた最初の日や、記録を移した日） */
function topUp(){
  if (!TODAY || TODAY.d !== today() || !TODAY.rev || !TODAY.neu) return;
  const n = NBS.reduce((s, nb) => s + (TODAY.rev[nb.id] || []).length, 0), room = AMT.cap ? AMT.cap - n : Infinity, ch = fillNew();
  if (room > 0 && overN()) addMore(room); else if (ch) saveToday();
}
function todayRows(){
  const rev = [], neu = [];
  for (const nb of NBS){
    const a = TODAY.rev[nb.id]; if (a && a.length) rev.push({nb, type:'rev', total:a.length, rem:remRev(nb).length});
    const b = TODAY.neu[nb.id]; if (b && b.length) neu.push({nb, type:'new', total:b.length, rem:remNew(nb).length, ids:b});
  }
  const f = a => [...a.filter(x => x.rem), ...a.filter(x => !x.rem)];
  return {rev: f(rev), neu: f(neu)};
}
const revLeft = () => NBS.reduce((n, nb) => n + remRev(nb).length, 0);
/* 続けたときの2か月後の復習の数（正解率87%として、1日ずつ数える） */
function loadAfter(n, days = 60, p = .87){
  const q = Array.from({length: days + 70}, () => [0, 0, 0, 0, 0, 0]); let sum = 0;
  for (let d = 0; d < days; d++){
    q[d + 3][1] += n * p; q[d + 1][0] += n * (1 - p);
    let c = 0;
    for (let s = 0; s < 6; s++){ const x = q[d][s]; if (!x) continue; c += x; const s2 = Math.min(s + 1, 5); q[d + GAP[s2]][s2] += x * p; q[d + 1][0] += x * (1 - p); }
    if (d >= days - 7) sum += c;
  }
  return Math.round(sum / 7);
}
