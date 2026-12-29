/* ========== 1問の見せ方（一覧・さがす・解説で共通） ========== */
const IMP = {D:'最重要', B:'本文外の太字', L:'重要'};
const TYPE = {qa:'一問一答', tf:'正誤', choice4:'4択', combo:'正誤の組合せ', order:'並べ替え'};
const freqTxt = (nb, q) => q.fn || (FTXT[nb.sub] || {})[q.f] || '';
const freqShort = q => q.fn ? q.fn.replace(/^同じテーマは/, '').split(' ')[0] : ['', '1〜2回', '3〜5回', '6回以上'][q.f] || '';
const examOf = q => { const m = (q.src || '').match(/^(\d{4})\s*(センター)?\s*(本試験|追試験|追再試験)/); return m ? `${m[1]} ${m[2] || m[3]}` : ''; };
const ansList = it => uniq(it.a);
const ansTxt = it => { const a = ansList(it); return a[0] + (a.length > 1 ? `（${a.slice(1).join('・')}）` : ''); };
const filled = it => { const [a, b] = it.q.split('＿＿'); return `${esc(a)}<b>${esc(ansTxt(it))}</b>${esc(b || '')}`; };
/* 英単語の意味：品詞の記号を小さな札にする */
const fmtMean = m => String(m || '').split('／').map(s => { const x = s.trim().match(/^([名動形副前接助代間熟])\s+(.*)$/); return x ? `<span class="pos">${x[1]}</span>${esc(x[2])}` : esc(s.trim()); }).join('<span class="msep">／</span>');
const jaSpeech = m => String(m || '').replace(/(^|／)\s*[名動形副前接助代間熟]\s+/g, '$1').replace(/[〜～]/g, '').replace(/[（(][^）)]*[）)]/g, '').split('／').map(x => x.trim()).filter(Boolean).join('。');
const cntTxt = c => c ? `共テ・センター 23回中${c}回` : '';

