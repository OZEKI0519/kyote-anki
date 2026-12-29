/* ========== 今日のページ ========== */
function weekHTML(){
  const t = today(), lab = [];
  const c = Array.from({length: 7}, (_, i) => {
    const d = t - 6 + i, x = DAYS[d], o = dayObj(d), now = d === t;
    const m = x && x.h ? hanamaru(34) : now ? '<span class="ring"></span>' : x && x.n ? maru(22, 8, RED) : '<span class="dot"></span>';
    lab.push(`${now ? '今日' : WD[o.w] + '曜'}は${x && x.h ? 'はなまる' : x && x.n ? '少し' : now ? 'これから' : '休み'}`);
    return `<div class="${now ? 'now' : ''}"><span class="mk">${m}</span><span>${now ? '今日' : WD[o.w]}</span></div>`;
  }).join('');
  return `<div class="week" role="img" aria-label="この7日の記録：${lab.join('、')}">${c}</div>`;
}
const newMeta = r => {
  const nb = r.nb, it = itemOf(nb, r.ids.find(id => !rec(nb, id)) || r.ids[0]); if (!it) return '';
  if (nb.id === 'sys'){ const n = r.ids.map(id => (itemOf(nb, id) || {}).n), a = Math.min(...n), b = Math.max(...n); return b - a === n.length - 1 ? `${a}〜${b}番` : `${a}番から`; }
  if (nb.id === 'en') return '出た回数の多い順';
  return nb.kind === 'kt' ? 'よく出る順・' + unitName(nb, unitKey(nb, it)) : unitFull(nb, it.s);
};
function rowHTML(r, first){
  const nb = r.nb, u = nb.u, done = !r.rem;
  const small = done ? `${r.total}${u}` : r.type === 'new' ? esc(newMeta(r)) : minTxt(secOf(nb, r.rem)) + (r.rem < r.total ? `・${r.total - r.rem}${u}おわり` : '');
  return `<li><button class="row${first ? ' first' : ''}${done ? ' done' : ''}" type="button" data-nb="${nb.id}" data-act="${done ? 'seen' : 'run'}" data-t="${r.type}">${chip(nb)}<span class="tx"><b>${esc(nbName(nb))}</b><small>${small}</small></span>${done ? `<span class="fin">${check(24, 12)}おわり</span>` : `<span class="nu"><b>${r.rem}</b>${u}</span>`}</button></li>`;
}
const btnLabel = r => {
  const nb = r.nb, u = nb.u, s = nbShort(nb);
  if (r.type === 'new') return r.rem < r.total ? `${s}の新しい問題を｜つづける（のこり${r.rem}${u}）` : nb.kind === 'voc' ? `${s}を新しく｜${r.rem}語おぼえる` : `${s}の新しい｜${r.rem}問をはじめる`;
  return r.rem < r.total ? `${s}の復習を｜つづける（のこり${r.rem}${u}）` : `${s}の復習 ｜${r.rem}${u}をはじめる`;
};
const nextRow = () => { const {rev, neu} = todayRows(); return rev.find(r => r.rem) || neu.find(r => r.rem) || null; };
const hasRec = () => NBS.some(nb => recIds(nb).length);
PAGES.today = {
  html(arg, at){
    const o = dayObj(today()), left = examLeft();
    const head = `<header class="dhead"><h1>${o.m}月${o.d}日<small>（${WD[o.w]}）</small></h1>${left != null && left >= 0 ? `<button class="exam" type="button" data-act="exam" aria-label="共通テストまで${left}日。日づけを変える">共通テストまで<span><b>${left}</b>日</span></button>` : ''}</header>${weekHTML()}`;
    if (!ensureToday()) return {body: head + `<div class="load"><p>${SYNC.state === 'wait' ? '記録を読みこんでいます…' : '問題を読みこんでいます…'}</p></div>`};
    const {rev, neu} = todayRows(), rl = rev.reduce((s, r) => s + r.rem, 0), nl = neu.reduce((s, r) => s + r.rem, 0), nx = nextRow();
    const sec = a => a.reduce((s, r) => s + secOf(r.nb, r.rem), 0), x = DAYS[today()], over = overN();
    const warn = store.bad && SYNC.state !== 'sync' ? '<p class="warn">この開き方では、記録が残りません。ふつうの画面（プライベートでない画面）で開いてください。</p>' : LOADFAIL.length ? `<p class="warn">${LOADFAIL.map(n => esc(nbName(n))).join('・')}を読みこめませんでした。<button class="qt" type="button" data-act="reload">もう一度読みこむ</button></p>` : '';
    const revHTML = `<div class="sec"><h2>今日の復習</h2><span>${rl ? `のこり ${rl}問・${minTxt(sec(rev))}` : rev.length ? 'ぜんぶ おわり' : ''}</span></div>`
      + (rev.length ? `<ul>${rev.map(r => rowHTML(r, nx && nx.nb === r.nb && nx.type === 'rev')).join('')}</ul>`
        : `<p class="empty">${!hasRec() ? 'まだありません。新しく覚えた問題が、あしたからここに出ます。' : x && x.h ? '今日の復習は、ぜんぶ終わっています。' : '今日が復習の日の問題はありません。'}</p>`)
      + (over ? `<div class="over">ほかに <b>${over}問</b> たまっています。${rl ? `1日${AMT.cap}問ずつ、まちがえた問題と、よく出る問題から出します。` : `<button class="qt" type="button" data-act="more20">もう${Math.min(20, over)}問やる</button>`}</div>` : '');
    const newHTML = `<div class="sec btm"><h2>新しく覚える</h2><span>${nl ? minTxt(sec(neu)) + '　' : ''}<button class="qt" type="button" data-act="go" data-v="amount">変える</button></span></div>`
      + (neu.length ? `<ul>${neu.map(r => rowHTML(r, nx && nx.nb === r.nb && nx.type === 'new')).join('')}</ul>` : `<p class="empty">${Object.values(AMT.neu).some(v => v) ? 'はじめての問題は、もうのこっていません。' : '1日の数が決まっていません。「変える」で決めてください。'}</p>`);
    const mada = at.lay === 'land' ? 0 : madaList().length;
    const tail = pillHTML() + (mada ? `<button class="lrow" type="button" data-act="go" data-v="mada" style="margin-top:6px"><span>「まだ」の問題 ${mada}<small>赤シートでまとめて見る</small></span>${ic('chev', 20)}</button>` : '') + (PROTO ? `<p class="ptag">試作です。${PMODE === 's' ? '記録は見本です。' : ''}<button class="qt" type="button" data-act="protopick">見本を選び直す</button></p>` : '');
    const first = !hasRec();
    return {
      body: head + (warn ? '<div style="height:10px"></div>' : '') + warn + (first ? newHTML + revHTML : revHTML + newHTML) + tail,
      foot: nx ? `<button class="btn" type="button" data-nb="${nx.nb.id}" data-act="run" data-t="${nx.type}">${ph(btnLabel(nx))}</button>` : `<button class="btn w" type="button" data-act="tab" data-v="notes">ノートから選んで解く</button>`
    };
  }
};
ACT.exam = () => go('settings');
ACT.more20 = () => { addMore(20); render(); };
ACT.reload = () => location.reload();
/* 行（または下の大きなボタン）を押したら、そのノートの分がすぐ始まる */
ACT.run = b => runRow(NB[b.dataset.nb], b.dataset.t);
function runRow(nb, type){
  const ids = type === 'rev' ? remRev(nb) : remNew(nb), its = ids.map(id => itemOf(nb, id)).filter(Boolean); if (!its.length) return render();
  const n = setOf(nb).num === 'all' ? its.length : +setOf(nb).num || 20;
  // 復習はまぜて出す（番号順の設定なら番号順）。新しい問題は、決めた順のまま出す
  const cut = its.slice(0, n), list = type === 'rev' ? arrange(nb, cut) : cut;
  startSes(nb, list, {src: type});
}
ACT.seen = b => { const nb = NB[b.dataset.nb], a = (b.dataset.t === 'rev' ? TODAY.rev : TODAY.neu)[nb.id] || []; LISTIDS = {ids: a, title: b.dataset.t === 'rev' ? '今日の復習' : '今日の新しい問題'}; go('tlist:' + nb.id); };

