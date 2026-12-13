// 非公開の元データ（問題・画像のJSON）を暗号化して enc/ に書き出し、index.html をコピーする。
// 使い方: KYOTE_PW='パスワード' node tools/build.mjs <元データのフォルダ>
//   元データのフォルダ: index.html と data/（geo.json, kyote.json, en.json, kkp/*.json）
// 元データはこのリポジトリに入れない（公開されるため）。
import {webcrypto as crypto} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const src = process.argv[2], pw = process.env.KYOTE_PW;
if (!src || !pw) { console.error('KYOTE_PW=... node tools/build.mjs <src>'); process.exit(1); }
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const encDir = path.join(root, 'enc');
const ITER = 300000;
const b64 = u => Buffer.from(u).toString('base64');

async function derive(salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw.normalize('NFKC').trim()), 'PBKDF2', false, ['deriveBits']);
  const raw = await crypto.subtle.deriveBits({name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256'}, base, 256);
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function enc(key, bytes) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, bytes));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return out;
}
// 同じパスワードなら salt を使い回す（端末に保存した鍵がそのまま使える）
let salt = null;
const metaPath = path.join(encDir, 'meta.json');
if (fs.existsSync(metaPath)) {
  const m = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  const s = Buffer.from(m.salt, 'base64'), k = await derive(s), u = Buffer.from(m.check, 'base64');
  try { await crypto.subtle.decrypt({name: 'AES-GCM', iv: u.subarray(0, 12)}, k, u.subarray(12)); salt = s; } catch (e) {}
}
salt ??= crypto.getRandomValues(new Uint8Array(16));
const key = await derive(salt);

fs.rmSync(encDir, {recursive: true, force: true}); fs.mkdirSync(encDir);
const files = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : f.endsWith('.json') && files.push(p); } })(path.join(src, 'data'));
for (const f of files.sort()) {
  const rel = path.relative(path.join(src, 'data'), f).split(path.sep).join('_').replace(/\.json$/, '');
  JSON.parse(fs.readFileSync(f, 'utf8'));   // 壊れたJSONを入れない
  fs.writeFileSync(path.join(encDir, rel + '.bin'), await enc(key, fs.readFileSync(f)));
}
const check = await enc(key, new TextEncoder().encode('kyote-anki-ok'));
fs.writeFileSync(metaPath, JSON.stringify({v: 1, salt: b64(salt), iter: ITER, check: b64(check)}));
fs.copyFileSync(path.join(src, 'index.html'), path.join(root, 'index.html'));
console.log(`暗号化 ${files.length}ファイル → enc/`);
