"use strict";
{
const APP_VERSION = "1.2.0";
const KEY = "kyote-anki-v1", STEPS = [3, 7, 14, 30, 60, 120];
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

// ---------- 保存 ----------
let st = {p: {}, imp: [], mode: "self", dir: "fwd", kkOpen: false};
try { const v = JSON.parse(localStorage.getItem(KEY)); if (v) st = Object.assign(st, v); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
const ymd = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const today = () => ymd(new Date());
const addDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d); };

// ---------- 問題データ ----------
// data/index.json の files に並んだJSONを読み込む。ファイル名「科目_分野.json」の分野部分を area にする。
let BASE = [], ALL = [], DATA_VER = "", loadErr = [];
const areaOf = f => { const m = f.replace(/\.json$/, "").split("_"); return m.length > 1 ? m.slice(1).join("_") : ""; };
const valid = q => q && ["id","subject","unit","question","answer"].every(k => typeof q[k] === "string" && q[k]);
async function loadData() {
  const idx = await (await fetch("data/index.json", {cache: "no-cache"})).json();
  DATA_VER = idx.version || "";
  const lists = await Promise.all(idx.files.map(async f => {
    try {
      const r = await fetch("data/" + encodeURIComponent(f), {cache: "no-cache"});
      if (!r.ok) throw new Error(r.status);
      const arr = await r.json();
      return arr.filter(valid).map(q => ({area: areaOf(f), ...q}));
    } catch (e) { loadErr.push(f); return []; }
  }));
  BASE = lists.flat();
}
let BYID = new Map();
const rebuild = () => { const m = new Map(); for (const q of [...BASE, ...st.imp]) m.set(q.id, {area: q.area || q.unit, ...q}); ALL = [...m.values()]; BYID = m; };
const uniq = a => [...new Set(a)];
const subjects = () => uniq(ALL.map(q => q.subject));
const isDue = q => { const p = st.p[q.id]; return !p || p.due <= today(); };

// ---------- 絞り込み ----------
const opts = (el, list) => { const v = el.value; el.innerHTML = '<option value="">すべて</option>' + list.map(s => `<option>${esc(s)}</option>`).join(""); el.value = list.includes(v) ? v : ""; };
function fillSub() { opts($("#fSub"), subjects()); fillArea(); }
function fillArea() { showDir(); showKk(); const s = $("#fSub").value; opts($("#fArea"), uniq(ALL.filter(q => !s || q.subject === s).map(q => q.area))); fillUnit(); }
function fillUnit() { const s = $("#fSub").value, a = $("#fArea").value; opts($("#fUnit"), uniq(ALL.filter(q => (!s || q.subject === s) && (!a || q.area === a)).map(q => q.unit))); info(); }
function pool() {
  const s = $("#fSub").value, a = $("#fArea").value, u = $("#fUnit").value, w = $("#fWrong").checked, all = $("#fAll").checked;
  return ALL.filter(q => (!s || q.subject === s) && (!a || q.area === a) && (!u || q.unit === u) && (!w || st.p[q.id]?.last === 0) && (all || w || isDue(q)));
}
function info() {
  const p = pool(), rev = p.filter(q => st.p[q.id]).length;
  $("#poolInfo").textContent = `${p.length}問（復習${rev}・新規${p.length - rev}）`;
  const d = ALL.filter(q => st.p[q.id] && st.p[q.id].due <= today()).length;
  $("#dueLine").textContent = `今日の復習 ${d}問 ／ 全${ALL.length}問`;
}
["#fUnit", "#fWrong", "#fAll", "#fN"].forEach(s => $(s).addEventListener("change", info));
$("#fSub").addEventListener("change", fillArea);
$("#fArea").addEventListener("change", fillUnit);
const setMode = m => { st.mode = m; save(); document.querySelectorAll("#modeSeg button").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === m)); };
document.querySelectorAll("#modeSeg button").forEach(b => b.onclick = () => setMode(b.dataset.m));
setMode(st.mode);
// 英単語の出題の向き：英語→日本語（fwd）／日本語→英語（rev）
const setDir = d => { st.dir = d; save(); document.querySelectorAll("#dirSeg button").forEach(b => b.setAttribute("aria-pressed", b.dataset.d === d)); };
document.querySelectorAll("#dirSeg button").forEach(b => b.onclick = () => setDir(b.dataset.d));
setDir(st.dir || "fwd");
const isVocab = q => q.area === "英単語";
// 地理の過去問：答えのあとに「この知識で解ける過去問」カードを出す。最初から開くかどうかを選べる
const showKk = () => { const s = $("#fSub").value; $("#kkBox").hidden = !ALL.some(q => q.kakomon && (!s || q.subject === s)); };
$("#fKk").checked = !!st.kkOpen;
$("#fKk").addEventListener("change", () => { st.kkOpen = $("#fKk").checked; save(); });
const showDir = () => { const s = $("#fSub").value; $("#dirBox").hidden = !ALL.some(q => isVocab(q) && (!s || q.subject === s)); };
// 向きに応じて「問い」と「答え」を入れ替える
const rev = q => st.dir === "rev" && isVocab(q);
const Q = q => rev(q) ? q.answer : q.question;
const A = q => rev(q) ? q.question : q.answer;