/* ---------- 「まだ」の問題（全部のノートから） ---------- */
function madaList(){
  const a = []; for (const nb of NBS) for (const id of recIds(nb)){ const r = rec(nb, id), it = r.last === 0 && itemOf(nb, id); if (it) a.push({nb, it, d: lastDay(r)}); }
  return a.sort((x, y) => y.d - x.d || NBS.indexOf(x.nb) - NBS.indexOf(y.nb));
}
let madaSheet = true;
PAGES.mada = {
  html(arg, at){
    const n = madaList().length;
    return phead(ph(`「まだ」の問題${n ? ` ｜${n}` : ''}`), at, n ? `<button class="gh sheetb${madaSheet ? ' on' : ''}" type="button" data-act="msheet" aria-pressed="${madaSheet}">赤シート</button>` : '')
      + (n ? `<p class="lead" style="margin-bottom:4px">前回まちがえた問題です。押すと解説が出ます。</p><div class="mbox${madaSheet ? ' shon' : ''}"></div>` : `<div class="load"><p>${hasRec() ? '「まだ」の問題はありません。' : 'まちがえた問題が、ここに集まります。'}</p></div>`);
  },
  after(el){ const b = $('.mbox', el); if (b) lazyRows(b, madaList(), x => irow(x.nb, x.it, {nb: 1, st: '', plain: 1}), 30); }
};
ACT.msheet = () => { madaSheet = !madaSheet; render(); };

