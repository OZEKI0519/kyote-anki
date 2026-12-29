/* ========== 絵（アイコン・はなまる・○×） ========== */
const ICON = {
  today:'<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4M9 15.5l2.2 2.2L15.5 13"/>',
  note:'<path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6z"/><path d="M9.5 3v18M12.5 8h3.5M12.5 12h3.5"/>',
  rec:'<path d="M4 20h16"/><path d="M7 20v-6M12 20V7M17 20V11"/>',
  find:'<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>',
  x:'<path d="M6 6l12 12M18 6L6 18"/>', chev:'<path d="M9 5l7 7-7 7"/>', back:'<path d="M15 5l-7 7 7 7"/>', down:'<path d="M5 9l7 7 7-7"/>', up:'<path d="M5 15l7-7 7 7"/>',
  play:'<path d="M8 5.5v13l10.5-6.5z"/>', pause:'<path d="M8 5v14M16 5v14"/>', prev:'<path d="M18 6v12l-9-6zM6 6v12"/>', next:'<path d="M6 6v12l9-6zM18 6v12"/>',
  list:'<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  sound:'<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  gear:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>',
  move:'<path d="M4 8h14l-4-4M20 16H6l4 4"/>', copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  sheet:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 14h16"/>'
};
const ic = (k, s = 24, w = 2) => `<svg class="ic" aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" style="stroke-width:${w}">${ICON[k]}</svg>`;
const svg100 = (s, w, c, d, extra = '') => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 100 100" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex:none">${[].concat(d).map(x => `<path d="${x}" ${extra}/>`).join('')}</svg>`;
const RED = '#D3261B', GOOD = '#24579D';
const HANA = (() => {   // うずまきと花びら（手がき風に少しゆらす）
  const smooth = P => { let d = `M${P[0].map(v => v.toFixed(1)).join(' ')}`; for (let i = 0; i < P.length - 1; i++){ const a = P[Math.max(i - 1, 0)], b = P[i], c = P[i + 1], e = P[Math.min(i + 2, P.length - 1)]; d += `C${[b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map(v => v.toFixed(1)).join(' ')}`; } return d; };
  const A = [], C = [], T = 2.35, pi2 = Math.PI * 2, end = -.6 + T * pi2;
  for (let i = 0; i <= 46; i++){ const t = i / 46, a = -.6 + t * T * pi2, r = 2.5 + t * 24 + .9 * Math.sin(a * 1.7); A.push([50 + r * Math.cos(a), 50 + r * Math.sin(a) * .97]); }
  for (let i = 0; i < 59; i++){ const a = end + .1 + i / 56 * pi2, k = Math.abs(Math.sin(7 * (a - end - .1) / 2)), r = 29.5 + 13.5 * k ** .62 + .8 * Math.sin(a * 2.3); C.push([50 + r * Math.cos(a), 50 + r * Math.sin(a) * .97]); }
  return [smooth(A), smooth(C)];
})();
const hanamaru = (s, w = 4.6) => svg100(s, w, RED, HANA, 'pathLength="1"');
const maru = (s, w = 9, c = GOOD) => svg100(s, w, c, 'M58 14C30 8 11 30 13 54c2 24 24 37 45 32 22-5 33-27 28-48C81 20 62 11 44 17');
const batsu = (s, w = 11, c = RED) => svg100(s, w, c, 'M20 18C40 40 60 62 82 84M82 17C60 38 40 60 17 83');
const check = (s, w = 11, c = RED) => svg100(s, w, c, 'M14 52C24 60 32 72 38 82C48 56 64 32 90 14');

/* ========== 画面の大きさ：phone＝スマホ、port＝iPad縦、land＝iPad横・パソコン（見開き） ========== */
const mqLand = matchMedia('(min-width:960px) and (min-height:540px) and (orientation:landscape)'), mqPort = matchMedia('(min-width:700px)');
const lay = () => mqLand.matches ? 'land' : mqPort.matches ? 'port' : 'phone';
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ========== 画面の移動：タブごとに「開いているページの重なり」を持つ ========== */
const NAV = {tab: 'today', st: {today: ['today'], notes: ['notes'], rec: ['rec']}};
const NBSEL = {id: NB[store.get('dojo-nb')] ? store.get('dojo-nb') : 'geo-k'};   // ノートのタブで最後に開いたノート
const SCROLL = {};
const top1 = () => { const s = NAV.st[NAV.tab]; return s[s.length - 1]; };
function go(desc, tab){
  if (tab) NAV.tab = tab;
  const s = NAV.st[NAV.tab], [name, arg] = desc.split(':');
  if (name === 'note'){ NBSEL.id = arg; store.set('dojo-nb', arg); }
  if (s[s.length - 1] === desc) return render();
  const at = s.indexOf(desc); if (at >= 0) s.length = at;
  // 見開きでは、右ページのノートを選び直しても、重ねずに入れかえる
  if (name === 'note' && s.length > 1) s.length = 1;
  s.push(desc); delete SCROLL[desc]; render(true);
}
function back(){ const s = NAV.st[NAV.tab]; if (s.length > 1) s.pop(); render(true); }
function tabTo(t){
  if (NAV.tab === t && NAV.st[t].length > 1) NAV.st[t].length = 1; else if (NAV.tab === t){ const p = $('.pscroll'); if (p) p.scrollTo({top: 0, behavior: 'smooth'}); return; }
  NAV.tab = t; render(true);
}
/* いま見せるページ（スマホ・縦＝1枚、横＝2枚） */
function visiblePages(){
  const s = NAV.st[NAV.tab], t = s[s.length - 1];
  if (lay() !== 'land') return [t];
  if (NAV.tab === 'today') return ['today', s.length > 1 ? t : 'mada'];
  if (NAV.tab === 'rec') return ['rec', s.length > 1 ? t : 'rec2'];
  if (s.length === 1) return ['notes', 'note:' + NBSEL.id];
  if (s.length === 2) return ['notes', t];
  return s.slice(-2);
}
const PAGES = {};   // 名前: {html(引数, 場所), after(要素, 引数, 場所), nb(引数)}
let shown = [];
function pageHTML(desc, i, n){
  const [name, arg] = desc.split(':'), P = PAGES[name], at = {name, lay: lay(), side: n === 2 ? 'lr'[i] : '', root: (n === 2 && i === 0) || NAV.st[NAV.tab].length < 2 || NAV.st[NAV.tab].indexOf(desc) <= 0, arg};
  const h = P.html(arg, at), o = typeof h === 'string' ? {body: h} : h;
  return {at, P, arg, nb: P.nb ? P.nb(arg) : '', html: `<div class="pscroll">${o.body}</div>${o.foot ? `<div class="pstick">${o.foot}</div>` : ''}`};
}
function render(moved){
  if (!$('#play').hidden && !moved) { shown = []; }
  const list = visiblePages(), box = $('#panes'), n = list.length;
  $$('.pane', box).forEach((p, i) => { if (shown[i]) SCROLL[shown[i]] = $('.pscroll', p) ? $('.pscroll', p).scrollTop : 0; });
  while (box.children.length > n) box.lastElementChild.remove();
  list.forEach((desc, i) => {
    let el = box.children[i];
    if (!el){ el = document.createElement('section'); box.append(el); }
    const p = pageHTML(desc, i, n), sw = moved && shown[i] !== desc;
    el.className = 'pane' + (n === 2 ? ' ' + 'lr'[i] : ''); el.dataset.nb = p.nb || ''; el.dataset.page = desc;
    el.innerHTML = p.html;
    if (sw){ void el.offsetWidth; el.classList.add('swap'); }
    if (p.P.after) p.P.after(el, p.arg, p.at);
    const sc = $('.pscroll', el); if (SCROLL[desc]) sc.scrollTop = SCROLL[desc];
  });
  shown = list;
  renderTabs(); kkFill();
}
function renderTabs(){
  $('#tabs').innerHTML = [['today', '今日', 'today'], ['notes', 'ノート', 'note'], ['rec', '記録', 'rec']].map(([k, t, i]) =>
    `<button type="button" data-act="tab" data-v="${k}"${NAV.tab === k ? ' aria-current="page"' : ''}>${ic(i, lay() === 'phone' ? 24 : 26)}<span>${t}</span></button>`).join('');
}
const phead = (title, at, right = '', sub = '') => `<header class="phead">${at.root ? '' : `<button class="icb" type="button" data-act="back" aria-label="もどる">${ic('back', 26)}</button>`}<h1>${title}${sub ? `<small>${sub}</small>` : ''}</h1>${right}</header>`;
/* 文を「｜」のところだけで折り返す（ことばの途中で切れないように） */
const ph = s => `<span>${s.split('｜').map(x => `<span class="ph">${x.trimEnd()}</span>${/\s$/.test(x) ? ' ' : ''}`).join('')}</span>`;
const chip = nb => `<span class="chip" aria-hidden="true">${nb.ch}</span>`;

/* ---------- お知らせと、重ねて出す案内 ---------- */
let toastT = 0;
function toast(t){ const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2600); }
function dialog(html, acts){
  const d = document.createElement('div'), was = document.activeElement; d.className = 'dim';
  d.innerHTML = `<div class="dlg" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
  document.body.append(d); $('.dlg', d).focus();
  const close = () => { d.remove(); if (was && was.isConnected) was.focus({preventScroll: true}); };
  d.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (b){ close(); const f = acts[b.dataset.d]; if (f) f(); } else if (e.target === d && !acts.must) close(); });
  d.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Escape' && !acts.must) close();
    if (e.key === 'Tab'){ const f = $$('button', d); if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1){ e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
  });
}

