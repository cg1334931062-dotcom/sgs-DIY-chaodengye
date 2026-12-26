// 电脑自对局：查规则漏洞（牌数守恒、异常、卡死）并统计胜率。用法 node test/sim.js 局数 人数 [角色id…]；写了角色就让其每局都上场，并列出其技能的发动次数；SCOUT=0 则不发「明察」，DRAFT=0 则随机发角色、不走选将，用来对比；HARD=1 则电脑用困难打法（每步只给 30 毫秒，查报错用；局数写少些）
require('../js/engine.js'); require('../js/heroes.js'); require('../js/think.js'); const CD = globalThis.CD; CD.THINK.ms = 30;
(async () => {
  const N = +process.argv[2] || 500, S = +process.argv[3] || 8, side = {}, H = {}, use = {}, must = process.argv.slice(4); let R = 0, dead2 = 0, long = 0; const fail = [];
  for (let g = 0; g < N; g++) {
    let x = g * 7919 + 13; const rnd = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648, sh = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const roles = sh(CD.SETUPS[S].slice()), pool = sh(CD.HERO_IDS.slice()); let heroes = must.length ? sh(must.concat(pool.filter(x => !must.includes(x))).slice(0, S)) : pool.slice(0, S), steps = 0;
    if (!must.length && process.env.DRAFT !== '0') { const d = CD.draft(roles, rnd); d.auto(); heroes = d.heroes; }
    const G = new CD.Game({roles, heroes, seed: g, human: -1, hard: process.env.HARD === '1', scout: process.env.SCOUT !== "0", io: {ev(e) { if (++steps > 60000) throw Error('卡死'); if (e.t === 'skill') use[e.n] = (use[e.n] || 0) + 1; if (e.t === 'turn') check(G); }}});
    try { await G.run(); check(G); } catch (e) { fail.push([g, e.stack.split('\n').slice(0, 5).join(' | ')]); continue; }
    side[G.over.side] = (side[G.over.side] || 0) + 1; R += G.round; long = Math.max(long, G.round);
    for (const p of G.ps) { const h = H[p.n] = H[p.n] || {n: 0, w: 0, d: 0}; h.n++; h.w += G.won(p) ? 1 : 0; h.d += p.dealt; if (!p.alive) dead2++; }
  }
  function check(G) { const l = [...G.deck, ...G.disc, ...G.out]; for (const p of G.ps) l.push(...G.zone(p), ...G.piles(p));
    const n = CD.makeDeck().length, u = new Set(l.map(c => c.id)); if (l.length !== n || u.size !== n) throw Error(`牌数不对 ${l.length}/${u.size}/${n} 第${G.turnNo}回合\n` + G.logs.slice(-12).map(x => x.s).join('\n')); }
  console.log('胜方', JSON.stringify(side), '平均轮数', (R / N).toFixed(1), '最长', long, '每局出局', (dead2 / N).toFixed(1), '失败', fail.length); fail.slice(0, 4).forEach(f => console.log(f));
  console.table(Object.entries(H).map(([n, h]) => ({n, 胜率: +(h.w / h.n * 100).toFixed(1), 场均伤害: +(h.d / h.n).toFixed(2)})).sort((a, b) => b.胜率 - a.胜率)); console.log(use);
  for (const id of must) for (const s of CD.HEROES[id].skills) { const n = Object.keys(use).reduce((a, k) => a + (k === s.n || k.startsWith(s.n + '·') ? use[k] : 0), 0); console.log(`${CD.HEROES[id].n}「${s.n}」`, n ? `发动 ${n} 次` : '没有发动记录'); }
  process.exit(fail.length ? 1 : 0);
})();