/* ---------- 1日の量 ---------- */
const STEPS = [0, 5, 10, 15, 20, 30, 40, 50, 80, 100];
PAGES.amount = {
  html(arg, at){
    const t = today(), sum = NBS.reduce((s, nb) => s + (AMT.neu[nb.id] || 0), 0), later = loadAfter(sum), avg = NBS.reduce((s, nb) => s + (AMT.neu[nb.id] || 0) * PACE[kindOf(nb)], 0) / (sum || 1);
    const rows = NBS.map(nb => {
      const n = AMT.neu[nb.id] || 0, c = levels(nb)[0], left = nb.id === 'sys' && DATA.sys ? itemsOf(nb).filter(it => it.n >= (AMT.from.sys || 1) && !rec(nb, it.id)).length : c;
      const o = n ? dayObj(t + Math.ceil(left / n)) : null, late = n && examLeft() != null && Math.ceil(left / n) > examLeft();
      const memo = !left ? 'ぜんぶ1回は見ました' : n ? ph(`あと${comma(left)}${nb.u}・｜${late ? '<b class="late">本番までに1周しません</b>' : `${o.y}年${o.m}月ごろに1周`}`) : `あと${comma(left)}${nb.u}`;
      return `<div class="arow" data-nb="${nb.id}">${chip(nb)}<span class="tx"><b>${esc(nbName(nb))}</b><small>${memo}</small></span>
        <span class="step"><button type="button" data-act="neu" data-v="-1" ${n ? '' : 'disabled'} aria-label="${esc(nbName(nb))}をへらす">${ic('minus', 20, 2.6)}</button><output aria-label="1日の数">${n}</output><button type="button" data-act="neu" data-v="1" ${n >= 100 ? 'disabled' : ''} aria-label="${esc(nbName(nb))}をふやす">${ic('plus', 20, 2.6)}</button></span></div>${nb.id === 'sys' ? `<div class="num" style="padding:8px 0 10px 44px;border-bottom:1px solid var(--line)"><label for="fromSys" style="font-size:15px;font-weight:700">シス単は</label><input id="fromSys" type="number" inputmode="numeric" min="1" max="2027" value="${AMT.from.sys || 1}"><span>番から</span></div>` : ''}`;
    }).join('');
    return phead('1日の量', at)
      + `<div class="sec" style="margin-top:0"><h2>新しく覚える数</h2><span>合計 ${sum}問</span></div>${rows}`
      + `<div class="over" style="margin-top:12px">${sum ? `1日${sum}問を続けると、2か月後の復習は <b>1日およそ${later}問（${minTxt(later * avg)}）</b> になります（正解率87%として計算）。` : '新しい問題は出ません。復習だけが出ます。'}</div>`
      + `<div class="opt" style="border:0"><h2>復習の上限<small>こえた分は、次の日から出します</small></h2><div class="segb s4">${[[50, '50問'], [100, '100問'], [150, '150問'], [0, 'なし']].map(([v, l]) => `<button type="button" data-act="cap" data-v="${v}" aria-pressed="${AMT.cap === v}">${l}</button>`).join('')}</div></div>`;
  },
  after(el){ const f = $('#fromSys', el); if (f) f.addEventListener('change', () => { AMT.from.sys = clamp(parseInt(f.value, 10) || 1, 1, 2027); saveAmt(); refreshNew(); render(); }); }
};
function refreshNew(){ if (TODAY && TODAY.d === today() && READY && fillNew()) saveToday(); }
ACT.neu = b => {
  const nb = NB[b.closest('[data-nb]').dataset.nb], n = AMT.neu[nb.id] || 0, i = STEPS.findIndex(s => s >= n);
  AMT.neu[nb.id] = STEPS[clamp((i < 0 ? STEPS.length - 1 : i) + +b.dataset.v, 0, STEPS.length - 1)]; saveAmt(); refreshNew(); render();
  const again = $(`.arow[data-nb="${nb.id}"] [data-v="${b.dataset.v}"]`); if (again) again.focus({preventScroll: true});
};
ACT.cap = b => { AMT.cap = +b.dataset.v; saveAmt(); if (READY) buildToday(true); render(); };

/* ========== ノートの棚 ========== */
function nbCard(nb, at){
  const c = levels(nb), n = c[2] + c[3], T = nbTotal(nb), due = TODAY && TODAY.d === today() ? remRev(nb).length : 0;
  return `<button class="nb${at.lay === 'land' && NBSEL.id === nb.id ? ' cur' : ''}" type="button" data-nb="${nb.id}" data-act="go" data-v="note:${nb.id}">${due ? `<span class="bg"><span class="vh">今日の復習 </span>${due}</span>` : ''}<span class="lb"><b>${nb.t}</b><small>${nb.k}</small></span><span class="pr">覚えた ${comma(n)}／${comma(T)}<span class="meter"><i style="width:${(n / T * 100).toFixed(1)}%"></i></span></span></button>`;
}
PAGES.notes = {
  html: (arg, at) => phead('ノート', {root: 1})
    + `<button class="srch" type="button" data-act="go" data-v="find">${ic('find', 22)}<span>ぜんぶのノートからさがす</span></button><div class="shelf">${NBS.map(nb => nbCard(nb, at)).join('')}</div>`
    + `<button class="tape" type="button" data-act="go" data-v="listen">${ic('sound', 28)}<span class="tx"><b>シス単 音声</b><small>${comma(LS.recAt)}番から。電車の中で聞き流す</small></span>${ic('chev', 22)}</button>`
};