// ---------- 出題 ----------
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
let queue = [], idx = 0, score = 0, answered = false;
$("#startBtn").onclick = () => {
  const p = pool(); if (!p.length) { $("#poolInfo").textContent = "出せる問題がありません"; return; }
  const rev = p.filter(q => st.p[q.id]).sort((a, b) => st.p[a.id].due.localeCompare(st.p[b.id].due));
  const nw = shuffle(p.filter(q => !st.p[q.id])).sort((a, b) => (b.frequency || 0) - (a.frequency || 0) || (a.difficulty || 0) - (b.difficulty || 0));
  queue = shuffle([...rev, ...nw].slice(0, +$("#fN").value)); idx = 0; score = 0;
  $("#setup").hidden = true; $("#play").hidden = false; window.scrollTo(0, 0); show();
};
$("#quitBtn").onclick = () => end();

// 4択の誤答：同じ単元 → 同じ分野 → 同じ科目の答えから選ぶ（選択肢つき・並べ替えの問題の答えは使わない）
const ownChoices = q => Array.isArray(q.choices) && q.choices.length > 1 && q.type !== "order";
const canMc = x => !ownChoices(x) && x.type !== "order";
function distractors(q) {
  let d = [];
  const add = list => { for (const a of shuffle(uniq(list.filter(canMc).map(A)))) if (a !== A(q) && !d.includes(a) && d.length < 3) d.push(a); };
  add(ALL.filter(x => x.subject === q.subject && x.area === q.area && x.unit === q.unit));
  if (d.length < 3) add(ALL.filter(x => x.subject === q.subject && x.area === q.area));
  if (d.length < 3) add(ALL.filter(x => x.subject === q.subject));
  return d;
}
const TYPE = {qa: "一問一答", tf: "正誤", choice4: "4択", combo: "組合せ", order: "並べ替え", cloze: "穴埋め"};
const IMP = {D: "最重要", L: "重要", B: "本文外の太字"};
// 教科書の穴埋め文：空欄（＿＿）を、出題中は下線、答えでは太字の答えにする
const BLANK = "＿＿";
const clozeQ = q => q.question.split(BLANK).map(esc).join('<span class="blank">　？　</span>');
const filled = q => q.question.split(BLANK).map(esc).join(`<b class="fill">${esc(q.answer)}</b>`);
const examOf = q => String(q.source || "").split(" / ")[0];
function show() {
  if (idx >= queue.length) return end();
  answered = false; const q = queue[idx];
  $("#prog").textContent = `${idx + 1} / ${queue.length}`; $("#progBar").style.width = idx / queue.length * 100 + "%";
  const p = st.p[q.id], tag = !p ? "新規" : p.last === 0 ? "前回×" : "復習";
  const sys = q.systan ? `・シス単${q.systan}` : "";
  const qcls = (isVocab(q) && !rev(q) ? "q word" : "q") + (Q(q).length > 70 ? " long" : "");
  const kind = [TYPE[q.type], IMP[q.imp]].filter(Boolean).map(t => `<span class="tag">${esc(t)}</span>`).join("");
  const qtext = q.type === "cloze" && !rev(q) ? clozeQ(q) : esc(Q(q));
  let html = `<div class="meta"><span>${kind}${esc(q.subject)}・${esc(q.unit)}${sys}</span><span>${tag}・頻度${"★".repeat(q.frequency || 0)}</span></div><div class="${qcls}">${qtext}</div>`;
  // 正誤・4択・組合せは、問題についている選択肢で答える（4択は毎回並べ替える）
  let ch = null;
  if (ownChoices(q)) ch = q.type === "choice4" ? shuffle([...q.choices]) : q.choices;
  else if (st.mode === "mc" && canMc(q)) { const d = distractors(q); if (d.length === 3) ch = shuffle([A(q), ...d]); }
  if (ch) {
    html += `<div class="choices${ch.length === 2 ? " two" : ""}">${ch.map((c, i) => `<button data-i="${i}">${i + 1}. ${esc(c)}</button>`).join("")}</div><div id="after"></div>`;
    $("#card").innerHTML = html;
    $("#card").querySelectorAll(".choices button").forEach(b => b.onclick = () => choose(b, ch));
  } else {
    html += `<div id="after"><button class="btn" id="reveal">答えを見る</button></div>`;
    $("#card").innerHTML = html; $("#reveal").onclick = reveal;
  }
}
// 英単語は、発音・読み上げ・例文も表示する
const canSpeak = "speechSynthesis" in window;
function speak(text) {
  if (!canSpeak) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; u.rate = 0.9;
  const v = speechSynthesis.getVoices().find(v => /^en[-_]US/i.test(v.lang)) || speechSynthesis.getVoices().find(v => /^en/i.test(v.lang));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}
