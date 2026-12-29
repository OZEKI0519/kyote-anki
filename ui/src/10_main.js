/* ========== 開始 ========== */
let LOADFAIL = [];
/* 読みこみの途中で画面を作り直すとき、入力中の文字を消さない */
function softRender(){
  if (SES) return;
  const a = document.activeElement; if (a && a.closest && a.closest('#panes') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)){ if (a.id === 'fq') a.dispatchEvent(new Event('input')); return; }
  render();
}
/* 前のアプリから切りかわったときだけ、変わったところを1回知らせる */
function whatsNew(){
  if (PROTO || store.get('dojo-ui') === '2') return;
  const had = NBS.some(nb => recIds(nb).length) || NBS.some(nb => store.get(nb.sk)); store.set('dojo-ui', '2');
  if (had) dialog('<h2>画面が新しくなりました</h2><p><b>今日</b>　復習の日が来た問題が、自動で並びます。下のボタンを押すだけで始まります。</p><p><b>ノート</b>　これまでの科目とモードは、全部ここにあります。範囲や出し方も、前のまま使えます。</p><p><b>記録</b>　解いた日と、科目ごとの正答率を見られます。</p><p>これまでの記録は、そのまま残っています。</p><div class="stack"><button class="btn" type="button" data-d="ok">はじめる</button></div>', {ok(){}});
}
async function main(){
  if (PROTO) await protoPick();
  migrate();
  syncStart(softRender);
  render();
  // 今日の一覧にあるノートから先に読む
  const need = nb => TODAY && TODAY.d === today() && ((TODAY.rev[nb.id] || []).length || (TODAY.neu[nb.id] || []).length) ? 0 : AMT.neu[nb.id] ? 1 : 2;
  const jobs = [...NBS].sort((a, b) => need(a) - need(b)).map(nb => loadNb(nb).then(softRender, e => { console.error(e); LOADFAIL.push(nb); }));
  await Promise.all(jobs);
  // 記録の保存場所の返事を待つ（来なければ、端末の中の記録で始める）
  if (SYNC.state === 'wait') await Promise.race([SYNC.wait, new Promise(r => setTimeout(r, 5000))]);
  if (PROTO) protoSample();
  READY = true; refreshNew(); ensureToday(); topUp(); softRender(); whatsNew();
}
/* 日づけが変わっていたら、今日の一覧を作り直す */
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && READY && !SES && (!TODAY || TODAY.d !== today())){ CAL.sel = 0; softRender(); } });
/* 電波がないときのために、アプリと問題を端末に保存する（GitHub 版だけ） */
addEventListener('load', () => { try { if ('serviceWorker' in navigator && !ENC_TXT && !PROTO) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch(e){} });
unlock().then(main).catch(e => { console.error(e); const b = $('#boot') || $('#panes'); b.innerHTML = '<div class="load"><p>問題データを読みこめませんでした。<br>電波を確かめて、もう一度開いてください。</p><button class="gh" type="button" data-act="reload">もう一度開く</button></div>'; });