/* ========== ノートの中 ========== */
const numTxt = nb => setOf(nb).num === 'all' ? 'ぜんぶ' : (setOf(nb).num || 20) + nb.u;
function rangeTxt(nb){
  const S = setOf(nb), D = DATA[nb.id];
  if (nb.kind === 'voc' && S.from) return `${S.from}〜${S.to || S.from}番`;
  const ch = selChaps(nb); if (ch.length) return ch.slice(0, 2).map(c => c.name).join('、') + (ch.length > 2 ? ` ほか${ch.length - 2}章` : '');
  const a = selUnits(nb); if (a.length === D.units.length) return nb.kind === 'voc' ? 'ぜんぶの範囲' : nb.kind === 'kt' ? 'ぜんぶの分野' : 'ぜんぶの範囲';
  if (!a.length) return '範囲がえらばれていません';
  return a.slice(0, 2).map(u => unitName(nb, u).replace(/^[\dA-Z]+ /, '')).join('・') + (a.length > 2 ? ` ほか${a.length - 2}` : '');
}
function howTxt(nb){
  const S = setOf(nb), a = [rangeTxt(nb)], b = [];
  if (nb.kind === 'book'){ if (S.imp !== 'all') a.push(S.imp === 'D' ? '最重要だけ' : '太字だけ'); b.push({show:'答えを見て打つ', hide:'赤シートで打つ', card:'単語帳'}[S.style]); }
  if (nb.kind === 'kt'){ if (+S.freq > 1) a.push(+S.freq === 3 ? FTXT[nb.sub].t3 : FTXT[nb.sub].t2); if (S.kind !== 'all') b.push(S.kind === 'qa' ? '一問一答' : 'えらぶ問題'); }
  if (nb.kind === 'voc') b.push(S.dir === 'rev' ? '日本語→英語' : '英語→日本語');
  if (S.due) b.push('復習の日だけ'); if (S.weak) b.push('「まだ」だけ');
  b.push(nb.kind === 'book' && S.style !== 'card' && S.time !== 'all' ? S.time + '秒' : '1回 ' + numTxt(nb));
  return [a.join('・'), b.join('・')];
}
const segLv = (c, T) => `<div class="seg4" role="img" aria-label="定着${c[3]}、覚えた${c[2]}、まだ${c[1]}、これから${c[0]}">${[3, 2, 1, 0].filter(i => c[i]).map(i => `<i class="l${i}" style="flex:${c[i]} 0 0"></i>`).join('')}</div>`;
const CHOPEN = {};
const CHAPT = 'セミナー化学の章', byChap = nb => DATA[nb.id].chaps.length > 0 && setOf(nb).by === 'chap';
function unitRows(nb){
  const D = DATA[nb.id];
  const row = (u, cls = '') => { const c = levels(nb, u.items), n = c[2] + c[3], T = u.items.length; return `<button class="urow ${cls}" type="button" data-act="unit" data-v="${esc(u.id)}"><span class="n">${esc(nb.id === 'sys' ? u.name + '番' : u.name)}${u.pg ? `<small>${esc(u.pg)}</small>` : ''}</span><span class="m"><i style="width:${n / T * 100}%"></i></span><span class="k">${n}／${T}</span>${ic('play', 16)}</button>`; };
  if (byChap(nb)) return D.chaps.map(c => row({id: 'c:' + c.id, name: c.name, items: c.items})).join('');
  if (nb.kind !== 'book') return D.units.map(u => row(u)).join('');
  // 教科書：編 → 章（押すと開く）→ 節（押すと始まる）
  let last = null; const seen = {}; for (const id of recIds(nb)){ const r = rec(nb, id), it = itemOf(nb, id); if (it && (!last || lastDay(r) > last.d)) last = {d: lastDay(r), s: it.s}; }
  const open = CHOPEN[nb.id] ??= new Set(last ? [((D.unit.get(last.s) || {path: []}).path.slice(-1)[0] || {}).id] : [((D.units[0] || {path: []}).path.slice(-1)[0] || {}).id]);
  let h = '';
  for (const u of D.units){
    const p = u.path, ch = p[p.length - 1];
    if (p[0] && !seen[p[0].id]){ seen[p[0].id] = 1; h += `<h3 class="uh">${esc(p[0].name)}</h3>`; }
    if (p.length > 1){
      if (!seen[ch.id]){ seen[ch.id] = 1; const its = D.units.filter(x => x.path.includes(ch)).flatMap(x => x.items), c = levels(nb, its), on = open.has(ch.id); h += `<button class="urow ch" type="button" data-act="chap" data-v="${esc(ch.id)}" aria-expanded="${on}"><span class="n">${esc(ch.name)}</span><span class="k">${c[2] + c[3]}／${its.length}</span>${ic(on ? 'up' : 'down', 20)}</button>`; }
      if (open.has(ch.id)) h += row(u, 'in');
    } else h += row(u);
  }
  return h;
}
PAGES.note = {
  nb: a => a,
  html(id, at){
    const nb = NB[id], D = DATA[id];
    const list = `<button class="gh" type="button" data-act="go" data-v="list:${id}">${ic('list', 20)}一覧</button>`;
    const head = phead(esc(nbName(nb)), {root: at.root || at.lay === 'land' && NAV.st.notes.length < 3}, D ? list : '');
    if (!D) return head + `<div class="load"><p>読みこんでいます…</p></div>`;
    const c = levels(nb, D.items), h = howTxt(nb), due = D.items.filter(it => isDue(rec(nb, it.id))).length;
    return head + segLv(c) + `<div class="lv">${[3, 2, 1, 0].map(i => `<span><i class="l${i}"></i>${LV[i]}<b>${comma(c[i])}</b></span>`).join('').replace(/<span><i class="l(\d)"><\/i>(.*?)<b>(.*?)<\/b><\/span>/g, '<div><span><i class="l$1"></i>$2</span><b>$3</b></div>')}</div>`
      + `<div class="setbox"><div class="top"><p>${esc(h[0])}<small>${esc(h[1])}</small></p><button class="gh" type="button" data-act="go" data-v="how:${id}">${ic('gear', 20)}変える</button></div><button class="btn" type="button" data-act="begin" data-nb="${id}">はじめる</button></div>`
      + (c[1] || due ? `<div class="bar2">${due ? `<button class="gh" type="button" data-act="quick" data-v="due">復習の日 ${due}${nb.u}</button>` : ''}${c[1] ? `<button class="gh" type="button" data-act="quick" data-v="weak">「まだ」だけ ${c[1]}${nb.u}</button>` : ''}</div>` : '')
      + `<div class="sec"><h2>${byChap(nb) ? '章' : nb.kind === 'kt' ? '分野' : '範囲'}をえらんで始める</h2><span>覚えた／全部</span></div>${D.chaps.length ? `<div class="segb fit by2">${[['', '分野'], ['chap', CHAPT]].map(([v, l]) => `<button type="button" data-act="nby" data-v="${v}" aria-pressed="${(setOf(nb).by || '') === v}">${l}</button>`).join('')}</div>` : ''}${unitRows(nb)}`
      + (id === 'sys' ? `<button class="tape" type="button" data-act="go" data-v="listen">${ic('sound', 28)}<span class="tx"><b>シス単 音声</b><small>${comma(LS.recAt)}番から聞く</small></span>${ic('chev', 22)}</button>` : '');
  }
};
const paneNb = b => NB[b.closest('[data-page]').dataset.page.split(':')[1]];
ACT.chap = b => { const s = CHOPEN[paneNb(b).id]; s.has(b.dataset.v) ? s.delete(b.dataset.v) : s.add(b.dataset.v); render(); };
/* 範囲の行：ほかの設定はそのままで、その範囲だけを始める（合う問題がなければ、頻度などを外す） */
ACT.unit = b => { const nb = paneNb(b), u = [b.dataset.v]; let p = poolOf(nb, u); const c = DATA[nb.id].chaps.find(c => 'c:' + c.id === u[0]); if (!p.length) p = (c || DATA[nb.id].unit.get(u[0])).items; begin(nb, p, {units: u, label: c ? c.name : unitName(nb, u[0])}); };
ACT.nby = b => { const nb = paneNb(b); setOf(nb).by = b.dataset.v; saveSet(nb); refocus(b, `[data-act=nby][data-v="${b.dataset.v}"]`); };
ACT.begin = b => { const nb = NB[b.dataset.nb], p = poolOf(nb); if (!p.length){ toast('合う問題がありません。「変える」で条件をゆるめてください。'); return; } begin(nb, p, {}); };
ACT.quick = b => { const nb = paneNb(b), w = b.dataset.v, p = DATA[nb.id].items.filter(it => { const r = rec(nb, it.id); return w === 'due' ? isDue(r) : r && r.last === 0; }); begin(nb, p, {label: w === 'due' ? '復習の日' : '「まだ」だけ'}); };
function begin(nb, pool, o){
  const S = setOf(nb), timed = nb.kind === 'book' && S.style !== 'card' && S.time !== 'all';
  startSes(nb, timed ? shuffle(pool) : pick(nb, pool, S.num), {src: 'note', label: o.label, limit: timed ? +S.time : 0, again: () => begin(nb, o.pool ? o.pool() : pool, o)});
}

