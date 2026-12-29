/* ========== シス単 音声 ========== */
/* 保存名は前のアプリと同じ（番号と速さを引きつぐ） */
const LS = Object.assign({from:1, to:100, mode:'ej', rate:1, at:1, src:'rec', recAt:1}, store.json('sys-listen', {}));
const lsRateFix = r => clamp(Math.round((+r || 1) * 4) / 4, .5, 3);
LS.rate = lsRateFix(LS.rate); LS.recAt = clamp(+LS.recAt || 1, 1, 2027); delete LS.rep;
const saveLS = () => store.set('sys-listen', JSON.stringify(LS));
let lp = null, wakeLock = null;
const sysAt = n => itemsOf(NB.sys)[n - 1];
const lsList = () => itemsOf(NB.sys).filter(w => w.n >= LS.from && w.n <= Math.max(LS.from, LS.to)).sort((a, b) => a.n - b.n);
const lsOn = () => LS.src === 'rec' ? !!(RA.el && !RA.el.paused) : !!(lp && lp.playing);

/* ----- ひと続きの録音音声：暗号化した音声を端末に保存し、audio 要素で流す（画面を消しても続く） ----- */
const RA = {el:null, idx:null, meta:null, busy:false, msg:''};
const AUDIO_CACHE = 'kyote-audio';
const recPath = i => `enc/audio_sys_${RA.meta.v}_${i}.bin`;
async function recPart(i, saveOnly){
  const url = ENC_TXT ? recPath(i).replace(/\.bin$/, '.b64.txt') : recPath(i);
  let c = null, r = null;
  try { c = await caches.open(AUDIO_CACHE); r = await c.match(url); } catch(e){ c = null; }
  if (!r){
    if (saveOnly) return null;
    r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
    if (c) try { await c.put(url, r.clone()); } catch(e){}
  }
  return decryptBuf(CRYPTO_KEY, ENC_TXT ? b64d((await r.text()).trim()) : await r.arrayBuffer());
}
async function recLoad(savedOnly){
  if (RA.el || RA.busy) return !!RA.el;
  RA.busy = true; RA.msg = ''; if (!savedOnly){ RA.step = `音声を${ENC_TXT ? '読みこんで' : '保存して'}います…`; lsShow(); }
  try {
    RA.meta = RA.meta || await getData('data/sysaudio.json'); RA.idx = RA.meta.idx;
    const buf = [];
    for (let i = 1; i <= RA.meta.parts; i++){
      if (!savedOnly){ RA.step = `音声を${ENC_TXT ? '読みこんで' : '保存して'}います… ${i}／${RA.meta.parts}`; lsShow(); }
      const b = await recPart(i, savedOnly); if (!b) return false;
      buf.push(b);
    }
    try { const c = await caches.open(AUDIO_CACHE); for (const q of await c.keys()) if (!q.url.includes(`audio_sys_${RA.meta.v}_`)) await c.delete(q); } catch(e){}
    try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch(e){}
    const el = new Audio(); el.preload = 'auto'; el.src = URL.createObjectURL(new Blob(buf, {type: 'audio/mpeg'}));
    await new Promise((ok, ng) => { el.onloadedmetadata = ok; el.onerror = () => ng(new Error('audio')); el.load(); });
    el.onerror = null; RA.el = el; recBind(el); el.currentTime = RA.idx[LS.recAt - 1] || 0;
    return true;
  } catch(e){ console.warn(e); if (!savedOnly) RA.msg = '音声を読みこめませんでした。電波のよいところで、もう一度押してください。'; return false; }
  finally { RA.busy = false; RA.step = ''; lsShow(); }
}
/* 今の再生位置が何番の単語か（二分探索） */
function recNo(t){ let a = 0, b = RA.idx.length - 1; while (a < b){ const m = (a + b + 1) >> 1; RA.idx[m] <= t + .05 ? a = m : b = m - 1; } return a + 1; }
function recBind(el){
  const upd = () => { const n = recNo(el.currentTime); if (n !== LS.recAt){ LS.recAt = n; saveLS(); lsShow(); recInfo(); } };
  el.addEventListener('timeupdate', upd); el.addEventListener('seeked', upd);
  for (const ev of ['play', 'pause', 'ended']) el.addEventListener(ev, () => { lsShow(); if ('mediaSession' in navigator) navigator.mediaSession.playbackState = el.paused ? 'paused' : 'playing'; });
  if ('mediaSession' in navigator){
    const on = (k, f) => { try { navigator.mediaSession.setActionHandler(k, f); } catch(e){} };
    on('play', () => recPlay()); on('pause', () => el.pause()); on('previoustrack', () => recGo(LS.recAt - 1)); on('nexttrack', () => recGo(LS.recAt + 1));
  }
  recInfo();
}
function recInfo(){
  if (!('mediaSession' in navigator) || !window.MediaMetadata) return;
  const w = sysAt(LS.recAt); if (!w) return;
  try { navigator.mediaSession.metadata = new MediaMetadata({title: `${w.n}. ${w.w}`, artist: w.m, album: 'システム英単語'}); } catch(e){}
}
function recPlay(){ const el = RA.el; el.playbackRate = el.defaultPlaybackRate = LS.rate; if (el.ended) recGo(1); return el.play().catch(e => console.warn(e)); }
function recGo(n){ n = clamp(n, 1, RA.idx.length); LS.recAt = n; saveLS(); RA.el.currentTime = RA.idx[n - 1]; recInfo(); lsShow(); }

