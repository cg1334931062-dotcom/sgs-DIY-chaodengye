/* 联机两头共用的部分：把对局变成能发给某一名玩家的数据，再在他的浏览器里还原。没公开的牌和身份在这里就去掉，不会发出去。
   服务器用 CD.view / CD.pack，浏览器用 CD.board / CD.unpack。不碰界面，可以在 Node 里跑 */
(function (root) {
'use strict';
const CD = root.CD;
/* 每种事件在台面上停多久（毫秒，中速）。单人时界面按它等；联机时服务器也按它等，大家的画面才对得上 */
CD.PACE = {use: 950, solo: 620, resp: 700, skill: 900, dmg: 640, heal: 480, shield: 420, flip: 1050, contest: 1700, phase: 260, show: 850, die: 1500, turn: 420, mine: 900, round: 500, pool: 900, take: 620, draw: 260, discard: 340, equip: 220, miss: 460, block: 520, move: 380, dying: 600, gift: 950, bane: 700, scout: 2000, debut: 900, link: 460, over: 760, judge: 520, judged: 820, put: 520, virtual: 560, note: 640};
/* 联机时每次询问给多少秒 */
CD.LIMIT = {play: 30, resp: 15, pick: 45};

const SKILL = {scout: CD.SCOUT, joy: CD.JOY}; for (const h of Object.values(CD.HEROES)) for (const s of h.skills) SKILL[s.id] = s;
const isCard = x => !!x && typeof x === 'object' && x.id !== undefined && x.h > 0 && !!CD.KINDS[x.k], isP = x => !!x && Array.isArray(x.hand) && Array.isArray(x.sk);
/* 角色身上放着的牌，只有登记在 js/think.js 的 OPEN 里的是正面朝上的，其余一律当扣着的 */
const OPEN = CD.OPEN;
/* 牌写成 {$c: 编号}，扣着的写成 {$h: 1}，角色写成 {$p: 座位} */
function pack(x, open = true) {
  if (x === null || typeof x === 'number' || typeof x === 'string' || typeof x === 'boolean') return x;
  if (isCard(x)) return open && x.id >= 0 ? {$c: x.id} : {$h: 1}; if (isP(x)) return {$p: x.i};
  if (Array.isArray(x)) return x.map(y => pack(y, open) ?? null);
  if (typeof x === 'object') { const o = {}; for (const k in x) { const v = pack(x[k], open); if (v !== undefined) o[k] = v; } return o; }
}
const bag = (b, own) => { const o = {}; for (const k in b) { const v = pack(b[k], own || OPEN.has(k)); if (v !== undefined) o[k] = v; } return o; };
/* 座位 i 的玩家现在能看到的全部内容 */
function view(G, i) {
  const all = !!G.over;
  return {g: {round: G.round, turnNo: G.turnNo, ph: G.ph || '', cur: G.cur ? G.cur.i : null, deck: G.deck.length, over: G.over},
    ps: G.ps.map(p => { const own = p.i === i, dark = !!p.veil && !own && !all; // 隐匿的角色：别人只知道是蒙面人，真身和体力都不发
      return {role: own || p.shown || all ? p.role : null, shown: p.shown, h: p.h.id, veil: !p.veil ? null : dark ? 'veil' : p.veil.id, hp: dark ? 1 : p.hp, max: dark ? 1 : p.max, shield: p.shield, hand: own ? p.hand.map(c => c.id) : p.hand.length,
        eq: Object.fromEntries(Object.entries(p.eq).map(([k, c]) => [k, c && c.id])), ban: p.ban, judge: p.judge.map(j => ({c: j.c.id, k: j.k})), link: p.link, alive: p.alive, stun: p.stun, via: p.via ? p.via.i : null,
        sk: p.sk.map(s => SKILL[s.id] && SKILL[s.id].d !== s.d ? [s.id, s.d] : s.id), v: bag(p.v, own), r: bag(p.r, own), t: bag(p.t, own), m: bag(p.m, false), dealt: p.dealt, kills: p.kills}; })};
}
/* 只发变了的部分。last 是上次发给这个人的内容，用完会更新 */
function diff(last, now) {
  const d = {}, g = JSON.stringify(now.g); if (last.g !== g) { last.g = g; d.g = now.g; } last.ps ||= [];
  now.ps.forEach((p, i) => { const s = JSON.stringify(p); if (last.ps[i] !== s) { last.ps[i] = s; (d.ps ||= {})[i] = p; } }); return d;
}

/* ---------- 浏览器这边 ---------- */
const CARD = CD.makeDeck(); let blank = -1;
const card = id => CARD[id] || {id: blank--, k: 'hit', s: 2, h: 1, hidden: true};
function unpack(x, G) {
  if (!x || typeof x !== 'object') return x; if (Array.isArray(x)) return x.map(y => unpack(y, G));
  if (x.$c !== undefined) return card(x.$c); if (x.$h) return card(-1); if (x.$p !== undefined) return G.ps[x.$p];
  const o = {}; for (const k in x) o[k] = unpack(x[k], G); return o;
}
const made = {}, skill = s => typeof s === 'string' ? SKILL[s] : made[s.join()] ||= {...SKILL[s[0]], d: s[1]};
const hero = id => id === 'veil' ? CD.VEIL : CD.HEROES[id];
/* 一局的“影子”：样子和 CD.Game 一样，界面照常问它距离、能不能用牌，但它自己不会往下走 */
function board(heroes) {
  const G = Object.create(CD.Game.prototype); Object.assign(G, {R: Math.random, io: {}, deck: {length: 0}, disc: [], logs: [], round: 0, turnNo: 0, over: null, cur: null, ph: '', sus: heroes.map(() => 0)});
  G.ps = heroes.map((id, i) => { const h = hero(id); return {i, h, veil: null, n: h.n, sex: h.sex, role: null, shown: false, hp: h.hp, max: h.max || h.hp, shield: 0, hand: [], eq: {w: null, a: null, p: null, m: null}, ban: {}, judge: [], link: false, alive: true, stun: false, sk: h.skills.slice(), v: {}, r: {}, t: {}, m: {}, dealt: 0, kills: 0}; });
  return G;
}
function patch(G, d) {
  if (d.g) { const {cur, deck, ...g} = d.g; Object.assign(G, g); G.cur = cur === null ? null : G.ps[cur]; G.deck = {length: deck}; }
  for (const i in d.ps || {}) { const {hand, eq, judge, sk, v, r, t, m, h, veil, via, ...x} = d.ps[i], p = Object.assign(G.ps[i], x); p.h = hero(h); p.n = p.h.n; p.sex = p.h.sex; p.veil = veil && hero(veil); p.via = via === null ? null : G.ps[via];
    p.hand = Array.isArray(hand) ? hand.map(card) : Array.from({length: hand}, () => card(-1)); for (const k in eq) p.eq[k] = eq[k] === null ? null : card(eq[k]);
    p.judge = judge.map(j => ({c: card(j.c), k: j.k})); p.sk = sk.map(skill); for (const [k, b] of Object.entries({v, r, t, m})) p[k] = unpack(b, G); }
}

/* ---------- 询问和回答 ---------- */
/* 询问发给被问的人：选项是他本来就该看到的 */
const packAsk = r => ({t: r.t, title: r.title, d: r.d, tag: r.tag, min: r.min, max: r.max, opt: !!r.opt, opts: r.opts, list: r.list && pack(r.list), eq: r.eq && pack(r.eq), hand: r.hand, order: r.order, kin: r.kin, by: r.by, n: r.n, who: r.who && pack(r.who)});
const packAnswer = (r, a) => a === null || a === undefined ? null : r.t === 'cards' ? a.map(c => c.id) : r.t === 'targets' ? a.map(p => p.i) : r.t === 'pick' ? (r.n ? a.map(c => c === 'hand' ? c : c.id) : a === 'hand' ? a : a.id) : r.t === 'play' && !a.end ? {card: a.card && a.card.id, skill: a.skill, cards: (a.cards || []).map(c => c.id), targets: (a.targets || []).map(p => p.i)} : a;
/* 服务器核对回答，不合规则就返回 undefined。a 是对方发来的，什么都可能有 */
function readAnswer(G, p, r, a) {
  const pickAll = (ids, list, key) => { if (!Array.isArray(ids) || ids.length > list.length || new Set(ids).size !== ids.length) return; const l = ids.map(x => list.find(y => y[key] === x)); return l.every(Boolean) ? l : undefined; };
  if (r.t === 'yes') return typeof a === 'boolean' ? a : undefined;
  if (r.t === 'option') return a === null ? (r.opt ? null : undefined) : r.opts.some(o => o[0] === a) ? a : undefined;
  if (r.t === 'pick' && r.n) { if (!Array.isArray(a) || a.length !== r.n) return; const h = a.filter(x => x === 'hand').length, l = pickAll(a.filter(x => x !== 'hand'), r.eq, 'id'); return l && h <= r.hand ? a.map(x => x === 'hand' ? x : l.find(c => c.id === x)) : undefined; } // 一次挑 n 张
  if (r.t === 'pick') return a === 'hand' ? (r.hand ? a : undefined) : r.eq.find(c => c.id === a);
  if (r.t === 'cards' || r.t === 'targets') { const l = pickAll(a, r.list, r.t === 'cards' ? 'id' : 'i'); if (l && r.kin && new Set(l.map(c => r.kin[r.list.indexOf(c)])).size !== l.length) return; return l && (l.length ? l.length >= (r.min ?? 1) && l.length <= (r.max ?? 1) : r.opt || !r.min) ? l : undefined; }
  if (r.t !== 'play' || !a || typeof a !== 'object') return; if (a.end === true) return {end: true};
  const ts = pickAll(a.targets, G.alive(), 'i'); if (!ts) return;
  if (a.skill) {
    const s = G.actives(p).find(s => s.id === a.skill); if (!s || !G.skillOk(p, s)) return; const {cards: c, targets: t, valid} = s.act, cs = pickAll(a.cards, p.hand, 'id'); if (!cs) return;
    const inside = (n, q) => n >= CD.num(q?.min ?? 0, G, p, cs) && n <= CD.num(q?.max ?? 0, G, p, cs);
    if (!inside(cs.length, c) || !inside(ts.length, t) || !cs.every(x => c.f(G, p, x)) || !ts.every(x => t.f(G, p, x, cs)) || valid && !valid(G, p, cs, ts)) return; return {skill: s.id, cards: cs, targets: ts};
  }
  const c = p.hand.find(c => c.id === a.card); if (!c || !G.usable(p, c)) return; const sp = G.spec(p, c); if (sp.auto) return {card: c, targets: []};
  return ts.length >= sp.min && ts.length <= sp.max && ts.every(t => sp.list.includes(t)) ? {card: c, targets: ts} : undefined;
}
Object.assign(CD, {view, diff, pack, unpack, board, patch, packAsk, packAnswer, readAnswer});
if (typeof module !== 'undefined') module.exports = CD;
})(typeof window !== 'undefined' ? window : globalThis);