const sayBtn = (t, label) => canSpeak ? `<button class="say" data-say="${esc(t)}" aria-label="${esc(label)}">🔊</button>` : "";
function ansHtml(q) {
  let h = `<div class="ans">`;
  if (isVocab(q)) {
    h += `<div class="word"><b class="en">${esc(q.question)}</b>${sayBtn(q.question, "発音を聞く")}${q.pronunciation ? `<span class="pron">${esc(q.pronunciation)}</span>` : ""}</div>`;
    h += `<b>${esc(q.answer)}</b>`;
    if (q.example) h += `<div class="eg"><p lang="en">${esc(q.example)}${sayBtn(q.example, "例文を聞く")}</p>${q.example_ja ? `<p>${esc(q.example_ja)}</p>` : ""}</div>`;
  } else {
    h += `<b>${esc(q.answer)}</b>`;
    if (q.alt?.length) h += `<div class="sub">別解：${esc(q.alt.join("・"))}</div>`;
    if (q.reading?.length) h += `<div class="sub">読み：${esc(q.reading.join("／"))}</div>`;
    if (q.type === "cloze") h += `<p class="sent">${filled(q)}</p>`;
  }
  h += `<p class="ex">${esc(q.explanation)}</p>`;
  if (q.book) h += `<div class="box"><h4>教科書の図・欄外・コラムから</h4>${esc(q.book)}</div>`;
  if (q.caution) h += `<div class="box warn"><h4>取り違え注意</h4>${esc(q.caution)}</div>`;
  if (q.writing) h += `<div class="box warn"><h4>書き取りの注意</h4>${esc(q.writing)}</div>`;
  h += bookLinks(q) + examLinks(q) + kakomonCard(q);
  if (q.systan) h += `<div class="src">システム英単語 ${esc(q.systan)}番</div>`;
  if (q.source) h += `<div class="src">出典：${esc(q.kakomon ? examOf(q) : q.source)}</div>`;
  return h + `</div>`;
}
// 過去問 → 教科書：解くのに使う教科書の太字と、そのページ
function bookLinks(q) {
  const its = (q.tb || []).map(id => BYID.get(id)).filter(Boolean).slice(0, 6);
  const pg = String(q.source || "").split(" / ")[1] || "";
  if (!its.length && !pg) return "";
  return `<div class="box book"><h4>教科書で確かめる</h4>${pg ? `<div class="pgs">${esc(pg)}</div>` : ""}${its.map(it => `<div>・${filled(it)} <span class="pgs">p.${esc(it.page)}</span></div>`).join("")}</div>`;
}
// 教科書の太字 → その語が出た共テ・センターの問題
function examLinks(q) {
  const ks = (q.kt || []).map(id => BYID.get(id)).filter(Boolean);
  if (!ks.length) return "";
  return `<div class="box"><h4>この語が出た共テ・センター（${ks.length}問）</h4>${ks.slice(0, 4).map(k => `<div><span class="yr">${esc(examOf(k).replace(/ (地理|旧地理).*$/, ""))}</span>${esc(k.kakomon ? k.kakomon.title : k.question.split("\n")[0])}</div>`).join("")}</div>`;
}
// この知識で解ける過去問：どんな問題か → 必要な知識 → こう解く → 正解
function kakomonCard(q) {
  const k = q.kakomon; if (!k) return "";
  const sec = (n, t, v) => v ? `<div class="ksec"><h5><i>${n}</i>${t}</h5>${esc(v)}</div>` : "";
  return `<details class="kk"${st.kkOpen ? " open" : ""}><summary>この知識で解ける過去問 ▸ <span class="yr">${esc(examOf(q))}</span></summary>
    <h4>${esc(k.title)}</h4>${sec(1, "どんな問題だったか", k.gaiyou)}${sec(2, "必要な知識", k.hitsuyou)}${sec(3, "こう解く", k.tokikata)}${sec(4, "正解と解説", k.seikai)}</details>`;
}
document.addEventListener("click", e => { const b = e.target.closest(".say"); if (b) speak(b.dataset.say); });
function reveal() {
  const q = queue[idx]; answered = true;
  $("#after").innerHTML = ansHtml(q) + `<div class="grade"><button class="g0" id="gx">× まちがい</button><button class="g1" id="go">○ 正解</button></div>`;
  $("#gx").onclick = () => grade(0); $("#go").onclick = () => grade(1);
}
function choose(b, ch) {
  if (answered) return; answered = true;
  const q = queue[idx], ok = ch[+b.dataset.i] === A(q);
  $("#card").querySelectorAll(".choices button").forEach(x => { if (ch[+x.dataset.i] === A(q)) x.classList.add("right"); else if (x === b) x.classList.add("wrong"); x.disabled = true; });
  record(q, ok ? 1 : 0);
  $("#after").innerHTML = ansHtml(q) + `<button class="btn" id="next">${ok ? "○ 正解" : "× まちがい"}　次へ</button>`;
  $("#next").onclick = next;
}
// 間隔反復：まちがい→翌日、正解→3日後・7日後・14日後・30日後・60日後・120日後
function record(q, ok) {
  const p = st.p[q.id] || {lv: -1, c: 0, n: 0}; p.n++; p.c += ok; p.last = ok;
  if (ok) { p.lv = Math.min(p.lv + 1, STEPS.length - 1); p.due = addDays(STEPS[p.lv]); } else { p.lv = -1; p.due = addDays(1); }
  st.p[q.id] = p; score += ok; save();
}
function grade(ok) { record(queue[idx], ok); next(); }
function next() { idx++; show(); }
function end() {
  $("#progBar").style.width = "100%";
  const n = Math.min(idx, queue.length);
  $("#card").innerHTML = `<div class="done"><div class="big">${score} / ${n}</div><p>おつかれさま。間違えた問題は明日、正解した問題は3日後以降に出ます。</p><button class="btn" id="back">戻る</button></div>`;
  $("#back").onclick = () => { $("#play").hidden = true; $("#setup").hidden = false; info(); };
  $("#prog").textContent = "終了";
}
document.addEventListener("keydown", e => {
  if ($("#play").hidden || e.target.tagName === "TEXTAREA") return;
  if (e.key === " " || e.key === "Enter") { const b = $("#reveal") || $("#next") || $("#back"); if (b) { e.preventDefault(); b.click(); } }
  if (/^[1-4]$/.test(e.key)) { $("#card").querySelectorAll(".choices button")[e.key - 1]?.click(); }
  if (answered && $("#gx")) { if (e.key === "x" || e.key === "ArrowLeft") grade(0); if (e.key === "o" || e.key === "ArrowRight") grade(1); }
});