/* ----- 端末の声で読む（例文も読める・番号の範囲をくり返せる） ----- */
function lsSpeakWord(){
  if (!lp || !lp.playing) return;
  if (lp.i >= lp.list.length){ lsStop(); return; }
  const w = lp.list[lp.i], tok = ++lp.tok, rate = +LS.rate;
  LS.at = w.n; saveLS(); lsShow();
  const parts = [utter(w.w, 'en', rate)];
  if (LS.mode !== 'e') parts.push(utter(jaSpeech(w.m), 'ja', rate));
  if (LS.mode === 'eje' && w.x) parts.push(utter(w.x, 'en', rate));
  let done = false, dog = 0;
  const next = () => { if (done || !lp || tok !== lp.tok || !lp.playing) return; done = true; clearInterval(dog); lp.i++; setTimeout(() => { if (lp && tok === lp.tok) lsSpeakWord(); }, Math.round(700 / Math.max(1, rate))); };
  parts.forEach((u, j) => { u.onend = u.onerror = j === parts.length - 1 ? next : null; speechSynthesis.speak(u); });
  // 終わりの合図が来ないまま止まった場合も、次の単語へ進める
  const t0 = Date.now();
  dog = setInterval(() => {
    if (done || !lp || tok !== lp.tok || !lp.playing){ clearInterval(dog); return; }
    if (Date.now() - t0 > 1500 && !speechSynthesis.speaking && !speechSynthesis.pending) next();
    else if (Date.now() - t0 > 20000){ speechSynthesis.cancel(); next(); }
  }, 500);
}
async function lsPlay(){
  if (LS.src === 'rec'){
    if (RA.busy) return;
    if (!RA.el){ if (await recLoad(false)) recPlay(); return; }
    return RA.el.paused ? recPlay() : RA.el.pause();
  }
  if (!canSay) return toast('この端末では、読み上げが使えません');
  if (lp && lp.playing){ lp.playing = false; lp.tok++; speechSynthesis.cancel(); return lsShow(); }
  if (!lp){ const list = lsList(); if (!list.length) return; lp = {list, i: Math.max(0, list.findIndex(w => w.n >= LS.at)), playing: false, tok: 0}; }
  lp.playing = true; speechSynthesis.cancel();
  try { if ('wakeLock' in navigator && !wakeLock) wakeLock = await navigator.wakeLock.request('screen'); } catch(e){}
  lsSpeakWord();
}
function lsStop(){
  if (RA.el) RA.el.pause();
  if (lp){ lp.playing = false; lp.tok++; if (canSay) speechSynthesis.cancel(); if (lp.i >= lp.list.length){ LS.at = LS.from; saveLS(); } }
  if (wakeLock){ wakeLock.release().catch(() => {}); wakeLock = null; }
  lp = null; lsShow();
}
/* 問題を始めるときは止める（どこまで聞いたかは残る） */
const lsPause = () => { if (lsOn()) lsStop(); };
function lsMove(d){
  if (LS.src === 'rec'){ if (RA.el) recGo(LS.recAt + d); else { LS.recAt = clamp(LS.recAt + d, 1, 2027); saveLS(); lsShow(); } return; }
  const list = lp ? lp.list : lsList(); if (!list.length) return;
  const i = clamp((lp ? lp.i : Math.max(0, list.findIndex(w => w.n >= LS.at))) + d, 0, list.length - 1);
  if (lp){ lp.i = i; lp.tok++; speechSynthesis.cancel(); if (lp.playing) return lsSpeakWord(); }
  LS.at = list[i].n; saveLS(); lsShow();
}
/* いま読んでいる単語。画面を作り直さずに、ここだけを書きかえる */
function lsNow(){
  const R = LS.src === 'rec', list = R ? null : lp ? lp.list : lsList(), w = R ? sysAt(LS.recAt) : lp ? list[Math.min(lp.i, list.length - 1)] : list.find(x => x.n >= LS.at) || list[0];
  if (!DATA.sys) return {h: '<p class="m">読みこんでいます…</p>', p: 0};
  if (!w) return {h: '<p class="m">番号の範囲を確かめてください（1〜2027）</p>', p: 0};
  return {h: `<p class="no">${w.n}番<small>${R ? '／2027' : `（${list.indexOf(w) + 1}／${list.length}語）`}</small></p><p class="w" lang="en">${esc(w.w)}</p>${w.p ? `<p class="p">${esc(w.p)}</p>` : ''}<p class="m">${fmtMean(w.m)}</p>`, p: R ? w.n / 2027 : (list.indexOf(w) + 1) / list.length};
}
const lsBtn = () => LS.src === 'rec' && !RA.el ? RA.step ? esc(RA.step) : `${ic('sound', 24)}音声を${ENC_TXT ? '読みこんで' : '保存して'}聞く` : lsOn() ? `${ic('pause', 24, 3)}一時停止` : `${ic('play', 24)}再生`;
const lsNote = () => RA.msg ? `<b style="color:var(--red)">${esc(RA.msg)}</b>` : LS.src !== 'rec' ? '端末の声で読みます。画面をつけたまま使ってください。' : RA.el ? ENC_TXT ? 'ほかのアプリに切りかえても続きます。この版（claude.ai）では、開くたびに読みこみます。' : '圏外でも、画面を消しても聞けます。' : ENC_TXT ? '約25MBを読みこみます。Wi-Fiのあるところで押してください。この版（claude.ai）は、圏外では使えません。' : 'はじめに1回だけ、約25MBを保存します（Wi-Fiのあるところで）。そのあとは、圏外でも、画面を消しても聞けます。';
function lsShow(){
  const now = $('#lsnow'), pill = $('#pillbox');
  if (now){
    const o = lsNow(), b = $('#lsplay'), j = $('#lsjump'); now.innerHTML = o.h; $('#lsbar').style.width = (o.p * 100).toFixed(1) + '%';
    b.innerHTML = lsBtn(); $('#lsctl').classList.toggle('one', LS.src === 'rec' && !RA.el); b.disabled = RA.busy && !!RA.step; $('#lsnote').innerHTML = lsNote(); if (j && document.activeElement !== j) j.value = LS.recAt;
  }
  if (pill) pill.innerHTML = pillIn();
}
const lsNoTxt = () => comma(LS.src === 'rec' ? LS.recAt : LS.at);
const pillIn = () => `<button class="pl" type="button" data-act="go" data-v="listen">${ic('sound', 24)}<span>シス単 音声<small>${lsNoTxt()}番${lsOn() ? 'を読んでいます' : 'から'}</small></span></button><button class="pp" type="button" data-act="lsquick" aria-label="${lsOn() ? '音声を止める' : '音声を聞く'}">${ic(lsOn() ? 'pause' : 'play', 24, lsOn() ? 3 : 2)}</button>`;
const pillHTML = () => `<div class="pill" id="pillbox">${pillIn()}</div>`;
ACT.lsquick = () => { if (LS.src === 'rec' ? RA.el : canSay) lsPlay(); else go('listen'); };
ACT.lsplay = () => lsPlay(); ACT.lsprev = () => lsMove(-1); ACT.lsnext = () => lsMove(1);
ACT.lsgo = async () => { const f = $('#lsjump'), n = clamp(parseInt(f.value, 10) || 1, 1, 2027); f.blur(); LS.recAt = n; saveLS(); lsShow(); if (RA.el){ recGo(n); recPlay(); } else if (!RA.busy && await recLoad(false)) recPlay(); };
ACT.lsset = b => { const k = b.dataset.k; if (k === 'src' && LS.src !== b.dataset.v) lsStop(); LS[k] = b.dataset.v; saveLS(); refocus(b, `[data-act=lsset][data-v="${b.dataset.v}"]`); };
const lsSeg = (k, list) => `<div class="segb">${list.map(([v, l, s]) => `<button type="button" data-act="lsset" data-k="${k}" data-v="${v}" aria-pressed="${LS[k] === v}">${l}${s ? `<small>${s}</small>` : ''}</button>`).join('')}</div>`;
PAGES.listen = {
  nb: () => 'sys',
  html(arg, at){
    const R = LS.src === 'rec', o = lsNow();
    return phead('シス単 音声', at)
      + `<div class="lsnow" id="lsnow">${o.h}</div><div class="lsbar"><i id="lsbar" style="width:${(o.p * 100).toFixed(1)}%"></i></div>`
      + `<div class="lsctl${R && !RA.el ? ' one' : ''}" id="lsctl"><button class="gh" type="button" data-act="lsprev" aria-label="前の単語">${ic('prev', 24)}</button><button class="btn" type="button" data-act="lsplay" id="lsplay">${lsBtn()}</button><button class="gh" type="button" data-act="lsnext" aria-label="次の単語">${ic('next', 24)}</button></div><p class="lead" id="lsnote" style="margin-top:12px;font-size:14px">${lsNote()}</p>`
      + (R ? `<div class="opt"><h2>番号から聞く</h2><div class="num"><input id="lsjump" type="number" inputmode="numeric" min="1" max="2027" value="${LS.recAt}" aria-label="聞きはじめる番号"><span>番</span><button class="gh" type="button" data-act="lsgo" style="min-height:48px">ここから聞く</button></div></div>`
        : `<div class="opt"><h2>聞く範囲</h2><div class="num"><input id="lsfrom" type="number" inputmode="numeric" min="1" max="2027" value="${LS.from}" aria-label="はじめの番号"><span>〜</span><input id="lsto" type="number" inputmode="numeric" min="1" max="2027" value="${LS.to}" aria-label="おわりの番号"><span>番</span></div></div><div class="opt"><h2>読む内容</h2>${lsSeg('mode', [['ej', '英語→意味'], ['e', '英語だけ'], ['eje', '英語→意味→例文']])}</div>`)
      + `<div class="opt"><h2>速さ</h2><div class="rate"><input id="lsrate" type="range" min="0.5" max="3" step="0.25" value="${LS.rate}" aria-label="速さ"><output id="lsratev">${LS.rate.toFixed(2)}倍</output></div></div>`
      + `<div class="opt" style="border:0"><h2>声</h2>${lsSeg('src', [['rec', '録音', '英語→意味・画面を消しても続く'], ['tts', '端末の声', '例文も読める・範囲を決められる']])}</div>`;
  },
  after(el){
    const r = $('#lsrate', el), a = $('#lsfrom', el), b = $('#lsto', el), j = $('#lsjump', el);
    r.addEventListener('input', () => { LS.rate = lsRateFix(r.value); $('#lsratev', el).textContent = LS.rate.toFixed(2) + '倍'; saveLS(); if (RA.el) RA.el.playbackRate = RA.el.defaultPlaybackRate = LS.rate; });
    // 端末の声で再生中に速さを変えたら、今の単語を新しい速さで読み直す
    r.addEventListener('change', () => { if (lp && lp.playing){ lp.tok++; speechSynthesis.cancel(); setTimeout(lsSpeakWord, 150); } });
    if (a) for (const f of [a, b]) f.addEventListener('change', () => { LS.from = clamp(parseInt(a.value, 10) || 1, 1, 2027); LS.to = clamp(parseInt(b.value, 10) || LS.from, LS.from, 2027); LS.at = LS.from; saveLS(); lsStop(); render(); });
    if (j) j.addEventListener('keydown', e => { if (e.key === 'Enter'){ e.preventDefault(); ACT.lsgo(); } });
    if (LS.src === 'rec' && !RA.el && DATA.sys) recLoad(true);
  }
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && lp && lp.playing && 'wakeLock' in navigator) navigator.wakeLock.request('screen').then(w => { wakeLock = w; }).catch(() => {}); });

