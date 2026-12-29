// 設計書にのせる絵を並べる（スマホ3台、iPad）
const {chromium} = require('playwright'), fs = require('fs'), crypto = require('crypto'), D = '/home/user/app/shot/doc/', FONTS = '/tmp/ui/fonts.css';
const img = n => 'data:image/png;base64,' + fs.readFileSync(D + n + '.png').toString('base64');
const css = `*{box-sizing:border-box;margin:0}body{font-family:'Zen Kaku Gothic New',sans-serif;color:#16213A;background:#fff;width:1080px}
.b{padding:28px 24px 26px;background:#EEF3F9;border-radius:22px;display:flex;gap:26px;align-items:flex-start;justify-content:center}
.p{width:316px;flex:none}.p img{display:block;width:100%;border:3px solid #16213A;border-radius:30px;background:#fff}
.p h3{font-size:25px;font-weight:900;margin:16px 0 0;text-align:center;line-height:1.35}.p p{font-size:19.5px;font-weight:500;text-align:center;line-height:1.5;color:#3d4a66;margin-top:4px}
.ar{align-self:center;flex:none;width:26px;margin:0 -13px 90px;font-size:0}.flow{gap:26px}
.t{width:1032px}.t img{display:block;width:100%;border:3px solid #16213A;border-radius:26px}.tb{padding:26px 24px}`;
const ar = '<div class="ar"><svg viewBox="0 0 26 40" width="26" height="40"><path d="M5 5l16 15L5 35" fill="none" stroke="#16213A" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg></div>';
const ph = (n, h, p) => `<div class="p"><img src="${img(n)}"><h3>${h}</h3><p>${p}</p></div>`;
const B = {
  tabs: `<div class="b">${ph('phone-today', '今日', '全部の科目の復習が、<br>ここに集まる')}${ph('phone-notes', 'ノート', '科目を選んで解く日は、<br>この棚から')}${ph('phone-rec', '記録', '解いた日と、ノートごとの<br>正答率')}</div>`,
  flow: `<div class="b flow">${ph('phone-q0a', '① 問題', '「わからない」も選べる')}${ar}${ph('phone-q0b', '② 答えと解説', '次に出る日が、右上に出る')}${ar}${ph('phone-q0c', '③ 過去問', 'この知識で解ける問題と、<br>その解き方')}</div>`,
  kinds: `<div class="b">${ph('phone-type', '教科書', '赤い所を思い出して、<br>ひらがなで打つ')}${ph('phone-cardb', '単語カード', '押すとめくれる。<br>左右にはらって答える')}${ph('phone-hana', '1日の終わり', '復習が全部終わると、<br>はなまるがつく')}</div>`,
  ipad1: `<div class="b tb"><div class="t"><img src="${img('land-today')}"></div></div>`, ipad2: `<div class="b tb"><div class="t"><img src="${img('land-q0b')}"></div></div>`
};
(async () => {
  const br = await chromium.launch(), ctx = await br.newContext({viewport: {width: 1080, height: 900}, deviceScaleFactor: 2}), f = fs.readFileSync(FONTS, 'utf8');
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({contentType: 'text/css', body: f})); await ctx.route(/fonts\.gstatic\.com/, r => { const u = r.request().url(), p = '/tmp/ui/fontcache/' + crypto.createHash('md5').update(u).digest('hex'); if (!fs.existsSync(p)) try { require('child_process').execFileSync('curl', ['-sSf', '-o', p, u]); } catch(e){ return r.abort(); } return r.fulfill({contentType: 'font/woff2', headers: {'access-control-allow-origin': '*'}, body: fs.readFileSync(p)}); });
  const page = await ctx.newPage();
  for (const [n, h] of Object.entries(B)){ await page.setContent(`<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Zen+Kaku+Gothic+New:wght@400;500;700;900&display=swap"><style>${css}</style>${h}`); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300); await (await page.$('.b')).screenshot({path: D + 'b-' + n + '.png', omitBackground: true}); }
  await br.close();
})();
