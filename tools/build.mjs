// 非公開の元データ（問題・画像のJSON）を暗号化して enc/ に書き出し、index.html を ui/src から組み立てる。
// 使い方: KYOTE_PW='パスワード' node tools/build.mjs <元データのフォルダ>
//   元データのフォルダ: data/（geo.json, kyote.json, en.json, kkp/*.json, audio/*.part＝音声を分割したもの）
// 元データはこのリポジトリに入れない（公開されるため）。
import {webcrypto as crypto} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const src = process.argv[2], pw = process.env.KYOTE_PW;
if (!src || !pw) { console.error('KYOTE_PW=... node tools/build.mjs <src>'); process.exit(1); }
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const encDir = path.join(root, 'enc');
const ITER = 300000;
const b64 = u => Buffer.from(u).toString('base64');

let RAW = null;
async function derive(salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw.normalize('NFKC').trim()), 'PBKDF2', false, ['deriveBits']);
  const raw = await crypto.subtle.deriveBits({name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256'}, base, 256);
  RAW = raw;
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
// 中身が変わっていないファイルは暗号化し直さない（リポジトリが大きくならないように）。比較には鍵つきハッシュを使う
async function mac(bytes) {
  const k = await crypto.subtle.importKey('raw', RAW, {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  return b64(new Uint8Array(await crypto.subtle.sign('HMAC', k, bytes))).slice(0, 22);
}
async function enc(key, bytes) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, bytes));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return out;
}
// 同じパスワードなら salt を使い回す（端末に保存した鍵がそのまま使える）
let salt = null, oldMac = {};
const metaPath = path.join(encDir, 'meta.json');
if (fs.existsSync(metaPath)) {
  const m = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  oldMac = m.mac || {};
  const s = Buffer.from(m.salt, 'base64'), k = await derive(s), u = Buffer.from(m.check, 'base64');
  try { await crypto.subtle.decrypt({name: 'AES-GCM', iv: u.subarray(0, 12)}, k, u.subarray(12)); salt = s; } catch (e) { oldMac = {}; }
}
salt ??= crypto.getRandomValues(new Uint8Array(16));
const key = await derive(salt);

fs.mkdirSync(encDir, {recursive: true});
const files = [], macs = {}, keep = new Set(['meta.json']);
let changed = 0;
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : /\.(json|part)$/.test(f) && files.push(p); } })(path.join(src, 'data'));
for (const f of files.sort()) {
  const rel = path.relative(path.join(src, 'data'), f).split(path.sep).join('_').replace(/\.(json|part)$/, '');
  const bytes = fs.readFileSync(f);
  if (f.endsWith('.json')) JSON.parse(bytes.toString('utf8'));   // 壊れたJSONを入れない
  const out = path.join(encDir, rel + '.bin'); keep.add(rel + '.bin');
  // 音声のファイル名には中身のハッシュが入っている。同じ名前の暗号ファイルがあれば中身も同じなので、作り直さない
  // （共有フォルダはMP3の先頭に情報を書き足すため、そのまま使うと再生位置がずれる）
  if (f.endsWith('.part') && oldMac[rel] && fs.existsSync(out)) { macs[rel] = oldMac[rel]; continue; }
  macs[rel] = await mac(bytes);
  if (oldMac[rel] === macs[rel] && fs.existsSync(out)) continue;
  fs.writeFileSync(out, await enc(key, bytes)); changed++;
}
for (const f of fs.readdirSync(encDir)) if (!keep.has(f)) fs.rmSync(path.join(encDir, f));
let check;
try { const m = JSON.parse(fs.readFileSync(metaPath, 'utf8')); if (Buffer.from(m.salt, 'base64').equals(Buffer.from(salt))) check = Buffer.from(m.check, 'base64'); } catch (e) {}
check ??= await enc(key, new TextEncoder().encode('kyote-anki-ok'));
fs.writeFileSync(metaPath, JSON.stringify({v: 1, salt: b64(salt), iter: ITER, check: b64(check), mac: macs}));
// 画面の元はこのリポジトリの ui/src。元データのフォルダにある index.html は使わない（前の画面にもどってしまうのを防ぐ）
const {KYOTE_PW, ...env} = process.env;
execFileSync(process.execPath, [path.join(root, 'ui/build.mjs'), path.join(root, 'index.html')], {stdio: 'inherit', env});
console.log(`暗号化 ${files.length}ファイル（作り直し ${changed}）→ enc/`);
