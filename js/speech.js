/* 角色语音：台词录音在 voice/ 里，一个声音一个文件，js/lines.js 记着每句在文件里的位置。
   同一时间只说一句：要紧的（出局、技能）能打断不要紧的（出牌、受伤），反过来就不说了。没载完或载不到就安静，不影响对局 */
(function (root) {
'use strict';
const CD = root.CD, node = typeof document === 'undefined', SND = CD.AUDIO;
let L = CD.LINES, bufs = new Map(), cur = null, line = [], turn = {}, last = new Map(), down = new Set(), act = null, clock = () => performance.now() / 1000;
const has = (k, n) => !!(L && L[k] && L[k].some(x => x[0] === n));
/* 技能名 → 台词。一个技能有几句时按这次发动的说明挑，说明对不上就轮着说 */
const PICK = {
  忘忧: x => /移去/.test(x) ? 2 : 1, 霸王: x => /波及/.test(x) ? 2 : 1, 神魔: x => /暗影/.test(x) ? 2 : 1, 天地: x => /反击/.test(x) ? 2 : 1, 心无: x => /成功/.test(x) ? 2 : /失败/.test(x) ? 3 : 1, 长恨: x => /放灯/.test(x) ? 2 : 1,
  无悔: x => /失败/.test(x) ? 2 : 1, 潜游: x => /移去/.test(x) ? 2 : 1, 藏形: x => /“火”/.test(x) ? 1 : /“水”/.test(x) ? 2 : 3, 死吻: x => /伤害/.test(x) ? 1 : 2, 归尘: x => /获得/.test(x) ? 2 : /落尽/.test(x) ? 3 : 1,
  秘影: x => /收回/.test(x) ? 2 : 1, 火炮: x => /亮出/.test(x) ? 2 : 1, 火力: x => /背水/.test(x) ? 3 : /弃掉/.test(x) ? 2 : 1,
  二天: x => /下一张/.test(x) ? 2 : 1, 忍蜂: x => /不再是目标/.test(x) ? 3 : /移去/.test(x) ? 2 : 1, 扶桑: x => /交给/.test(x) ? 2 : /获得/.test(x) ? 3 : 1};
const SUB = {'月光·弦月': 1, '月光·赤月': 2, '梦蝶·阳': 1, '梦蝶·阴': 2};
let owner = null;
const own = n => { if (!owner) { owner = {}; for (const h of Object.values(CD.HEROES)) for (const s of h.skills) owner[s.n] ||= [h.id, s.id]; } return owner[n.split('·')[0]]; };
const next = (k, id) => { const l = L && L[k] ? L[k].filter(x => x[0].startsWith(id + '-')) : []; if (!l.length) return ''; const i = turn[k + id] = ((turn[k + id] ?? -1) + 1) % l.length; return `${k}/${l[i][0]}`; };
/* 同族几个人共用一个技能时，谁发动就用谁的声音 */
function skillLine(n, txt = '', p = null) { let o = own(n); if (!o) return ''; const s = p && !p.veil && p.h.skills.find(s => s.n === n); if (s && has(p.h.id, s.id + '-1')) o = [p.h.id, s.id]; const i = SUB[n] || PICK[n]?.(txt || ''); return i && has(o[0], `${o[1]}-${i}`) ? `${o[0]}/${o[1]}-${i}` : next(...o); }
/* 隔一阵才说一次的话：平时不弹发动提示的技能、受伤的叫声 */
const rest = (k, s) => { const t = clock(); if (t - (last.get(k) ?? -99) < s) return false; last.set(k, t); return true; };
const quiet = (p, n) => { const s = own(n); return !p.veil && s && p.h.id === s[0] && p.sk.some(x => x.n === n) && rest('sk' + n, 24); };
const sx = p => p.sex === 'f' && !p.veil ? 'f' : 'm';
/* 一件事 → [要紧程度, 几句台词]。4 出局和旁白，3 技能，2 出牌，1 反应 */
function score(e, me) {
  const p = e.p, S = p && sx(p), c = (n, k = S) => has(k, n) ? `${k}/${n}` : next(k, n);
  switch (e.t) {
    case 'use': { const k = e.kind; if (!e.resp) act = {k, p}; if (CD.KINDS[k].type === 'e') return null;
      if (k === 'clear' && e.c && e.c.k !== 'clear' && quiet(p, '当千')) return [3, [skillLine('当千')]];
      if (k === 'blaze' && e.c?.k === 'hit' && quiet(p, '花蝶')) return [3, [skillLine('花蝶')]];
      if (k === 'hit') { if (e.c && CD.KINDS[e.c.k].type === 'e' && quiet(p, '馀晖')) return [3, [skillLine('馀晖')]]; for (const n of ['辉耀', '驾风']) if (!e.resp && quiet(p, n)) return [3, [skillLine(n)]]; if (!e.resp && !p.eq.w && !p.ban.w && quiet(p, '雌雄')) return [3, [skillLine('雌雄')]];
        const nat = e.c && e.c.nat; return [2, [nat === 'F' ? c('hit-fire') : nat === 'T' ? c('hit-thunder') : next(S, 'hit').replace(/hit-(fire|thunder)$/, 'hit-1')]]; }
      if (!e.resp && k !== 'clear' && quiet(p, '惊鸿')) return [3, [skillLine('惊鸿')]]; return [2, [c(k)]]; }
    case 'equip': return [2, [c(e.c.k)]];
    case 'skill': return [3, [skillLine(e.n, e.txt, p)]];
    case 'note': return e.n === '二天' && /下一张/.test(e.txt) && quiet(p, '二天') ? [3, [skillLine('二天', e.txt)]] : null;
    case 'debut': return [3, [`${p.h.id}/enter`]];
    case 'gift': return [2, [c('gift')]];
    case 'bane': return [2, [c('poison')]];
    case 'dmg': { if (e.ab >= e.n) return null; const s = e.src;
      if (!e.lose) { if (s && s !== p && quiet(s, '一念')) return [3, ['lugeng/' + own('一念')[1] + '-2']]; if (s && s !== p && !p.m.seal && quiet(s, '潜游')) return [3, [skillLine('潜游')]]; for (const q of [p, s]) if (q && q.hp > 0 && quiet(q, '微笑')) return [3, [skillLine('微笑')]]; }
      if (p.hp <= 0) return null; if (e.nat === 'T' && !e.src) return [2, [c('struck')]]; if (e.n > 1 && !e.lose) return [2, [c('hurt-big')]]; return rest('hurt' + p.i, 9) ? [1, [`${S}/hurt-${1 + (p.i + (turn.h = (turn.h || 0) + 1)) % 2}`]] : null; }
    case 'dying': down.add(p.i); return [3, [c('dying'), p.role === 'keeper' && p.shown ? 'n/low' : '']];
    case 'heal': if (down.has(p.i) && p.hp > 0) { down.delete(p.i); return [3, [c('saved')]]; } return rest('heal' + p.i, 15) ? [1, [c('heal')]] : null;
    case 'shield': return quiet(p, '月盈') ? [3, [skillLine('月盈')]] : rest('shield' + p.i, 15) ? [1, [c('shield')]] : null;
    case 'block': return act && act.k === 'hit' && quiet(p, '风来') ? [3, [skillLine('风来')]] : null;
    case 'virtual': act = {k: e.k, p}; return null;
    case 'discard': return e.ph !== 'drop' && quiet(p, '一念') ? [3, ['lugeng/' + own('一念')[1] + '-1']] : null;
    case 'mark': return p && e.over ? [1, [c('flip')]] : null;
    case 'lost': return [2, [c(e.k)]];
    case 'contest': { const o = turn.c = 1 - (turn.c || 0), q = o ? p : e.q; return [2, [`${sx(q)}/contest-${(o ? e.r > 0 : e.r <= 0) ? 'win' : 'lose'}`]]; } // 拼点双方轮着说
    case 'flip': return p === me && rest('judge', 20) ? [2, ['n/judge']] : null;
    case 'scout': return [4, [e.yes ? 'n/scout-yes' : 'n/scout-no']];
    case 'round': return [2, ['n/round']];
    case 'turn': act = null; return p === me ? [3, ['n/my']] : null;
    case 'die': down.delete(p.i); return [4, [`${p.h.id}/out`, has('n', 'die-' + p.role) ? 'n/die-' + p.role : 'n/die', e.left === 2 ? 'n/last' : '']];
  }
  return null;
}
/* ---------- 取文件、播放 ---------- */
let want = null, met = ['', 0];
function lines() { return want ||= new Promise(ok => { if (L || CD.LINES) { L = CD.LINES; ok(); return; } const s = document.createElement('script'); s.src = document.getElementById('spoken').href; s.onload = () => { L = CD.LINES; ok(); }; s.onerror = () => { want = null; ok(); }; document.head.append(s); }); }
function decode(b) { const OC = root.OfflineAudioContext || root.webkitOfflineAudioContext; let c; try { c = new OC(1, 1, 24000); } catch (e) { c = SND.port().ac; } /* 按录音本来的采样率解码，内存省一半 */ return new Promise((ok, no) => { const r = c.decodeAudioData(b, ok, no); if (r) r.then(ok, no); }); }
function get(k) { let x = bufs.get(k); if (!x) { x = {b: null}; bufs.set(k, x); x.p = lines().then(() => { if (!CD.LINES || !CD.LINEV[k]) throw 0; return fetch(`voice/${k}.mp3?v=${CD.LINEV[k]}`); }).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(decode).then(b => x.b = b).catch(() => { bufs.delete(k); }); } return x; }
function stop(sec = .06) { line = []; if (!cur) return; const {s, g} = cur, t = SND.port().ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, sec / 2); try { s.stop(t + sec * 3); } catch (e) { /* 已经停了 */ } cur = null; }
function run() {
  const x = line.shift(); if (!x) return; const {ac, W} = SND.port(), [k, n] = x.id.split('/'), f = get(k), go = () => {
    if (!f.b || performance.now() - x.at > x.late) { run(); return; } const r = L[k].find(y => y[0] === n); if (!r || cur) return;
    const s = ac.createBufferSource(), g = ac.createGain(); let o = g; s.buffer = f.b; s.connect(g); if (x.pan && ac.createStereoPanner) { o = ac.createStereoPanner(); o.pan.value = x.pan; g.connect(o); } o.connect(W.say); s.start(0, r[3], r[4]);
    const me = cur = {s, g, pr: x.pr, end: ac.currentTime + r[4]}; SND.duck(.4, r[4]); s.onended = () => { o.disconnect(); if (cur === me) { cur = null; run(); } }; };
  if (f.b) go(); else f.p.then(() => { if (!cur) go(); });
}
/* late：等文件最多等多久，过时就不说了 */
function say(pr, ids, {pan = 0, late = 700, add = false} = {}) {
  const P = SND.port(); if (!P || !SND.on || !SND.vol.voice || document.hidden) return; ids = ids.filter(Boolean); if (!ids.length) return;
  const l = ids.map((id, i) => ({id, pr, pan, at: performance.now(), late: late + i * 6000})), t = P.ac.currentTime; if (cur && t < cur.end - .12) { if (pr < cur.pr || line.some(x => x.pr > pr) || pr === cur.pr && pr < 3 && t < cur.end - .45) return; /* 出牌接得很快时，让前一句说完，不要句句都只听见半截 */ if (add || pr === 4 && cur.pr === 4) { for (const x of l) x.late += 9000; line.push(...l); return; } stop(); } line = l; run();
}
const safe = f => (...a) => { try { return f(...a); } catch (e) { /* 语音失败不影响对局 */ } };
CD.SPEECH = {score, skillLine, lines, stop: safe(stop),
  use(l) { L = l; }, reset(c) { last.clear(); down.clear(); turn = {}; act = null; if (c) clock = c; },
  ready: safe(ids => { ids = ids.filter(k => CD.HEROES[k]); lines(); for (const k of bufs.keys()) if (!ids.includes(k) && !/^[mfn]$/.test(k)) bufs.delete(k); ['n', 'm', 'f', ...ids].forEach(get); }),
  /* fast：快速模式只留技能和更要紧的 */
  ev: safe((e, me, pan = 0, fast = false) => { if (!L) return; const r = score(e, me); if (r && !(fast && r[0] < 3)) say(r[0], r[1], {pan}); }),
  /* 登场那句：刚在选角色页听过就不重复 */
  enter: safe(id => { const t = performance.now(); if (met[0] === id && t - met[1] < 15000) return; met = [id, t]; say(4, [id + '/enter'], {late: 4000}); }),
  say: safe((ids, o) => say(4, [].concat(ids), {late: 4000, ...o}))};
if (node) module.exports = CD.SPEECH;
})(typeof window !== 'undefined' ? window : globalThis);
