/* ========== 解く画面（共通） ========== */
/* SES＝いま解いている1回分。src：rev＝今日の復習、new＝新しく覚える、note＝ノートから、list＝一覧から、fix＝まちがえた問題だけ */
let SES = null;
const nextTxt = due => { const d = due - today(); return d <= 0 ? '今日の復習' : d === 1 ? 'あした、もう一度' : `次は${d}日後`; };
/* 答える前に「次はいつか」を出すための計算（記録はしない） */
function guessNext(nb, id, ok){ const r = rec(nb, id), t = today(); if (!ok) return 'あした、もう一度'; if (r && r.due > t) return nextTxt(r.due); return `次は${GAP[Math.min((r ? r.st : 0) + 1, GAP.length - 1)]}日後`; }
function startSes(nb, list, o){
  if (!list || !list.length) return;
  lsPause(); if (document.activeElement) document.activeElement.blur();
  const pl = $('#play');
  SES = {nb, kind: kindOf(nb), list, src: o.src, label: o.label || '', again: o.again || null, limit: o.limit || 0, up: o.up || null, i: 0, log: [], qt: performance.now(), end: false};
  pl.hidden = false; pl.dataset.nb = nb.id; pl.className = 'grid' + (nb.kind === 'voc' ? ' ybg' : ''); $('#app').inert = true;
  ({quiz: quizInit, card: cardInit, type: typeInit})[SES.kind]();
}
/* 答えを1つ記録する。log は結果の画面に使う */
function answered(it, ok, how){
  const r = record(SES.nb, it.id, ok); saveRec(SES.nb); logDay(SES.nb, ok);
  SES.log.push({id: it.id, ok, how}); if (!ok) buzz();
  return r;
}
/* 1問にかかった時間（問題が出てから次へ進むまで） */
function lap(){ const s = clamp((performance.now() - SES.qt) / 1000, .4, 90); SES.qt = performance.now(); logSec(s); pace(SES.kind, s); }
function closePlay(){
  if (SES && SES.timer) clearTimeout(SES.timer);
  if (canSay) speechSynthesis.cancel();
  SES = null; fitKb(); $('#play').hidden = true; $('#play').innerHTML = ''; $('#app').inert = false; SYNC.later(500);
  if (TODAY && TODAY.d !== today()) TODAY = null;
  render(true);
}
/* × で中断：答えたところまでは、もう記録されている */
ACT.quit = () => {
  const n = SES.log.length, f = SES.end;
  if (!f && n && SES.src === 'rev' && READY && TODAY && !revLeft() && !dayOf().h) return finishSes();
  closePlay(); if (n && !f) toast(`${n}${n && NB ? '問' : ''}まで記録しました`);
};
function playRender(relay){
  if (!SES) return;
  if (SES.end) return resultRender();
  if (SES.kind === 'quiz') quizRender(); else if (SES.kind === 'card'){ cardFrame(); fillCard(); } else typeRender(relay);
}
function pbar(i, n, frac){
  const seg = n <= 20 && frac == null ? `<span class="segs">${Array.from({length: n}, (_, k) => `<i${k < i ? ' class="on"' : ''}></i>`).join('')}</span>` : `<span class="one"><i style="width:${(frac ?? i / n) * 100}%"></i></span>`;
  return `<header class="pbar"><button class="icb" type="button" data-act="quit" aria-label="中断してもどる">${ic('x', 26)}</button>${seg}<span class="cnt" aria-label="${n}問中${i}問目">${i}<small>／${n}</small></span></header>`;
}
const leaf = (inner, side = '', foot = '') => `<section class="leaf ${side}"><div class="lscroll">${inner}</div>${foot ? `<div class="lfoot">${foot}</div>` : ''}</section>`;