// ---------- 成績 ----------
function rate(qs) {
  let c = 0, n = 0, seen = 0, m = 0;
  for (const q of qs) { const p = st.p[q.id]; if (p) { c += p.c; n += p.n; seen++; if (p.lv >= 1) m++; } }
  return {c, n, seen, m, r: n ? Math.round(c / n * 100) : null};
}
const statRow = (name, qs, cls = "") => {
  const s = rate(qs);
  return `<div class="stat ${cls}"><div><b>${esc(name)}</b><small>${qs.length}問</small></div><div><div class="bar" style="margin:0 0 6px"><i style="width:${s.r ?? 0}%"></i></div><small>解答${s.n}回・学習済み${s.seen}問・定着${s.m}問</small></div><div class="n">${s.r === null ? "—" : s.r + "%"}</div></div>`;
};
function stats() {
  $("#stats").innerHTML = `<p class="note">正答率＝全解答のうち正解した割合。定着＝2回以上続けて正解した問題。</p>` +
    subjects().map(s => {
      const qs = ALL.filter(q => q.subject === s), areas = uniq(qs.map(q => q.area));
      return statRow(s, qs) + (areas.length > 1 ? `<details><summary>分野別</summary>${areas.map(a => statRow(a, qs.filter(q => q.area === a), "unit")).join("")}</details>` : "");
    }).join("");
}