/* ========== 出し方（ノートごとの設定。前のアプリの設定は全部ここにある） ========== */
const segb = (k, cur, list, cls = '') => `<div class="segb ${cls}">${list.map(([v, l, s]) => `<button type="button" data-act="hset" data-k="${k}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${l}${s ? `<small>${s}</small>` : ''}</button>`).join('')}</div>`;
const sw = (k, on, l, s = '') => `<button class="sw" type="button" role="switch" aria-checked="${!!on}" data-act="hsw" data-k="${k}"><span>${l}${s ? `<small>${s}</small>` : ''}</span><i></i></button>`;
const numBox = (nb, l) => `<div class="opt"><h2>${l}</h2><div class="num"><input type="number" min="1" inputmode="numeric" id="hnum" value="${setOf(nb).num === 'all' ? '' : esc(setOf(nb).num)}" placeholder="全部" aria-label="${l}"><span>${nb.u}</span>${segb('num', setOf(nb).num, [['20', '20'], ['50', '50'], ['all', '全部']], 'fit')}</div></div>`;
let rngOpen = false;
function rangeBox(nb){
  const D = DATA[nb.id], sel = new Set(selUnits(nb)), all = D.units, n = all.filter(u => sel.has(u.id)).reduce((s, u) => s + u.items.length, 0), S = setOf(nb), useNo = nb.kind === 'voc' && S.from;
  const chs = selChaps(nb), off = useNo || chs.length > 0, st = us => { const k = us.filter(u => sel.has(u.id)).length; return k === us.length ? 'true' : k ? 'mixed' : 'false'; };
  const box = (us, id, l, c, cls = '') => `<button class="chk ${cls}" type="button" role="checkbox" aria-checked="${off ? 'false' : st(us)}" data-act="hrng" data-v="${esc(id)}"><span>${esc(l)}</span><small>${c}${nb.u}</small></button>`;
  let list = '';
  if (rngOpen){
    list = box(all, '*', 'ぜんぶ', D.items.length);
    if (nb.kind === 'book'){
      const seen = {};
      for (const u of all){ for (const [d, p] of u.path.entries()) if (!seen[p.id]){ seen[p.id] = 1; const us = all.filter(x => x.path.includes(p)); list += box(us, 'p:' + p.id, p.name, us.reduce((s, x) => s + x.items.length, 0), d ? 'in' : ''); } list += `<div style="padding-left:${u.path.length > 1 ? 26 : 0}px">${box([u], u.id, u.name, u.items.length, 'in')}</div>`; }
    } else list += all.map(u => box([u], u.id, nb.id === 'sys' ? u.name + '番' : u.name, u.items.length)).join('');
    if (D.chaps.length) list += `<h3 class="chh">${CHAPT}でえらぶ<small>章をえらぶと、分野の代わりに章でしぼります</small></h3>` + D.chaps.map(c => `<button class="chk" type="button" role="checkbox" aria-checked="${chs.includes(c)}" data-act="hchap" data-v="${esc(c.id)}"><span>${esc(c.name)}</span><small>${c.items.length}${nb.u}</small></button>`).join('');
  }
  return `<div class="opt"><h2>${nb.kind === 'kt' ? '分野' : '範囲'}</h2><button class="lrow" type="button" data-act="hopen" aria-expanded="${rngOpen}" style="border:2px solid var(--line2);border-radius:12px;padding:8px 12px"><span>${esc(rangeTxt(nb))}<small>${useNo ? D.items.filter(it => it.n >= S.from && it.n <= (S.to || S.from)).length : comma(chs.length ? chs.reduce((s, c) => s + c.items.length, 0) : n)}${nb.u}</small></span>${ic(rngOpen ? 'up' : 'down', 22)}</button>${list ? `<div style="padding:6px 4px 0">${list}</div>` : ''}
    ${nb.id === 'sys' ? `<div class="num" style="margin-top:10px"><input type="number" inputmode="numeric" min="1" max="2027" id="hfrom" value="${S.from || ''}" placeholder="1" aria-label="はじめの番号"><span>〜</span><input type="number" inputmode="numeric" min="1" max="2027" id="hto" value="${S.to || ''}" placeholder="2027" aria-label="おわりの番号"><span>番</span></div>` : ''}</div>`;
}
PAGES.how = {
  nb: a => a,
  html(id, at){
    const nb = NB[id], S = setOf(nb), D = DATA[id]; if (!D) return phead('出し方', at, '', esc(nbName(nb)));
    const base = poolOf(nb, null, true), cnt = f => base.filter(f).length, dueN = cnt(it => isDue(rec(nb, it.id))), wkN = cnt(it => { const r = rec(nb, it.id); return r && r.last === 0; });
    let h = '';
    if (nb.kind === 'book'){
      h += `<div class="opt"><h2>答え方</h2>${segb('style', S.style, [['hide', '赤シート', 'かくして打つ'], ['show', '覚える', '見ながら打つ'], ['card', '単語帳', 'カードで見る']])}</div>` + rangeBox(nb);
      const k = i => D.items.filter(it => selUnits(nb).includes(it.s) && impOk(it, i)).length;
      h += `<div class="opt"><h2>重要度</h2>${segb('imp', S.imp, [['D', '最重要', `本文の太字<br>${comma(k('D'))}問`], ['DB', '太字すべて', `コラムも<br>${comma(k('DB'))}問`], ['all', 'すべて', `図・欄外も<br>${comma(k('all'))}問`]])}</div>`;
      if (S.style !== 'card') h += `<div class="opt"><h2>時間</h2>${segb('time', S.time, [['all', '時間なし'], ['60', '60秒'], ['120', '120秒']])}</div>`;
      if (S.style === 'card' || S.time === 'all') h += numBox(nb, '1回の問題数');
      if (S.style !== 'card') h += `<div class="opt"><h2>打ち方</h2>${segb('input', S.input, [['touch', '入力らん', 'スマホ・タブレット'], ['key', 'キーボード', 'ローマ字で打つ']])}</div>`;
      h += `<div class="opt">${sw('due', S.due, '復習の日の問題だけ', dueN + '問')}${sw('weak', S.weak, '「まだ」の問題だけ', wkN + '問')}${S.style !== 'card' ? sw('detail', S.detail, '打ち終わったら解説を出す') : ''}${sw('book', S.book, '教科書の順に出す', 'オフのときは、まぜて出す')}</div>`;
    } else if (nb.kind === 'kt'){
      const F = FTXT[nb.sub], inR = inRange(nb), k = f => D.items.filter(q => inR(q) && kindOk(nb, q, S.kind) && q.f >= f).length;
      h += rangeBox(nb)
        + `<div class="opt"><h2>出る回数<small class="bl">${esc(F.note)}</small></h2>${segb('freq', S.freq, [['3', F.t3, k(3) + '問'], ['2', F.t2, k(2) + '問'], ['1', 'すべて', k(1) + '問']])}</div>`
        + `<div class="opt"><h2>問題の形</h2>${segb('kind', S.kind, [['all', 'まぜる'], ['sel', 'えらぶ', '正誤・4択'], ['qa', '一問一答', '思い出す']])}</div>` + numBox(nb, '1回の問題数')
        + `<div class="opt">${sw('due', S.due, '復習の日の問題だけ', dueN + '問')}${sw('weak', S.weak, '「まだ」の問題だけ', wkN + '問')}${D.items.some(q => q.kk) ? sw('card', S.card, '解説のあとに、解ける過去問を出す') : ''}${D.items.some(q => q.img) ? sw('img', S.img, '「元の過去問を見る」を出す') : ''}</div>`;
    } else {
      h += rangeBox(nb)
        + `<div class="opt"><h2>向き</h2>${segb('dir', S.dir, [['fwd', '英語→日本語', '単語を見て意味'], ['rev', '日本語→英語', '意味を見て単語']])}</div>` + numBox(nb, '1回の枚数')
        + `<div class="opt">${sw('due', S.due, '復習の日の単語だけ', dueN + '語')}${sw('weak', S.weak, '「まだ」の単語だけ', wkN + '語')}${sw('order', S.order, '番号の順に出す', 'オフのときは、まぜて出す')}${sw('say', S.say, '英語が出たら、発音を読み上げる')}</div>`;
    }
    const n = poolOf(nb).length, timed = nb.kind === 'book' && S.style !== 'card' && S.time !== 'all', m = S.num === 'all' ? n : Math.min(n, +S.num || 20);
    return {body: phead('出し方', at, '', esc(nbName(nb))) + `<div class="hbox">${h}</div>`,
      foot: `<p class="note">${n ? timed ? `合う <b>${comma(n)}</b>${nb.u}から、${S.time}秒` : `合う <b>${comma(n)}</b>${nb.u}から <b>${comma(m)}</b>${nb.u}を出します` : '合う問題がありません。条件をゆるめてください'}</p><button class="btn" type="button" data-nb="${id}" data-act="begin" ${n ? '' : 'disabled'}>はじめる</button>`};
  },
  after(el, id){
    const nb = NB[id], S = setOf(nb), num = $('#hnum', el), a = $('#hfrom', el), b = $('#hto', el);
    if (num) num.addEventListener('change', () => { const n = parseInt(num.value, 10); S.num = n > 0 ? String(n) : 'all'; saveSet(nb); render(); });
    if (a) for (const f of [a, b]) f.addEventListener('change', () => { const x = parseInt(a.value, 10), y = parseInt(b.value, 10); if (x > 0 || y > 0){ S.from = clamp(x || 1, 1, 2027); S.to = clamp(y || 2027, S.from, 2027); } else S.from = S.to = null; saveSet(nb); render(); });
  }
};
ACT.hset = b => { const nb = paneNb(b); setOf(nb)[b.dataset.k] = b.dataset.v; saveSet(nb); refocus(b, `[data-k="${b.dataset.k}"][data-v="${b.dataset.v}"]`); };
ACT.hsw = b => { const nb = paneNb(b), S = setOf(nb); S[b.dataset.k] = !S[b.dataset.k]; saveSet(nb); refocus(b, `[data-act=hsw][data-k="${b.dataset.k}"]`); };
ACT.hopen = b => { rngOpen = !rngOpen; refocus(b, '[data-act=hopen]'); };
ACT.hrng = b => {
  const nb = paneNb(b), S = setOf(nb), D = DATA[nb.id], all = D.units.map(u => u.id), v = b.dataset.v, wasNo = nb.kind === 'voc' && S.from;
  const ids = v === '*' ? all : v.startsWith('p:') ? D.units.filter(u => u.path.some(p => p.id === v.slice(2))).map(u => u.id) : [v];
  const wasCh = selChaps(nb).length, cur = new Set(wasNo || wasCh ? [] : selUnits(nb)); if (wasNo) S.from = S.to = null; if (wasCh) S.chaps = [];
  const on = ids.every(i => cur.has(i)); ids.forEach(i => on ? cur.delete(i) : cur.add(i));
  S[rngKey(nb)] = cur.size === all.length ? null : all.filter(i => cur.has(i)); saveSet(nb); refocus(b, `[data-act=hrng][data-v="${CSS.escape(v)}"]`);
};
ACT.hchap = b => { const nb = paneNb(b), S = setOf(nb), v = b.dataset.v, a = selChaps(nb).map(c => c.id); S.chaps = a.includes(v) ? a.filter(x => x !== v) : [...a, v]; saveSet(nb); refocus(b, `[data-act=hchap][data-v="${CSS.escape(v)}"]`); };
function refocus(b, sel){ const pg = b.closest('[data-page]').dataset.page; render(); const x = $(`[data-page="${pg}"] ${sel}`); if (x) x.focus({preventScroll: true}); }