/* ========== 共テ対策：① 問題 → ② 答えと解説 → ③ この知識で解ける過去問 ========== */
const qPick = (nb, q) => !!q.ch && q.ty !== 'order' && !(RECALL(nb) && setOf(nb).kind === 'qa' && q.ty === 'choice4');
const qRight = q => q.c || q.a;
const hasK = (nb, q) => setOf(nb).card !== false && !!q.kk;
function quizInit(){ Object.assign(SES, {step: 1, pick: null, ok: null, order: null, due: 0}); quizRender(); }
const steps = (on, n) => `<div class="steps" aria-hidden="true">${['問題', '答えと解説', '過去問'].slice(0, n).map((t, k) => `<span class="${k + 1 === on ? 'on' : ''}">${'①②③'[k]} ${t}</span>`).join('')}</div>`;
const qMeta = (nb, q) => `<p class="meta">${esc(unitName(nb, q.u))}　${esc(freqTxt(nb, q))}</p>`;
/* 並べ替えの問題は、ア・イ・ウ…を1行ずつにする */
const qText = q => q.ty === 'order' ? q.q.replace(/[　 ]+(?=[ア-カ][ 　．.])/g, '\n') : q.q;
const qSize = (q, a = 46, b = 92) => q.length > b ? ' xl' : q.length > a ? ' l' : '';
function qChoices(q){ return SES.order ??= q.ty === 'choice4' ? shuffle(q.ch) : q.ch; }
const choHTML = q => `<div class="chos">${qChoices(q).map((c, j) => `<button class="cho" type="button" data-act="pick" data-v="${j}"><i>${j + 1}</i><span>${esc(c)}</span></button>`).join('')}</div>`;
const skipBtn = '<div class="skip"><button class="qt" type="button" data-act="skip">わからない</button></div>';
const twoBtn = q => `<div class="two">${q.ch.map((c, j) => `<button class="ans" type="button" data-act="pick" data-v="${j}">${esc(c)}</button>`).join('')}</div>${skipBtn}`;
const selfBtn = '<p class="note">答えられましたか？</p><div class="two"><button class="ans" type="button" data-act="self" data-v="1">できた</button><button class="ans" type="button" data-act="self" data-v="0">できなかった</button></div>';
/* ② 答えと解説。half：見開きで③がないとき、左＝答え、右＝解説に分ける */
function q2HTML(nb, q, half){
  const S = SES, self = S.ok == null, mine = S.pick == null ? (qPick(nb, q) && !self ? 'わからない' : '') : S.pick;
  const row = (c, l, v, m) => `<div class="${c}"><span>${l}</span><b>${esc(v)}</b>${m}</div>`;
  const why = `<div class="dbox big"${half === 'r' ? ' style="margin-top:0"' : ''}><h2>解説</h2>${esc(q.e)}</div>${tbBox(nb, q)}`, src = `<p class="src">${esc(srcHead(q))}　${TYPE[q.ty]}　むずかしさ ${'●'.repeat(q.d)}${'○'.repeat(3 - q.d)}</p>`;
  if (half === 'r') return why + src;
  return (self ? '' : `<div class="verd ${S.ok ? 'ok' : 'ng'}">${S.ok ? maru(34) : batsu(34)}<h1>${S.ok ? '正解' : '不正解'}</h1><span class="next">${nextTxt(S.due)}</span></div>`)
    + `<div class="atab${self || S.ok || !mine ? ' one' : ''}"${self ? ' style="margin-top:0"' : ''}>${row('a', '答え', q.a, self ? '' : maru(22, 10))}${!self && !S.ok && mine ? row('y', 'あなたの答え', mine, batsu(22)) : ''}</div>`
    + `<p class="qagain">${esc(qText(q))}</p>${half ? '' : why}`
    + (q.ty === 'choice4' && q.ch ? `<div class="cl"><h2>ほかの選択肢</h2>${qChoices(q).map((c, j) => `<p class="${c === qRight(q) ? 'r' : c === S.pick ? 'w' : ''}"><i>${j + 1}</i><span>${esc(c)}</span>${c === qRight(q) ? maru(18, 11) : c === S.pick ? batsu(18, 12) : ''}</p>`).join('')}</div>` : '')
    + (half ? fold2(nb, q) : src);
}
const fold2 = (nb, q) => setOf(nb).img !== false && q.img ? `<div style="margin-top:14px">${foldImg(q)}</div>` : '';
const q3HTML = (nb, q, open) => `<div class="kk"><p class="meta">${esc(srcHead(q))}</p><h1>${esc(q.kk.title)}</h1>${kkBody(q.kk)}</div>${q.img && setOf(nb).img !== false ? `<div style="margin-top:16px">${foldImg(q)}</div>` : ''}`;
function quizRender(){
  const S = SES, {nb, list, i, step} = S, q = list[i], L = lay(), K = hasK(nb, q), n = K ? 3 : 2, pk = qPick(nb, q), self = step > 1 && S.ok == null, last = i + 1 >= list.length;
  const fold = setOf(nb).img !== false ? foldImg(q) : '', next = `<button class="btn" type="button" data-act="qnext">${last ? '結果を見る' : '次の問題へ'}</button>`;
  const q1 = `${qMeta(nb, q)}<h1 class="q1${qSize(q.q)}">${esc(qText(q))}</h1>`;
  let h = '', foot = '';
  if (step === 1){
    const ask = '<p class="lead">答えを頭の中で言ってから、答えを見ます。</p>', see = '<button class="btn" type="button" data-act="see">答えを見る</button>';
    if (L === 'land') h = leaf(`<span class="stp">① 問題</span>${q1}${fold}`, 'l') + leaf(`<div style="margin:auto 0">${pk ? q.ch.length === 2 ? twoBtn(q) : choHTML(q) + skipBtn : ask + '<div style="height:18px"></div>' + see}</div>`, 'r');
    else {
      h = leaf(steps(1, n) + q1 + (fold ? `<div style="margin-bottom:${pk && q.ch.length > 2 ? 14 : 4}px">${fold}</div>` : '') + (pk && q.ch.length > 2 ? choHTML(q) + skipBtn : ''));
      foot = !pk ? `<p class="note">答えを頭の中で言ってから</p>${see}` : q.ch.length === 2 ? twoBtn(q) : '';
    }
  } else if (L === 'land'){
    const ft = self ? selfBtn : next;
    h = leaf(`<span class="stp">② 答えと解説</span>${q2HTML(nb, q, K ? '' : 'l')}`, 'l') + (K ? leaf(`<span class="stp">③ この知識で解ける過去問</span>${q3HTML(nb, q)}`, 'r', ft) : leaf(q2HTML(nb, q, 'r'), 'r', ft));
  } else if (L === 'port'){
    h = leaf(`<span class="stp">② 答えと解説</span>${q2HTML(nb, q)}${K ? `<div style="border-top:4px double var(--margin);margin:22px 0 18px"></div><span class="stp">③ この知識で解ける過去問</span>${q3HTML(nb, q)}` : ''}`); foot = self ? selfBtn : next;
  } else if (step === 2){
    h = leaf(steps(2, n) + q2HTML(nb, q));
    foot = self ? selfBtn : K ? `<div style="display:grid;grid-template-columns:112px minmax(0,1fr);gap:14px"><button class="gh" type="button" data-act="qnext" style="min-height:58px;padding:4px;white-space:normal">${last ? '結果を見る' : '次の問題'}</button><button class="btn" type="button" data-act="q3" style="font-size:16px">この知識で解ける<br>過去問を見る</button></div>` : next;
  } else {
    h = leaf(steps(3, n) + (S.self ? `<div class="verd ${S.ok ? 'ok' : 'ng'}" style="margin-bottom:8px">${S.ok ? maru(24, 10) : batsu(24)}<h1 style="font-size:18px">${S.ok ? 'できた' : 'できなかった'}</h1><span class="next">${nextTxt(S.due)}</span></div>` : '') + q3HTML(nb, q));
    foot = `<div style="display:grid;grid-template-columns:112px minmax(0,1fr);gap:14px"><button class="gh" type="button" data-act="q2" style="min-height:58px;padding:4px">${ic('back', 18)}解説</button>${next}</div>`;
  }
  $('#play').innerHTML = pbar(i + 1, list.length) + `<div class="leaves">${h}</div>` + (foot ? `<footer class="pfoot">${foot}</footer>` : '');
  if (step > 1) S.at2 = performance.now();
}
function qAnswer(ok, pick){
  const S = SES, q = S.list[S.i], was = S.step; if (S.ok != null) return;
  S.ok = ok; S.pick = pick; S.due = answered(q, ok, pick == null && qPick(S.nb, q) ? 'わからない' : '').due;
  if (was === 1){ S.step = 2; return quizRender(); }
  // 自分で判定する問題：スマホは③へ、見開きや縦のiPadは③がもう見えているので次の問題へ
  S.self = true;
  if (lay() === 'phone' && hasK(S.nb, q)){ S.step = 3; return quizRender(); }
  toast(ok ? `できた・${nextTxt(S.due)}` : nextTxt(S.due)); qNext();
}
function qNext(){
  const S = SES; lap(); S.i++;
  if (S.i >= S.list.length) return finishSes();
  Object.assign(S, {step: 1, pick: null, ok: null, order: null, self: false}); quizRender();
}
ACT.pick = b => { const q = SES.list[SES.i], c = qChoices(q)[+b.dataset.v]; qAnswer(c === qRight(q), c); };
ACT.skip = () => qAnswer(false, null);
ACT.see = () => { SES.step = 2; quizRender(); };
ACT.self = b => qAnswer(b.dataset.v === '1', null);
ACT.q3 = () => { SES.step = 3; quizRender(); };
ACT.q2 = () => { SES.step = 2; quizRender(); };
ACT.qnext = () => qNext();
function quizKey(e, go1){
  const S = SES, q = S.list[S.i];
  if (S.step === 1){
    if (qPick(S.nb, q)){ const n = +e.key; if (n >= 1 && n <= q.ch.length){ e.preventDefault(); const c = qChoices(q)[n - 1]; qAnswer(c === qRight(q), c); } else if (e.key === '0' || e.key === '?'){ qAnswer(false, null); } }
    else if (go1){ e.preventDefault(); ACT.see(); }
    return;
  }
  if (S.ok == null){ if (e.key === '1' || e.key === 'ArrowLeft'){ e.preventDefault(); qAnswer(true, null); } else if (e.key === '2' || e.key === 'ArrowRight'){ e.preventDefault(); qAnswer(false, null); } return; }
  if (go1 && performance.now() - S.at2 > 200){ e.preventDefault(); if (S.step === 2 && lay() === 'phone' && hasK(S.nb, q)) ACT.q3(); else qNext(); }
  else if (S.step === 3 && e.key === 'ArrowLeft') ACT.q2();
}