/* ========== 記録 ========== */
const CAL = {y:0, m:0, sel:0};
const accTxt = (ok, n) => n ? Math.round(ok / n * 100) + '%' : 'ー';
function calHTML(){
  const t = today(), o = dayObj(t); if (!CAL.y){ CAL.y = o.y; CAL.m = o.m; }
  const {y, m} = CAL, a = dayNo(y, m, 1), n = (m === 12 ? dayNo(y + 1, 1, 1) : dayNo(y, m + 1, 1)) - a, first = Math.min(t, ...Object.keys(DAYS).map(Number));
  let mo = {d:0, n:0, s:0, h:0}, c = '<span></span>'.repeat(dayObj(a).w);
  for (let i = 0; i < n; i++){
    const d = a + i, x = DAYS[d]; if (x && x.n){ mo.d++; mo.n += x.n; mo.s += x.s; if (x.h) mo.h++; }
    c += `<button type="button" class="${d === t ? 'now' : ''}${d === (CAL.sel || t) ? ' sel' : ''}" data-act="cday" data-v="${d}" ${d > t ? 'disabled' : ''} aria-label="${m}月${i + 1}日${x && x.n ? `、${x.h ? 'はなまる、' : ''}${x.n}問` : ''}"><span>${i + 1}</span><span class="mk">${x && x.h ? hanamaru(28, 5.4) : x && x.n ? maru(18, 9, RED) : ''}</span></button>`;
  }
  return `<div class="calh"><button class="icb" type="button" data-act="cmon" data-v="-1" ${a <= first ? 'disabled style="opacity:.25"' : ''} aria-label="前の月">${ic('back', 24)}</button><h2>${y}年${m}月</h2><button class="icb" type="button" data-act="cmon" data-v="1" ${a + n > t ? 'disabled style="opacity:.25"' : ''} aria-label="次の月">${ic('chev', 24)}</button></div>`
    + `<div class="cal">${[...WD].map(w => `<span class="wd">${w}</span>`).join('')}${c}</div>`
    + `<div class="totals"><div>解いた日<b>${mo.d}<small>日</small></b></div><div>解いた数<b>${comma(mo.n)}<small>問</small></b></div><div>はなまる<b>${mo.h}<small>日</small></b></div></div>`;
}
function dayHTML(){
  const d = CAL.sel || today(), o = dayObj(d), x = DAYS[d], h = `<b>${o.m}月${o.d}日（${WD[o.w]}）</b>`;
  if (!x || !x.n) return `<div class="dayl">${h}　${d === today() ? 'まだ解いていません。' : '解いていません。'}</div>`;
  return `<div class="dayl">${h}　${x.n}問${x.s >= 60 ? `・${Math.round(x.s / 60)}分` : ''}・正解 ${accTxt(x.ok, x.n)}<br>${NBS.filter(nb => x.b[nb.id]).map(nb => `${esc(nbName(nb))} ${x.b[nb.id][0]}${nb.u}`).join('、')}</div>`;
}
ACT.cday = b => { CAL.sel = +b.dataset.v; refocus(b, `[data-act=cday][data-v="${b.dataset.v}"]`); };
ACT.cmon = b => { let m = CAL.m + +b.dataset.v, y = CAL.y; if (m < 1){ m = 12; y--; } if (m > 12){ m = 1; y++; } CAL.y = y; CAL.m = m; refocus(b, `[data-act=cmon][data-v="${b.dataset.v}"]`); };
const legend = () => `<div class="lgd" aria-hidden="true">${[3, 2, 1, 0].map(i => `<span><i class="l${i}"></i>${LV[i]}</span>`).join('')}</div>`;
function progHTML(){
  return `<div class="sec"><h2>ノートごとの覚えぐあい</h2></div>${legend()}` + NBS.map(nb => {
    const c = levels(nb), T = nbTotal(nb); let ok = 0, n = 0; for (const id of recIds(nb)){ const r = rec(nb, id); ok += r.ok; n += r.ok + r.ng; }
    return `<button class="prow" type="button" data-nb="${nb.id}" data-act="tonote" data-v="${nb.id}">${chip(nb)}<b>${esc(nbName(nb))}<small>覚えた ${comma(c[2] + c[3])}／${comma(T)}${nb.u}</small></b><span class="r">${n ? `正答率 <b>${accTxt(ok, n)}</b>` : ''}</span><span class="seg4 mono" aria-hidden="true">${[3, 2, 1, 0].filter(i => c[i]).map(i => `<i class="l${i}" style="flex:${c[i]} 0 0"></i>`).join('')}</span></button>`;
  }).join('');
}
ACT.tonote = b => { NAV.tab = 'notes'; NAV.st.notes.length = 1; if (lay() === 'land'){ NBSEL.id = b.dataset.v; store.set('dojo-nb', b.dataset.v); render(true); } else go('note:' + b.dataset.v); };
function nextHTML(){
  const t = today(), n = Array(7).fill(0); for (const nb of NBS) for (const id of recIds(nb)){ const k = Math.max(0, rec(nb, id).due - t); if (k < 7) n[k]++; }
  const mx = Math.max(...n, 1);
  return `<div class="sec"><h2>これから7日の復習</h2><span>いまの記録から</span></div><div class="cols">${n.map((v, i) => `<div class="${i ? '' : 'now'}"><b>${v}</b><i style="height:${v ? Math.max(3, Math.round(v / mx * 72)) : 0}px"></i><em>${i ? WD[dayObj(t + i).w] : '今日'}</em></div>`).join('')}</div>`;
}
/* 正答率の低い分野（5問以上答えたもの） */
function weakUnits(){
  const a = [];
  for (const nb of NBS) if (DATA[nb.id]) for (const u of DATA[nb.id].units){
    let ok = 0, n = 0, k = 0, w = 0; for (const it of u.items){ const r = rec(nb, it.id); if (r){ ok += r.ok; n += r.ok + r.ng; k++; if (r.ng) w++; } }
    if (k >= 5 && w >= 2 && ok / n < .85) a.push({nb, u, p: ok / n, w});
  }
  return a.sort((x, y) => x.p - y.p).slice(0, 5);
}
function weakHTML(){
  const a = weakUnits(); if (!a.length) return '';
  return `<div class="sec"><h2>苦手なところ</h2><span>押すと始まります</span></div>${a.map(x => `<button class="lrow" type="button" data-nb="${x.nb.id}" data-act="weakgo" data-v="${esc(x.u.id)}"><span>${esc(x.nb.id === 'sys' ? x.u.name + '番' : x.u.name)}<small>${esc(nbName(x.nb))}・まちがえた${x.w}${x.nb.u}</small></span><span class="pc">${Math.round(x.p * 100)}%</span>${ic('play', 16)}</button>`).join('')}`;
}
ACT.weakgo = b => { const nb = NB[b.dataset.nb], u = DATA[nb.id].unit.get(b.dataset.v), p = u.items.filter(it => { const r = rec(nb, it.id); return r && r.ng; }); begin(nb, p, {label: u.name}); };
const recSub = () => PROTO && PMODE === 's' ? '見本の記録です' : '';
PAGES.rec = {
  html: (arg, at) => phead('記録', {root: 1}, `<button class="gh" type="button" data-act="go" data-v="settings">${ic('gear', 20)}設定</button>`, recSub()) + calHTML() + dayHTML() + (at.lay === 'land' ? nextHTML() : progHTML() + nextHTML() + weakHTML())
};
PAGES.rec2 = { html: () => progHTML().replace('class="sec"', 'class="sec" style="margin-top:0"') + weakHTML() };