/* ========== 一覧 ========== */
const LV_F = [['all', 'すべて'], ['1', 'まだ'], ['2', '覚えた・定着'], ['0', 'これから']];
const LF = {};   // ノートごとの絞りこみ
let LISTIDS = null;   // 「今日の分」だけを見るとき
const lf = id => LF[id] ??= {q: '', u: '', lv: 'all', imp: 'all', sheet: false, rev: false};
function listOf(nb, T){
  if (T) return LISTIDS.ids.map(id => itemOf(nb, id)).filter(Boolean);
  const F = lf(nb.id), base = F.q.trim() ? findIn(nb, F.q).sort(byPos(nb)) : itemsOf(nb);
  const inR = F.u ? inRange(nb, [F.u]) : () => true;
  return base.filter(it => inR(it) && (F.lv === 'all' || (F.lv === '2' ? lvOf(rec(nb, it.id)) >= 2 : lvOf(rec(nb, it.id)) === +F.lv)) && (nb.kind !== 'book' || impOk(it, F.imp)) && (nb.kind !== 'kt' || F.imp === 'all' || it.f >= +F.imp));
}
PAGES.list = {
  nb: a => a,
  html(id, at){
    const nb = NB[id], F = lf(id); if (!DATA[id]) return phead('一覧', at);
    const today1 = at.name === 'tlist' && LISTIDS;
    return {body: phead(today1 ? today1.title : '一覧', {root: 0}, `<button class="gh sheetb${F.sheet ? ' on' : ''}" type="button" data-act="lsheet" aria-pressed="${F.sheet}">赤シート</button>`, esc(nbName(nb)))
      + (today1 ? '' : `<div class="srch">${ic('find', 22)}<input id="lq" type="search" value="${esc(F.q)}" placeholder="${nb.kind === 'voc' ? '英語・日本語・番号' : 'ことばでさがす'}" aria-label="この一覧からさがす" autocomplete="off"></div>
        <div class="bar2"><select class="slc" id="lu" aria-label="範囲"><option value="">${nb.kind === 'kt' ? '分野' : '範囲'}</option>${DATA[id].units.map(u => `<option value="${esc(u.id)}"${F.u === u.id ? ' selected' : ''}>${esc(nb.kind === 'book' ? unitFull(nb, u.id) : nb.id === 'sys' ? u.name + '番' : u.name)}</option>`).join('')}${DATA[id].chaps.length ? `<optgroup label="${CHAPT}">${DATA[id].chaps.map(c => `<option value="c:${esc(c.id)}"${F.u === 'c:' + c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</optgroup>` : ''}</select>
        <select class="slc" id="ll" aria-label="覚えぐあい">${LV_F.map(([v, l]) => `<option value="${v}"${F.lv === v ? ' selected' : ''}>${v === 'all' ? '覚えぐあい' : l}</option>`).join('')}</select>
        ${nb.kind === 'voc' ? '' : `<select class="slc" id="li" aria-label="${nb.kind === 'book' ? '重要度' : '出る回数'}">${(nb.kind === 'book' ? [['all', '重要度'], ['D', '最重要だけ'], ['DB', '太字すべて']] : [['all', '出る回数'], ['3', FTXT[nb.sub].t3], ['2', FTXT[nb.sub].t2]]).map(([v, l]) => `<option value="${v}"${F.imp === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`}</div>`)
      + (nb.kind === 'voc' && F.sheet ? `<div class="bar2"><div class="segb fit" style="width:100%">${[['', '意味をかくす'], ['1', '英語をかくす']].map(([v, l]) => `<button type="button" data-act="lrev" data-v="${v}" aria-pressed="${F.rev === !!v}">${l}</button>`).join('')}</div></div>` : '')
      + `<p class="lsum" id="lsum"></p><div id="lbox"></div>`, foot: `<button class="btn" type="button" data-act="lplay" id="lplay">この一覧を解く</button>`};
  },
  after(el, id, at){
    const nb = NB[id]; if (!DATA[id]) return; const F = lf(id), T = at.name === 'tlist' && LISTIDS;
    const fill = () => {
      const a = listOf(nb, T), box = $('#lbox', el); let cur = null;
      $('#lsum', el).textContent = a.length ? `${comma(a.length)}${nb.u}（覚えた ${comma(a.filter(it => lvOf(rec(nb, it.id)) >= 2).length)}・まだ ${comma(a.filter(it => lvOf(rec(nb, it.id)) === 1).length)}）` : '';
      box.className = F.sheet ? 'shon' + (F.rev && nb.kind === 'voc' ? ' rev' : '') : '';
      $('#lplay', el).disabled = !a.length; $('#lplay', el).innerHTML = a.length ? ph(`この一覧を解く｜（${a.length > +numOf(nb) ? `${comma(a.length)}${nb.u}から${numOf(nb)}${nb.u}` : comma(a.length) + nb.u}）`) : 'この一覧を解く';
      if (!a.length){ box.innerHTML = `<div class="load" style="padding:40px 0"><p>${F.lv === '1' && !F.q ? '「まだ」の問題はありません。' : '見つかりませんでした。'}</p></div>`; return; }
      lazyRows(box, a, it => { const u = unitKey(nb, it), h = !T && u !== cur ? `<h3 class="lsech">${esc(nb.kind === 'book' ? unitFull(nb, u) : nb.id === 'sys' ? unitName(nb, u) + '番' : unitName(nb, u))}</h3>` : ''; cur = u; return h + irow(nb, it); });
    };
    let t = 0; const q = $('#lq', el), bind = (s, k) => { const x = $(s, el); if (x) x.addEventListener('change', () => { F[k] = x.value; fill(); }); };
    if (q) q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { F.q = q.value; fill(); }, 180); });
    bind('#lu', 'u'); bind('#ll', 'lv'); bind('#li', 'imp'); fill();
  }
};
PAGES.tlist = PAGES.list;   // 「今日の分」だけの一覧
const numOf = nb => setOf(nb).num === 'all' ? Infinity : +setOf(nb).num || 20;
ACT.lsheet = b => { const F = lf(paneNb(b).id); F.sheet = !F.sheet; refocus(b, '[data-act=lsheet]'); };
ACT.lrev = b => { lf(paneNb(b).id).rev = !!b.dataset.v; refocus(b, `[data-act=lrev][data-v="${b.dataset.v}"]`); };
ACT.lplay = b => { const nb = paneNb(b), a = listOf(nb, b.closest('[data-page]').dataset.page.startsWith('tlist') && LISTIDS), go2 = () => startSes(nb, pick(nb, a, setOf(nb).num), {src: 'list', label: '一覧から', again: go2}); go2(); };