/* ========== カード（押すとめくれる・左へはらう＝覚えた・右へはらう＝まだ） ========== */
function cardInit(){
  Object.assign(SES, {queue: [...SES.list], known: 0, first: new Map(), later: [], cur: null, flipped: false, hist: [], peek: -1, pflip: true, busy: false, said: ''});
  cardFrame(); nextCard();
}
const peeking = () => SES && SES.peek >= 0;
function cardFrame(){
  $('#play').innerHTML = `<div id="chead"></div><main class="deck"><div class="under" aria-hidden="true"></div><article class="fcard" id="fcard"><div class="in"></div><div class="stamp2" id="fst" aria-hidden="true"></div></article></main>
    <div class="vh"><button type="button" data-act="cflip">カードをめくる</button><button type="button" data-act="cok">覚えた</button><button type="button" data-act="cng">まだ</button></div><footer class="cfoot" id="cfoot"></footer>`;
  bindSwipe($('#fcard'));
}
function nextCard(){
  const S = SES; if (!S.queue.length) return finishSes();
  S.cur = S.queue.shift(); S.flipped = false; S.peek = -1; fillCard(true);
}
function fillCard(enter){
  const S = SES, pk = peeking(), h = pk ? S.hist[S.peek] : null, it = pk ? h.it : S.cur, fl = pk ? S.pflip : S.flipped, c = $('#fcard'), n = S.list.length;
  if (!it) return;
  c.classList.toggle('front', !fl); c.classList.toggle('peek', pk);
  const box = $('.in', c); box.innerHTML = S.nb.kind === 'voc' ? wordCard(S.nb, it, fl) : bookCard(S.nb, it, fl); box.scrollTop = 0;
  const at = Math.min(n, S.first.size + (S.cur && !S.first.has(S.cur.id) ? 1 : 0));
  $('#chead').innerHTML = pbar(at, n, S.known / n);
  $('#cfoot').innerHTML = pk
    ? `<button class="gh" type="button" data-act="cprev" ${S.peek > 0 ? '' : 'disabled'}>${ic('back', 20)}前へ</button><span>${h.ok ? '「覚えた」' : '「まだ」'}にした</span><button class="gh" type="button" data-act="cfwd">今のカードへ</button>`
    : `<button class="gh" type="button" data-act="cprev" ${S.hist.length ? '' : 'disabled'}>${ic('back', 20)}前へ</button>${finePointer && lay() !== 'phone' ? '<span class="kb">Space めくる　← 覚えた　→ まだ</span>' : ''}<span>覚えた <b>${S.known}</b>　まだ <b>${S.later.length}</b></span>`;
  if (enter){ c.classList.remove('enter'); void c.offsetWidth; c.classList.add('enter'); }
  // 英語がはじめて見えたときに、発音を読み上げる
  if (S.nb.kind === 'voc' && !pk){ const V = setOf(S.nb), k = it.id + (fl ? 'b' : 'f'); if (V.say && S.said !== k && (V.dir === 'rev' ? fl : !fl)){ S.said = k; say(it.w); } }
}
const cardHint = (a, b) => `<p class="hint">${a}</p>`;
function wordCard(nb, w, fl){
  const rev = setOf(nb).dir === 'rev', r = rec(nb, w.id);
  const tags = `<div class="tags">${w.n && nb.id === 'sys' ? `<span class="n">シス単 ${w.n}番</span>` : ''}${w.c ? `<span${nb.id === 'en' ? ' class="n"' : ''}>${cntTxt(w.c)}</span>` : ''}${r && r.last === 0 && !peeking() ? '<span>前回 まだ</span>' : ''}</div>`;
  const word = `<div class="wline"><h1 class="wd${w.w.length > 12 ? ' l' : ''}" lang="en" style="margin:0">${esc(w.w)}</h1>${sayBtn(w.w, '発音を聞く')}</div>`;
  if (!fl) return tags + (rev ? `<p class="mean">${fmtMean(w.m)}</p><p class="hint">英語で言えたら、押してめくる</p>` : `${word}<p class="hint">意味を言えたら、押してめくる</p>`);
  return `${tags}${word}${w.p ? `<p class="pron">${esc(w.p)}</p>` : ''}<p class="mean">${fmtMean(w.m)}</p>`
    + egHTML(w)
    + (w.e ? `<div class="dbox" style="font-size:15.5px">${esc(w.e)}</div>` : '') + (w.e2 ? `<div class="dbox" style="font-size:15px"><h2>さらに詳しく</h2>${esc(w.e2)}</div>` : '')
    + (nb.id === 'en' && w.n ? `<p class="src">シス単 ${w.n}番　${esc(w.src || '')}</p>` : w.src ? `<p class="src">${esc(w.src)}</p>` : '') + swipeHint();
}
const swipeHint = () => peeking() ? '' : '<p class="hint">左へはらう＝覚えた　　右へはらう＝まだ</p>';
function bookCard(nb, it, fl){
  const tags = `<div class="tags"><span class="n">${esc(unitName(nb, it.s))}</span><span>p.${it.p}</span></div>`, [a, b] = it.q.split('＿＿'), L = ansList(it);
  if (!fl) return `${tags}<p class="fq${it.q.length > 60 ? ' l' : ''}">${esc(a)}<span class="fbl">？</span>${esc(b || '')}</p><p class="hint">答えを言えたら、押してめくる</p>`;
  return `${tags}<p class="big-a${L[0].length > 11 ? ' l' : ''}" style="margin-top:12px">${esc(L[0])}${L.length > 1 ? `<small>${esc(L.slice(1).join('・'))}</small>` : ''}</p><p class="yomi">${esc(uniq(it.k.map(toHira)).join('／'))}</p><p class="qagain">${filled(it).replace(/<b>/, '<b style="color:var(--red)">')}</p>${bookExtras(nb, it)}${swipeHint()}`;
}
function flipCard(){
  const S = SES; if (!S || S.kind !== 'card' || S.busy || S.end) return;
  S.busy = 'flip'; const c = $('#fcard'); c.classList.remove('enter', 'flip'); void c.offsetWidth; c.classList.add('flip');
  setTimeout(() => { if (SES !== S || S.end) return; if (peeking()) S.pflip = !S.pflip; else S.flipped = !S.flipped; fillCard(); }, 120);
  setTimeout(() => { if (S.busy === 'flip') S.busy = false; c.classList.remove('flip'); }, 250);
}
function markCard(ok){
  const S = SES, it = S.cur; if (!S.flipped || peeking()) return;
  if (!S.first.has(it.id)){ S.first.set(it.id, ok); answered(it, ok, ''); if (!ok) S.later.push(it.id); }
  lap(); S.hist.push({it, ok});
  if (ok) S.known++; else S.queue.splice(Math.min(S.queue.length, 6), 0, it);   // 6枚あとに、もう一度出す
  nextCard();
}
ACT.cprev = () => { const S = SES; if (S.busy) return; if (peeking()){ if (!S.peek) return; S.peek--; } else { if (!S.hist.length) return; S.peek = S.hist.length - 1; } S.pflip = true; fillCard(true); };
function fwdCard(){ const S = SES; if (!peeking() || S.busy) return; S.peek = S.peek + 1 < S.hist.length ? S.peek + 1 : -1; S.pflip = true; fillCard(true); }
ACT.cfwd = () => { SES.peek = -1; fillCard(true); };
ACT.cflip = () => flipCard(); ACT.cok = () => { if (!SES.flipped) flipCard(); else flyCard(false); }; ACT.cng = () => { if (!SES.flipped) flipCard(); else flyCard(true); };
/* めくったあとだけ分けられる。前のカードを見ているときは、どちらへはらっても次へ */
const canSwipe = () => SES && !SES.end && (peeking() || SES.flipped);
function stampSet(ok, op){ const s = $('#fst'); if (op && s.dataset.k !== (ok ? '1' : '0')){ s.className = 'stamp2 ' + (ok ? 'ok' : 'ng'); s.innerHTML = `${ok ? '覚えた' : 'まだ'}<small>${SES.first.has(SES.cur.id) ? nextTxt(rec(SES.nb, SES.cur.id).due) : guessNext(SES.nb, SES.cur.id, ok)}</small>`; s.dataset.k = ok ? '1' : '0'; } s.style.opacity = op; }
function flyCard(right){
  const S = SES, ok = !right; if (!canSwipe() || S.busy === 'fly') return;
  S.busy = 'fly'; const c = $('#fcard'); if (!peeking()) stampSet(ok, 1);
  c.style.transition = 'transform .2s ease-in,opacity .2s ease-in'; c.style.transform = `translateX(${right ? 120 : -120}vw) rotate(${right ? 16 : -16}deg)`; c.style.opacity = '0';
  setTimeout(() => { if (SES !== S) return; c.style.transition = 'none'; c.style.transform = ''; c.style.opacity = ''; stampSet(ok, 0); $('#fst').dataset.k = ''; S.busy = false; if (peeking()) fwdCard(); else markCard(ok); }, 210);
}
function bindSwipe(c){
  let g = null; const reset = an => { c.style.transition = an ? 'transform .2s ease-out' : 'none'; c.style.transform = ''; $('#fst').style.opacity = 0; $('#fst').dataset.k = ''; };
  c.addEventListener('pointerdown', e => { if (!SES || SES.busy === 'fly' || (e.pointerType === 'mouse' && e.button !== 0)) return; g = {id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, m: ''}; });
  c.addEventListener('pointermove', e => {
    if (!g || g.id !== e.pointerId) return; const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.m){ if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2){ g.m = 'h'; try { c.setPointerCapture(e.pointerId); } catch(_){} } else if (Math.abs(dy) > 10) g.m = 'v'; }
    if (g.m !== 'h') return; e.preventDefault(); c.classList.remove('flip', 'enter'); g.dx = dx; const on = canSwipe(), x = on ? dx : dx * .2;
    c.style.transition = 'none'; c.style.transform = `translateX(${x}px) rotate(${x / 28}deg)`; if (on && !peeking()) stampSet(dx < 0, Math.min(1, Math.abs(dx) / 90));
  });
  const end = e => {
    if (!g || g.id !== e.pointerId) return; const d = g; g = null; if (e.type === 'pointercancel') return reset(true);
    if (d.m === 'h'){ if (canSwipe() && Math.abs(d.dx) > Math.min(110, c.offsetWidth * .22)) flyCard(d.dx > 0); else reset(true); }
    else if (!d.m && !(e.target.closest && e.target.closest('a,button'))) flipCard();
  };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
}
function cardKey(e, go1){
  if (go1){ e.preventDefault(); flipCard(); }
  else if (e.key === 'ArrowUp' || e.key === 'Backspace'){ e.preventDefault(); ACT.cprev(); }
  else if (peeking() && ['ArrowDown', 'ArrowRight', 'ArrowLeft'].includes(e.key)){ e.preventDefault(); fwdCard(); }
  else if (e.key === 'ArrowRight'){ e.preventDefault(); flyCard(true); } else if (e.key === 'ArrowLeft'){ e.preventDefault(); flyCard(false); }
}