/* ========== 設定 ========== */
const VER = '2026-12-29';
const syncTxt = () => ({local: '記録は、この端末の中だけにあります。', wait: '記録の保存場所につないでいます…', sync: '記録は、Claudeのほうにも保存しています。同じアカウントなら、ほかの端末でも同じ記録になります。', err: '記録をClaudeのほうに保存できていません。この端末の中には残っています。'}[SYNC.state]);
function syncLabel(){ const e = $('#synct'); if (e) e.textContent = syncTxt(); }
PAGES.settings = {
  html(arg, at){
    const sum = NBS.reduce((s, nb) => s + (AMT.neu[nb.id] || 0), 0), vs = ['sys', 'en'].map(i => setOf(NB[i])), left = examLeft();
    return phead('設定', at)
      + `<button class="lrow" type="button" data-act="go" data-v="amount"><span>1日の量<small>新しく ${sum}問・復習の上限 ${AMT.cap ? AMT.cap + '問' : 'なし'}</small></span>${ic('chev', 22)}</button>`
      + `<div class="opt"><h2><label for="examd">共通テストの日</label>${left != null ? `<small>あと${left}日</small>` : ''}</h2><input class="fld" id="examd" type="date" value="${esc(AMT.exam || '')}" style="width:100%"></div>`
      + `<button class="sw" type="button" role="switch" aria-checked="${vs.every(s => s.say)}" data-act="sayall" style="border-bottom:1px solid var(--line);min-height:60px"><span>単語カードで、英語を読み上げる</span><i></i></button>`
      + `<button class="lrow" type="button" data-act="go" data-v="move"><span>記録を移す<small>スマホの記録を、iPadやパソコンに合わせる</small></span>${ic('chev', 22)}</button>`
      + `<button class="lrow" type="button" data-act="askkey"><span>この端末のパスワードを忘れさせる<small>次に開くとき、パスワードを入れます</small></span>${ic('chev', 22)}</button>`
      + (ENC_TXT ? '' : `<button class="lrow" type="button" data-act="askaudio"><span>保存した音声を消す<small>約25MB。もう一度保存できます</small></span>${ic('chev', 22)}</button>`)
      + (PROTO ? `<button class="lrow" type="button" data-act="protopick"><span>試作の見本を選び直す<small>いまは「${PMODE === 's' ? '2週間使ったあとの見本' : 'はじめての日'}」</small></span>${ic('chev', 22)}</button>` : '')
      + `<p class="src" id="synct" style="font-size:14px">${syncTxt()}</p><p class="src" style="margin-top:4px">共テ暗記道場　${VER}版${PROTO ? '（試作）' : ''}　問題 ${comma(NBS.reduce((s, nb) => s + nbTotal(nb), 0))}問</p>`;
  },
  after(el){ const f = $('#examd', el); f.addEventListener('change', () => { if (/^\d{4}-\d\d-\d\d$/.test(f.value) || !f.value){ AMT.exam = f.value; saveAmt(); render(); } }); }
};
ACT.sayall = b => { const on = !['sys', 'en'].map(i => setOf(NB[i])).every(s => s.say); for (const i of ['sys', 'en']){ setOf(NB[i]).say = on; saveSet(NB[i]); } refocus(b, '[data-act=sayall]'); };
ACT.askkey = () => dialog('<h2>パスワードを忘れさせますか？</h2><p>この端末では、次に開くときにパスワードを入れます。記録は消えません。</p><div class="stack"><button class="btn" type="button" data-d="ok">忘れさせる</button><button class="gh" type="button" data-d="no">やめる</button></div>', {ok(){ for (const s of ['localStorage', 'sessionStorage']) kst(s, 'removeItem', KEY_STORE); location.reload(); }});
ACT.askaudio = () => dialog('<h2>保存した音声を消しますか？</h2><p>シス単の音声（約25MB）を、この端末から消します。また聞くときは、もう一度保存してください。</p><div class="stack"><button class="btn" type="button" data-d="ok">消す</button><button class="gh" type="button" data-d="no">やめる</button></div>', {async ok(){ lsStop(); if (RA.el){ URL.revokeObjectURL(RA.el.src); RA.el = null; } try { await caches.delete(AUDIO_CACHE); } catch(e){} toast('音声を消しました'); render(); }});