/* ---------- 押したときの動き：data-act の名前で呼び出す ---------- */
const ACT = {
  tab: b => tabTo(b.dataset.v), back: () => back(), go: b => go(b.dataset.v),
  say: b => say(b.dataset.v)
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  const f = ACT[b.dataset.act]; if (f) f(b, e);
});
let wasLay = lay();
const onLay = () => { if (lay() === wasLay) return; wasLay = lay(); document.body.dataset.lay = wasLay; render(); if (SES) playRender(true); };
mqLand.addEventListener('change', onLay); mqPort.addEventListener('change', onLay);
document.body.dataset.lay = wasLay;

/* ========== 過去問の画像（パスワードで開く版だけ） ========== */
const KKP = {}, KKS = {};
function kkLoad(n){
  const k = n.split('_')[0];
  return KKP[k] ??= getData('data/kkp/' + k + '.json').then(o => { Object.assign(KKS, o); return o; }).catch(e => { delete KKP[k]; throw e; });
}
function kkFill(root){
  $$('img[data-kimg]:not([src])', root).forEach(im => {
    const d = im.closest('details'); if (d && !d.open) return;
    const n = im.dataset.kimg;
    if (KKS[n]){ im.src = KKS[n]; return; }
    kkLoad(n).then(() => { if (KKS[n]) im.src = KKS[n]; }).catch(() => { im.alt = '画像を読みこめませんでした。通信を確かめて、もう一度開いてください。'; });
  });
}
document.addEventListener('toggle', e => { if (e.target.matches && e.target.matches('details.fold') && e.target.open) kkFill(e.target); }, true);
const srcHead = q => (q.src || '').split(' / ')[0];
function foldImg(q){
  if (!q.img || !q.img.length) return '';
  return `<details class="fold"><summary>${ic('chev', 18)}<span>元の過去問を見る<small>${esc(srcHead(q).replace(/^(\d{4}) /, '$1年度 '))}</small></span></summary>
    <div class="imgs">${q.img.map(n => `<img data-kimg="${esc(n)}" data-act="zoom" data-v="${esc(q.img.join('|'))}" alt="過去問の画像">`).join('')}</div><p class="nt">画像を押すと、大きく表示します</p></details>`;
}
ACT.zoom = b => {
  const z = $('#zoom'); z.innerHTML = `<button class="gh" type="button" data-act="zoomx">${ic('x', 20)}閉じる</button>` + b.dataset.v.split('|').map(n => `<img data-kimg="${esc(n)}" alt="過去問の画像">`).join('');
  z.hidden = false; z.scrollTop = 0; kkFill(z); $('button', z).focus();
};
ACT.zoomx = () => { $('#zoom').hidden = true; };