/* 教科書の問題 → その語が出た共テの問題（逆引き） */
const T2K = {};
function tb2kt(sub){
  const nb = NB[sub + '-k']; if (!nb || !DATA[nb.id]) return {};
  if (!T2K[sub]){ T2K[sub] = {}; for (const q of DATA[nb.id].items) for (const id of q.tb || []) (T2K[sub][id] ??= []).push(q); }
  return T2K[sub];
}
/* 教科書の解説：図・欄外、取り違え注意、書き取り、出た共テ、前後の問題 */
function bookExtras(nb, it){
  const L = itemsOf(nb), i = DATA[nb.id].pos.get(it.id);
  const rel = [i - 1, i + 1].filter(j => L[j] && L[j].s === it.s && L[j].t === it.t && L[j].a[0] !== it.a[0]);
  const kt = (tb2kt(nb.sub)[it.id] || []).slice(0, 4);
  return (it.e ? `<div class="dbox big"><h2>解説</h2>${esc(it.e)}</div>` : '')
    + (it.c ? `<div class="warnb"><h2>取り違え注意</h2>${esc(it.c)}</div>` : '')
    + (it.j ? `<div class="kanji"><h2>書き取り・入力の注意</h2>${esc(it.j)}</div>` : '')
    + (it.b ? `<div class="dbox"><h2>教科書の図・欄外・コラムから</h2>${esc(it.b)}</div>` : '')
    + (kt.length ? `<div class="tb"><h2>この語が出た共テ・センター</h2>${kt.map(q => `<p>${examOf(q) ? `<b>${esc(examOf(q))}</b>　` : ''}${esc(q.kk ? q.kk.title : q.q.split('\n')[0])}</p>`).join('')}</div>` : '')
    + (rel.length ? `<div class="dbox rel"><h2>前後の問題とあわせて覚える</h2>${rel.map(j => `<p>・${filled(L[j])}</p>`).join('')}</div>` : '');
}
/* 共テの問題 → 教科書で確かめる */
function tbBox(nb, q){
  const bk = NB[nb.sub + '-b'], its = bk && DATA[bk.id] ? (q.tb || []).map(id => itemOf(bk, id)).filter(Boolean).slice(0, 6) : [], pg = ((q.src || '').split(' / ')[1] || '').trim();
  if (!its.length && !pg) return '';
  return `<div class="tb"><h2>教科書で確かめる${pg ? `<small>　${esc(pg.replace(/^教科書\s*/, ''))}</small>` : ''}</h2>${its.map(it => `<p>${filled(it)} <small>p.${it.p}</small></p>`).join('')}</div>`;
}
const kkBody = k => `<div class="dbox"><h2>どんな問題か</h2>${esc(k.gaiyou)}</div><div class="dbox"><h2>必要な知識</h2>${esc(k.hitsuyou)}</div><div class="dbox"><h2>解き方</h2>${esc(k.tokikata)}</div><div class="dbox"><h2>正解と解説</h2>${esc(k.seikai)}</div>`;
const egHTML = w => w.x ? `<div class="eg"><div><p lang="en">${esc(w.x)}</p>${w.xj ? `<p>${esc(w.xj)}</p>` : ''}</div>${sayBtn(w.x, '例文を聞く', 1)}</div>` : '';
/* 一覧の行を開いたときの中身 */
function detailHTML(nb, it){
  if (nb.kind === 'book') return `<p class="yomi">読み：${esc(uniq(it.k).join('／'))}</p>${bookExtras(nb, it)}`;
  if (nb.kind === 'kt') return `<div class="dbox"><h2>解説</h2>${esc(it.e)}</div>${tbBox(nb, it)}${it.kk ? `<div class="dbox"><h2>この知識で解ける過去問${examOf(it) ? '　' + esc(examOf(it)) : ''}</h2>${esc(it.kk.title)}：${esc(it.kk.gaiyou)}</div><div class="dbox"><h2>解き方</h2>${esc(it.kk.tokikata)}</div>` : ''}${it.img ? `<div style="margin-top:12px">${foldImg(it)}</div>` : ''}<p class="src">${esc(srcHead(it))}</p>`;
  return `<div class="wline" style="margin-top:0">${sayBtn(it.w, '発音を聞く', 1)}<span class="pron" style="margin:0">${esc(it.p || '')}</span></div>${egHTML(it)}${it.e ? `<div class="dbox">${esc(it.e)}</div>` : ''}${it.e2 ? `<div class="dbox"><h2>さらに詳しく</h2>${esc(it.e2)}</div>` : ''}${it.src ? `<p class="src">${esc(it.src)}</p>` : ''}`;
}
/* 一覧の1行。押すと赤シートがめくれて、解説が開く */
function irow(nb, it, o = {}){
  const r = rec(nb, it.id), lv = lvOf(r);
  const st = o.st ?? (lv === 1 ? '<b class="ng">まだ</b>' : lv >= 2 ? `<b>${LV[lv]}</b>` : '');
  let q, a = '', m = '';
  if (nb.kind === 'book'){ q = `<span class="irq">${filled(it)}</span>`; m = `p.${it.p}`; }
  else if (nb.kind === 'kt'){ q = `<span class="irq">${esc(it.q)}</span>`; a = `<span class="ira"><span class="t">${esc(it.a)}</span></span>`; m = esc(freqShort(it)); }
  else { q = `<span class="irq en" lang="en"><span class="w">${esc(it.w)}</span><small>${esc(it.p || '')}</small></span>`; a = `<span class="ira" lang="ja"><span class="t">${fmtMean(it.m)}</span></span>`; m = it.n && nb.id === 'sys' ? it.n + '番' : it.c ? it.c + '回' : ''; }
  return `<div class="ir" data-nb="${nb.id}" data-id="${esc(it.id)}"><button class="irh" type="button" data-act="lift" aria-expanded="false">${q}<span class="irm">${o.nb ? esc(nbShort(nb)) + '<br>' : ''}${o.plain ? '' : m}${st ? (m && !o.plain ? '<br>' : '') + st : ''}</span>${a}</button><div class="ire" hidden></div></div>`;
}
ACT.lift = b => {
  const ir = b.closest('.ir'), nb = NB[ir.dataset.nb], it = itemOf(nb, ir.dataset.id), ex = $('.ire', ir), on = !ir.classList.contains('open');
  if (on && !ex.innerHTML) ex.innerHTML = detailHTML(nb, it);
  ex.hidden = !on; ir.classList.toggle('open', on); b.setAttribute('aria-expanded', on);
};
/* 長い一覧は、画面に近づいた分だけ足していく */
function lazyRows(box, list, rowOf, step = 50){
  let i = 0; box.innerHTML = '';
  const end = document.createElement('div'); end.className = 'more';
  const add = () => { const h = list.slice(i, i + step).map(rowOf).join(''); i += step; end.insertAdjacentHTML('beforebegin', h); if (i >= list.length){ io.disconnect(); end.remove(); } };
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) add(); }, {root: box.closest('.pscroll,.lscroll'), rootMargin: '600px'});
  box.append(end); add(); if (i < list.length) io.observe(end);
}
/* 上付き・下付き・全角・大文字のちがいを無視してさがす */
const norm = t => String(t || '').normalize('NFKC').replace(/−/g, '-').toLowerCase();
const KEYS = new WeakMap();
function keyOf(nb, it){
  let k = KEYS.get(it); if (k) return k;
  if (nb.kind === 'book') k = it.q + it.a.join(' ') + it.k.join(' ') + it.e + it.b + it.c + ' p.' + it.p + ' ' + (DATA[nb.id].topics[it.t] || '');
  else if (nb.kind === 'kt') k = it.q + it.a + it.e + it.src + (it.kk ? it.kk.title + it.kk.gaiyou : '');
  else k = [it.w, it.m, it.e, it.e2].join(' ');
  k = norm(k); KEYS.set(it, k); return k;
}
/* 見出しになる部分（答えや単語）に当たったものを先に出す */
const headOf = (nb, it) => norm(nb.kind === 'book' ? it.a.join(' ') : nb.kind === 'kt' ? it.a + ' ' + (it.w || '') : it.w);
function findIn(nb, q){
  const s = norm(q.trim()); if (!s || !DATA[nb.id]) return [];
  if (nb.kind === 'voc' && /^\d+$/.test(s)) return nb.id === 'sys' ? itemsOf(nb).filter(it => String(it.n) === s) : [];
  const a = itemsOf(nb).filter(it => keyOf(nb, it).includes(s));
  return a.map((it, i) => [headOf(nb, it) === s ? 0 : headOf(nb, it).startsWith(s) ? 1 : headOf(nb, it).includes(s) ? 2 : 3, i, it]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map(x => x[2]);
}