// ---------- 設定 ----------
function addQs(arr) {
  if (!Array.isArray(arr)) arr = [arr];
  const good = arr.filter(valid);
  const m = new Map(st.imp.map(q => [q.id, q])); for (const q of good) m.set(q.id, {explanation: "", source: "", frequency: 1, difficulty: 1, ...q});
  st.imp = [...m.values()]; save(); rebuild(); fillSub(); dataInfo();
  return `${good.length}問を追加しました` + (arr.length > good.length ? `（形式が足りない${arr.length - good.length}件は除外）` : "");
}
$("#importBtn").onclick = () => { try { $("#impMsg").textContent = addQs(JSON.parse($("#jsonIn").value)); $("#jsonIn").value = ""; } catch (e) { $("#impMsg").textContent = "JSONとして読めませんでした：" + e.message; } };
$("#fileIn").onchange = async e => { const msg = []; for (const f of e.target.files) { try { msg.push(f.name + "：" + addQs(JSON.parse(await f.text()))); } catch (er) { msg.push(f.name + "：読めませんでした"); } } $("#impMsg").textContent = msg.join(" ／ "); e.target.value = ""; };
function dataInfo() {
  const by = subjects().map(s => `${s} ${ALL.filter(q => q.subject === s).length}問`).join("、");
  $("#dataInfo").textContent = `${by || "問題なし"}（うち自分で追加 ${st.imp.length}問）。データ版 ${DATA_VER || "—"}。学習記録 ${Object.keys(st.p).length}問分。`;
  $("#verInfo").textContent = `アプリ版 ${APP_VERSION}`;
}
$("#copyBtn").onclick = async () => { try { await navigator.clipboard.writeText(JSON.stringify({p: st.p, imp: st.imp, mode: st.mode, dir: st.dir, kkOpen: st.kkOpen})); $("#dataMsg").textContent = "コピーしました。メモアプリなどに貼って保管してください"; } catch (e) { $("#dataMsg").textContent = "コピーできませんでした"; } };
$("#restoreBtn").onclick = () => {
  try { const v = JSON.parse($("#restoreIn").value); if (!v || typeof v.p !== "object") throw 0;
    st = {p: v.p, imp: Array.isArray(v.imp) ? v.imp : [], mode: v.mode || "self", dir: v.dir || "fwd", kkOpen: !!v.kkOpen}; $("#fKk").checked = st.kkOpen; save(); rebuild(); fillSub(); dataInfo(); $("#restoreIn").value = ""; $("#dataMsg").textContent = "学習記録を戻しました"; }
  catch (e) { $("#dataMsg").textContent = "学習記録として読めませんでした"; }
};
let armed = "";
const twice = (id, f, label) => $(id).onclick = () => { if (armed === id) { f(); armed = ""; $("#dataMsg").textContent = label; } else { armed = id; $("#dataMsg").textContent = "もう一度押すと実行します"; } };
twice("#clearImp", () => { st.imp = []; save(); rebuild(); fillSub(); dataInfo(); }, "追加した問題を消しました");
twice("#resetBtn", () => { st.p = {}; save(); info(); }, "学習記録をリセットしました");

document.querySelectorAll("nav button").forEach(b => b.onclick = () => {
  document.querySelectorAll("nav button").forEach(x => x.setAttribute("aria-selected", x === b));
  ["study", "stats", "data"].forEach(t => $("#" + t).hidden = t !== b.dataset.t);
  if (b.dataset.t === "stats") stats(); if (b.dataset.t === "data") dataInfo(); if (b.dataset.t === "study") info();
});

// ---------- 起動 ----------
(async () => {
  $("#startBtn").disabled = true;
  try { await loadData(); } catch (e) { $("#loadNote").textContent = "問題データを読み込めませんでした。電波のある場所で一度開いてください。"; }
  if (loadErr.length) $("#loadNote").textContent = "読み込めなかったファイル：" + loadErr.join("、");
  rebuild(); fillSub(); dataInfo(); $("#startBtn").disabled = false;
})();
if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
