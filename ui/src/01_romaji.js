/* ========== ローマ字入力エンジン ========== */
const B = {
 'あ':['a'],'い':['i','yi'],'う':['u','wu','whu'],'え':['e'],'お':['o'],
 'か':['ka','ca'],'き':['ki'],'く':['ku','cu','qu'],'け':['ke'],'こ':['ko','co'],
 'さ':['sa'],'し':['shi','si','ci'],'す':['su'],'せ':['se','ce'],'そ':['so'],
 'た':['ta'],'ち':['chi','ti'],'つ':['tsu','tu'],'て':['te'],'と':['to'],
 'な':['na'],'に':['ni'],'ぬ':['nu'],'ね':['ne'],'の':['no'],
 'は':['ha'],'ひ':['hi'],'ふ':['fu','hu'],'へ':['he'],'ほ':['ho'],
 'ま':['ma'],'み':['mi'],'む':['mu'],'め':['me'],'も':['mo'],
 'や':['ya'],'ゆ':['yu'],'よ':['yo'],
 'ら':['ra'],'り':['ri'],'る':['ru'],'れ':['re'],'ろ':['ro'],
 'わ':['wa'],'を':['wo'],'ん':['nn','xn'],
 'が':['ga'],'ぎ':['gi'],'ぐ':['gu'],'げ':['ge'],'ご':['go'],
 'ざ':['za'],'じ':['ji','zi'],'ず':['zu'],'ぜ':['ze'],'ぞ':['zo'],
 'だ':['da'],'ぢ':['di'],'づ':['du'],'で':['de'],'ど':['do'],
 'ば':['ba'],'び':['bi'],'ぶ':['bu'],'べ':['be'],'ぼ':['bo'],
 'ぱ':['pa'],'ぴ':['pi'],'ぷ':['pu'],'ぺ':['pe'],'ぽ':['po'],'ゔ':['vu'],
 'ぁ':['xa','la'],'ぃ':['xi','li'],'ぅ':['xu','lu'],'ぇ':['xe','le'],'ぉ':['xo','lo'],
 'ゃ':['xya','lya'],'ゅ':['xyu','lyu'],'ょ':['xyo','lyo'],'ゎ':['xwa','lwa'],
 'っ':['xtu','ltu','xtsu','ltsu'],
 'ー':['-'],'、':[','],'。':['.'],'？':['?'],'！':['!'],'・':['/'],' ':[' '],'　':[' ']
};
const SMALL = 'ゃゅょぁぃぅぇぉゎ';
const C = {};
(function(){
  const y = {'き':'ky','ぎ':'gy','に':'ny','ひ':'hy','び':'by','ぴ':'py','み':'my','り':'ry','ぢ':'dy'};
  const v = {'ゃ':'a','ゅ':'u','ょ':'o','ぃ':'i','ぇ':'e'};
  for (const k in y) for (const s in v) C[k+s] = [y[k]+v[s]];
  const add = (k, m) => { for (const s in m) C[k+s] = m[s]; };
  add('し',{'ゃ':['sha','sya'],'ゅ':['shu','syu'],'ょ':['sho','syo'],'ぇ':['she','sye'],'ぃ':['syi']});
  add('ち',{'ゃ':['cha','tya','cya'],'ゅ':['chu','tyu','cyu'],'ょ':['cho','tyo','cyo'],'ぇ':['che','tye','cye'],'ぃ':['tyi','cyi']});
  add('じ',{'ゃ':['ja','zya','jya'],'ゅ':['ju','zyu','jyu'],'ょ':['jo','zyo','jyo'],'ぇ':['je','zye','jye'],'ぃ':['zyi','jyi']});
  add('ふ',{'ぁ':['fa'],'ぃ':['fi'],'ぇ':['fe'],'ぉ':['fo'],'ゃ':['fya'],'ゅ':['fyu'],'ょ':['fyo']});
  add('て',{'ぃ':['thi'],'ゅ':['thu']}); add('で',{'ぃ':['dhi'],'ゅ':['dhu']});
  add('う',{'ぃ':['wi'],'ぇ':['we'],'ぉ':['who']});
  add('ゔ',{'ぁ':['va'],'ぃ':['vi'],'ぇ':['ve'],'ぉ':['vo']});
  add('つ',{'ぁ':['tsa'],'ぃ':['tsi'],'ぇ':['tse'],'ぉ':['tso']});
  add('と',{'ぅ':['twu']}); add('ど',{'ぅ':['dwu']});
  add('く',{'ぁ':['kwa','qa'],'ぃ':['qi'],'ぇ':['qe'],'ぉ':['qo']}); add('ぐ',{'ぁ':['gwa']});
})();
const uniq = a => [...new Set(a)];
const toHira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60)).toLowerCase();
const cands = ch => B[ch] || [ch];

