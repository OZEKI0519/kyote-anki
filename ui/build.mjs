// src/ の部品をつないで、1枚の index.html にする。
// node build.mjs <出力先> [--proto]   （--proto ＝ 試作：記録を別の場所に置き、見本を選べる）
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), src = join(here, 'src'), args = process.argv.slice(2), proto = args.includes('--proto'), out = resolve(args.find(a => !a.startsWith('--')) || 'index.html');
const rd = f => readFileSync(join(src, f), 'utf8').trimEnd();
const js = readdirSync(src).filter(f => /^\d\d_.*\.js$/.test(f) && (proto || !/proto/.test(f))).sort().map(rd).join('\n\n');
const title = proto ? '共テ暗記道場（試作）' : '共テ暗記道場';
const html = `<!DOCTYPE html>
<html lang="ja"${proto ? ' data-proto' : ''}>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="claude:search" content="共通テスト対策の暗記アプリ${proto ? 'の新しい画面の試作' : ''}。今日の復習、地理・情報Iの教科書、地理・情報I・化学・国語の共テ過去問の一問一答、共テ英単語、システム英単語、シス単の音声、学習の記録。">
<meta name="robots" content="noindex,nofollow">
<meta name="theme-color" content="#EEF3F8">
${proto ? '' : '<link rel="manifest" href="manifest.webmanifest">\n'}<link rel="icon" href="icons/icon-192.png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="${proto ? '共テ試作' : '共テ暗記'}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Zen+Kaku+Gothic+New:wght@400;500;700;900&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet">
<style>
${rd('style.css')}
</style>
</head>
<body>
${rd('body.html')}
<script>
'use strict';
${js}
</script>
</body>
</html>
`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(out, (html.length / 1024).toFixed(0) + 'KB', proto ? '試作' : '本番');
