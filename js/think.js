/* 困难档的电脑：出牌前先试打。把能做的事各试几遍，看不到的牌和身份随机补上，用普通打法打完这个回合和后面几个回合，挑结果最好的。
   不用给新角色另写打法：能选的牌和目标直接从技能的 act 里列。只管出牌阶段，响应和技能里的选择仍按普通打法 */
(function (root) {
'use strict';
const CD = root.CD, num = CD.num;
/* turns 往后看几个回合；plan 每步是 [每个行动累计试几遍, 留下几个行动]；least 至少试过几遍才改主意；ms 最多想多久，慢手机到时间就用已有的结果 */
CD.THINK = {turns: 3, plan: [[8, 4], [24, 1]], least: 5, ms: 900};
/* 放在角色身上、正面朝上的牌（其余的一律当看不到）。加新技能时，正面朝上的要登记在这里 */
const OPEN = CD.OPEN = new Set(['needle', 'joy', 'yin', 'sand', 'stars', 'bees']);
const isCard = x => !!x && typeof x === 'object' && x.id !== undefined && x.h > 0 && !!CD.KINDS[x.k], team = r => r === 'guard' ? 'keeper' : r;

/* ---------- 复制一局 ---------- */
class Trial extends CD.Game { constructor(G, cp, seed) { super({roles: [], heroes: [], seed, scout: false}); for (const k in G) if (typeof G[k] !== 'function' && !/^(R|io|logs|hard|notes|trace)$/.test(k)) this[k] = cp(G[k]); for (const p of this.ps) p.human = false; } log() {} ev() {} skill() {} }
const fixed = new Set([CD.SCOUT, CD.JOY, CD.VEIL]); for (const h of Object.values(CD.HEROES)) { fixed.add(h); h.skills.forEach(s => fixed.add(s)); }
/* 返回 [复制的局, 原来的牌或人 → 复制的]。技能和角色资料是常量，不复制 */
function copy(G, seed) {
  const m = new Map(), cp = x => {
    if (x === null || typeof x !== 'object' || fixed.has(x)) return x; const old = m.get(x); if (old) return old;
    if (Array.isArray(x)) { const y = []; m.set(x, y); for (const v of x) y.push(cp(v)); return y; }
    const y = {...x}; m.set(x, y); for (const k in y) y[k] = k === 'sk' ? x.sk.slice() : cp(x[k]); return y;
  };
  return [new Trial(G, cp, seed), x => m.get(x) || x];
}
/* 不偷看：me 看不到的手牌、扣着的牌、牌堆和身份全部重新随机。先按编号排好再洗，结果就和真实的牌、身份毫无关系 */
function hide(S, me) {
  const at = [], add = (o, k) => at.push([o, k]);
  for (const p of S.ps) { if (p !== me) p.hand.forEach((_, i) => add(p.hand, i));
    for (const b of [p.v, p.m]) for (const k in b) { const v = b[k]; if (OPEN.has(k) || (b === p.v && p === me)) continue;
      if (isCard(v)) add(b, k); else if (Array.isArray(v)) v.forEach((x, i) => { if (isCard(x)) add(v, i); else if (isCard(x?.c)) add(x, 'c'); }); else if (isCard(v?.c) && v.p !== me) add(v, 'c'); } }
  S.deck.forEach((_, i) => add(S.deck, i)); const cs = S.shuffle(at.map(([o, k]) => o[k]).sort((a, b) => a.id - b.id)); at.forEach(([o, k], i) => { o[k] = cs[i]; });
  /* 身份按公开行为的嫌疑来猜：越像熄灯客的，越常被当成熄灯客 */
  const l = S.ps.filter(p => p !== me && p.alive && !p.shown), rs = S.shuffle(l.map(p => p.role).sort()), fit = (p, r) => r === 'snuff' ? p.m.safe ? -50 : S.sus[p.i] * .6 : r === 'guard' ? -S.sus[p.i] * .6 : 0;
  l.forEach((p, i) => { p.role = rs[i]; });
  for (let n = l.length > 1 ? l.length * 6 : 0; n--;) { const a = l[S.R() * l.length | 0], b = l[S.R() * l.length | 0], d = fit(a, b.role) + fit(b, a.role) - fit(a, a.role) - fit(b, b.role); if (S.R() < Math.exp(Math.min(0, d))) [a.role, b.role] = [b.role, a.role]; }
}

/* ---------- 局面好坏 ---------- */
/* 估计三方各自的胜率。权重是用 4000 局电脑对局算出来的：1，掌灯人是否只剩 1 点体力，然后是掌灯人、护灯使、熄灯客、独行者各自的人数、体力、牌数 */
const WT = {keeper: [0.087, -0.514, 0.197, 0.103, 0.155, 0.174, 0.145, 0.005, -0.075, -0.047, 0.122, -0.026, 0.01], snuff: [0.165, 0.651, -0.232, -0.1, -0.005, -0.009, 0.016, 0.171, 0.234, 0.21, -0.008, -0.054, -0.074], loner: [-0.212, -0.569, -0.021, -0.016, 0.038, -0.011, 0.058, -0.112, 0.053, 0.006, 0.095, 0.26, 0.193]}, FROM = {keeper: 1, guard: 4, snuff: 7, loner: 10};
function worth(S, side) {
  if (S.over) return S.over.side === side ? 1 : 0; const f = Array(13).fill(0); f[0] = 1;
  for (const p of S.ps) if (p.alive) { const o = FROM[p.role]; f[o]++; f[o + 1] += Math.min(6, p.hp + p.shield); f[o + 2] += Math.min(10, p.hand.length + S.eqs(p).length * 1.2); }
  f[1] = S.ps.some(p => p.role === 'keeper' && p.hp <= 1) ? 1 : 0; const z = k => Math.exp(WT[k].reduce((a, w, i) => a + w * f[i], 0)); return z(side) / (z('keeper') + z('snuff') + z('loner'));
}

/* ---------- 能做的事 ---------- */
/* 第一个是普通打法的选择。同名的牌只试一张，目标只试最像敌人的几个和最像同伴的一个，免得太多 */
function options(G, p) {
  const out = [], seen = new Set(), ids = l => (l || []).map(x => x.id ?? x.i).join(), add = a => { const k = a.end ? 'end' : `${a.skill || a.card.id}|${ids(a.cards)}|${ids(a.targets)}`; if (!seen.has(k)) { seen.add(k); out.push(a); } };
  add(G.aiPlay(p)); add({end: true}); const rank = l => l.slice().sort((a, b) => G.att(p, b) - G.att(p, a)), some = l => { const r = rank(l); return r.length > 3 ? [...r.slice(0, 3), r[r.length - 1]] : r; }, kinds = new Set();
  for (const c of G.cheap(p, p.hand)) {
    if (!G.usable(p, c)) continue; const k = G.kind(p, c), sp = G.spec(p, c, k), key = k + (c.nat || '') + (k === 'hit' ? CD.red(c) : ''); if (kinds.has(key)) continue; kinds.add(key);
    if (sp.auto || k === 'cable') add({card: c, targets: []}); if (sp.auto) continue; for (const t of some(sp.list)) add({card: c, targets: [t]});
    if (sp.max > 1) { const l = G.foes(p, sp.list).slice(0, sp.max); if (l.length > 1) add({card: c, targets: l}); }
  }
  for (const s of G.actives(p)) {
    if (!G.skillOk(p, s)) continue; const a = s.act, b = a.ai(G, p); if (b) add({skill: s.id, cards: b.cards || [], targets: b.targets || []});
    let cs = [[]]; if (a.cards) { const n = num(a.cards.min, G, p), l = G.cheap(p, p.hand.filter(c => a.cards.f(G, p, c))); if (l.length < n) continue; cs = n === 1 ? l.slice(0, 2).map(c => [c]) : [l.slice(0, n)]; }
    for (const c of cs) { if (!a.targets) { add({skill: s.id, cards: c, targets: []}); continue; }
      const n = num(a.targets.min, G, p, c), m = num(a.targets.max, G, p, c), l = G.alive().filter(t => a.targets.f(G, p, t, c)), ts = n === 0 ? [[]] : []; if (m >= 1) ts.push(...some(l).map(t => [t])); if (m > 1) ts.push(G.foes(p, l).slice(0, m));
      for (const t of ts) if (t.length >= n && (!a.valid || a.valid(G, p, c, t))) add({skill: s.id, cards: c, targets: t}); }
  }
  return out;
}
async function act(S, p, a) {
  if (a.end) return false; if (a.skill) { const s = S.actives(p).find(s => s.id === a.skill); if (!s || !S.skillOk(p, s)) return false; await s.act.run(S, p, a.cards || [], a.targets || []); return true; }
  if (!p.hand.includes(a.card) || !S.usable(p, a.card)) return false; const sp = S.spec(p, a.card); await S.use(p, a.card, sp.auto ? sp.list : a.targets); return true;
}
/* 试打一遍：做完这件事，打完本回合，再往后几个回合，返回自己这方的胜率 */
async function trial(G, p, a, seed, turns) {
  const [S, to] = copy(G, seed), me = S.ps[p.i]; hide(S, me);
  if (await act(S, me, a.end ? a : {...a, card: a.card && to(a.card), cards: a.cards?.map(to), targets: a.targets?.map(to)})) for (let i = 0; i < 40 && me.alive && !S.over; i++) if (!await act(S, me, S.aiPlay(me))) break;
  await S.playDone(me); await S.after(me); const k = S.ps.findIndex(q => q.role === 'keeper');
  for (let i = me.i, n = 0; n < turns && !S.over;) { i = (i + 1) % S.ps.length; if (i === k) { S.round++; for (const q of S.ps) q.r = {}; await S.all('roundStart'); } if (S.ps[i].alive) { await S.turn(S.ps[i]); n++; } }
  return worth(S, team(p.role));
}

/* 让出主线程，画面和其他房间不会卡 */
const pause = typeof setImmediate === 'function' ? () => new Promise(r => setImmediate(r)) : (() => { const c = new MessageChannel(), q = []; c.port1.onmessage = () => q.shift()(); return () => new Promise(r => { q.push(r); c.port2.postMessage(0); }); })();
/* 困难档在出牌阶段选下一步。返回值和 G.aiPlay 一样 */
CD.think = async function (G, p, o = CD.THINK) {
  const tr = G.trace, l = options(G, p), say = why => { if (tr) tr.think = {why, best: 0}; return l[0]; }; if (l.length < 2 || G.over) return say('只有这一件事可做，没有试打'); if (l[0].card && /^(dig|market)$/.test(G.kind(p, l[0].card))) return say('摸牌的锦囊先用掉，没有试打'); const end = performance.now() + o.ms, got = l.map(() => []), base = G.turnNo * 7919 + p.i * 31 + p.hand.length * 104729, avg = i => got[i].reduce((a, b) => a + b, 0) / got[i].length;
  let live = l.map((_, i) => i), r = 0, t = performance.now();
  try { think: for (const [upto, keep] of o.plan) {
    for (; r < upto; r++) for (const i of live) { if (performance.now() > end) break think; got[i].push(await trial(G, p, l[i], base + r * 65537, o.turns)); if (performance.now() - t > 10) { await pause(); t = performance.now(); if (G.over) return l[0]; } }
    live.sort((a, b) => avg(b) - avg(a)); live = live.slice(0, keep); if (!live.includes(0)) live.push(0);
  } } catch (e) { console.error('试打出错，改用普通打法', e); return say('试打出错，改用普通打法'); }
  /* 同一遍用的是同一批随机牌，逐遍比差距；明显更好才改主意 */
  let best = 0, top = 0; for (const i of live) { const n = Math.min(got[i].length, got[0].length); if (!i || n < o.least) continue; const d = got[i].slice(0, n).map((v, j) => v - got[0][j]), m = d.reduce((a, b) => a + b, 0) / n, se = Math.sqrt(d.reduce((a, b) => a + (b - m) ** 2, 0) / n / n); if (m > top && m > Math.max(.003, 1.5 * se)) { best = i; top = m; } }
  if (tr) tr.think = {best, top, late: r < o.plan[o.plan.length - 1][0], list: l.map((a, i) => [a, got[i].length ? avg(i) : null, got[i].length])};
  return l[best];
};
CD.trial = {copy, hide, options};
})(typeof window !== 'undefined' ? window : globalThis);