function parseOne(s, i){
  const c = s[i], n = s[i+1];
  if (c === 'っ' && n && !'っんあいうえおー、。？！ '.includes(n)){
    const nx = parseOne(s, i+1), cs = [];
    for (const x of nx.cands){
      if (/^[bcdfghjkmpqrstvwz]/.test(x)) cs.push(x[0] + x);
      if (x.startsWith('ch')) cs.push('t' + x);
    }
    for (const t of B['っ']) for (const x of nx.cands) cs.push(t + x);
    return {text:'っ'+nx.text, cands:uniq(cs), len:1+nx.len};
  }
  if (n && SMALL.includes(n) && C[c+n]){
    const cs = [...C[c+n]];
    for (const a of cands(c)) for (const b of cands(n)) cs.push(a+b);
    return {text:c+n, cands:uniq(cs), len:2};
  }
  if (c === 'ん') return {text:c, cands:['nn','xn'], len:1, isN:true};
  return {text:c, cands:cands(c), len:1};
}
function parse(s){ const u=[]; let i=0; while(i<s.length){ const p=parseOne(s,i); u.push(p); i+=p.len; } return u; }

class Typer {
  constructor(units){ this.u=units; this.i=0; this.buf=''; this.typed=[]; }
  first(idx){
    const u = this.u[idx];
    if (u.isN){
      if (!this.u[idx+1]) return 'nn';
      return /^[aiueoyn]/.test(this.first(idx+1)) ? 'nn' : 'n';
    }
    return u.cands[0];
  }
  curCand(){
    const u = this.u[this.i]; let c = this.first(this.i);
    if (!c.startsWith(this.buf)) c = u.cands.find(x => x.startsWith(this.buf)) || c;
    return c;
  }
  key(k){
    if (this.i >= this.u.length) return 'done';
    const u = this.u[this.i];
    if (u.isN && this.buf === 'n' && !'aiueoyn'.includes(k)){
      const nx = this.u[this.i+1];
      if (nx && nx.cands.some(c => c.startsWith(k))){
        this.typed.push('n'); this.i++; this.buf=''; return this.key(k);
      }
    }
    const nb = this.buf + k;
    const m = u.cands.filter(c => c.startsWith(nb));
    if (!m.length) return 'miss';
    this.buf = nb;
    if (m.includes(nb)){ this.typed.push(nb); this.i++; this.buf=''; if (this.i >= this.u.length) return 'done'; }
    return 'ok';
  }
  doneTextLen(){ let n=0; for (let j=0;j<this.i;j++) n+=this.u[j].len; return n; }
  guide(){
    const done = this.typed.join('') + this.buf;
    if (this.i >= this.u.length) return {done, cur:'', rest:''};
    let rest = this.curCand().slice(this.buf.length);
    for (let j=this.i+1;j<this.u.length;j++) rest += this.first(j);
    return {done, cur:rest[0]||'', rest:rest.slice(1)};
  }
  nextKey(){ return this.guide().cur; }
}
/* 別解に対応：答えの候補ごとにTyperを並べ、打ったキーに合う候補だけを残す */
class Multi {
  constructor(readings){ this.ts = readings.map(r => new Typer(parse(r))); this.alive = this.ts.map((_, i) => i); this.cur = 0; }
  get t(){ return this.ts[this.cur]; }
  key(k){
    const snaps = this.alive.map(i => { const t = this.ts[i]; return [i, t.i, t.buf, t.typed.length]; });
    const res = {};
    for (const i of this.alive) res[i] = this.ts[i].key(k);
    const ok = this.alive.filter(i => res[i] !== 'miss');
    if (!ok.length){
      for (const [i, ii, buf, tl] of snaps){ const t = this.ts[i]; t.i = ii; t.buf = buf; t.typed.length = tl; }
      return 'miss';
    }
    this.alive = ok;
    const done = ok.find(i => res[i] === 'done');
    if (done !== undefined){ this.cur = done; return 'done'; }
    if (!ok.includes(this.cur)) this.cur = ok[0];
    return 'ok';
  }
}