/* ========== 教科書：打って答える（赤シート・覚える） ========== */
function typeInit(){
  const S = SES; Object.assign(S, {run: false, correct: 0, miss: 0, words: 0, keys: {}, perfect: 0, hints: 0, gives: 0, wi: 0, card: null, t0: 0});
  const go2 = () => { S.run = true; S.t0 = performance.now(); S.qt = S.t0; nextItem(); if (S.limit) requestAnimationFrame(tick); };
  if (!S.limit) return go2();
  $('#play').innerHTML = pbar(0, S.list.length, 1) + `<div class="leaves"><section class="leaf"><div class="count3" id="c3" aria-live="polite">3</div>${setOf(S.nb).input === 'touch' ? '<input class="vh" id="tin" type="text" inputmode="text" autocomplete="off" aria-label="まもなく始まります">' : ''}</section></div>`;
  if ($('#tin')) try { $('#tin').focus({preventScroll: true}); } catch(e){}   // iPhoneは、押した直後に選ばないとキーボードが出ない
  let n = 3; const st = () => { if (SES !== S) return; if (--n){ $('#c3').textContent = n; S.timer = setTimeout(st, 600); } else go2(); }; S.timer = setTimeout(st, 600);
}
function nextItem(){
  const S = SES, V = setOf(S.nb);
  if (S.wi >= S.list.length){ if (!S.limit) return finishSes(); S.list = shuffle(S.list); S.wi = 0; }
  const it = S.list[S.wi]; S.item = Object.assign({}, it, {kh: it.k.map(toHira)}); S.multi = new Multi(S.item.kh); S.typer = S.multi.t;
  Object.assign(S, {reveal: V.style === 'show', lift: false, hintTo: 0, iMiss: 0, iHint: false, iGive: false, prog: 0, wrong: false, card: null});
  typeRender();
}
const elapsed = () => (performance.now() - SES.t0) / 1000;
function tick(){
  const S = SES; if (!S || !S.run || S.end) return;
  if (!S.card){ const left = S.limit - elapsed(), b = $('.pbar .one i'), c = $('.pbar .cnt'); if (b) b.style.width = Math.max(0, left / S.limit * 100) + '%'; if (c) c.innerHTML = `${Math.max(0, Math.ceil(left))}<small>秒</small>`; $('.pbar .one') && $('.pbar .one').classList.toggle('low', left <= 10); if (left <= 0) return finishSes(); }
  requestAnimationFrame(tick);
}
const kanaTo = n => { let s = 0; for (let j = 0; j < n && j < SES.typer.u.length; j++) s += SES.typer.u[j].len; return s; };
function hintRoma(){ const S = SES, t = S.typer; let s = ''; for (let j = t.i; j < S.hintTo && j < t.u.length; j++) s += j === t.i ? t.curCand().slice(t.buf.length) : t.first(j); return s; }
function typeRender(relay){
  const S = SES, V = setOf(S.nb), L = lay(); if (!S.item) return;
  const n = S.list.length, bar = S.limit ? pbar(S.words, n, 1) : pbar(Math.min(n, S.wi + (S.card ? 0 : 1)), n);
  if (S.card) return typeCard(bar);
  const it = S.item, touch = V.input === 'touch', [a, b] = it.q.split('＿＿');
  const q = `<p class="meta">${esc(unitFull(S.nb, it.s))}　p.${it.p}</p><p class="tq${it.q.length > 60 ? ' l' : ''}" id="tq">${esc(a)}<span class="blank" id="blank"></span>${esc(b || '')}</p><p class="alt" id="alt"></p>`;
  const w = `<div class="kana" id="kana"></div>${touch ? '' : '<div class="roma" id="roma"></div>'}${touch ? '<input class="tin" id="tin" type="text" inputmode="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="ひらがなで打つ" aria-label="答えをひらがなで打つ">' : ''}<div class="help" id="help"></div><p class="ime" id="ime" hidden>日本語入力がオンになっています。半角英数に切りかえてください。</p>`;
  const drop = swapPlay(bar + `<div class="leaves">${L === 'land' ? leaf(q, 'l') + leaf(`<div>${w}</div>`, 'r') : leaf(q + w)}</div>`);
  typeFill();
  const t = $('#tin'); if (t){
    t.addEventListener('input', touchInput); for (const ev of ['compositionupdate', 'compositionend']) t.addEventListener(ev, () => setTimeout(touchInput, 0));
    t.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing){ e.preventDefault(); touchInput(); } });
    try { t.focus({preventScroll: true}); } catch(e){}
  }
  drop();
}
/* 続けて打つときは、新しい入力らんに移ってから、前の画面を消す（キーボードが閉じないように） */
function swapPlay(html){
  const p = $('#play'), t = $('#tin'); if (!t || document.activeElement !== t){ p.innerHTML = html; return () => {}; }
  const old = [...p.childNodes]; for (const e of p.querySelectorAll('[id]')) e.removeAttribute('id');
  p.insertAdjacentHTML('beforeend', html); return () => old.forEach(n => n.remove());
}
/* 文字を打つ画面では、キーボードをのぞいた高さに合わせる（入力らんがかくれないように） */
const VV = window.visualViewport;
function fitKb(){
  const p = $('#play'), on = VV && VV.scale < 1.02 && SES && SES.kind === 'type' && !SES.end && !SES.card && innerHeight - VV.height > 120;
  p.style.top = on ? VV.offsetTop + 'px' : ''; p.style.bottom = on ? 'auto' : ''; p.style.height = on ? VV.height + 'px' : '';
  const t = $('#tin'); if (on && t) t.scrollIntoView({block: 'nearest'});
}
if (VV) for (const ev of ['resize', 'scroll']) VV.addEventListener(ev, fitKb);
function typeFill(){   // 打つたびに変わるところだけを書きかえる
  const S = SES, V = setOf(S.nb), it = S.item, t = S.typer, gd = t.guide(), touch = V.input === 'touch', dl = touch ? S.prog : t.doneTextLen(), cur = S.multi.cur, kana = it.kh[cur], shown = it.a[cur], cov = !S.reveal || S.lift;
  const bl = $('#blank'); bl.className = 'blank' + (cov ? ' cv' : ''); bl.innerHTML = esc(shown) + (cov ? '<span class="sh"></span>' : ''); if (cov && !S.lift) bl.setAttribute('aria-label', '空らん'); else bl.removeAttribute('aria-label');
  if (S.lift){ S.lift = false; requestAnimationFrame(() => requestAnimationFrame(() => { const b = $('#blank'); if (b){ b.classList.add('lift'); b.classList.remove('cv'); } })); }
  const oth = ansList(it).filter(x => x !== shown); $('#alt').textContent = !oth.length ? '' : S.reveal ? `別の言い方：${oth.join('・')}（どちらでも正解）` : 'ほかの言い方で打っても正解になります';
  if (S.reveal) $('#kana').innerHTML = `<span class="d">${esc(kana.slice(0, dl))}</span>${esc(kana.slice(dl))}`;
  else { const hk = Math.max(dl, kanaTo(S.hintTo)); $('#kana').innerHTML = `<span class="d">${esc(kana.slice(0, dl))}</span><span class="h">${esc(kana.slice(dl, hk))}</span>${'○'.repeat(Math.max(0, kana.length - hk))}`; }
  const ro = $('#roma'); if (ro) ro.innerHTML = S.reveal ? `<span class="d">${esc(gd.done)}</span><span class="cur">${esc(gd.cur)}</span>${esc(gd.rest)}` : `<span class="d">${esc(gd.done)}</span><span class="h">${esc(hintRoma())}</span>`;
  $('#help').innerHTML = S.reveal ? (V.style === 'hide' ? '<span>答えを見ながら打って覚えます。あした、もう一度出ます。</span>' : '')
    : `<button class="gh" type="button" data-act="hint">1文字ヒント</button><button class="gh" type="button" data-act="give">答えを見る</button>${touch ? '' : '<span>Space ヒント　Enter 答え</span>'}`;
}
ACT.hint = () => {
  const S = SES, V = setOf(S.nb); if (!S.run || S.card || S.reveal) return;
  S.hintTo = Math.min(S.typer.u.length, Math.max(S.hintTo, V.input === 'touch' ? 0 : S.typer.i) + 1); if (!S.iHint){ S.iHint = true; S.hints++; }
  typeFill(); const k = $('#kana'); k.classList.remove('pulse'); void k.offsetWidth; k.classList.add('pulse'); const t = $('#tin'); if (t) t.focus({preventScroll: true});
};
ACT.give = () => { const S = SES; if (!S.run || S.card || S.reveal) return; S.reveal = true; S.lift = true; S.iGive = true; S.gives++; typeFill(); const t = $('#tin'); if (t) t.focus({preventScroll: true}); };
const shake = () => { const s = $('#tq'); s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake'); };
function itemDone(){
  const S = SES, V = setOf(S.nb), it = S.item, ok = !S.iMiss && !S.iHint && !S.iGive; if (ok) S.perfect++;
  const why = S.iGive ? '答えを見た' : S.iHint ? 'ヒントを使った' : S.iMiss ? `ミス${S.iMiss}回` : '';
  // 「覚える」（答えを見ながら打つ）は練習なので、正解しても復習の日は動かさない
  let due = 0; if (V.style === 'show' && ok){ logDay(S.nb, true); S.log.push({id: it.id, ok: true, how: ''}); if (!rec(S.nb, it.id)){ putRec(S.nb, it.id, {st: 0, due: today() + 1, ok: 1, ng: 0, last: 1}); saveRec(S.nb); } due = rec(S.nb, it.id).due; }
  else due = answered(it, ok, why).due;
  S.words++; S.wi++; const c = {it, ok, why, due, cur: S.multi.cur, typed: S.typer.typed.join('')};
  if (V.detail === false && !S.limit){ lap(); return nextItem(); }
  if (V.detail === false) return nextItem();
  S.card = c; S.paused = performance.now(); S.at2 = S.paused; if (document.activeElement) document.activeElement.blur(); typeRender(); fitKb();
}
function typeCard(bar){
  const S = SES, c = S.card, it = c.it, L = ansList(it), last = !S.limit && S.wi >= S.list.length;
  const v = `<div class="verd ${c.ok ? 'ok' : 'ng'}">${c.ok ? maru(30) : batsu(30)}<h1 style="font-size:23px">${c.ok ? 'ノーミス' : esc(c.why)}</h1><span class="next">${nextTxt(c.due)}</span></div>`;
  const an = `<p class="big-a${L[0].length > 11 ? ' l' : ''}" style="margin-top:8px">${esc(L[0])}${L.length > 1 ? `<small>${esc(L.slice(1).join('・'))}</small>` : ''}</p><p class="yomi">${esc(c.it.k.map(toHira)[c.cur] || '')}<span class="m">${esc(c.typed)}</span></p><p class="qagain">${filled(it).replace(/<b>/, '<b style="color:var(--red)">')}</p>`;
  const m = `<p class="src">${esc(unitFull(S.nb, it.s))}　p.${it.p}　${IMP[it.i]}</p>`, bt = `<button class="btn" type="button" data-act="tnext">${last ? '結果を見る' : '次の問題へ'}</button>`;
  $('#play').innerHTML = bar + (lay() === 'land' ? `<div class="leaves">${leaf(v + an + m, 'l')}${leaf(bookExtras(S.nb, it), 'r', bt)}</div>` : `<div class="leaves">${leaf(v + an + bookExtras(S.nb, it) + m)}</div><footer class="pfoot">${bt}</footer>`);
}
ACT.tnext = () => { const S = SES; if (!S.card) return; S.t0 += performance.now() - S.paused; S.card = null; lap(); if (S.limit && elapsed() >= S.limit) return finishSes(); nextItem(); };
function typeKey(e, go1){
  const S = SES, V = setOf(S.nb); if (!S.run) return;
  if (S.card){ if (go1){ e.preventDefault(); if (performance.now() - S.at2 > 250) ACT.tnext(); } return; }
  if (V.input === 'touch') return;
  if (e.code === 'Space' || e.key === 'Tab'){ e.preventDefault(); return ACT.hint(); }
  if (e.key === 'Enter'){ e.preventDefault(); return ACT.give(); }
  if (e.isComposing || e.key === 'Process' || e.keyCode === 229){ $('#ime').hidden = false; return; }
  if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
  e.preventDefault(); $('#ime').hidden = true;
  const k = e.key.toLowerCase(), want = S.typer.nextKey(), r = S.multi.key(k); S.typer = S.multi.t;
  if (r === 'miss'){ S.miss++; S.iMiss++; S.keys[want] = (S.keys[want] || 0) + 1; shake(); } else { S.correct++; if (r === 'done') return itemDone(); }
  typeFill();
}
/* 入力らん：打つたびに、読み・漢字・ローマ字のどれかに合うかを見る（かんたんな入力の途中は、まちがいにしない） */
const normIn = v => toHira(v.replace(/[Ａ-Ｚａ-ｚ０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))).replace(/[\s　＝=・･]/g, '');
const BASE = (() => { const m = {}, a = 'がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽゔぁぃぅぇぉゃゅょっゎ', b = 'かきくけこさしすせそたちつてとはひふへほはひふへほうあいうえおやゆよつわ'; for (let i = 0; i < a.length; i++) m[a[i]] = b[i]; return m; })();
const baseC = c => BASE[c] || c;
function looseStarts(t, v){ if (v.length > t.length || !t.startsWith(v.slice(0, -1))) return false; const a = v[v.length - 1], b = t[v.length - 1]; return a === b || baseC(a) === baseC(b); }
function judge(raw){
  const it = SES.item, v = normIn(raw); if (!v) return {s: 'empty'};
  const T = it.kh.map((k, i) => [i, normIn(k), normIn(it.a[i])]);
  for (const [i, k, a] of T) if (v === k || v === a) return {s: 'done', cur: i};
  if (/^[a-z0-9\-]+$/.test(v)){ const m = new Multi(it.kh); let r = 'ok'; for (const ch of v){ r = m.key(ch); if (r === 'miss' || r === 'done') break; } if (r === 'done' && m.t.i >= m.t.u.length) return {s: 'done', cur: m.cur}; return r === 'miss' ? {s: 'wrong'} : {s: 'prefix', cur: m.cur, prog: m.t.doneTextLen()}; }
  for (const [i, k] of T) if (looseStarts(k, v)) return {s: 'prefix', cur: i, prog: v.length - 1 + (k[v.length - 1] === v[v.length - 1] ? 1 : 0)};
  for (const [i, , a] of T) if (a.startsWith(v)) return {s: 'prefix', cur: i, prog: 0};
  return {s: 'wrong'};
}
function touchInput(){
  const S = SES, t = $('#tin'); if (!S || !S.run || S.card || !t) return;
  const j = judge(t.value), ng = j.s === 'wrong'; t.classList.toggle('ng', ng);
  if (j.s === 'done'){ S.multi.cur = j.cur; S.typer = S.multi.t; S.correct += S.item.kh[j.cur].length; return itemDone(); }
  if (ng && !S.wrong){ S.miss++; S.iMiss++; shake(); buzz(); } S.wrong = ng;
  if (j.s === 'prefix'){ S.multi.cur = j.cur; S.typer = S.multi.t; S.prog = j.prog; } else if (j.s === 'empty') S.prog = 0;
  typeFill();
}

/* ========== 結果（1回分＝はんこ、1日分＝はなまる） ========== */
const RANK = [[95, 'S', 'かんぺきです。'], [85, 'A', 'よくできました。'], [70, 'B', 'あと少しです。'], [50, 'C', 'まちがえた問題を見直しましょう。'], [0, 'D', '解説を読むところから始めましょう。']];
function finishSes(){
  const S = SES; if (!S || S.end) return; S.end = true; if (S.timer) clearTimeout(S.timer);
  if (!S.log.length && !S.words) return closePlay();
  // 今日の復習がのこっていなければ、はなまる
  const x = dayOf(); S.hana = false;
  if (READY && ensureToday() && !revLeft() && !x.h){ x.h = 1; S.hana = true; saveDays(); SYNC.touch('days'); }
  // 打つ練習（時間つき）の自己ベスト
  if (S.limit && S.src === 'note' && !S.label){ const V = setOf(S.nb), k = `${S.nb.sub}-dojo-best-${V.style}-${V.imp}-${V.time}-${V.weak ? 1 : 0}-${[...selUnits(S.nb)].sort().join(',')}`, p = +(store.get(k) || 0); S.best = S.perfect > p; if (S.best) store.set(k, S.perfect); S.was = p; }
  SYNC.later(500); resultRender();
}
function resultRender(){
  const S = SES, {nb, log} = S, n = log.length, ok = log.filter(x => x.ok).length, pct = n ? Math.round(ok / n * 100) : 0, rk = RANK.find(r => pct >= r[0]), u = nb.u, land = lay() === 'land';
  const bad = [...new Set(log.filter(x => !x.ok).map(x => x.id))].map(id => itemOf(nb, id)).filter(Boolean), today1 = ['rev', 'new'].includes((S.up || S).src), x = dayOf(), t = today();
  const row = today1 && todayRows(), same = row && (S.src === 'rev' ? row.rev : S.src === 'new' ? row.neu : []).find(r => r.nb === nb && r.rem), nx = today1 && (same || nextRow());
  const name = S.src === 'rev' ? nbName(nb) + 'の復習' : S.src === 'new' ? nbName(nb) + 'の新しい問題' : nbName(nb) + (S.label ? '　' + S.label : S.src === 'fix' ? '　まちがえた問題' : '');
  let a = '';
  if (S.hana){
    const tm = dueCount(t + 1), wr = madaList().filter(m => m.d === t).length;
    a = `<div class="hana draw" id="hana">${hanamaru(land ? 220 : 186, 3)}<h1>${Object.values(TODAY.rev).some(v => v.length) ? '今日の復習、おわり' : '今日のはなまる'}</h1><p>${x.n}問・${Math.max(1, Math.round(x.s / 60))}分</p></div>
      <div style="border-top:1px solid var(--line)">${wr && !land ? `<div class="kv"><span>「まだ」だった ${wr}問<small>あした、もう一度出ます</small></span><button class="gh" type="button" data-act="toMada">見直す</button></div>` : ''}${tm.n ? `<div class="kv"><span>あしたの復習</span><b>${tm.n}問・${minTxt(tm.s)}</b></div>` : nextDue(t + 1)}</div>`;
  } else a = `<div class="res"><div class="stamp pop" role="img" aria-label="評価${rk[1]}"><b>${rk[1]}</b><i>${esc(nb.t)}</i></div><div><h1>${esc(name)}</h1><p class="n">正解<b>${ok}</b>／${n}${u}</p><p>${same || !today1 || S.src === 'fix' ? rk[2] : 'この分は、おわりです。'}</p></div></div>`;
  if (S.kind === 'type'){ const min = Math.max((S.limit || elapsed()) / 60, 1 / 60), all = S.correct + S.miss, ks = Object.entries(S.keys).sort((p, q) => q[1] - p[1]).slice(0, 8);
    a += `<div class="stats" style="padding-top:12px"><div>ノーミス<b>${S.perfect}問${S.best ? ' <span style="color:var(--red);font-size:14px">自己ベスト</span>' : ''}</b></div>${all ? `<div>打つ速さ<b>${Math.round(S.correct / min)}／分</b></div><div>正しく打てた<b>${Math.round(S.correct / all * 100)}%</b></div>` : ''}<div>ヒント<b>${S.hints}回</b></div><div>答えを見た<b>${S.gives}回</b></div>${S.was && !S.best ? `<div>自己ベスト<b>${S.was}問</b></div>` : ''}</div>${ks.length ? `<p class="lead">打ちまちがえたキー</p><div class="keys">${ks.map(([k, c]) => `<span>${esc(k === ' ' ? 'space' : k)} ×${c}</span>`).join('')}</div>` : ''}`; }
  const list = S.hana ? hanaList() : `<div class="sec"${land ? ' style="margin-top:0"' : ''}><h2>まちがえた問題 ${bad.length}</h2><span>${bad.length ? '押すと解説' : ''}</span></div>${bad.length ? bad.map(it => irow(nb, it, {st: `<b class="ng">${esc((log.find(l => l.id === it.id && !l.ok) || {}).how || '')}</b>`, plain: 1})).join('') : `<p class="empty">${n ? 'ありません。全問正解です。' : ''}</p>`}`;
  const redo = bad.length ? `<button class="gh" type="button" data-act="fix">${bad.length}${u}をやり直す</button>` : '';
  const home = `<button class="gh" type="button" data-act="home">${today1 ? S.hana && nx ? '今日はここまで' : '今日のページへ' : 'ノートにもどる'}</button>`;
  const main = nx ? `<button class="btn" type="button" data-nb="${nx.nb.id}" data-act="run2" data-t="${nx.type}">${ph(same ? `つづける｜（のこり${same.rem}${u}）` : (S.hana ? '' : '次：') + btnLabel(nx))}</button>` : !today1 && (S.again || (S.up && S.up.again)) ? '<button class="btn" type="button" data-act="again">つづけて解く</button>' : '';
  const btns = `<div class="stack">${main}<div style="display:grid;grid-template-columns:${redo && home ? 'repeat(2,minmax(0,1fr))' : '1fr'};gap:12px">${redo}${home}</div></div>`;
  $('#play').innerHTML = `<div style="height:${lay() === 'phone' ? 8 : 20}px;flex:none"></div>` + (land ? `<div class="leaves">${leaf(`<div style="margin:auto 0">${a}</div>`, 'l', btns)}${leaf(list, 'r')}</div>` : `<div class="leaves">${leaf(a + (S.hana ? '' : list))}</div><footer class="pfoot">${btns}</footer>`);
  setTimeout(() => { const h = $('#hana'); if (h) h.classList.remove('draw'); }, 2200);
}
/* 見開きの右ページ：今日「まだ」だった問題 */
function hanaList(){ const a = madaList().filter(m => m.d === today()); return `<div class="sec" style="margin-top:0"><h2>今日「まだ」だった問題 ${a.length}</h2><span>${a.length ? '押すと解説' : ''}</span></div>${a.length ? a.slice(0, 60).map(x => irow(x.nb, x.it, {nb: 1, st: '', plain: 1})).join('') : '<p class="empty">ありません。全問できました。</p>'}`; }
/* ある日に復習する数と時間（いまの記録から） */
function dueCount(d){ let n = 0, s = 0; for (const nb of NBS) for (const id of recIds(nb)) if (rec(nb, id).due <= d){ n++; s += PACE[kindOf(nb)]; } return {n, s}; }
/* あしたの復習がない日は、次に復習が来る日を出す */
function nextDue(from){
  let d = Infinity; for (const nb of NBS) for (const id of recIds(nb)){ const x = rec(nb, id).due; if (x > from && x < d) d = x; }
  if (d === Infinity) return ''; const o = dayObj(d); return `<div class="kv"><span>つぎの復習</span><b>${o.m}月${o.d}日（${WD[o.w]}）・${dueCount(d).n}問</b></div>`;
}
ACT.run2 = b => { const nb = NB[b.dataset.nb], t = b.dataset.t; SES = null; runRow(nb, t); };
ACT.again = () => { const f = SES.again || (SES.up && SES.up.again); SES = null; f(); };
ACT.fix = () => { const S = SES, ids = [...new Set(S.log.filter(x => !x.ok).map(x => x.id))]; startSes(S.nb, shuffle(ids.map(id => itemOf(S.nb, id)).filter(Boolean)), {src: 'fix', up: S.up || S}); };
ACT.home = () => { const s = (SES.up || SES).src; if (s === 'rev' || s === 'new'){ NAV.tab = 'today'; NAV.st.today = ['today']; } closePlay(); };
ACT.toMada = () => { NAV.tab = 'today'; NAV.st.today = ['today', 'mada']; closePlay(); };

/* ========== キーボード ========== */
document.addEventListener('keydown', e => {
  if (!$('#zoom').hidden){ if (e.key === 'Escape') ACT.zoomx(); return; }
  const go1 = e.code === 'Space' || e.key === ' ' || e.key === 'Enter', on = e.target && e.target.closest ? e.target.closest('button,a,summary,select,textarea') : null;
  if (!SES){
    if (e.key === 'Escape' && NAV.st[NAV.tab].length > 1 && !(e.target.closest && e.target.closest('input'))) return back();
    if (go1 && !on && !(e.target.closest && e.target.closest('input')) && $('#gate').hidden){ const b = $('.pane .pstick .btn:not(:disabled)'); if (b){ e.preventDefault(); b.click(); } }
    return;
  }
  if (e.key === 'Escape'){ e.preventDefault(); return ACT.quit(); }
  if (go1 && on && !(SES.kind === 'type' && !SES.end)) return;   // 選んでいるボタンを優先する
  if (SES.end){ if (go1){ e.preventDefault(); const b = $('#play .btn') || $('#play [data-act=home]'); if (b) b.click(); } else if (e.key.toLowerCase() === 'r'){ const b = $('#play [data-act=fix]'); if (b) b.click(); } return; }
  if (SES.kind === 'quiz') quizKey(e, go1); else if (SES.kind === 'card') cardKey(e, go1); else typeKey(e, go1);
});