/* ========== 記録を移す ========== */
const MV = {code:'', msg:'', ng:false};
PAGES.move = {
  html: (arg, at) => phead('記録を移す', at)
    + '<p class="lead">2つの端末の記録を合わせます。同じ問題の記録が両方にあるときは、新しいほうを残します。何回やっても、記録がへることはありません。</p>'
    + `<div class="opt"><h2>1　この端末の記録を出す</h2>${MV.code ? `<textarea class="area" id="mvout" readonly aria-label="記録のコード">${MV.code}</textarea><div class="bar2"><button class="btn" type="button" data-act="mvcopy">${ic('copy', 22)}コードをコピーする</button>${ENC_TXT ? '' : '<button class="gh" type="button" data-act="mvsave" style="flex:1">ファイルに保存する</button>'}</div><p class="lead" style="margin-top:10px;font-size:14px">${comma(MV.code.length)}文字あります。メールやメモに貼って、もう1台の端末に送ってください。</p>` : '<button class="btn w" type="button" data-act="mvmake">記録のコードを作る</button>'}</div>`
    + `<div class="opt" style="border:0"><h2>2　もう1台の記録を入れる</h2><textarea class="area" id="mvin" placeholder="ここに、もう1台で作ったコードを貼る" aria-label="もう1台のコード" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea><div class="bar2"><button class="btn" type="button" data-act="mvload">この端末に合わせる</button><label class="gh" style="flex:1;cursor:pointer">ファイルをえらぶ<input class="vh" id="mvfile" type="file" accept=".txt,text/plain"></label></div>${MV.msg ? `<p class="${MV.ng ? 'warn' : 'ok-l'}" role="status" style="margin-top:12px">${esc(MV.msg)}</p>` : ''}</div>`,
  after(el){ const f = $('#mvfile', el); f.addEventListener('change', async () => { if (f.files[0]) mvLoad(await f.files[0].text()); }); }
};
ACT.mvmake = async () => { MV.code = await exportCode(); MV.msg = ''; render(); };
ACT.mvcopy = async () => {
  let ok = false; try { await navigator.clipboard.writeText(MV.code); ok = true; } catch(e){}
  if (!ok){ const a = $('#mvout'); a.focus(); a.select(); try { ok = document.execCommand('copy'); } catch(e){} }
  toast(ok ? 'コピーしました' : '文字をえらんだので、長押しして「コピー」を押してください');
};
ACT.mvsave = () => { const a = document.createElement('a'), o = dayObj(today()); a.href = URL.createObjectURL(new Blob([MV.code], {type: 'text/plain'})); a.download = `共テ暗記道場の記録_${o.y}-${String(o.m).padStart(2, '0')}-${String(o.d).padStart(2, '0')}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
ACT.mvload = () => { const v = $('#mvin').value; if (!v.trim()){ $('#mvin').focus(); return; } mvLoad(v); };
async function mvLoad(txt){
  try {
    const r = await importCode(txt); MV.ng = false;
    MV.msg = r.n || r.d ? `${comma(r.n)}問の記録を取りこみました。` : 'この端末の記録のほうが新しいので、変わったところはありません。';
    if (r.n && READY) buildToday(true);
  } catch(e){ MV.ng = true; MV.msg = e.message === 'old' ? 'この端末では、このコードを読めません。端末を新しくするか、ファイルで移してください。' : 'コードを読めませんでした。はじめの「KD1.」から最後まで、全部を貼ってください。'; }
  render();
}