/* ========== 読み上げ（端末の声） ========== */
const canSay = 'speechSynthesis' in window;
// 端末の中の声を先に使う。ネット経由の声は、速さ2倍をこえると音が出なくなるため
const voiceFor = lang => {
  const vs = canSay ? speechSynthesis.getVoices() : [];
  const pickV = l => lang === 'en' ? (l.find(v => /^en[-_]US/i.test(v.lang)) || l.find(v => /^en/i.test(v.lang))) : l.find(v => /^ja/i.test(v.lang));
  return pickV(vs.filter(v => v.localService)) || pickV(vs);
};
function utter(text, lang, rate){
  const u = new SpeechSynthesisUtterance(text); u.lang = lang === 'en' ? 'en-US' : 'ja-JP';
  const v = voiceFor(lang); if (v) u.voice = v;
  let r = rate || (lang === 'en' ? .9 : 1.05); if (!v || !v.localService) r = Math.min(r, 2);
  u.rate = r; return u;
}
function say(t){ if (!canSay || !t) return; speechSynthesis.cancel(); speechSynthesis.speak(utter(t, 'en')); }
const sayBtn = (t, label, s) => canSay ? `<button class="sayb${s ? ' s' : ''}" type="button" data-act="say" data-v="${esc(t)}" aria-label="${esc(label)}">${ic('sound', s ? 19 : 24)}</button>` : '';
const buzz = () => { try { if (navigator.vibrate) navigator.vibrate(90); } catch(e){} };