/* ========== さがす（ぜんぶのノートから） ========== */
const FQ = {q: ''};
PAGES.find = {
  html: (arg, at) => phead('さがす', {root: 0}) + `<div class="srch">${ic('find', 22)}<input id="fq" type="search" value="${esc(FQ.q)}" placeholder="例：扇状地、公開鍵、policy" aria-label="ことばでさがす" autocomplete="off" enterkeyhint="search"></div><div id="fbox"></div>`,
  after(el){
    const q = $('#fq', el), box = $('#fbox', el); let t = 0;
    const fill = () => {
      const s = q.value.trim(); FQ.q = q.value;
      if (!s){ box.innerHTML = '<p class="lead" style="margin-top:14px">教科書・共テ対策・英単語をまとめてさがします。シス単は番号でもさがせます。</p>'; return; }
      const R = NBS.map(nb => [nb, findIn(nb, s)]).filter(x => x[1].length), n = R.reduce((a, x) => a + x[1].length, 0);
      box.innerHTML = n ? `<p class="lsum">${comma(n)}件</p>` + R.map(([nb, a]) => `<div data-nb="${nb.id}"><h3 class="lsech">${esc(nbName(nb))}　${comma(a.length)}件</h3>${a.slice(0, 5).map(it => irow(nb, it)).join('')}${a.length > 5 ? `<button class="qt" type="button" data-act="fmore" data-v="${nb.id}">${esc(nbName(nb))}の${comma(a.length)}件を見る</button>` : ''}</div>`).join('') : '<div class="load" style="padding:40px 0"><p>見つかりませんでした。<br>漢字とひらがなを変えてみてください。</p></div>';
    };
    q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(fill, 160); }); fill();
    if (!q.value) setTimeout(() => q.focus({preventScroll: true}), 30);
  }
};
ACT.fmore = b => { const F = lf(b.dataset.v); F.q = FQ.q; F.u = ''; F.lv = 'all'; F.imp = 'all'; go('list:' + b.dataset.v); };
