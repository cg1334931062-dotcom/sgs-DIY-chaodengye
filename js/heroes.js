/* 角色与技能，写法见 docs/技能钩子.md。技能对象：文字 + 引擎钩子 + act（主动技：选牌、选目标、执行、电脑打法） */
(function (root) {
'use strict';
const CD = root.CD, red = CD.red, SUITS = CD.SUITS, KINDS = CD.KINDS, jk = CD.jk;
const cheapest = (G, p, f, mx = 7) => G.cheap(p, p.hand.filter(f)).filter(c => G.val(p, c) < mx)[0];
const cap = (p, k, n) => { p.v[k] = Math.min(n, (p.v[k] || 0) + 1); };
const near = (G, p) => G.others(p).filter(t => G.can(p, t) && G.inR(p, t)), any = (G, p) => G.others(p).filter(t => G.can(p, t));
/* 技能现在不能用的原因，写在 act.why 里 */
const USED = '本回合已经用过', NOCARD = '没有手牌', NOBODY = '现在没有可以选的人';
/* 电脑挑突袭的目标：去掉突袭对其无效的人 */
const prey = (G, p, l) => G.foes(p, l.filter(t => G.soft(p, t)));
const H = {};
/* fac 职业，no 编号，t 称号 */
const add = (id, n, t, fac, no, hp, line, skills, x = {}) => { H[id] = {id, n, title: t, fac, no, hp, line, skills, ...x}; };
/* 放在别人身上的标记（p.m.名字）怎么显示：tag 头像角标，say 状态说明，bad 表示会妨碍对方（红色） */
const M = CD.MARKS = {}, mark = (k, o) => { M[k] = o; };
mark('safe', {tag: () => '非熄灯客', say: () => '「明察」查过，不是熄灯客'});
mark('needle', {bad: true, tag: v => '弹' + SUITS[v.c.s], say: v => `有一张${SUITS[v.c.s]}花色的“弹”`});
mark('moon', {tag: v => '月 ' + v, say: v => `${v} 枚“月”`});
mark('king', {tag: v => '霸王 ' + v.length, say: v => `${v.length} 张“霸王”`});
mark('tideCards', {tag: () => '潮', say: () => '有“潮”'});
mark('rewind', {tag: () => '时波', say: () => '有“时波”'});
mark('scrap', {tag: () => '塔', say: () => '有“塔”'});
mark('seal', {tag: () => '印', say: () => '有 1 枚“印”'});
mark('sand', {tag: () => '砂', say: c => `有“砂”：【${KINDS[c.k].n}】${SUITS[c.s]}${CD.rank(c.h)}`});
mark('joy', {say: v => '“忘忧”：' + v.map(c => `【${KINDS[c.k].n}】${SUITS[c.s]}${CD.rank(c.h)}`).join('、')});

add('axu', '阿絮', '巷口风筝匠', '法', '003', 3, '线在我手里，风在天上。', [
  {id: 'wind', n: '微笑', tag: '锁定技', d: '锁定技，当你造成或受到伤害后，你获得1枚“风”（至多2枚）。其他角色计算与你的距离+X（X为“风”数）。回合开始时，你移去所有“风”。',
    async onDeal(G, p) { if ((p.v.wind || 0) >= 2) return; cap(p, 'wind', 2); await G.note(p, '微笑', '获得 1 枚“风”'); }, async onDamaged(G, p) { await this.onDeal(G, p); }, far: (G, p) => p.v.wind || 0, turnStart(G, p) { p.v.wind = 0; }, badge: p => p.v.wind ? ['风', p.v.wind] : null},
  {id: 'reel', n: '绽放', tag: '主动', d: '出牌阶段限一次，你可以将一张红色手牌当无距离限制的【突袭】使用。若此【突袭】未造成伤害，结算结束后，你获得此牌。',
    act: {why: (G, p) => p.t.reel ? USED : (p.t.hits || 0) >= G.hitLimit(p) ? G.whyHit(p) : '没有红色手牌', can: (G, p) => !p.t.reel && (p.t.hits || 0) < G.hitLimit(p) && p.hand.some(red), cards: {min: 1, max: 1, f: (G, p, c) => red(c)}, targets: {min: 1, max: (G, p) => 1 + G.sum(p, 'hitTargets'), f: (G, p, t) => t !== p && G.can(p, t)},
      async run(G, p, cs, ts) { p.t.reel = 1; await G.skill(p, '绽放', '', ts); await G.use(p, cs[0], ts, {as: 'hit', far: true, keep: r => r && !r.some(Boolean)}); },
      ai(G, p) { const c = cheapest(G, p, red, p.hp < p.max ? 8 : 99), t = prey(G, p, any(G, p))[0]; return c && t && {score: 56, cards: [c], targets: [t]}; }}}
]);

add('ali', '阿璃', '寒夜琉璃匠', '法', '014', 2, '碎了也好看，才是好琉璃。', [
  {id: 'blow', n: '月盈', tag: '触发', d: '游戏开始时，你获得1点护盾值。弃牌阶段结束时，你可以获得X点护盾值（X为你于此阶段弃置的牌数），护盾值至多补至存活角色数的一半（向上取整）。',
    start(G, p) { p.shield++; }, async afterDiscard(G, p, n) { const m = Math.ceil(G.alive().length / 2); if (!n || p.shield >= m) return; await G.note(p, '月盈', '获得护盾'); await G.addShield(p, n, m); }},
  {id: 'shard', n: '月芒', tag: '主动', d: '出牌阶段限一次，你可以失去X点护盾值，视为对你攻击范围内的X名其他角色使用一张【突袭】（无次数限制）。',
    act: {why: (G, p) => p.t.shard ? USED : '没有护盾', can: (G, p) => !p.t.shard && p.shield > 0, targets: {min: 1, max: (G, p) => p.shield, f: (G, p, t) => G.can(p, t) && G.inR(p, t)},
      async run(G, p, cs, ts) { p.t.shard = 1; p.shield -= ts.length; await G.skill(p, '月芒', `失去 ${ts.length} 点护盾`, ts); await G.attack(p, ts); },
      ai(G, p) { const l = prey(G, p, near(G, p)).slice(0, p.shield); return l.length && {score: 54, targets: l}; }}}
], {max: 4});

add('fangyuan', '方圆', '磨镜之人', '刺', '017', 3, '哪边是我，你说了不算。', [
  {id: 'swap', n: '铸镜', tag: '主动', d: '游戏开始时，你将牌堆顶的三张牌扣置于角色牌上，称为“镜像”。你可以随时观看“镜像”。出牌阶段限一次，你可以交换所有手牌与所有“镜像”。若交换前两者数量相等，本阶段你可以多使用一张【突袭】。',
    start(G, p) { p.v.mir = [G.top(), G.top(), G.top()].filter(Boolean); }, badge: p => ['镜像', (p.v.mir || []).length], stash: p => ['镜像', p.v.mir],
    act: {why: (G, p) => p.t.swap ? USED : '没有手牌，也没有“镜像”', can: (G, p) => !p.t.swap && p.v.mir.length + p.hand.length > 0, async run(G, p) { p.t.swap = 1; const eq = p.v.mir.length === p.hand.length, h = p.hand; p.hand = p.v.mir; p.v.mir = h; if (eq) p.t.moreHit = (p.t.moreHit || 0) + 1; await G.skill(p, '铸镜', eq ? '本阶段可以多使用一张【突袭】' : ''); },
      ai: (G, p) => p.v.mir.length < p.hand.length ? null : {score: p.v.mir.length === p.hand.length && p.v.mir.some(c => c.k === 'hit') ? 56.8 : 4}}},
  {id: 'shatter', n: '见影', tag: '触发', d: '每轮限一次，当你成为其他角色使用牌的唯一目标后，你可以移去一张“镜像”，令此牌对你无效。',
    async void(G, p, src, k) { if (p.r.shatter || !p.v.mir?.length || src === p) return; const [c] = await G.chooseCards(p, {title: `「见影」：移去一张“镜像”，令${src.n}的【${KINDS[k].n}】无效？`, list: p.v.mir, min: 1, max: 1, opt: true, ai: () => /lantern|dig|market|salve/.test(k) || G.att(p, src) <= -.8 ? [] : [G.cheap(p, p.v.mir)[0]]}); if (!c) return; p.r.shatter = 1; p.v.mir.splice(p.v.mir.indexOf(c), 1); G.disc.push(c); await G.skill(p, '见影', `移去${G.cn(c)}`); return true; }}
]);

add('jiugao', '钟九皋', '一声破晓', '战', '020', 4, '一声比一声高，才叫报时。', [
  {id: 'climb', tank: ['bell', 3], n: '一骑', tag: '蓄力技', d: '蓄力技（1/3），当你使用或打出的牌点数大于本回合你使用或打出的上一张牌时，你获得1点蓄力点。出牌阶段限一次，你可以消耗3点蓄力点，视为对一名其他角色使用一张【突袭】（无距离和次数限制），此【突袭】造成的伤害+1。',
    start(G, p) { p.v.bell = 1; }, onUse(G, p, c) { if (p.v.bt === G.turnNo && c.h > p.v.bh) cap(p, 'bell', 3); p.v.bt = G.turnNo; p.v.bh = c.h; }, badge: p => ['蓄力', p.v.bell || 0],
    orderBonus(G, p, c) { if (p.v.bell >= 3) return 0; const l = p.v.bt === G.turnNo ? p.v.bh : 0; return c.h > l ? 25 + (13 - c.h) * 3 : 0; },
    act: {why: (G, p) => p.t.climb ? USED : `要攒满 3 点蓄力，现在有 ${p.v.bell || 0} 点`, can: (G, p) => p.v.bell >= 3 && !p.t.climb, targets: {min: 1, max: 1, f: (G, p, t) => t !== p && G.can(p, t)},
      async run(G, p, cs, ts) { p.t.climb = 1; p.v.bell = 0; await G.skill(p, '一骑', '', ts); await G.attack(p, ts, {dmg: 1, far: true}); },
      ai(G, p) { const t = prey(G, p, any(G, p))[0]; return t && {score: 130, targets: [t]}; }}},
  {id: 'alarm', n: '当千', tag: '响应', d: '每轮限一次，你可以将一张红色手牌当【拨雾】使用。', asClear: (G, p, c) => !p.r.usedClear && c.k !== 'clear' && red(c)}
]);

add('xiaying', '夏萤', '捕萤之人', '刺', '033', 4, '亮着的，都是我的路标。', [
  {id: 'spark', n: '月光', tag: '转换技', d: '转换技，出牌阶段限一次，弦月：你可以令一名你攻击范围外的其他角色获得一枚“月”标记。赤月：你可以令与你相邻的角色各获得一枚“月”标记。',
    act: {why: (G, p) => p.t.spark ? USED : '其他人都在你的攻击范围内', can: (G, p) => !p.t.spark && (p.v.near ? true : G.others(p).some(t => !G.inR(p, t))), targets: {min: (G, p) => p.v.near ? 0 : 1, max: (G, p) => p.v.near ? 0 : 1, f: (G, p, t) => t !== p && G.can(p, t) && !G.inR(p, t)},
      async run(G, p, cs, ts) { p.t.spark = 1; const l = [], nm = p.v.near ? '赤月' : '弦月'; for (const t of p.v.near ? G.neighbours(p) : ts) if (!await G.spared(t, p, '月光')) l.push(t); p.v.near = !p.v.near; l.forEach(t => t.m.moon = (t.m.moon || 0) + 1); await G.skill(p, '月光·' + nm, l.map(t => t.n).join('、') + '获得“月”', l); },
      ai(G, p) { if (p.v.near) return G.neighbours(p).some(t => G.att(p, t) >= .8) ? {score: 63} : null; const t = G.foes(p, any(G, p).filter(t => !t.m.moon && !G.inR(p, t)))[0]; return t ? {score: 63, targets: [t]} : null; }}, badge: p => [p.v.near ? '赤月' : '弦月', '']},
  {id: 'chase', n: '新月', tag: '主动', d: '出牌阶段，你可以移去一名其他角色的所有“月”标记，视为对其使用一张【突袭】（无距离限制，不计入使用次数）。若此【突袭】被【闪身】抵消，你失去〖新月〗直到回合结束。',
    onMiss(G, p) { if (p.t.chasing) p.t.chased = 1; },
    act: {why: (G, p) => p.t.chased ? '本回合这样使用的【突袭】没有造成伤害，不能再用' : G.others(p).some(t => t.m.moon) ? NOBODY : '还没有人带着“月”标记', can: (G, p) => !p.t.chased && G.others(p).some(t => t.m.moon && G.can(p, t)), targets: {min: 1, max: 1, f: (G, p, t) => t !== p && t.m.moon && G.can(p, t)},
      async run(G, p, cs, ts) { ts[0].m.moon = 0; await G.skill(p, '新月', '', ts); p.t.chasing = 1; await G.attack(p, ts, {far: true}); p.t.chasing = 0; },
      ai(G, p) { const t = prey(G, p, G.others(p).filter(t => t.m.moon && G.can(p, t)))[0]; return t && {score: 62, targets: [t]}; }}}
]);

/* 「忘忧」牌：放在谁那里，谁就能把它当【暖汤】用 */
const JOY = CD.JOY = {id: 'joy', n: '忘忧牌', tag: '状态', d: '你可以移去一张“忘忧”，视为使用一张【暖汤】。', badge: p => p.m.joy ? ['忘忧', p.m.joy.length] : null,
  act: {why: (G, p) => p.m.joy ? '体力是满的' : '没有“忘忧”', can: (G, p) => p.m.joy && p.hp < p.max, async run(G, p) { G.dropJoy(p, p.m.joy[0]); await G.skill(p, '忘忧', '移去一张“忘忧”，视为使用【暖汤】'); await G.heal(p, 1); }, ai: (G, p) => p.hp <= 2 && {score: 87}}};
add('wenbo', '温伯', '巷尾粥铺', '辅', '039', 3, '欠的不是钱，是人情。', [
  {id: 'debt', n: '胡笳', tag: '主动', d: '出牌阶段限一次，你可以弃置X张手牌，令一名你攻击范围内的其他角色选择一项：①交给你一张装备牌；②失去1点体力；③弃置一张手牌并令其攻击范围内的一名其他角色（你除外）重复此流程（X为正整数，至多重复X次，每名角色限一次）。',
    act: {why: (G, p) => p.t.debt ? USED : NOCARD, can: (G, p) => !p.t.debt && p.hand.length > 0, cards: {min: 1, max: 20, f: () => true}, targets: {min: 1, max: 1, f: (G, p, t) => G.can(p, t) && G.inR(p, t)},
      async run(G, p, cs, ts) {
        p.t.debt = 1; await G.skill(p, '胡笳', `弃置 ${cs.length} 张手牌`, ts); await G.discard(p, cs); let q = ts[0], left = cs.length; const seen = [q]; G.harm(p, q, .8);
        while (q && q.alive && p.alive && !G.over) {
          if (await G.spared(q, p, '胡笳')) break;
          const eq = q.hand.filter(c => KINDS[c.k].type === 'e').concat(G.eqs(q)), l = left > 0 && q.hand.length ? G.others(q).filter(z => z !== p && !seen.includes(z) && G.inR(q, z)) : [], o = []; if (eq.length) o.push([1, '交给' + p.n + '一张装备牌']); o.push([2, '失去 1 点体力']); if (l.length) o.push([3, '弃一张手牌，转给别人']);
          const k = await G.choose(q, `${p.n}的「胡笳」：选择一项`, o, () => l.length && G.foes(q, l).length ? 3 : eq.length && (q.hp <= 3 || G.att(q, p) < 0) ? 1 : q.hp > 1 || !l.length ? eq.length ? 1 : 2 : 3);
          if (k === 1) { const [e] = await G.chooseCards(q, {title: '「胡笳」：交出哪张装备牌？', list: eq, min: 1, ai: () => [G.cheap(q, eq)[0]]}); await G.steal(p, q, e); G.log(`${G.nm(q)}交出${G.cn(e)}`); await G.ev('move', {from: q, to: p, n: 1}); break; }
          if (k !== 3) { await G.loseHp(q, 1, p); break; }
          const r = await G.chooseTarget(q, '「胡笳」：转给谁？', l, l => G.foes(q, l)[0] || l[0]); await G.discard(q, await G.chooseCards(q, {title: '「胡笳」：弃一张手牌', list: q.hand, min: 1})); left--; seen.push(r); q = r; await G.ev('skill', {p, n: '胡笳', ts: [q]}); } },
      ai(G, p) { const t = G.foes(p, near(G, p))[0], c = cheapest(G, p, () => true, p.hand.length > p.hp ? 8 : 4.6); return t && c && {score: 30, cards: [c], targets: [t]}; }}},
  {id: 'porridge', once: 'pot', n: '忘忧', tag: '限定技', d: '限定技，准备阶段，你可以选择包括你在内的至多X名角色，令其各回复1点体力且可各将一张牌正面朝上置于其角色牌上，称为“忘忧”（X为你装备区内的牌数+1）。一名角色需要使用【暖汤】时，其可以移去一张“忘忧”，视为使用一张【暖汤】。',
    async prep(G, p) { if (p.v.pot) return; const X = G.eqs(p).length + 1, pals = G.pals(p); if (!await G.yes(p, `发动「忘忧」？你和至多 ${X - 1} 名其他角色各回复 1 点体力，并可存一张“忘忧”。（每局一次）`, () => { const h = [p, ...pals].filter(t => t.hp < t.max); return p.hp <= 1 || h.length >= Math.max(2, X) || (X > 1 && pals.some(t => t.hp <= 1)); })) return;
      p.v.pot = 1; const o = await G.chooseTargets(p, {title: `「忘忧」：再选至多 ${X - 1} 名其他角色`, list: X > 1 ? G.others(p) : [], min: 0, max: X - 1, opt: true, ai: () => pals.slice(0, X - 1)}), ts = [p, ...o]; await G.skill(p, '忘忧', ts.map(t => t.n).join('、'), ts);
      for (const t of ts) { if (await G.spared(t, p, '忘忧')) continue; await G.heal(t, 1, p); const l = G.cards(t); const [c] = await G.chooseCards(t, {title: '「忘忧」：可以将一张牌放到自己的角色牌上，之后当【暖汤】用', list: l, min: 1, max: 1, opt: true, ai: () => t.hand.length >= 2 ? [G.cheap(t, t.hand)[0]] : []}); if (!c) continue; await G.take(t, c); if (!t.alive) { G.disc.push(c); continue; } (t.m.joy = t.m.joy || []).push(c); if (!t.sk.includes(JOY)) t.sk.push(JOY); G.log(`${G.nm(t)}将${G.cn(c)}作为“忘忧”`); } }}
]);

add('guting', '顾停', '停摆的钟', '辅', '043', 3, '别急，时候还没到。', [
  {id: 'needle', n: '爆弹', tag: '主动', d: '出牌阶段限一次，你可以将一张手牌正面向上置于一名没有“弹”的其他角色的角色牌上，称为“弹”。当其使用或打出与“弹”花色相同的牌后，其受到你造成的1点伤害，然后移去“弹”。',
    act: {why: (G, p) => p.t.needle ? USED : p.hand.length ? '其他人都已经有“弹”' : NOCARD, can: (G, p) => !p.t.needle && p.hand.length > 0 && G.others(p).some(t => !t.m.needle), cards: {min: 1, max: 1, f: () => true}, targets: {min: 1, max: 1, f: (G, p, t) => t !== p && !t.m.needle && G.can(p, t)},
      async run(G, p, cs, ts) { p.t.needle = 1; if (await G.spared(ts[0], p, '爆弹')) return; await G.take(p, cs[0]); ts[0].m.needle = {c: cs[0], p}; await G.skill(p, '爆弹', `${G.cn(cs[0])}置于${ts[0].n}处`, ts); G.harm(p, ts[0], .7); },
      ai(G, p) { const c = cheapest(G, p, () => true, p.hand.length > p.hp ? 7 : 5), t = G.foes(p, any(G, p).filter(t => !t.m.needle))[0]; return c && t && {score: 35, cards: [c], targets: [t]}; }},
    async seeUse(G, p, q, c) { const d = q.m.needle; if (d && d.p === p && d.c.s === c.s && q !== p) { q.m.needle = null; G.disc.push(d.c); await G.skill(p, '爆弹', q.n + '触发了“弹”', [q]); await G.damage(q, 1, p); } }},
  {id: 'rewind', n: '时波', tag: '触发', d: '每轮限一次，一名角色受到伤害后，你可以将一张手牌扣置于其角色牌上。当前回合结束时，其获得此牌并回复1点体力。',
    async seeDamage(G, p, t) { if (p.r.rewind || !p.hand.length || t.m.rewind) return; const c = await G.respond(p, `「时波」：扣置一张手牌，让${t === p ? '自己' : t.n}在回合结束时获得它并回复 1 点体力？`, () => true, l => G.att(p, t) <= -.8 ? G.cheap(p, l)[0] : null); if (!c) return; p.r.rewind = 1; if (await G.spared(t, p, '时波')) return; await G.take(p, c, true); t.m.rewind = {c, p}; await G.skill(p, '时波', '对象是' + t.n, [t]); },
    async turnEnd(G, p) { for (const t of G.ps) { const d = t.m.rewind; if (!d || d.p !== p) continue; t.m.rewind = null; if (t.alive) { G.give(t, d.c); await G.heal(t, 1, p); } else G.disc.push(d.c); } }}
]);

add('keyuan', '柯远', '远海图师', '射', '044', 4, '图上没画的地方，才值得去。', [
  {id: 'sails', n: '左轮', tag: '触发', d: '你装备区内每有一张牌，你于出牌阶段便可多使用一张【突袭】。每轮限一次，当你失去装备区内的一张牌后，你可以获得弃牌堆中一张与之副类别相同的牌。',
    moreHit: (G, p) => G.eqs(p).length, loveEq: (G, p) => !p.r.sails,
    async lostEq(G, p, c, s) { if (p.r.sails || G.over) return; const l = G.disc.filter(x => KINDS[x.k].slot === s); if (!l.length) return; const [x] = await G.chooseCards(p, {title: `「左轮」：从弃牌堆获得一张${CD.SLOTS[s]}？`, list: l, min: 1, max: 1, opt: true, ai: () => [G.cheap(p, l).pop()]}); if (!x) return; p.r.sails = 1; G.disc.splice(G.disc.indexOf(x), 1); G.give(p, x); await G.skill(p, '左轮', '获得' + G.cn(x)); }},
  {id: 'broadside', once: 'broad', live: (G, p) => G.cur === p && G.ph === 'play' && p.t.broad === G.alive().length, n: '狂热', tag: '限定技', d: '限定技，出牌阶段，你可以令你于此阶段使用的【突袭】可额外指定至多两名目标，直到本阶段结束或有角色死亡。',
    hitTargets: (G, p) => p.t.broad === G.alive().length ? 2 : 0,
    act: {why: (G, p) => '限定技，这一局已经用过', can: (G, p) => !p.v.broad, async run(G, p) { p.v.broad = 1; p.t.broad = G.alive().length; await G.skill(p, '狂热', '【突袭】可以额外指定两名目标'); },
      ai(G, p) { const n = p.hand.filter(c => G.kind(p, c) === 'hit').length, k = Math.min(n, G.hitLimit(p) - (p.t.hits || 0)), f = G.foes(p, near(G, p)).length; return k >= 1 && f >= 2 && k * f >= 3 && {score: 59}; }}}
]);

// 「灼日」对每名角色整局限一次，发动了就算，不看有没有翻面
const sunOk = (p, t) => !(p.v.sun || []).includes(t.i);
add('feizhan', '飞盏', '半空之盏', '射', '045', 3, '看好了，它会自己回来。', [
  {id: 'throw', n: '馀晖', tag: '触发', d: '游戏开始时，你废除武器栏。你可以将一张武器牌当【突袭】使用或打出。你以此法使用或打出【突袭】后，或你使用的【突袭】造成伤害后，你于武器栏上放置1枚“日”标记。你每有1枚“日”标记，攻击范围便+1。',
    start(G, p) { p.ban.w = 1; }, as: (G, p, c) => KINDS[c.k].slot === 'w' ? 'hit' : null, onUse(G, p, c, k) { if (KINDS[c.k].slot === 'w' && k === 'hit') p.v.reach = (p.v.reach || 0) + 1; }, async onHit(G, p) { p.v.reach = (p.v.reach || 0) + 1; await G.note(p, '馀晖', '放置 1 枚“日”'); }, range: (G, p) => p.v.reach || 0, badge: p => ['日', p.v.reach || 0]},
  {id: 'freeze', n: '灼日', tag: '主动', d: '出牌阶段，你可以令一名其他角色进行判定，若判定牌的点数与你的攻击范围之和不小于13，其翻面（每名角色限一次）。',
    act: {why: (G, p) => '这一局已经对每个人都用过', can: (G, p) => G.others(p).some(t => sunOk(p, t)), targets: {min: 1, max: 1, f: (G, p, t) => t !== p && G.can(p, t) && sunOk(p, t)},
      async run(G, p, cs, ts) { const t = ts[0]; (p.v.sun = p.v.sun || []).push(t.i); await G.skill(p, '灼日', '', ts); G.harm(p, t, .8); if (await G.spared(t, p, '灼日')) return; const c = await G.flip(t, '灼日'); if (G.over) return; const x = c.h + G.range(p); G.log(`点数 ${CD.rank(c.h)} 加攻击范围 ${G.range(p)} 等于 ${x}${x >= 13 ? '' : '，没有效果'}`); if (x >= 13) await G.turnOver(t); },
      ai(G, p) { if (G.range(p) < 3 && p.hp > 1) return null; /* 只有一次机会，等成功率高些再用 */ const t = G.foes(p, any(G, p).filter(t => !t.stun && sunOk(p, t))).sort((a, b) => b.hand.length - a.hand.length)[0]; return t && {score: 40, targets: [t]}; }}}
]);

add('baidu', '白渡', '引潮之人', '辅', '046', 3, '上船吧，潮水认得路。', [
  {id: 'ferry', n: '宿命', tag: '主动', d: '出牌阶段限一次，你可以将至多三张手牌分别扣置于至多三名其他角色的角色牌上，称为“潮”。其他角色计算与有“潮”的角色的距离时+1。你的准备阶段，你收回所有“潮”。',
    act: {why: (G, p) => p.t.ferry ? USED : NOCARD, can: (G, p) => !p.t.ferry && p.hand.length > 0, cards: {min: 1, max: 3, f: () => true}, targets: {min: 1, max: (G, p, cs) => Math.max(1, cs.length), f: (G, p, t) => t !== p && G.can(p, t)}, valid: (G, p, cs, ts) => cs.length === ts.length,
      async run(G, p, cs, ts) { p.t.ferry = 1; await G.skill(p, '宿命', '给' + ts.map(t => t.n).join('、'), ts); for (let i = 0; i < cs.length; i++) { if (await G.spared(ts[i], p, '宿命')) continue; await G.take(p, cs[i], true); (ts[i].m.tideCards = ts[i].m.tideCards || []).push(cs[i]); ts[i].m.tideBy = p; G.help(p, ts[i], .7); } },
      ai(G, p) { const l = G.pals(p).filter(t => G.can(p, t) && !t.m.tideCards?.length), n = Math.min(3, l.length, p.hand.length - Math.max(1, p.hp - 1)); return n > 0 && {score: 4, cards: G.cheap(p, p.hand).slice(0, n), targets: l.slice(0, n)}; }},
    async prep(G, p) { for (const t of G.ps) if (t.m.tideBy === p && t.m.tideCards?.length) { const x = t.m.tideCards; t.m.tideCards = []; x.forEach(c => G.give(p, c)); G.log(`${G.nm(p)}收回${G.nm(t)}处的“潮”`); } }},
  {id: 'aboard', n: '漩涡', tag: '触发', d: '有“潮”的角色于其出牌阶段开始时，可以获得其角色牌上的所有“潮”。若如此做，此阶段内，你攻击范围内的角色也视为在其攻击范围内。',
    async seePlay(G, p, q) { if (q.m.tideBy === p && q.m.tideCards?.length && await G.yes(q, `「漩涡」：获得${p.n}放在你这里的 ${q.m.tideCards.length} 张“潮”？`, () => true)) { const x = q.m.tideCards; q.m.tideCards = []; x.forEach(c => G.give(q, c)); q.t.ferry = p; await G.skill(p, '漩涡', q.n + '获得“潮”', [q]); } }}
]);

add('wutie', '吴铁', '收旧货的', '辅', '047', 3, '破铜烂铁，到我手里都是宝。', [
  {id: 'scrap', n: '磁力', tag: '触发', d: '游戏开始时，其他角色各将牌堆顶的一张牌扣置于角色牌上，称为“塔”。有“塔”的角色受到伤害后，可弃置两张手牌，令伤害来源失去1点体力。你使用【突袭】指定有“塔”的角色为目标后，可获得其“塔”并回复1点体力。',
    start(G, p) { for (const t of G.ps) if (t !== p) t.m.scrap = G.top(); }, pref: (G, p, t) => t.m.scrap ? 3 : 0,
    async onAim(G, p, t) { const c = t.m.scrap; if (!c) return; t.m.scrap = null; G.give(p, c); await G.skill(p, '磁力', '获得' + t.n + '的“塔”', [t]); await G.heal(p, 1); },
    async seeDamage(G, p, t, src) { if (!t.m.scrap || !src?.alive || src === t || t.hand.length < 2) return; const cs = await G.chooseCards(t, {title: `“塔”：弃置两张手牌，令${src.n}失去 1 点体力？`, list: t.hand, min: 2, max: 2, opt: true, ai: () => G.att(t, src) >= .8 && (t.hand.length >= 5 || src.hp <= 1) ? G.cheap(t, t.hand).slice(0, 2) : []}); if (cs.length < 2) return; await G.discard(t, cs); await G.loseHp(src, 1, t); }}
], {max: 6});

add('shigong', '石拱', '抬锚汉子', '辅', '048', 4, '站我后头，浪打不着你。', [
  {id: 'brace', n: '守护', tag: '触发', d: '结束阶段开始时，你可以弃置两张手牌，令你和一名其他角色各获得1点护盾值。',
    async end(G, p) {
      const l = any(G, p); if (p.hand.length < 2 || !l.length || !p.alive || G.over) return; const pal = () => G.pals(p).find(t => l.includes(t) && t.shield < 5);
      const cs = await G.chooseCards(p, {title: '「守护」：弃置两张手牌，令你和一名其他角色各获得 1 点护盾？', list: p.hand, min: 2, max: 2, opt: true, ai: () => { const c = G.cheap(p, p.hand).slice(0, 2); return pal() && p.hand.length >= 3 && c.every(x => G.val(p, x) < 4) ? c : []; }}); if (cs.length < 2) return;
      const t = await G.chooseTarget(p, '「守护」：令谁也获得 1 点护盾？', l, () => pal() || l[0]); if (!t) return;
      await G.skill(p, '守护', '', [t]); await G.discard(p, cs); G.help(p, t, .8); await G.addShield(p, 1); if (!await G.spared(t, p, '守护')) await G.addShield(t, 1); if (G.has(p, 'heave')) cap(p, 'force', 4);
    }},
  {id: 'heave', tank: ['force', 4], n: '狂兽', tag: '蓄力技', d: '蓄力技（0/4），当你造成伤害、受到伤害或发动〖守护〗后，你获得1点蓄力点。出牌阶段限一次，你可以消耗4点蓄力点，将护盾值增加至3点，本阶段你使用【突袭】无距离限制且可多使用一张【突袭】，并于此阶段结束时将角色牌翻面。',
    onDeal(G, p) { cap(p, 'force', 4); }, onDamaged(G, p) { cap(p, 'force', 4); }, badge: p => ['蓄力', p.v.force || 0],
    act: {why: (G, p) => p.t.heave ? USED : `要攒满 4 点蓄力，现在有 ${p.v.force || 0} 点`, can: (G, p) => p.v.force >= 4 && !p.t.heave, async run(G, p) { p.t.heave = 1; p.v.force = 0; await G.skill(p, '狂兽'); await G.addShield(p, 3, Math.max(3, p.shield)); p.t.far = 1; p.t.moreHit = (p.t.moreHit || 0) + 1; },
      /* 代价是跳过下个回合：手里有突袭可打，或者快撑不住了才用 */
      ai: (G, p) => (p.hp + p.shield <= 2 || p.hand.some(c => G.kind(p, c) === 'hit') && prey(G, p, any(G, p)).length) && {score: 57}},
    async playEnd(G, p) { if (p.t.heave) await G.turnOver(p); }}
]);

add('leidatong', '雷大筒', '满城烟火', '战', '049', 5, '捂耳朵。', [
  {id: 'fuse', once: 'fuse', renew(G, p) { if (p.v.fuse === 1) p.v.refuse = 1; else p.v.fuse = 0; }, n: '霸王', tag: '限定技', d: '限定技，回合结束时，你可以弃置所有手牌和装备牌。若如此做，直到你的下个回合开始，你防止会令你进入濒死状态的伤害，且其他角色于其回合内使用的牌结算结束后，若此牌在弃牌堆中，其将之扣置于其角色牌上，称为“霸王”。你的下个回合开始时，你对攻击范围内的所有其他角色各造成2点伤害。你计算与其他角色的距离-X（X为其“霸王”标记数）。',
    async turnEnd(G, p, q) { const n = G.cards(p).length; if (q !== p || p.v.fuse || !await G.yes(p, `发动「霸王」，弃置全部 ${n} 张牌？（每局一次）`, () => { const o = G.others(p); let s = 0; for (const t of o) s += Math.sign(G.att(p, t)) * (Math.abs(G.att(p, t)) >= .8 ? 1 : .3); return s >= 1 && n <= 4 && G.round >= 2 || p.hp <= 1; })) return;
      p.v.fuse = 1; await G.skill(p, '霸王', '弃置所有牌'); await G.discard(p, G.cards(p)); },
    async prevent(G, p, n) { if (p.v.fuse === 1 && p.hp + p.shield - n <= 0) { G.log(`${G.nm(p)}的「霸王」防止了伤害`); return true; } },
    afterUse(G, p, q, c) { if (p.v.fuse === 1 && q !== p && q.alive && G.cur === q && G.disc.includes(c)) { G.disc.splice(G.disc.indexOf(c), 1); (q.m.king = q.m.king || []).push(c); } }, near: (G, p, t) => t.m.king?.length || 0,
    async turnStart(G, p) { if (p.v.fuse !== 1) return; p.v.fuse = p.v.refuse ? 0 : 2; p.v.refuse = 0; const l = G.others(p).filter(t => G.inR(p, t)); await G.skill(p, '霸王', '波及' + (l.map(t => t.n).join('、') || '无人'), l); for (const t of await G.hitBy(l, p, '霸王')) await G.damage(t, 2, p); },
    live: (G, p) => p.v.fuse === 1}
]);

add('lugeng', '陆更', '守夜更夫', '战', '005', 4, '灯灭一盏，就再点一盏。', [
  {id: 'duo', n: '一念', tag: '锁定技', d: '锁定技，游戏开始时，你获得2枚“光”和1枚“暗”。你每造成1点伤害，将1枚“光”转化为“暗”；你每于弃牌阶段外弃置一张牌，将1枚“暗”转化为“光”。',
    start(G, p) { p.v.light = 2; p.v.dark = 1; }, async onDeal(G, p, t, n) { const k = Math.min(n, p.v.light); p.v.light -= k; p.v.dark += k; if (k) await G.note(p, '一念', `${k} 枚“光”转化为“暗”`); }, async onDiscard(G, p, n) { const k = Math.min(n, p.v.dark); p.v.dark -= k; p.v.light += k; if (k) await G.note(p, '一念', `${k} 枚“暗”转化为“光”`); }, badge: p => [`光${p.v.light ?? 0}`, `暗${p.v.dark ?? 0}`]},
  {id: 'form', n: '神魔', tag: '锁定技', d: '锁定技，出牌阶段开始时，若你的“光”数大于“暗”数，你获得〖辉耀〗，否则你获得〖暗影〗，均持续至此阶段结束。',
    async playStart(G, p) { if (p.v.light > p.v.dark) { p.t.glow = p.v.light - 1; p.t.far = 1; await G.skill(p, '神魔', '获得〖辉耀〗'); } else { p.t.shade = p.v.dark; await G.skill(p, '神魔', '获得〖暗影〗'); } }},
  {id: 'glow', n: '辉耀', tag: '衍生技', d: '锁定技，你使用【突袭】无距离限制且可以多使用X张【突袭】（X为你获得此技能时的“光”数−1）。', moreHit: (G, p) => p.t.glow || 0},
  {id: 'shade', n: '暗影', tag: '衍生技', d: '出牌阶段限一次，你可以弃置一至X张【突袭】，摸等量的牌并回复1点体力（X为你获得此技能时的“暗”数）。',
    act: {why: (G, p) => p.t.shaded ? USED : p.t.shade > 0 ? '没有【突袭】可以弃' : '没有“暗”', can: (G, p) => p.t.shade > 0 && !p.t.shaded && p.hand.some(c => c.k === 'hit'), cards: {min: 1, max: (G, p) => p.t.shade, f: (G, p, c) => c.k === 'hit'},
      async run(G, p, cs) { p.t.shaded = 1; await G.skill(p, '暗影'); await G.discard(p, cs); await G.draw(p, cs.length); await G.heal(p, 1); },
      ai(G, p) { const l = p.hand.filter(c => c.k === 'hit'), use = G.foes(p, near(G, p)).length ? 1 : 0; if (p.hp < p.max) return {score: l.length > use ? 57 : 20, cards: l.slice(0, Math.max(1, Math.min(p.t.shade, l.length - use)))}; return l.length > use && {score: 13, cards: l.slice(0, Math.min(p.t.shade, l.length - use))}; }}}
]);

add('shenxian', '沈线', '牵丝傀儡师', '法', '010', 3, '受伤的是它，疼的是我。', [
  {id: 'bare', n: '雌雄', tag: '锁定技', d: '锁定技，若你的武器栏未被废除且为空，你视为装备【双股刃】。你与其他角色视为异性。',
    range: (G, p) => p.eq.w || p.ban.w ? 0 : 1, noEquip: (G, p, c) => KINDS[c.k].slot === 'w', allSex: () => true, async onAim(G, p, t) { if (p.eq.w || p.ban.w) return; await G.note(p, '雌雄', '视为装备【双股刃】', [t]); await G.twinAsk(p, t); }},
  {id: 'twin', n: '比翼', tag: '触发', d: '出牌阶段限一次，当你使用【突袭】或普通锦囊牌（【借桨】除外）指定唯一目标后，你可以弃置一张与此牌颜色不同的手牌，为此牌额外指定一个目标。',
    async extra(G, p, k, c, ts) { if (p.t.twin || G.cur !== p || k === 'borrow') return; const good = /dig|lantern|market|salve/.test(k), l = p.hand.filter(x => red(x) !== red(c)), o = (k === 'dig' || k === 'market' ? any(G, p) : G.spec(p, c, k).list).filter(t => t !== ts[0]); if (!l.length || !o.length) return;
      const pick = l => good ? l.filter(t => G.att(p, t) <= -.8)[0] : G.foes(p, l)[0], d = await G.respond(p, `「比翼」：弃置一张${red(c) ? '黑' : '红'}色手牌，为【${KINDS[k].n}】额外指定一个目标？`, x => l.includes(x), l => { const x = G.cheap(p, l)[0]; return G.val(p, x) < 5.3 && pick(o) ? x : null; }); if (!d) return;
      const t = await G.chooseTarget(p, '「比翼」：选择额外目标', o, pick); p.t.twin = 1; await G.skill(p, '比翼', '额外指定' + t.n, [t]); await G.discard(p, [d]); return [t]; }},
  {id: 'double', n: '护主', tag: '触发', d: '当你于回合外受到伤害时，你可以选择一项，防止此伤害：\n①弃置一张装备牌并废除对应的装备栏；\n②失去〖雌雄〗或〖比翼〗。',
    async prevent(G, p, n) { if (G.cur === p) return; const e = G.cards(p).filter(c => KINDS[c.k].type === 'e' && !p.ban[KINDS[c.k].slot]), die = p.hp + p.shield - n <= 0, o = []; if (e.length) o.push(['e', '弃置一张装备牌并废除其栏位']); for (const s of p.sk) if (s.id === 'twin' || s.id === 'bare') o.push([s.id, `失去〖${s.n}〗`]); if (!o.length) return;
      const k = await G.choose(p, `「护主」：选择一项，防止这 ${n} 点伤害？`, o, () => e.length ? 'e' : die || n > 1 ? (G.has(p, 'twin') ? 'twin' : 'bare') : null, true); if (!k) return;
      if (k === 'e') { const [c] = await G.chooseCards(p, {title: '「护主」：弃置哪张装备牌？', list: e, min: 1}); const s = KINDS[c.k].slot; await G.skill(p, '护主', `废除${CD.SLOTS[s]}栏`); await G.discard(p, [c]); if (p.eq[s]) await G.discard(p, [p.eq[s]]); p.ban[s] = 1; } else { const s = p.sk.find(s => s.id === k); p.sk = p.sk.filter(x => x !== s); await G.skill(p, '护主', `失去〖${s.n}〗`); } return true; }}
]);

// 「盾甲」两项各自能打到的人：第一项由 t 出手，第二项由 p 出手
const gateAims = (G, p, t) => [G.others(p).filter(x => x !== t && G.inR(p, x)), G.others(t).filter(x => x !== p && G.can(p, x) && G.inR(t, x))];
add('yanguan', '严关', '不闭之门', '辅', '027', 4, '过这道门，先过我。', [
  {id: 'gate', n: '盾甲', tag: '主动', d: '出牌阶段限一次，你可以令一名其他角色选择一项：\n①视为对你攻击范围内的一名其他角色使用一张【突袭】（无距离限制）；\n②令你视为对其攻击范围内的一名其他角色使用一张【突袭】（无距离限制）。\n以此法使用的【突袭】由你指定目标，且不计入使用次数。',
    act: {why: (G, p) => USED, can: (G, p) => !p.t.gate, targets: {min: 1, max: 1, f: (G, p, t) => t !== p && G.can(p, t) && gateAims(G, p, t).some(l => l.length)},
      async run(G, p, cs, ts) { p.t.gate = 1; const t = ts[0]; await G.skill(p, '盾甲', '由' + t.n + '选择', ts); if (await G.spared(t, p, '盾甲')) return; const [a, b] = gateAims(G, p, t), o = []; if (a.length) o.push([1, `你对${p.n}攻击范围内的一人使用【突袭】，由${p.n}指定目标`]); if (b.length) o.push([2, `${p.n}对你攻击范围内的一人使用【突袭】，由${p.n}指定目标`]); if (!o.length) return;
        // 目标归严关定：和严关不对付的，选最不伤自己人的一项；否则选能打到自己敌人的一项
        const k = await G.choose(t, `${p.n}的「盾甲」：选择一项`, o, () => { const v = l => l.map(x => G.att(t, x)); return !a.length ? 2 : !b.length ? 1 : G.att(t, p) >= .8 ? (Math.min(...v(a)) >= Math.min(...v(b)) ? 1 : 2) : Math.max(...v(a)) >= Math.max(...v(b)) ? 1 : 2; }), src = k === 1 ? t : p;
        const x = await G.chooseTarget(p, k === 1 ? `「盾甲」：令${t.n}对谁使用【突袭】？` : '「盾甲」：对谁使用【突袭】？', k === 1 ? a : b, l => G.foes(p, l.filter(x => G.soft(src, x)))[0] || G.foes(p, l)[0] || l.slice().sort((a, b) => G.att(p, b) - G.att(p, a))[0]); G.log(`${G.nm(src)}视为对${G.nm(x)}使用【突袭】`); await G.ev('skill', {p: src, n: '盾甲', ts: [x]}); await G.attack(src, [x], {tag: p, far: true}); },
      // 先找两项都能打到敌人的；同伴会挑能打到敌人的那项，有一项就行
      ai(G, p) { const f = prey(G, p, G.others(p)), l = any(G, p).map(t => [t, gateAims(G, p, t).filter(l => l.length)]).filter(([t, ls]) => ls.length && (G.att(p, t) <= -.8 ? ls.some(l => l.some(x => f.includes(x))) : ls.every(l => l.some(x => f.includes(x))))).sort((a, b) => G.att(p, a[0]) - G.att(p, b[0])); return l.length && {score: 53, targets: [l[0][0]]}; }}, badge: p => ['蓄力', p.v.guard || 0]},
  {id: 'wall', tank: ['guard', 2], n: '天地', tag: '蓄力技', d: '蓄力技（0/2），当以〖盾甲〗使用的【突袭】造成伤害后，你获得1点蓄力值。当你受到伤害时，你可以消耗X点蓄力值，令此伤害-X。若此伤害因此减至0，此伤害结算结束时，你可以视为对一名与你距离1以内的其他角色使用一张【突袭】。',
    async soften(G, p, n) { const m = Math.min(n, p.v.guard || 0); if (!m) return 0; const x = await G.choose(p, `「天地」：你将受到 ${n} 点伤害，消耗几点蓄力值？`, Array.from({length: m}, (_, i) => [i + 1, `消耗 ${i + 1} 点，伤害 -${i + 1}`]), () => m, true); if (!x) return 0; p.v.guard -= x; await G.skill(p, '天地', `伤害 -${x}`); return x; },
    async softened(G, p) { const l = G.others(p).filter(t => G.dist(p, t) <= 1); const t = await G.chooseTarget(p, '「天地」：视为对距离 1 以内的一人使用【突袭】？', l, l => G.foes(p, l)[0], true); if (t) { await G.skill(p, '天地', '反击', [t]); await G.attack(p, [t]); } }}
]);

add('luoqi', '骆七', '夜市庄家', '法', '029', 3, '下注前，先看看谁在坐庄。', [
  {id: 'table', n: '纱缚', tag: '触发', d: '每轮限一次，其他角色的出牌阶段开始时，你可以与其拼点。若你赢，其获得你的拼点牌，然后你选择一名除其以外的角色，本阶段其使用牌或发动技能时只能选择其自身或该角色为目标；若你没赢，本阶段其使用【突袭】或指定唯一目标的普通锦囊牌时，可以额外指定你为目标。',
    async seePlay(G, p, q) { const up = p.v.bet === 'lost'; if (q === p || (p.r.table || 0) >= (up ? 2 : 1) || !p.hand.length || !q.hand.length) return;
      const top = Math.max(...p.hand.filter(c => G.val(p, c) < 7).map(c => c.h), 0); if (!await G.yes(p, `对${q.n}发动「纱缚」，与其拼点？`, () => G.att(p, q) >= .8 && top + (up ? 3 : 0) >= 7 && (p.hand.length > 1 || !p.v.bet))) return;
      p.r.table = (p.r.table || 0) + 1; await G.skill(p, '纱缚', '与' + q.n + '拼点', [q]); if (await G.spared(q, p, '纱缚') || !p.hand.length || !q.hand.length) return; const r = await G.contest(p, q), a = G.lastA;
      if (r > 0) { const i = G.disc.indexOf(a); if (i >= 0) { G.disc.splice(i, 1); G.give(q, a); G.log(`${G.nm(q)}获得${G.cn(a)}`); } const l = G.others(q); const x = await G.chooseTarget(p, `「纱缚」：${q.n}本阶段只能以自己和谁为目标？`, l, l => G.foes(p, l.filter(z => z !== p))[0] || l.filter(z => z !== p).sort((a, b) => G.att(p, b) - G.att(p, a))[0] || l[0]); if (!x) return; q.t.only = [q, x]; G.log(`${G.nm(q)}本阶段只能以自己和${G.nm(x)}为目标`); } else q.t.openTo = p;
      for (const z of [p, q]) if (z.alive) await G.each(z, 'contested'); }},
  {id: 'stake', quest: 'bet', n: '心无', tag: '使命技', d: '使命技，每轮限一次，当你拼点结束后，你可以摸X张牌，然后失去1点体力（X为你当前的体力值）。\n成功：准备阶段，若你的体力值为1，你回复1点体力，此后你跳过判定阶段和弃牌阶段。\n失败：当你进入濒死状态时，你回复1点体力，此后〖纱缚〗改为每轮限两次，且你拼点的点数+3（至多为K）。',
    async contested(G, p) { if (p.v.bet || p.r.stake || p.hp < 1) return; if (!await G.yes(p, `「心无」：摸 ${p.hp} 张牌，然后失去 1 点体力？`, () => p.hp >= 2)) return; p.r.stake = 1; await G.skill(p, '心无'); await G.draw(p, p.hp); await G.loseHp(p, 1); },
    async prep(G, p) { if (!p.v.bet && p.hp === 1) { p.v.bet = 'won'; await G.skill(p, '心无', '使命成功'); await G.heal(p, 1); } },
    async onDying(G, p) { if (!p.v.bet) { p.v.bet = 'lost'; p.hp++; await G.skill(p, '心无', '使命失败，回复 1 点体力'); } }, contestUp: (G, p) => p.v.bet === 'lost' ? 3 : 0,
    noDiscard: (G, p) => p.v.bet === 'won', noJudge: (G, p) => p.v.bet === 'won'}
]);

add('songxiao', '宋箫', '潮上箫声', '法', '030', 3, '一曲吹完，船也该到岸了。', [
  {id: 'note', n: '惊鸿', tag: '触发', d: '当你使用或打出的牌结算结束后，进入弃牌堆前，你可以将之置于角色牌上，称为“音”（至多四张）。',
    async keepCard(G, p, c) { p.v.yin = p.v.yin || []; if (p.v.yin.length >= 4 || !await G.yes(p, `「惊鸿」：将${G.cn(c)}作为“音”？（已有 ${p.v.yin.length} 张：${p.v.yin.map(x => SUITS[x.s]).join('') || '无'}）`, () => !p.v.yin.some(x => x.s === c.s) || p.v.yin.length < 2)) return; p.v.yin.push(c); G.log(`${G.nm(p)}将${G.cn(c)}作为“音”`); await G.note(p, '惊鸿', '收为“音”', [], c); return true; }, badge: p => p.v.yin?.length ? ['音', p.v.yin.map(c => SUITS[c.s]).join('')] : null, stash: p => ['音', p.v.yin, true]},
  {id: 'elegy', n: '长恨', tag: '主动', d: '出牌阶段限一次，你可以移去一至三张花色各不相同的“音”，选择一项（X为你移去的“音”数）：\n①视为对至多X名其他角色使用一张【鼓噪】；\n②视为对至多X名角色使用一张【放灯】。此牌结算结束后，若有其他角色因此回复过体力，你将角色牌翻面。\n若你以此法移去了三张“音”，你摸一张牌。',
    act: {why: (G, p) => p.t.elegy ? USED : '还没有“音”', can: (G, p) => !p.t.elegy && p.v.yin?.length > 0,
      async run(G, p) { const me = G.att, hurt = () => G.alive().filter(t => t.hp < t.max && (t === p || G.can(p, t))), uniq = [...new Map(p.v.yin.map(c => [c.s, c])).values()], cs = [];
        cs.push(...await G.chooseCards(p, {title: '「长恨」：移去一至三张花色各不相同的“音”', list: p.v.yin, kin: p.v.yin.map(c => c.s), min: 1, max: 3, ai: () => uniq.slice(0, 3)}));
        p.t.elegy = 1; for (const c of cs) { p.v.yin.splice(p.v.yin.indexOf(c), 1); G.disc.push(c); } const X = cs.length, foes = any(G, p), o = []; if (foes.length) o.push([1, `对至多 ${X} 名其他角色使用【鼓噪】`]); if (hurt().length) o.push([2, `对至多 ${X} 名角色使用【放灯】`]); if (!o.length) return;
        const k = await G.choose(p, '「长恨」：选择一项', o, () => p.hp <= 1 && hurt().includes(p) || !G.foes(p, foes).length ? (hurt().length ? 2 : 1) : 1), l = k === 1 ? foes : hurt();
        const ts = await G.chooseTargets(p, {title: `「长恨」：选择至多 ${X} 名角色`, list: l, min: 1, max: X, ai: () => k === 1 ? (G.foes(p, l).length ? G.foes(p, l).slice(0, X) : [l[0]]) : l.includes(p) ? [p] : G.pals(p).filter(t => l.includes(t)).concat(l).slice(0, 1)}); await G.skill(p, '长恨', `视为使用【${k === 1 ? '鼓噪' : '放灯'}】`, ts); const hp = ts.map(t => t.hp); await G.tactic(p, null, k === 1 ? 'din' : 'lantern', ts);
        if (k === 2 && ts.some((t, i) => t !== p && t.hp > hp[i]) && p.alive) await G.turnOver(p); if (X === 3) await G.draw(p, 1); },
      ai(G, p) { const n = new Set(p.v.yin.map(c => c.s)).size, f = G.foes(p, any(G, p)).length; return (p.hp <= 1 && {score: 86}) || (f && n >= 3 && {score: 58}) || (f && n >= 2 && p.v.yin.length >= 4 && {score: 20}); }}}
]);

add('ruanxiang', '阮香', '胭脂巷主', '法', '031', 3, '试试这一盒，只收你一点点。', [
  {id: 'charm', n: '魅力', tag: '主动', d: '出牌阶段限一次，你可以交给一名其他角色一张手牌，令其选择一项：\n①本阶段其不能响应你对其使用的下一张【突袭】；\n②令你获得其两张牌（其手牌与装备区的牌合计至少两张方可选）。',
    act: {why: (G, p) => p.t.charmed ? USED : NOCARD, can: (G, p) => !p.t.charmed && p.hand.length > 0, cards: {min: 1, max: 1, f: () => true}, targets: {min: 1, max: 1, f: (G, p, t) => t !== p && G.can(p, t)},
      async run(G, p, cs, ts) { p.t.charmed = 1; const t = ts[0]; await G.skill(p, '魅力', '交给' + t.n + '一张手牌', ts); if (await G.spared(t, p, '魅力')) return; await G.steal(t, p, cs[0]); const k = await G.choose(t, `${p.n}的「魅力」：选择一项`, [[1, `本阶段不能响应${p.n}对你的下一张【突袭】`], ...G.cards(t).length >= 2 ? [[2, `令${p.n}获得你的两张牌`]] : []], () => G.att(t, p) <= -.8 ? 2 : t.hp > 2 || !G.inR(p, t) ? 1 : 2);
        if (k === 1) { p.t.charm = t; G.log(`${G.nm(t)}不能响应下一张【突袭】`); G.harm(p, t, .4); return; } G.harm(p, t, .4); await G.takeSome(p, t, 2, n => `「魅力」：获得${t.n}的${n}张牌`, c => G.steal(p, t, c)); G.log(`${G.nm(p)}获得${G.nm(t)}的两张牌`); await G.ev('move', {from: t, to: p, n: 2}); },
      ai(G, p) { const t = G.foes(p, near(G, p))[0] || G.foes(p, any(G, p))[0], c = G.cheap(p, p.hand.filter(c => G.kind(p, c) !== 'hit' || p.hand.filter(x => x.k === 'hit').length > 1))[0]; return t && c && G.val(p, c) < 6 && {score: 57.5, cards: [c], targets: [t]}; }}},
  {id: 'heart', n: '失心', tag: '触发', d: '弃牌阶段开始时，若你于本回合内未造成伤害且“心”的数量小于2，你可以摸两张牌，然后将一张手牌扣置于角色牌上，称为“心”。\n出牌阶段，你可以将一张“心”当无距离限制的【突袭】使用，此【突袭】不计入使用次数。',
    async preDiscard(G, p) { p.v.heart = p.v.heart || []; if (p.t.dealt || p.v.heart.length >= 2 || !await G.yes(p, '「失心」：摸两张牌，然后扣置一张手牌作为“心”？', () => true)) return; await G.skill(p, '失心'); await G.draw(p, 2); const [c] = await G.chooseCards(p, {title: '「失心」：扣置一张手牌作为“心”', list: p.hand, min: 1}); if (c) { await G.take(p, c, true); p.v.heart.push(c); } }, badge: p => p.v.heart?.length ? ['心', p.v.heart.length] : null, stash: p => ['心', p.v.heart],
    act: {why: (G, p) => '还没有“心”', can: (G, p) => p.v.heart?.length > 0, targets: {min: 1, max: (G, p) => 1 + G.sum(p, 'hitTargets'), f: (G, p, t) => t !== p && G.can(p, t)},
      async run(G, p, cs, ts) { const [c] = await G.chooseCards(p, {title: '「失心」：使用哪张“心”？', list: p.v.heart, min: 1, ai: () => [p.v.heart[0]]}); p.v.heart.splice(p.v.heart.indexOf(c), 1); await G.skill(p, '失心', '', ts); await G.use(p, c, ts, {as: 'hit', free: true, far: true}); },
      ai(G, p) { const t = p.t.charm?.alive ? p.t.charm : prey(G, p, any(G, p))[0]; return t && {score: 56.7, targets: [t]}; }}}
]);

add('niudun', '牛敦', '炉火铁匠', '战', '051', 4, '烫手的活，才叫活。', [
  {id: 'burn', n: '舍生', tag: '触发', d: '出牌阶段限一次，当你使用【突袭】指定唯一目标后，你可以失去1点体力，令此【突袭】伤害+1。',
    async onAim(G, p, t, ts, plus) { if (p.t.burn || G.cur !== p || ts.length !== 1 || !await G.yes(p, `「舍生」：失去 1 点体力，令对${ts[0].n}的【突袭】伤害 +1？`, () => p.hp > 2 || (!p.v.just && p.hp > 1) || (p.v.heat && p.hp > 1))) return; p.t.burn = 1; await G.skill(p, '舍生', '', ts); plus.dmg++; await G.loseHp(p, 1); }},
  {id: 'just', once: 'just', n: '正义', tag: '限定技', d: '限定技，当你进入濒死状态时，你可以将体力回复至1点并获得3枚“热”。当你使用【突袭】时或成为【突袭】的目标后，若你有“热”，你移去1枚“热”并回复1点体力。',
    async onDying(G, p) { if (p.v.just || !await G.yes(p, '「正义」：将体力回复至 1 点并获得 3 枚“热”？（每局一次）', () => true)) return; p.v.just = 1; p.v.heat = 3; p.hp = 1; await G.skill(p, '正义', '体力回复至 1 点'); },
    async heatUp(G, p) { if (!p.v.heat) return; p.v.heat--; await G.skill(p, '正义', '移去 1 枚“热”'); await G.heal(p, 1); }, async onHitUse(G, p) { await this.heatUp(G, p); return 0; }, async aimed(G, p) { await this.heatUp(G, p); }, badge: p => p.v.heat ? ['热', p.v.heat] : null}
]);

add('bixiang', '毕响', '车队鞭手', '射', '006', 4, '别吵，让我响完！', [
  {id: 'flare', tank: ['flare', 3], n: '炽热', tag: '蓄力技', d: '蓄力技（0/3），你每造成1点伤害，获得1点蓄力值。每名角色的回合开始时，你可以消耗3点蓄力值，摸三张牌。',
    onDeal(G, p, t, n) { p.v.flare = Math.min(3, (p.v.flare || 0) + n); }, badge: p => ['蓄力', p.v.flare || 0],
    async seeStart(G, p, q) { if ((p.v.flare || 0) < 3 || !await G.yes(p, `「炽热」：消耗 3 点蓄力值，摸三张牌？（${q === p ? '你' : q.n}的回合开始）`, () => true)) return; p.v.flare -= 3; await G.skill(p, '炽热', '消耗 3 点蓄力值'); await G.draw(p, 3); }},
  {id: 'volley', n: '飞炮', tag: '触发', d: '当其他角色于你的回合外受到伤害后，若伤害来源不为你，你可以对其使用一张无距离限制的【突袭】。',
    async seeDamage(G, p, t, src) { if (t === p || src === p || G.cur === p || !t.alive || !G.can(p, t)) return;
      const c = await G.respond(p, `「飞炮」：${t.n}受到伤害，对其使用一张【突袭】？`, c => G.kind(p, c) === 'hit', l => { const a = t.eq.a?.k, ok = l.filter(c => p.eq.w?.k === 'blade' || !(a === 'cape' && !c.nat && p.eq.w?.k !== 'fan' || a === 'wood' && !red(c))); return G.att(p, t) >= .8 && ok.length ? G.cheap(p, ok)[0] : null; });
      if (c && t.alive) { await G.skill(p, '飞炮', '', [t]); await G.use(p, c, [t], {as: 'hit', free: true, far: true}); } }}
]);

add('ancheng', '安澄', '醒茶掌柜', '辅', '007', 4, '喝完这杯，再说累不累。', [
  {id: 'dream', n: '梦蝶', tag: '转换技', d: '转换技，每轮限两次，一名角色的回合开始时，你可以：\n阳：若其判定区里有牌，你获得其一张牌，否则你摸一张牌。\n阴：弃置一张手牌，令其获得1点护盾。',
    badge: p => [p.v.yin ? '阴' : '阳', ''],
    async seeStart(G, p, q) {
      if ((p.r.dream || 0) >= 2) return; const who = q === p ? '你' : q.n, done = () => { p.r.dream = (p.r.dream || 0) + 1; p.v.yin = !p.v.yin; };
      if (p.v.yin) { const [c] = await G.chooseCards(p, {title: `「梦蝶·阴」：弃置一张手牌，令${who}获得 1 点护盾？（${who}的回合开始）`, list: p.hand, min: 1, max: 1, opt: true, ai: () => { const [x] = G.cheap(p, p.hand); return x && q.shield < 5 && (q === p ? p.hand.length > 1 : G.att(p, q) <= -.8) && G.val(p, x) < 4 ? [x] : []; }});
        if (!c) return; done(); await G.skill(p, '梦蝶·阴', '', [q]); await G.discard(p, [c]); if (await G.spared(q, p, '梦蝶')) return; if (q !== p) G.help(p, q, .5); await G.addShield(q, 1); return; }
      if (!q.judge.length) { if (!await G.yes(p, `「梦蝶·阳」：摸一张牌？（${who}的回合开始）`, () => true)) return; done(); await G.skill(p, '梦蝶·阳'); await G.draw(p, 1); return; }
      const own = G.eqs(p).concat(p.judge.map(j => j.c)); // “其一张牌”含判定区；自己的手牌本来就在手里，不列
      if (!await G.yes(p, `「梦蝶·阳」：获得${q === p ? '自己装备区或判定区' : q.n}的一张牌？（${who}的回合开始）`, () => q === p || G.att(p, q) < 0 || G.cards(q).length > 0)) return;
      done(); await G.skill(p, '梦蝶·阳', '', [q]); if (await G.spared(q, p, '梦蝶')) return; const c = q === p ? (await G.chooseCards(p, {title: '「梦蝶·阳」：收回哪张牌？', list: own, min: 1, max: 1, ai: () => [(p.judge.find(j => jk(j) !== 'storm') || p.judge[0]).c]}))[0] : await G.pickFrom(p, q, `「梦蝶·阳」：获得${q.n}的一张牌`, true);
      if (!c) return; if (q !== p) { if (q.judge.some(j => j.c === c)) G.help(p, q, .8); else G.harm(p, q, .5); }
      const pub = !q.hand.includes(c); await G.steal(p, q, c); G.log(`${G.nm(p)}获得${q === p ? '自己' : G.nm(q)}的${pub ? G.cn(c) : '一张手牌'}`); await G.ev('move', {from: q, to: p, n: 1});
    }},
  {id: 'awaken', once: 'woke', n: '天人', tag: '限定技', d: '限定技，你的回合开始时，你可以选择至多三名角色，令其各复原角色牌并获得1点护盾，然后你获得这些角色判定区里的所有牌。',
    async turnStart(G, p) {
      if (p.v.woke) return; const w = t => t.shield < 5 ? 1 + (t.stun ? 4 : 0) + (t.link ? .5 : 0) + t.judge.filter(j => jk(j) !== 'storm').length * 3 : 0, best = () => [p, ...G.pals(p)].sort((a, b) => w(b) - w(a)).slice(0, 3);
      const ts = await G.chooseTargets(p, {title: '「天人」：选择至多三名角色，复原角色牌并各获得 1 点护盾，你获得其判定区里的牌', list: G.alive(), min: 1, max: 3, opt: true, ai: () => { const l = best(); return l.reduce((n, t) => n + w(t), 0) >= (p.hp <= 2 ? 1 : 4) || G.round >= 3 && l.length === 3 ? l : []; }});
      if (!ts.length) return; p.v.woke = 1; await G.skill(p, '天人', '', ts); for (const t of ts.slice()) { if (t !== p) G.help(p, t, .8); if (await G.spared(t, p, '天人')) { ts.splice(ts.indexOf(t), 1); continue; } t.link = false; if (t.stun) await G.turnOver(t); else await G.ev('mark', {p: t}); await G.addShield(t, 1); }
      for (const t of ts) for (const j of t.judge.slice()) await G.steal(p, t, j.c);
    }}
]);

/* 田格「落子」和「天元」（star 为真）共用：换着颜色用牌后三选一 */
const alternate = (G, p, c) => p.t.last && red(c) !== (p.t.last === '红') ? 30 : 0;
async function place(G, p, was, now, star, c) {
  if (G.cur !== p || !was || was === now) return; const nm = star ? '天元' : '落子', linked = () => G.order(p).filter(t => t.link && !(star && t === p)), free = () => any(G, p).filter(t => !t.link), face = star || !p.stun, o = [[1, star ? '摸一张牌' : '摸一张，弃一张']];
  if (free().length) o.push([2, star ? '横置一人' : '横置一人，其摸一张']); if (face && linked().length) o.push([3, `${linked().map(t => t.n).join('、')}各受 1 点伤害，${star ? '然后重置' : '你翻面'}`]);
  const k = await G.choose(p, `「${nm}」：换了颜色，选择一项${face || !linked().length ? '' : '（你已翻面，不能选造成伤害）'}`, o, () => {
    const net = linked().reduce((n, t) => n + (t === p ? -1.5 - (p.hp <= 1 ? 9 : 0) : G.att(p, t) >= .8 ? t.hp <= 1 ? 2 : 1 : G.att(p, t) <= -.8 ? t.hp <= 1 ? -4 : -1.2 : -.1), 0), f = G.foes(p, free()).length, more = p.hand.some(c => G.usable(p, c) && G.kind(p, c) !== 'poison' && red(c) !== (now === '红'));
    if (star) return net >= 2 || (net >= 1 && !(f && more)) ? 3 : f && more ? 2 : 1; return face && net >= 2 ? 3 : f && more && G.R() < .6 ? 2 : 1; }, true); if (!k) return;
  if (k === 1) { await G.skill(p, nm, '摸一张牌'); await G.draw(p, 1); if (!star && p.alive && !G.over) await G.discard(p, await G.chooseCards(p, {title: '「落子」：弃置一张牌', list: G.cards(p), min: 1})); }
  if (k === 2) { const t = await G.chooseTarget(p, `「${nm}」：横置谁？`, free(), l => G.foes(p, l)[0] || l[0]); await G.skill(p, nm, `横置${t.n}`, [t]); if (!await G.spared(t, p, nm)) { t.link = true; G.harm(p, t, .5); await G.ev('mark', {p: t}); if (!star) await G.draw(t, 1); } }
  if (k === 3) { let l = linked(); await G.skill(p, nm, '波及' + l.map(t => t.n).join('、'), l); l = await G.hitBy(l, p, nm); for (const t of l) await G.damage(t, 1, p);
    if (star) for (const t of l) { if (t.alive) t.link = false; await G.ev('mark', {p: t}); } else if (p.alive) await G.turnOver(p); }
  if (star || p.v.fate || !p.alive || G.over) return; p.v.stones = (p.v.stones || 0) + 1; if (p.v.stones < 10) return;
  p.v.stones = 0; p.v.fate = 'won'; p.t.wonBy = c; p.sk = p.sk.filter(s => s.id !== 'stone'); await G.skill(p, '无悔', '使命成功，失去〖落子〗，获得〖天元〗'); await G.draw(p, 3);
}
add('tiange', '田格', '画街人', '法', '008', 3, '你已经站在我的格子里了。', [
  {id: 'stone', n: '落子', tag: '触发', d: '你的回合内，当你使用一张与本回合上一张你使用的牌颜色不同的牌后，你可以选择一项：\n①摸一张牌，然后弃置一张牌。\n②横置一名其他角色的角色牌，然后令其摸一张牌。\n③若你的角色牌正面朝上，对所有角色牌横置的角色各造成1点伤害，然后将你的角色牌翻面。',
    used: (G, p, c, k, was, now) => place(G, p, was, now, false, c), orderBonus: alternate, badge: p => p.v.fate ? null : ['落子', p.v.stones || 0]},
  {id: 'resolve', quest: 'fate', n: '无悔', tag: '使命技', d: '使命技，你每发动一次〖落子〗，获得1枚“落子”。\n成功：当你的“落子”数达到10时，你移去所有“落子”，摸三张牌，失去〖落子〗并获得〖天元〗。\n失败：当你进入濒死状态时，你移去所有“落子”，将体力回复至1点，然后摸两张牌。',
    async onDying(G, p) { if (p.v.fate) return; p.v.fate = 'lost'; p.v.stones = 0; p.hp = 1; await G.skill(p, '无悔', '使命失败，体力回复至 1 点'); await G.draw(p, 2); }},
  {id: 'tengen', n: '天元', tag: '衍生技', d: '（使命成功后获得）你的回合内，当你使用一张与本回合上一张你使用的牌颜色不同的牌后，你可以选择一项：\n①摸一张牌。\n②横置一名其他角色的角色牌。\n③对所有角色牌横置的其他角色各造成1点伤害，然后重置这些角色的角色牌。',
    used: (G, p, c, k, was, now) => p.v.fate === 'won' && p.t.wonBy !== c ? place(G, p, was, now, true) : null, orderBonus: (G, p, c) => G.has(p, 'stone') ? 0 : alternate(G, p, c)}
], {sex: 'f'});

const GUESS = [['b', '基本牌'], ['t', '锦囊牌'], ['e', '装备牌']], dry = t => !t.judge.some(j => /fog|famine/.test(jk(j)));
add('lupiao', '芦漂', '打水漂的姑娘', '法', '032', 3, '一、二、三……你数到几了？', [
  {id: 'drift', n: '凝泪', tag: '触发', d: '当一名角色的【困雾】判定结果为♥或【断炊】判定结果为♣时，你可以将该延时锦囊牌移至另一名角色的判定区里，然后摸一张牌。',
    async seePass(G, p, q, c, k) { const l = G.alive().filter(t => t !== q && !t.judge.some(j => jk(j) === k)); if (!l.length) return;
      const t = await G.chooseTarget(p, `「凝泪」：把${q === p ? '你' : q.n}的【${KINDS[k].n}】移到谁的判定区？你摸一张牌。`, l, l => G.foes(p, l)[0], true); if (!t || await G.spared(t, p, '凝泪')) return; t.judge.push({c, k}); await G.skill(p, '凝泪', `把【${KINDS[k].n}】移到${t.n}的判定区`, [t]); G.harm(p, t, .7); await G.ev('mark', {p: t}); await G.draw(p, 1); return true; }},
  {id: 'riddle', n: '泪如', tag: '主动', d: '出牌阶段限一次，你可以从牌堆底摸一张牌，然后将一张手牌背面向上置于桌面上，令一名判定区里没有【困雾】和【断炊】的其他角色猜测此牌的颜色和类别，然后展示此牌。若其猜对：\n①零项：你将此牌当【困雾】对其使用。\n②一项：你将此牌当无距离限制的【断炊】对其使用。\n③两项：其获得此牌。',
    act: {why: (G, p) => p.t.riddle ? USED : '其他人的判定区里都有【困雾】或【断炊】', can: (G, p) => !p.t.riddle && any(G, p).some(dry),
      async run(G, p) { p.t.riddle = 1; await G.skill(p, '泪如', '从牌堆底摸一张牌'); await G.draw(p, 1, false, true); if (!p.alive || G.over || !p.hand.length) return;
        const rare = c => G.val(p, c) + (KINDS[c.k].type === 'b' ? 1.5 : 0) - (c.k === 'poison' ? 9 : 0), [c] = await G.chooseCards(p, {title: '「泪如」：扣下哪张手牌让人猜？', list: p.hand, min: 1, ai: () => [p.hand.slice().sort((a, b) => rare(a) - rare(b))[0]]}), l = any(G, p).filter(dry); if (!c || !l.length) return;
        const t = await G.chooseTarget(p, '「泪如」：让谁来猜？', l, l => G.foes(p, l)[0] || l[0]); await G.skill(p, '泪如', `扣下一张手牌，让${t.n}猜`, [t]); if (await G.spared(t, p, '泪如')) return; await G.take(p, c, true);
        const g = await G.choose(t, `${p.n}的「泪如」：猜扣下的牌是什么颜色、什么类别`, ['红', '黑'].flatMap((x, i) => GUESS.map(([k, n]) => [i + k, `${x}色${n}`])), () => { const x = G.R(); return (G.R() < .5 ? 0 : 1) + (x < .55 ? 'b' : x < .85 ? 't' : 'e'); });
        const n = (g[0] === (red(c) ? '0' : '1')) + (g[1] === GUESS.find(([k]) => k === (KINDS[c.k].type === 'd' ? 't' : KINDS[c.k].type))[0]); G.log(`${G.nm(t)}猜${g[0] === '0' ? '红' : '黑'}色${GUESS.find(([k]) => k === g[1])[1]}，扣下的是${G.cn(c)}，猜对${['零', '一', '两'][n]}项`); await G.ev('show', {p, c});
        if (n === 2) { G.give(t, c); G.log(`${G.nm(t)}获得${G.cn(c)}`); await G.ev('move', {from: p, to: t, n: 1}); } else await G.use(p, c, [t], {as: n ? 'famine' : 'fog', far: true}); },
      ai: (G, p) => G.foes(p, any(G, p).filter(dry)).length && {score: 72}}}
], {sex: 'f'});

add('daiduo', '戴舵', '两面舵手', '法', '034', 4, '潮变了，我也该变了。', [
  {id: 'trail', n: '追芒', tag: '触发', d: '当你使用【突袭】时，你可以移去任意名其他角色各1枚“印”，令这些角色也成为此【突袭】的目标（无距离限制）。',
    async onHitUse(G, p, ts, all) { const l = any(G, p).filter(t => t.m.seal && !ts.includes(t)); if (!l.length) return 0;
      const xs = await G.chooseTargets(p, {title: '「追芒」：移去谁的“印”，令其也成为这张【突袭】的目标？', list: l, min: 1, max: l.length, opt: true, ai: () => prey(G, p, l)}); if (!xs.length) return 0; for (const t of xs) t.m.seal = 0; ts.push(...xs); all.far.push(...xs); await G.skill(p, '追芒', xs.map(t => t.n).join('、') + '也成为目标', xs); return 0; }},
  {id: 'lurk', n: '潜游', tag: '触发', d: '当你对其他角色造成伤害后，若其没有“印”，其获得1枚“印”。否则，若你与其距离为1以内，你可以移去其1枚“印”，回复1点体力。',
    async onDeal(G, p, t) { if (!t.alive || t === p) return; if (!t.m.seal) { t.m.seal = 1; G.log(`${G.nm(t)}获得 1 枚“印”`); await G.ev('mark', {p: t}); return; }
      if (p.hp >= p.max || G.dist(p, t) > 1 || !await G.yes(p, `「潜游」：移去${t.n}的“印”，回复 1 点体力？`, () => true)) return; t.m.seal = 0; await G.skill(p, '潜游', `移去${t.n}的“印”`, [t]); await G.heal(p, 1); }},
  {id: 'flashback', once: 'back', n: '回溯', tag: '限定技', d: '限定技，当你进入濒死状态时，你可以将体力回复至1点，然后移去场上所有“印”，每移去1枚“印”，你回复1点体力并摸一张牌。',
    async onDying(G, p) { if (p.v.back) return; const l = G.alive().filter(t => t.m.seal), n = l.length; if (!await G.yes(p, `「回溯」：体力回复至 1 点，再移去场上 ${n} 枚“印”，回复 ${n} 点体力并摸 ${n} 张牌？（每局一次）`, () => true)) return;
      p.v.back = 1; p.hp = 1; for (const t of l) t.m.seal = 0; await G.skill(p, '回溯', n ? `移去 ${n} 枚“印”` : '体力回复至 1 点', l); await G.heal(p, n); await G.draw(p, n); }}
]);

add('jitong', '纪桐', '油伞匠', '射', '037', 4, '伞撑开了，你省点力气。', [
  {id: 'grove', n: '树神', tag: '触发', d: '当你使用【突袭】对其他角色造成伤害后，你可以进行判定，若结果为♣，视为对其使用一张【突袭】（此【突袭】不能触发〖树神〗）；否则，你获得此判定牌。',
    async onHit(G, p, t, o) { if (o?.plain || t === p || !await G.yes(p, `「树神」：进行判定？♣视为再对${t.n}使用一张【突袭】，其他花色获得判定牌。`, () => true)) return; await G.skill(p, '树神'); const c = await G.flip(p, '树神'); if (G.over) return;
      if (c.s === 3) { if (t.alive) { G.log(`${G.nm(p)}视为对${G.nm(t)}使用【突袭】`); await G.ev('skill', {p, n: '树神', ts: [t]}); await G.attack(p, [t], {plain: true}); } return; }
      const i = G.disc.indexOf(c); if (i < 0) return; G.disc.splice(i, 1); G.give(p, c); G.log(`${G.nm(p)}获得${G.cn(c)}`); await G.ev('draw', {p, n: 1}); }},
  {id: 'breeze', n: '风来', tag: '锁定技', d: '锁定技，其他角色使用的普通【突袭】对你无效。',
    immune: (G, p, src, nat) => src !== p && !nat}
], {sex: 'f'});

add('guying', '谷应', '传话人', '辅', '038', 3, '他说……我再替他说一遍！', [
  {id: 'waves', n: '逐浪', tag: '触发', d: '每轮开始时，你可以选择一种本局游戏未以此法选择过的花色。本轮内，当一名角色使用或打出该花色的牌后，你可以令其摸一张牌（每轮每名角色限一次）。',
    badge: p => p.r.suit >= 0 ? ['浪', SUITS[p.r.suit]] : null,
    async roundStart(G, p) { const l = [0, 1, 2, 3].filter(s => p.v.free || !p.v.sung?.includes(s)); if (!l.length) return; const n = s => p.hand.filter(c => c.s === s).length;
      const s = await G.choose(p, '「逐浪」：本轮选择哪种花色？', l.map(s => [s, SUITS[s]]), () => l.slice().sort((a, b) => n(b) - n(a))[0], true); if (s == null) return; p.r.suit = s; (p.v.sung = p.v.sung || []).push(s); p.r.sung = []; await G.skill(p, '逐浪', '本轮选择' + SUITS[s]); },
    async seeUsed(G, p, q, c) { if (c.s !== p.r.suit || !q.alive || p.r.sung.includes(q.i)) return; const k = await G.choose(p, `「逐浪」：${q === p ? '你' : q.n}用了${SUITS[c.s]}牌，令${q === p ? '自己' : '其'}摸一张牌？`, [[1, '摸一张牌'], ...(q === p ? [] : [[2, `本轮不再问${q.n}`]])], () => q === p || G.att(p, q) <= -.8 ? 1 : null, true); if (!k) return;
      p.r.sung.push(q.i); if (k === 2) return; await G.skill(p, '逐浪', `令${q.n}摸一张牌`, [q]); if (await G.spared(q, p, '逐浪')) return; if (q !== p) G.help(p, q, .5); await G.draw(q, 1); }},
  {id: 'song', once: 'sang', n: '天籁', tag: '限定技', d: '限定技，一名其他角色的回合开始时，你可以令其选择一项：\n①重置其已发动过的一个限定技。\n②将其蓄力值增加至上限。\n③将手牌摸至体力上限。\n然后，修改〖逐浪〗，将“本局游戏未以此法选择过的花色”改为“花色”。',
    async seeTurn(G, p, q) { if (q === p || p.v.sang) return; const n = Math.max(0, q.max - q.hand.length), used = q.sk.filter(s => s.once && q.v[s.once]), low = q.sk.filter(s => s.tank && (q.v[s.tank[0]] || 0) < s.tank[1]), gap = low.reduce((n, s) => n + s.tank[1] - (q.v[s.tank[0]] || 0), 0), w = [used.length ? 2.6 : 0, gap * .9, n], top = Math.max(...w);
      if (!await G.yes(p, `「天籁」：令${q.n}选择一项？${used.length ? '重置一个限定技；' : ''}${low.length ? '加满蓄力值；' : ''}摸 ${n} 张牌。之后「逐浪」可以重复选花色。（每局一次）`, () => G.att(p, q) <= -.8 && (top >= 3 || (top >= 1 && (p.hp <= 1 || p.v.sung?.length >= 4))))) return;
      p.v.sang = 1; p.v.free = 1; await G.skill(p, '天籁', `由${q.n}选择`, [q]); G.help(p, q, .8); const o = []; if (used.length) o.push([1, '重置一个已发动过的限定技']); if (low.length) o.push([2, '将蓄力值增加至上限']); o.push([3, `将手牌摸至体力上限（摸 ${n} 张）`]);
      const k = await G.spared(q, p, '天籁') ? 0 : await G.choose(q, `${p.n}的「天籁」：选择一项`, o, () => w.indexOf(top) + 1 || 3);
      if (k === 1) { const s = used.length > 1 ? used[await G.choose(q, '「天籁」：重置哪个限定技？', used.map((s, i) => [i, s.n]), () => 0)] : used[0]; if (s.renew) s.renew(G, q); else q.v[s.once] = 0; G.log(`${G.nm(q)}的「${s.n}」可以再次发动`); }
      if (k === 2) { for (const s of low) q.v[s.tank[0]] = s.tank[1]; G.log(`${G.nm(q)}的蓄力值加满`); await G.ev('mark', {p: q}); } if (k === 3) await G.draw(q, n);
      p.sk = p.sk.map(s => s.id === 'waves' ? {...s, d: s.d.replace('本局游戏未以此法选择过的花色', '花色')} : s); }}
], {sex: 'f'});

/* 翟升的三种标记：显示的字、凑成两枚时获得的技能、对【突袭】的效果 */
const FORM = {fire: ['火', '掌火', '多选一个目标'], water: ['水', '司雨', '造成伤害后回 1 点体力'], wind: ['风', '驾风', '可以弃掉目标一张牌']};
const twin = p => p.v.shape?.length === 2 && p.v.shape[0] === p.v.shape[1] ? p.v.shape[0] : null;
add('zhaisheng', '翟升', '沙丘滑翔人', '射', '035', 3, '再等等……就是现在！', [
  {id: 'shape', n: '藏形', tag: '触发', d: '游戏开始时，你获得1枚“火”。你的回合开始时，你选择并获得1枚“火”“水”或“风”（至多两枚，超出时移去最早获得的一枚）。根据此次获得的标记，本回合你使用的【突袭】获得对应效果：\n火：你可以额外指定一名目标。\n水：此【突袭】结算结束后，若此【突袭】造成过伤害，你回复1点体力。\n风：当此【突袭】指定目标后，你可以弃置其一张牌。\n若你拥有两枚相同的标记，你获得对应技能直到你的下回合开始（“火”对应〖掌火〗，“水”对应〖司雨〗，“风”对应〖驾风〗）。',
    start(G, p) { p.v.shape = ['fire']; },
    async turnStart(G, p) {
      const old = p.v.shape || [], last = old[old.length - 1];
      const k = await G.choose(p, `「藏形」：选一种标记，本回合的【突袭】获得它的效果（现有：${old.map(k => FORM[k][0]).join('、') || '无'}）`, Object.entries(FORM).map(([k, [m, gift, say]]) => [k, `${m}：${say}${k === last ? `，凑成两枚得〖${gift}〗` : ''}`]), () => {
        const reach = d => prey(G, p, any(G, p)).filter(t => G.dist(p, t) + (twin(p) === 'wind' ? 1 : 0) <= G.range(p) + d), f = reach(0), far = reach(1), same = k => k === last;
        const v = {fire: (f.length > 1 ? 1 : 0) + (same('fire') ? .9 : 0), water: (p.hp < p.max ? 1.1 : 0) + (same('water') ? .8 : 0), wind: ((same('wind') ? far : f).some(t => G.cards(t).length) ? .7 : .2) + (same('wind') ? f.length ? .4 : .9 : 0)};
        return Object.keys(v).sort((a, b) => v[b] - v[a])[0]; });
      p.v.shape = [...old, k].slice(-2); p.t.shape = k; await G.skill(p, '藏形', `获得“${FORM[k][0]}”${twin(p) ? `和〖${FORM[k][1]}〗` : ''}`); },
    hitTargets: (G, p) => p.t.shape === 'fire' ? 1 : 0,
    async hitDone(G, p, hurt) { if (p.t.shape === 'water' && hurt && p.hp < p.max) { await G.skill(p, '藏形', '“水”'); await G.heal(p, 1); } },
    async onAim(G, p, t) { if (p.t.shape !== 'wind' || !G.cards(t).length || !await G.yes(p, `「藏形」：弃置${t.n}的一张牌？`, () => G.att(p, t) > 0)) return; await G.skill(p, '藏形', '“风”', [t]); await G.discard(t, [await G.pickFrom(p, t, `「藏形」：弃置${t.n}的哪张牌？`)]); },
    badge: p => ['形', (p.v.shape || []).map(k => FORM[k][0]).join('')]},
  {id: 'ember', n: '掌火', tag: '衍生技', d: '你的回合结束时，你可以令一名本回合受到过你伤害的角色失去1点体力。',
    onDeal(G, p, t) { (p.t.burnt = p.t.burnt || []).push(t); },
    async turnEnd(G, p, q) { if (q !== p || twin(p) !== 'fire') return; const t = await G.chooseTarget(p, '「掌火」：令谁失去 1 点体力？', G.others(p).filter(t => p.t.burnt?.includes(t)), l => G.foes(p, l).sort((a, b) => a.hp - b.hp)[0], true); if (t) { await G.skill(p, '掌火', '', [t]); if (!await G.spared(t, p, '掌火')) await G.loseHp(t, 1, p); } }},
  {id: 'rainy', n: '司雨', tag: '衍生技', d: '当你使用【突袭】时，你可以摸一张牌。',
    async onHitUse(G, p) { if (twin(p) === 'water' && await G.yes(p, '「司雨」：摸一张牌？', () => true)) { await G.skill(p, '司雨'); await G.draw(p, 1); } return 0; }},
  {id: 'gale', n: '驾风', tag: '衍生技', d: '锁定技，你计算与其他角色的距离−1，其他角色计算与你的距离+1。',
    near: (G, p) => twin(p) === 'wind' ? 1 : 0, far: (G, p) => twin(p) === 'wind' ? 1 : 0}
]);

add('yindi', '殷滴', '偷油贼', '刺', '052', 3, '就一滴，你不会发现的。', [
  {id: 'kiss', n: '死吻', tag: '锁定技', d: '锁定技，你于回合外使用的【突袭】伤害+1。当你于回合内使用第一张【突袭】时，你将手牌补充至体力上限。',
    async onHitUse(G, p) { if (G.cur !== p) { await G.skill(p, '死吻', '伤害 +1'); return 1; } if (p.t.kiss) return 0; p.t.kiss = 1; const n = p.max - p.hand.length; if (n > 0) { await G.skill(p, '死吻', `摸 ${n} 张牌`); await G.draw(p, n); } return 0; }},
  {id: 'ambush', n: '幻舞', tag: '隐匿技', d: '隐匿技，当你于其他角色的回合登场后，你可以视为对该角色使用一张无距离限制的【突袭】。',
    async debut(G, p) { const q = G.cur; if (!q || q === p || !q.alive || !G.can(p, q) || !await G.yes(p, `「幻舞」：视为对${q.n}使用一张【突袭】？`, () => G.att(p, q) > 0)) return; await G.skill(p, '幻舞', '', [q]); await G.attack(p, [q], {far: true}); }}
], {sex: 'f'});

add('wuqiao', '乌橇', '盐橇手', '射', '018', 3, '追得上再说。', [
  {id: 'swift', n: '疾射', tag: '触发', d: '当你使用【突袭】指定一名角色为目标后，你可以摸一张牌，若其角色牌上没有“砂”，你将一张手牌置于其角色牌上，称为“砂”。你计算与其他角色的距离−X（X为场上“砂”的数量），有“砂”的角色计算与你的距离+1。',
    near: (G, p) => G.ps.filter(t => t.m.sand).length, far: (G, p, from) => from.m.sand ? 1 : 0, pref: (G, p, t) => t.m.sand ? 0 : 1,
    async onAim(G, p, t) { if (!await G.yes(p, `「疾射」：摸一张牌${t.m.sand ? '' : `，再放一张手牌在${t.n}的角色牌上作为“砂”`}？`, () => true)) return; await G.skill(p, '疾射', '', [t]); await G.draw(p, 1); if (t.m.sand || !p.alive || !t.alive || G.over) return;
      const [c] = await G.chooseCards(p, {title: `「疾射」：把哪张手牌放在${t.n}那里作为“砂”？`, list: p.hand, min: 1}); if (!c) return; await G.take(p, c, true); t.m.sand = c; G.log(`${G.nm(p)}把${G.cn(c)}放在${G.nm(t)}处作为“砂”`); await G.ev('mark', {p: t}); if (c.k === 'poison') await G.bane(p, [c]); }},
  {id: 'dune', n: '黑砂', tag: '觉醒技', d: '觉醒技，你的回合开始时，若所有其他角色的角色牌上均有“砂”，你加1点体力上限，回复1点体力，然后获得〖流砂〗。',
    async turnStart(G, p) { if (p.v.dune || !G.others(p).every(t => t.m.sand)) return; p.v.dune = 1; p.max++; await G.skill(p, '黑砂', '觉醒，加 1 点体力上限，获得〖流砂〗'); await G.heal(p, 1); }, badge: p => p.v.dune ? ['觉醒', ''] : null},
  {id: 'quicksand', n: '流砂', tag: '衍生技', d: '出牌阶段，你可以获得一名其他角色角色牌上的“砂”，然后对其造成1点伤害。',
    act: {why: (G, p) => p.v.dune ? '没有人有“砂”' : '要等「黑砂」觉醒', can: (G, p) => !!p.v.dune && any(G, p).some(t => t.m.sand), targets: {min: 1, max: 1, f: (G, p, t) => t !== p && !!t.m.sand && G.can(p, t)},
      async run(G, p, cs, ts) { const t = ts[0], c = t.m.sand; await G.skill(p, '流砂', '', ts); if (await G.spared(t, p, '流砂')) return; t.m.sand = null; G.give(p, c); G.log(`${G.nm(p)}获得${G.cn(c)}`); await G.damage(t, 1, p); },
      ai(G, p) { const t = G.foes(p, any(G, p).filter(t => t.m.sand)).sort((a, b) => a.hp + a.shield - b.hp - b.shield)[0]; return t && {score: 58, targets: [t]}; }}}
], {sex: 'f'});

add('ronghui', '荣晖', '逃学少爷', '战', '019', 4, '看清楚了吗？那我再来一遍。', [
  {id: 'dust', n: '归尘', tag: '锁定技', d: '锁定技，当你受到伤害时，你防止此伤害，将一名有手牌的角色的一张手牌置于你的角色牌上，称为“星削”（若场上所有角色均没有手牌，则改为将牌堆顶的一张牌置于你的角色牌上）。你每造成1点伤害后，你可以获得一张“星削”。当一名角色死亡时，你获得所有“星削”。你的回合结束时或当你的角色牌翻面后，你将所有“星削”置入弃牌堆，然后失去等量的体力。',
    async prevent(G, p, n, src, out = []) { const l = G.alive().filter(t => t.hand.length && !out.includes(t)), s = p.v.stars = p.v.stars || []; let c;
      if (!l.length) { if (!G.need(1)) return true; c = G.top(); s.push(c); await G.skill(p, '归尘', `防止伤害，牌堆顶的${G.cn(c)}成为“星削”`); return true; }
      const t = await G.chooseTarget(p, '「归尘」：防止这次伤害，把谁的一张手牌作为“星削”？', l, l => G.foes(p, l)[0] || l.slice().sort((a, b) => G.att(p, b) - G.att(p, a))[0]); await G.skill(p, '归尘', '防止伤害', [t]); if (await G.spared(t, p, '归尘')) return this.prevent(G, p, n, src, [...out, t]); /* 对方取消了，另选一人；没人可选就用牌堆顶，“星削”一张不少 */
      c = t === p ? (await G.chooseCards(p, {title: '「归尘」：把哪张手牌作为“星削”？', list: p.hand, min: 1}))[0] : t.hand[G.R() * t.hand.length | 0]; if (!c) return true; if (t !== p) G.harm(p, t, .3);
      await G.take(t, c, true); s.push(c); G.log(`${G.nm(t)}的${G.cn(c)}成为“星削”（共 ${s.length} 张）`); await G.ev('move', {from: t, to: p, n: 1}); if (c.k === 'poison') await G.bane(t, [c]); return true; },
    async onDeal(G, p, t, n) { const l = p.v.stars || [], x = Math.min(n, l.length); if (!x) return; const cs = await G.chooseCards(p, {title: `「归尘」：获得${x > 1 ? `至多 ${x} ` : '一'}张“星削”？`, list: l, min: 1, max: x, opt: true, ai: () => G.cheap(p, l).slice(-x)}); if (!cs.length) return; for (const c of cs) { l.splice(l.indexOf(c), 1); G.give(p, c); } await G.skill(p, '归尘', '获得' + cs.map(c => G.cn(c)).join('、')); },
    async seeDie(G, p) { const s = p.v.stars; if (!s?.length) return; p.v.stars = []; s.forEach(c => G.give(p, c)); await G.skill(p, '归尘', `获得全部 ${s.length} 张“星削”`); },
    async fall(G, p) { const s = p.v.stars; if (!s?.length) return; p.v.stars = []; G.disc.push(...s); await G.skill(p, '归尘', `${s.length} 张“星削”落尽`); await G.loseHp(p, s.length); },
    async turnEnd(G, p, q) { if (q === p) await this.fall(G, p); }, async turned(G, p) { await this.fall(G, p); }, badge: p => p.v.stars?.length ? ['星削', p.v.stars.length] : null, stash: p => ['星削', p.v.stars, true]}
]);

/* 电脑排“傀”的顺序：别人回合里用得出去的放前面，用不了的垫底；保命的牌留在手里，不超过手牌上限。一轮最多用掉“其他人数”那么多张，再多扣几张备选就够，全囤着会把牌堆抽干 */
const CAST = ['soup', 'dig', 'market', 'snatch', 'toss', 'fog', 'famine', 'hit', 'duel', 'tide', 'din', 'salve', 'blaze', 'borrow', 'lantern', 'cable', 'edge'];
function rehearse(G, p) {
  const at = c => { const k = G.kind(p, c), s = KINDS[k].slot; return s ? !p.eq[s] || CD.EQV[k] > CD.EQV[p.eq[s].k] ? -1 : 99 : k === 'soup' && p.hp >= p.max ? 99 : CAST.includes(k) ? CAST.indexOf(k) : 99; };
  const safe = G.cheap(p, p.hand.filter(c => /dodge|clear|soup/.test(c.k) && at(c) === 99)).reverse().slice(0, G.handLimit(p)); return p.hand.filter(c => !safe.includes(c)).sort((a, b) => at(a) - at(b));
}
add('jiazhen', '贾真', '替身戏子', '刺', '016', 3, '你问的是哪一个我？', [
  {id: 'understudy', n: '秘影', tag: '锁定技', d: '锁定技，你跳过出牌阶段。弃牌阶段开始时，你可以将任意张手牌以任意顺序背面向上置于角色牌上，称为“傀”。你的回合开始时，你获得所有“傀”。',
    noPlay: () => true, badge: p => p.v.dolls?.length ? ['傀', p.v.dolls.length] : null, stash: p => ['傀（左边的在最上方）', p.v.dolls],
    async preDiscard(G, p) { const cs = await G.chooseCards(p, {title: '「秘影」：把任意张手牌扣下作为“傀”？先点的在最上方，先用。', list: p.hand, min: 1, max: p.hand.length, opt: true, order: true, ai: () => rehearse(G, p).slice(0, G.others(p).length + 4)}); if (!cs.length) return; for (const c of cs) await G.take(p, c, true); p.v.dolls = [...(p.v.dolls || []), ...cs]; await G.skill(p, '秘影', `扣下 ${cs.length} 张“傀”`); },
    async turnStart(G, p) { const l = p.v.dolls; if (!l?.length) return; p.v.dolls = []; l.forEach(c => G.give(p, c)); await G.skill(p, '秘影', `收回 ${l.length} 张“傀”`); }},
  {id: 'puppet', n: '秘操', tag: '触发', d: '其他角色的出牌阶段结束时，你可以使用最上方的一张“傀”。你以此法使用牌时，以该角色为起点计算距离。其他角色的弃牌阶段结束时，你可以将其于此阶段弃置的一张仍在弃牌堆里的牌背面向上置于“傀”的最下方。',
    turnStart(G, p) { p.v.still = 0; }, badge: p => p.v.still ? ['秘操', '失效'] : null,
    async seePlayEnd(G, p, q) { const c = p.v.dolls?.[0]; if (q === p || !c || p.v.still) return; p.via = q;
      try { const k = G.kind(p, c); if (k === 'poison' || !G.usable(p, c)) return; const sp = G.spec(p, c, k), say = `「秘操」：${q.n}的出牌阶段结束，使用最上方的“傀”${G.cn(c)}`, plan = () => G.aiPlay(p, [c]); let ts;
        if (sp.auto) { if (!await G.yes(p, say + '？', () => k === 'edge' || !!plan().card, KINDS[k].d)) return; ts = sp.list; }
        else { ts = await G.chooseTargets(p, {title: `${say}，选择目标。距离从${q.n}那里算。`, list: sp.list, min: Math.max(1, sp.min), max: sp.max, opt: true, ai: () => k === 'cable' ? G.foes(p, sp.list).filter(t => !t.link).slice(0, 2) : plan().targets || []}); if (!ts.length) return; }
        p.v.dolls.shift(); await G.skill(p, '秘操', '使用最上方的“傀”'); await G.use(p, c, ts, {free: true}); } finally { p.via = null; } },
    async seeDrop(G, p, q, cs) { if (q === p || p.v.still) return; const l = cs.filter(c => G.disc.includes(c)); if (!l.length) return;
      const [c] = await G.chooseCards(p, {title: `「秘操」：把${q.n}弃掉的一张牌放到“傀”的最下方？`, list: l, min: 1, max: 1, opt: true, ai: () => { const x = l.filter(c => c.k !== 'poison'); return x.length ? [G.cheap(p, x).pop()] : []; }}); if (!c) return;
      G.disc.splice(G.disc.indexOf(c), 1); (p.v.dolls ||= []).push(c); await G.skill(p, '秘操', `把${G.cn(c)}放到“傀”的最下方`); }},
  {id: 'scatter', n: '秘散', tag: '触发', d: '当其他角色使用牌或发动技能指定你为目标时，若你有“傀”，你可以令〖秘操〗失效直到你的下回合开始，获得所有“傀”，然后取消你作为此牌或技能的目标。',
    async evade(G, p, src, what) { const l = p.v.dolls, card = KINDS[what]; if (!l?.length || !await G.yes(p, `「秘散」：${src.n}的${card ? `【${card.n}】` : `「${what}」`}以你为目标。收回 ${l.length} 张“傀”并取消？「秘操」会失效到你的下回合。`, () => {
        if (G.att(p, src) <= -.8 && !/^(hit|duel|din|tide|blaze|霸王|落子|天元)$/.test(what) || /^(lantern|dig|market|salve|fog|cable|borrow|storm)$/.test(what)) return false; const few = l.length <= 1, dodge = p.hand.some(c => c.k === 'dodge');
        if (/^(hit|tide)$/.test(what)) return !dodge && (p.hp <= 2 || few); if (/^(duel|din|blaze)$/.test(what)) return p.hp <= 1 || few; return p.hp <= (what === '霸王' ? 2 : 1) || few && what !== 'snatch' && what !== 'toss'; })) return;
      p.v.still = 1; p.v.dolls = []; l.forEach(c => G.give(p, c)); await G.skill(p, '秘散', `收回 ${l.length} 张“傀”，不再是目标`); return true; }}
]);

add('cuidou', '崔豆', '炒豆摊主', '射', '036', 3, '刚出锅的，接着！', [
  {id: 'popper', n: '火炮', tag: '主动', d: '你可以将一张【闪身】当无距离限制的【突袭】使用或打出。当你以此法使用的【突袭】造成伤害后，你亮出牌堆顶的三张牌，获得其中所有非【突袭】的基本牌，将其余的牌置入弃牌堆。',
    asHit: (G, p, c) => c.k === 'dodge' ? '火炮' : null,
    act: {why: (G, p) => (p.t.hits || 0) >= G.hitLimit(p) ? G.whyHit(p) : '没有【闪身】', can: (G, p) => (p.t.hits || 0) < G.hitLimit(p) && p.hand.some(c => c.k === 'dodge'), cards: {min: 1, max: 1, f: (G, p, c) => c.k === 'dodge'}, targets: {min: 1, max: (G, p) => 1 + G.sum(p, 'hitTargets'), f: (G, p, t) => t !== p && G.can(p, t)},
      async run(G, p, cs, ts) { await G.skill(p, '火炮', '', ts); await G.use(p, cs[0], ts, {as: 'hit', far: true}); },
      ai(G, p) { const l = p.hand.filter(c => c.k === 'dodge'), t = prey(G, p, any(G, p))[0]; return t && l.length && (l.length > 1 || p.hp > 1) && {score: 55, cards: [l.find(c => !(t.eq.a?.k === 'wood' && !red(c))) || l[0]], targets: [t]}; }},
    async onHit(G, p, t, o) { if (o?.cards?.length !== 1 || o.cards[0].k !== 'dodge' || !G.need(3)) return; const l = [G.top(), G.top(), G.top()], got = l.filter(c => KINDS[c.k].type === 'b' && c.k !== 'hit'); await G.skill(p, '火炮', '亮出' + l.map(c => G.cn(c)).join('、')); for (const c of l) await G.ev('show', {p, c});
      G.disc.push(...l.filter(c => !got.includes(c))); for (const c of got) G.give(p, c); if (got.length) { G.log(`${G.nm(p)}获得${got.map(c => G.cn(c)).join('、')}`); await G.ev('draw', {p, n: got.length}); } }},
  {id: 'blast', n: '火力', tag: '触发', d: '每回合限一次，当你使用【突袭】指定唯一目标后，你可以选择一项：\n①弃置一张锦囊牌，令此【突袭】伤害+1。\n②弃置一张基本牌，弃置其两张牌。\n背水：失去1点体力。',
    async onAim(G, p, t, ts, plus) { if (p.t.blast || ts.length !== 1) return; const trick = () => p.hand.filter(c => /[td]/.test(KINDS[c.k].type)), base = () => p.hand.filter(c => KINDS[c.k].type === 'b'), a = trick().length, b = base().length && G.cards(t).length, o = [];
      if (a) o.push([1, '弃一张锦囊牌，伤害 +1']); if (b) o.push([2, `弃一张基本牌，弃掉${t.n}两张牌`]); if (a && b) o.push([3, '背水：失去 1 点体力，两项都执行']); if (!o.length) return; const low = l => { const c = G.cheap(p, l)[0]; return c ? G.val(p, c) : 99; };
      const k = await G.choose(p, `「火力」：对${t.n}的【突袭】选择一项？`, o, () => { if (G.att(p, t) < .8) return null; const x = a && low(trick()) < 6, y = b && low(base()) < 5.2; return x && y && p.hp > 2 && t.hp <= 2 ? 3 : x && (t.hp <= 2 || !y) && t.eq.a?.k !== 'robe' ? 1 : y ? 2 : null; }, true); if (!k) return;
      p.t.blast = 1; await G.skill(p, '火力', ['', '伤害 +1', `弃掉${t.n}两张牌`, '背水'][k], [t]); if (k === 3) await G.loseHp(p, 1);
      if (!p.alive) return; const A = k !== 2 ? trick() : [], B = k !== 1 ? base() : [], l = [...A, ...B], x = !!A.length + !!B.length; if (!x) return; /* 背水要弃的两张一次选完 */
      await G.discard(p, await G.chooseCards(p, {title: `「火力」：弃置${x === 2 ? '一张锦囊牌和一张基本牌' : A.length ? '哪张锦囊牌？' : '哪张基本牌？'}`, list: l, kin: l.map(c => A.includes(c) ? 1 : 2), min: x, max: x, ai: () => [A, B].filter(l => l.length).map(l => G.cheap(p, l)[0])}));
      if (A.length) plus.dmg++; if (B.length) await G.takeSome(p, t, 2, n => `「火力」：弃掉${t.n}的${n}张牌`, c => G.discard(t, [c])); }}
]);

mark('hawk', {bad: true, tag: () => '鹰', say: () => '有一张扣着的“鹰”'});
/* ---------- 扶桑一族 ---------- */
/* 同族：角色牌上写着同一个 clan。官方规则里“同族角色”包括自己，写“其他同族角色”时才不包括。没登场的蒙面人不算 */
const kin = (G, p) => G.order(p).filter(q => q.h.clan && q.h.clan === p.h.clan);
const reach = (G, q) => G.others(q).filter(t => G.can(q, t) && (q.t.far || G.inR(q, t)));
/* 电脑看这张突袭会不会被防具挡掉 */
const lands = (p, t, c) => p.eq.w?.k === 'blade' || p.v.sure || !(t.eq.a?.k === 'cape' && !c.nat && p.eq.w?.k !== 'fan' || t.eq.a?.k === 'wood' && !red(c));
const FUSANG = {id: 'fusang', n: '扶桑', tag: '宗族技', d: '宗族技，出牌阶段结束时，若你于本回合内：\n①造成过伤害，你可以摸一张牌，然后将一张手牌扣置于你的角色牌上，称为“援”；\n②未造成过伤害，你可以将一张手牌交给一名其他同族角色，视为其使用一张【突袭】，此【突袭】的目标由你指定。\n当你成为【突袭】的目标后，你可以观看所有同族角色的“援”，然后可以获得其中一张牌。',
    badge: p => p.v.aid?.length ? ['援', p.v.aid.length] : null, stash: p => ['援', p.v.aid],
    async playEnd(G, p) {
      if (p.t.did) {
        if (!await G.yes(p, '「扶桑」：摸一张牌，再把一张手牌扣在自己的角色牌上作为“援”？', () => true)) return; await G.skill(p, '扶桑', '摸一张牌，扣下一张“援”'); await G.draw(p, 1); if (!p.alive || G.over) return;
        const [c] = await G.chooseCards(p, {title: '「扶桑」：把哪张手牌扣下作为“援”？同族角色成为【突袭】的目标后可以拿走', list: p.hand, min: 1, ai: () => [p.hand.find(c => c.k === 'dodge') || G.cheap(p, p.hand)[0]]}); if (!c) return;
        await G.take(p, c, true); (p.v.aid ||= []).push(c); G.log(`${G.nm(p)}扣下一张“援”（共 ${p.v.aid.length} 张）`); await G.ev('mark', {p}); return;
      }
      const l = kin(G, p).filter(q => q !== p && reach(G, q).length); if (!p.hand.length || !l.length) return;
      /* 电脑：交给不是敌人的同族，而且其打得到自己的敌人；牌不能太贵 */
      const prize = q => G.foes(p, reach(G, q).filter(t => t !== p && G.soft(q, t)))[0], low = G.cheap(p, p.hand)[0];
      const q = await G.chooseTarget(p, '「扶桑」：把一张手牌交给哪名同族角色，视为其使用一张【突袭】？目标由你指定。', l, l => l.filter(q => G.att(p, q) < .8 && prize(q) && G.val(p, low) < (G.att(p, q) <= -.8 ? 6 : 4.3)).sort((a, b) => G.att(p, a) - G.att(p, b))[0], true); if (!q) return;
      const [c] = await G.chooseCards(p, {title: `「扶桑」：把哪张手牌交给${q.n}？`, list: p.hand, min: 1, ai: () => [low]}); await G.skill(p, '扶桑', `交给${q.n}一张手牌`, [q]); if (await G.spared(q, p, '扶桑')) return; await G.steal(q, p, c); await G.ev('move', {from: p, to: q, n: 1});
      const a = reach(G, q), t = a.length && await G.chooseTarget(p, `「扶桑」：视为${q.n}对谁使用【突袭】？`, a, l => prize(q) || l.slice().sort((a, b) => G.att(p, b) - G.att(p, a))[0]); if (!t) return; G.log(`${G.nm(q)}视为对${G.nm(t)}使用【突袭】`); await G.attack(q, [t], {by: p});
    },
    async aimed(G, p, src) {
      const l = kin(G, p).flatMap(q => (q.v.aid || []).map(c => [c, q])); if (!l.length) return; const cs = l.map(x => x[0]);
      const [c] = await G.chooseCards(p, {title: `「扶桑」：你成为${src.n}的【突袭】的目标。这些是同族角色的“援”，获得其中一张？`, list: cs, by: l.map(x => x[1] === p ? '你' : x[1].n), min: 1, max: 1, opt: true, ai: () => { const ok = cs.filter(c => c.k !== 'poison'), d = !p.hand.some(c => c.k === 'dodge') && ok.find(c => c.k === 'dodge'); return d ? [d] : G.cheap(p, ok).slice(-1); }}); if (!c) return;
      const q = l.find(x => x[0] === c)[1]; q.v.aid.splice(q.v.aid.indexOf(c), 1); G.give(p, c); await G.skill(p, '扶桑', `获得${q === p ? '自己' : q.n}的一张“援”`, q === p ? [] : [q]);
    }};

add('yuexian', '越舷', '跳帮手', '战', '053', 4, '就你了，别看别人。', [
  {id: 'riposte', n: '空明', tag: '触发', d: '每回合限一次，当其他角色使用的【突袭】结算结束后，若你不是此【突袭】的目标且该角色在你的攻击范围内，你可以对其使用一张【突袭】。',
    async hitEnd(G, p, q, ts) { if (p.t.riposte || q === p || ts.includes(p) || !q.alive || !G.inR(p, q) || !G.can(p, q)) return;
      const c = await G.respond(p, `「空明」：${q.n}的【突袭】结算完了，对其使用一张【突袭】？`, c => G.isHit(p, c), l => { const ok = l.filter(c => G.soft(p, q, c.nat) && lands(p, q, c)); return G.att(p, q) >= .8 && ok.length ? G.cheap(p, ok)[0] : null; });
      if (!c || !q.alive) return; p.t.riposte = 1; await G.skill(p, '空明', '', [q]); await G.use(p, c, [q], {as: 'hit', free: true}); }},
  {id: 'duelist', n: '一决', tag: '觉醒技', d: '觉醒技，准备阶段，若你于本局游戏内累计造成过至少6点伤害，你摸三张牌，弃置装备区里的所有牌，然后回复X点体力并获得〖二天〗（X为你以此法弃置的牌数）。',
    badge: p => p.v.twain ? ['觉醒', ''] : ['一决', `${Math.min(6, p.v.did || 0)}/6`],
    async prep(G, p) { if (p.v.twain || (p.v.did || 0) < 6) return; p.v.twain = 1; await G.skill(p, '一决', '觉醒，获得〖二天〗'); await G.draw(p, 3); if (!p.alive || G.over) return; const l = G.eqs(p); await G.discard(p, l); await G.heal(p, l.length); }},
  {id: 'twosky', n: '二天', tag: '衍生技', d: '锁定技，当你使用的【突袭】结算结束后，若此牌：\n①造成过伤害，你亮出牌堆顶的X+2张牌（X为你已损失的体力值），获得其中的非装备牌，将其余的牌置入弃牌堆。每以此法置入弃牌堆一张装备牌，你回复1点体力；\n②未造成伤害，你使用的下一张【突袭】无视目标角色的防具且不可被响应。',
    badge: p => p.v.sure ? ['二天', '必中'] : null,
    async onHitUse(G, p, ts, all) { if (p.v.sure) { p.v.sure = 0; all.pierce = all.mute = true; await G.note(p, '二天', '无视防具，不可被响应', ts); } return 0; },
    async hitEnd(G, p, q, ts, hurt) { if (q !== p || !p.v.twain) return; if (!hurt) { p.v.sure = 1; await G.note(p, '二天', '下一张【突袭】无视防具，不可被响应'); return; }
      const n = p.max - p.hp + 2; if (!G.need(n)) return; const l = Array.from({length: n}, () => G.top()), got = l.filter(c => KINDS[c.k].type !== 'e'), eq = n - got.length; await G.skill(p, '二天', '亮出' + l.map(c => G.cn(c)).join('、')); await G.ev('pool', {p, cs: l.slice(), n: '二天'});
      G.disc.push(...l.filter(c => !got.includes(c))); for (const c of got) G.give(p, c); if (got.length) { G.log(`${G.nm(p)}获得${got.map(c => G.cn(c)).join('、')}`); await G.ev('draw', {p, n: got.length}); } await G.heal(p, eq); }},
  FUSANG
], {clan: '扶桑'});

add('miniang', '蜜娘', '摘崖蜜的', '刺', '054', 3, '从上头来的，才甜。', [
  {id: 'hawk', n: '飞鹰', tag: '主动', d: '出牌阶段限一次，你可以将一张手牌扣置于一名没有“鹰”的其他角色的角色牌上，称为“鹰”。你计算与有“鹰”的角色的距离视为1。',
    flat: (G, p, t) => !!t.m.hawk,
    act: {why: (G, p) => p.t.hawk ? USED : !p.hand.length ? NOCARD : NOBODY, can: (G, p) => !p.t.hawk && p.hand.length > 0, cards: {min: 1, max: 1, f: () => true}, targets: {min: 1, max: 1, f: (G, p, t) => t !== p && !t.m.hawk && G.can(p, t)},
      async run(G, p, cs, ts) { const t = ts[0]; p.t.hawk = 1; await G.skill(p, '飞鹰', `扣一张手牌在${t.n}处`, ts); if (await G.spared(t, p, '飞鹰')) return; await G.take(p, cs[0], true); t.m.hawk = cs[0]; G.harm(p, t, .4); await G.ev('mark', {p: t}); },
      /* 留着突袭接着打；没有突袭时，手牌超过上限才放 */
      ai(G, p) { const t = prey(G, p, any(G, p).filter(t => !t.m.hawk))[0], hits = p.hand.filter(c => G.isHit(p, c)), go = hits.length && (p.t.hits || 0) < G.hitLimit(p), c = G.cheap(p, p.hand.filter(c => hits.length > 1 || !hits.includes(c))).filter(c => G.val(p, c) < 7)[0]; return t && c && (go || p.hand.length > G.handLimit(p)) && {score: go ? 57 : 9, cards: [c], targets: [t]}; }}},
  {id: 'honeyblade', n: '流刀', tag: '触发', d: '当你使用【突袭】指定有“鹰”的角色为目标时，你令其选择一项：\n①交给你一张非基本牌，然后获得“鹰”，此【突袭】对其造成的伤害+1；\n②交给你一张基本牌，然后获得“鹰”，此【突袭】不可被其响应或取消；\n③你将角色牌翻面并将“鹰”移出游戏，此【突袭】对其造成的伤害+1且不可被其响应或取消。',
    async aiming(G, p, t, ts, plus) { const h = t.m.hawk; if (!h) return; const type = c => KINDS[G.has(t, 'butterfly') ? G.kind(t, c) : c.k].type, all = G.cards(t), a = all.filter(c => type(c) !== 'b'), b = all.filter(c => type(c) === 'b'), o = [];
      if (a.length) o.push([1, `交给${p.n}一张非基本牌，获得“鹰”，伤害 +1`]); if (b.length) o.push([2, `交给${p.n}一张基本牌，获得“鹰”，不能响应也不能取消`]); o.push([3, `${p.n}翻面，“鹰”移出游戏，伤害 +1，不能响应也不能取消`]); await G.skill(p, '流刀', `由${t.n}选择`, [t]);
      const k = await G.choose(t, `${p.n}的「流刀」：选择一项`, o, () => { /* 按要掉的血、交出的牌和对方翻面的好处算 */
        const low = l => l.length ? G.val(t, G.cheap(t, l)[0]) * .35 : 0, cost = (n, sure) => { const x = !sure && t.hand.some(c => c.k === 'dodge') ? .15 : 1; return n * x * 2.2 + (n >= t.hp + t.shield ? 9 * x : 0); }, foe = G.att(t, p) > -.8 ? 1 : -1;
        const v = {1: cost(2) + low(a) - 1.4, 2: cost(1, true) + low(b) - 1.4, 3: cost(2, true) - (p.stun ? -4 : 4) * foe}; return o.map(x => x[0]).sort((x, y) => v[x] - v[y])[0]; });
      if (k === 3) { G.log(`${G.nm(t)}选择令${G.nm(p)}翻面，“鹰”移出游戏`); t.m.hawk = null; G.out.push(h); await G.ev('mark', {p: t}); await G.turnOver(p); }
      else { const l = k === 1 ? a : b, [c] = await G.chooseCards(t, {title: `「流刀」：把哪张${k === 1 ? '非基本牌' : '基本牌'}交给${p.n}？`, list: l, min: 1, ai: () => [G.cheap(t, l)[0]]}); G.log(`${G.nm(t)}交给${G.nm(p)}一张${k === 1 ? '非' : ''}基本牌，获得“鹰”`); await G.steal(p, t, c); await G.ev('move', {from: t, to: p, n: 1}); t.m.hawk = null; G.give(t, h); await G.ev('mark', {p: t}); }
      if (k !== 2) plus.dmg++; if (k !== 1) plus.mute = plus.lock = true; }},
  FUSANG
], {sex: 'f', clan: '扶桑'});

add('dengyidao', '邓一刀', '剖鱼人', '战', '055', 4, '一刀就够。', [
  {id: 'swallow', n: '燕返', tag: '主动', d: '出牌阶段限一次，你可以失去1点体力并摸两张牌，然后选择一项：\n①本阶段你计算与其他角色的距离−1，且你可以多使用一张【突袭】；\n②直到你的下回合开始，其他角色计算与你的距离+1；\n背水：失去1点体力。',
    near: (G, p) => p.t.swift ? 1 : 0, far: (G, p) => p.v.mist ? 1 : 0, turnStart(G, p) { p.v.mist = 0; }, playEnd(G, p) { p.t.swift = 0; }, badge: p => p.v.mist ? ['燕返', '+1'] : null,
    act: {why: () => USED, can: (G, p) => !p.t.swallow,
      async run(G, p) { p.t.swallow = 1; await G.skill(p, '燕返', '失去 1 点体力，摸两张牌'); await G.loseHp(p, 1); if (!p.alive || G.over) return; await G.draw(p, 2); if (!p.alive || G.over) return;
        const k = await G.choose(p, '「燕返」：选择一项', [[1, '本阶段你到别人的距离 -1，可以多使用一张【突袭】'], [2, '到你的下回合开始，别人到你的距离 +1'], [3, '背水：再失去 1 点体力，两项都执行']], () => {
          const hits = p.hand.filter(c => G.isHit(p, c)).length, f = prey(G, p, any(G, p)), now = f.some(t => G.inR(p, t)), soon = f.some(t => G.dist(p, t) - 1 <= G.range(p)); if (p.hp >= 3 || p.hp === 2 && (p.v.snow || 0) >= 2) return 3; return hits > 1 && soon || hits && soon && !now ? 1 : 2; });
        if (k === 3) { if (G.has(p, 'snow')) p.v.snow = Math.min(4, (p.v.snow || 0) + 2); await G.note(p, '燕返', '背水：再失去 1 点体力，两项都执行'); await G.loseHp(p, 1); if (!p.alive || G.over) return; }
        if (k !== 2) { p.t.swift = 1; p.t.moreHit = (p.t.moreHit || 0) + 1; } if (k !== 1) p.v.mist = 1; await G.ev('mark', {p}); },
      ai: (G, p) => (p.hp > 2 || p.hp === 2 && p.hand.some(c => c.k === 'soup')) && {score: 89}}},
  {id: 'snow', tank: ['snow', 4], n: '细雪', tag: '蓄力技', d: '蓄力技（0/4），当你发动〖燕返〗的背水选项时，你获得2点蓄力值；当你使用的【突袭】造成伤害后，你获得1点蓄力值。\n结束阶段，你可以消耗4点蓄力值，进行四次判定。每次判定结果为红色，你回复1点体力；为黑色，你摸一张牌。',
    badge: p => ['蓄力', p.v.snow || 0], onHit(G, p) { cap(p, 'snow', 4); },
    async end(G, p) { if ((p.v.snow || 0) < 4 || !await G.yes(p, '「细雪」：消耗 4 点蓄力值，进行四次判定？红色回复 1 点体力，黑色摸一张牌。', () => true)) return; p.v.snow = 0; await G.skill(p, '细雪', '消耗 4 点蓄力值，判定四次');
      for (let i = 0; i < 4 && p.alive && !G.over; i++) { const c = await G.flip(p, '细雪'); if (G.over) return; if (red(c)) await G.heal(p, 1); else await G.draw(p, 1); } }},
  FUSANG
], {clan: '扶桑'});

/* 「忍蜂」算距离时临时加上的：[蓝甩, 从谁那里算, 加几] */
let sway = null;
add('lanshuai', '蓝甩', '甩鱼娘', '法', '056', 3, '接不住？那就挨着！', [
  {id: 'wasps', n: '忍蜂', tag: '触发', d: '当你使用锦囊牌后，你可以摸一张牌，然后将一张牌置于你的角色牌上，称为“蜂”。\n你可以于以下时机移去X张“蜂”：\n①摸牌阶段开始时，本回合你计算与其他角色的距离−X。若所有其他角色均在你的攻击范围内，你摸X张牌；\n②当你成为其他角色使用的【突袭】或有距离限制的锦囊牌的目标时，若其计算与你的距离+X后不能指定你为此牌的目标，则取消之并摸X张牌。',
    badge: p => p.v.bees?.length ? ['蜂', p.v.bees.length] : null, stash: p => ['蜂', p.v.bees, true], near: (G, p) => p.t.bees || 0, far: (G, p, from) => sway && sway[0] === p && sway[1] === from ? sway[2] : 0,
    async used(G, p, c, k) { if (!/[td]/.test(KINDS[k].type) || !await G.yes(p, '「忍蜂」：摸一张牌，再把一张牌放在角色牌上作为“蜂”？', () => true)) return; await G.skill(p, '忍蜂', '摸一张牌，放一张“蜂”'); await G.draw(p, 1); if (!p.alive || G.over) return;
      const [x] = await G.chooseCards(p, {title: '「忍蜂」：把哪张牌放在角色牌上作为“蜂”？手牌、装备都可以', list: G.cards(p), min: 1, ai: () => { const l = G.cheap(p, p.hand); return [l.find(c => c.k !== 'poison') || l[0] || G.eqs(p)[0]]; }}); if (!x) return; await G.take(p, x); if (!p.alive) { G.disc.push(x); return; } (p.v.bees ||= []).push(x); G.log(`${G.nm(p)}把${G.cn(x)}作为“蜂”（共 ${p.v.bees.length} 张）`); await G.ev('mark', {p}); },
    async shed(G, p, cs) { for (const c of cs) { p.v.bees.splice(p.v.bees.indexOf(c), 1); G.disc.push(c); } },
    async drawStart(G, p) { const n = p.v.bees?.length; if (!n) return; const all = x => { p.t.bees = x; const r = G.others(p).every(t => G.inR(p, t)); p.t.bees = 0; return r; }, full = Array.from({length: n}, (_, i) => i + 1).find(all);
      const cs = await G.chooseCards(p, {title: `「忍蜂」：移去几张“蜂”？移去几张，本回合你到别人的距离就减几。${full ? `移去至少 ${full} 张，所有人都在你的攻击范围内，再摸同样多的牌。` : '现在全移去，也不能让所有人都在攻击范围内，不会摸牌。'}`, list: p.v.bees, min: 1, max: n, opt: true, ai: () => { const l = G.cheap(p, p.v.bees); return full ? l.slice(0, full) : p.hand.some(c => G.kind(p, c) === 'hit') && !prey(G, p, near(G, p)).length && prey(G, p, any(G, p)).some(t => G.dist(p, t) - 1 <= G.range(p)) ? l.slice(0, 1) : []; }}); if (!cs.length) return;
      await this.shed(G, p, cs); p.t.bees = cs.length; const hit = G.others(p).every(t => G.inR(p, t)); await G.skill(p, '忍蜂', `移去 ${cs.length} 张“蜂”，距离 -${cs.length}${hit ? `，摸 ${cs.length} 张牌` : ''}`); if (hit) await G.draw(p, cs.length); },
    /* 成为目标时：距离加上 X 以后，对方就不能选自己了，才能取消。这张牌本来就没有距离限制，或距离“视为 1”时，加多少都没用 */
    async evade(G, p, src, what, far) { const n = p.v.bees?.length, from = src.via || src; if (!n || far || !/^(hit|snatch|famine)$/.test(what)) return;
      const out = x => { sway = [p, from, x]; const r = what === 'hit' ? !G.inR(src, p) : G.dist(src, p) > 1; sway = null; return r; }, need = Array.from({length: n}, (_, i) => i + 1).find(out); if (!need) return;
      const cs = await G.chooseCards(p, {title: `「忍蜂」：${src.n}的【${KINDS[what].n}】以你为目标。移去至少 ${need} 张“蜂”，取消并摸同样多的牌？`, list: p.v.bees, min: need, max: n, opt: true, ai: () => what === 'snatch' && G.att(p, src) <= -.8 && p.judge.length ? [] : G.cheap(p, p.v.bees).slice(0, need)}); if (!cs.length) return;
      await this.shed(G, p, cs); await G.skill(p, '忍蜂', `移去 ${cs.length} 张“蜂”，不再是目标`); await G.draw(p, cs.length); return true; }},
  {id: 'butterfly', n: '花蝶', tag: '锁定技', d: '锁定技，你的属性【突袭】均视为【照影】。',
    as: (G, p, c) => c.k === 'hit' && c.nat ? 'blaze' : null},
  FUSANG
], {sex: 'f', clan: '扶桑'});

for (const id of ['axu', 'ali', 'xiaying', 'shenxian', 'luoqi', 'baidu', 'fangyuan', 'songxiao', 'ruanxiang', 'guting']) H[id].sex = 'f';
for (const id in H) H[id].sex = H[id].sex || 'm';
/* 限定技用没用过、使命技到哪一步：ready 未用，live 用了且还在生效，spent 用完；doing 进行中，won 成功，lost 失败。别的技能返回空 */
CD.skillState = (G, p, k) => k.once ? k.live && k.live(G, p) ? 'live' : p.v[k.once] ? 'spent' : 'ready' : k.quest ? p.v[k.quest] || 'doing' : null;
CD.HEROES = H; CD.HERO_IDS = Object.keys(H).sort((a, b) => H[a].no - H[b].no);
CD.FIT = {axu:{keeper:-8,guard:-3,snuff:-2,loner:-2},lugeng:{keeper:-2,guard:-1,snuff:-1,loner:0},bixiang:{keeper:0,guard:1,snuff:0,loner:2},ancheng:{keeper:16,guard:17,snuff:12,loner:5},tiange:{keeper:-11,guard:-6,snuff:-5,loner:-3},shenxian:{keeper:-4,guard:1,snuff:0,loner:-2},ali:{keeper:0,guard:-5,snuff:-5,loner:-1},jiazhen:{keeper:8,guard:4,snuff:8,loner:-3},fangyuan:{keeper:-7,guard:-3,snuff:-3,loner:-3},wuqiao:{keeper:-10,guard:-6,snuff:-7,loner:-1},ronghui:{keeper:41,guard:4,snuff:12,loner:4},jiugao:{keeper:-5,guard:2,snuff:3,loner:0},yanguan:{keeper:19,guard:13,snuff:13,loner:6},luoqi:{keeper:-5,guard:-2,snuff:0,loner:-3},songxiao:{keeper:1,guard:1,snuff:2,loner:4},ruanxiang:{keeper:-15,guard:-9,snuff:-11,loner:-2},lupiao:{keeper:6,guard:1,snuff:0,loner:1},xiaying:{keeper:-3,guard:-1,snuff:0,loner:-1},daiduo:{keeper:4,guard:-1,snuff:-1,loner:-1},zhaisheng:{keeper:-9,guard:-2,snuff:-4,loner:-2},cuidou:{keeper:-14,guard:-1,snuff:1,loner:-3},jitong:{keeper:17,guard:0,snuff:1,loner:1},guying:{keeper:-2,guard:9,snuff:6,loner:0},wenbo:{keeper:-5,guard:-1,snuff:-3,loner:-1},guting:{keeper:0,guard:8,snuff:1,loner:-1},keyuan:{keeper:-8,guard:-3,snuff:-3,loner:0},feizhan:{keeper:-14,guard:-5,snuff:-8,loner:-3},baidu:{keeper:-15,guard:-3,snuff:-7,loner:-2},wutie:{keeper:1,guard:-5,snuff:-6,loner:-1},shigong:{keeper:7,guard:1,snuff:-2,loner:4},leidatong:{keeper:0,guard:-4,snuff:1,loner:-1},niudun:{keeper:0,guard:-4,snuff:-1,loner:-3},yindi:{keeper:-11,guard:-7,snuff:-7,loner:-3},yuexian:{keeper:4,guard:-1,snuff:0,loner:3},miniang:{keeper:-9,guard:-3,snuff:-2,loner:-2},dengyidao:{keeper:8,guard:6,snuff:8,loner:3},lanshuai:{keeper:22,guard:8,snuff:9,loner:13}};
CD.FAC = {法: '#3a72d8', 刺: '#8a4fd6', 战: '#c8432a', 射: '#c98a14', 辅: '#23936a', 坦: '#64727c'};
if (typeof module !== 'undefined') module.exports = CD;
})(typeof window !== 'undefined' ? window : globalThis);
