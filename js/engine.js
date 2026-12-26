/* 《潮灯夜》规则引擎：不依赖界面，可在 Node 里直接跑。 */
(function (root) {
'use strict';
const CD = root.CD = root.CD || {};

CD.SUITS = ['♥', '♦', '♠', '♣'];            // 前两种红色，后两种黑色
CD.rank = h => ({1: 'A', 11: 'J', 12: 'Q', 13: 'K'})[h] || String(h);
const red = c => c.s < 2;
CD.red = red;
/* 判定区里的一张牌当作哪种延时锦囊：{c: 牌, k: 代号}，没写 k 就是牌本身 */
const jk = j => j.k || j.c.k, col = c => red(c) ? '红' : '黑';
CD.jk = jk;

CD.KINDS = {
  hit:    {n: '突袭', type: 'b', d: '出牌阶段限一次，对攻击范围内的一名角色使用。其需打出【闪身】，否则受到 1 点伤害。'},
  dodge:  {n: '闪身', type: 'b', d: '抵消一张对你使用的【突袭】，或用来应对【涨潮】。'},
  soup:   {n: '暖汤', type: 'b', d: '自己受伤时使用，回复 1 点体力；任意角色濒死时，也可以对其使用。'},
  edge:   {n: '姜酒', type: 'b', d: '每回合限一次，本回合使用的下一张【突袭】伤害 +1；自己濒死时使用，回复 1 点体力。'},
  poison: {n: '毒菇', type: 'b', d: '正面朝上离开你的手牌时，你失去 1 点体力。从牌堆摸到它时，可以亮出并交给其他角色，这样不失去体力。带“赠”字的，出牌阶段可以亮出并交给其他角色，此时你照样失去 1 点体力。'},
  salve:  {n: '敷药', type: 't', d: '令一名受伤的角色回复 1 点体力，然后其可以弃掉一张【毒菇】，这样弃掉不失去体力。'},
  dig:    {n: '翻箱', type: 't', d: '摸两张牌。'},
  snatch: {n: '暗渡', type: 't', d: '获得距离 1 以内一名角色手牌、装备区或判定区里的一张牌。'},
  toss:   {n: '掀摊', type: 't', d: '弃掉一名其他角色手牌、装备区或判定区里的一张牌。'},
  duel:   {n: '对峙', type: 't', d: '指定一名其他角色，由其开始，双方轮流打出【突袭】，先打不出的一方受到对方造成的 1 点伤害。'},
  blaze:  {n: '照影', type: 't', d: '令一名有手牌的角色亮出一张手牌，你可以弃一张同花色的手牌，对其造成 1 点火焰伤害。'},
  borrow: {n: '借桨', type: 't', d: '令一名有武器的角色对其攻击范围内、由你指定的一人使用【突袭】，否则其把武器交给你。'},
  market: {n: '开市', type: 't', d: '亮出与存活人数相同的牌，从你开始每人依次拿走一张。'},
  lantern:{n: '放灯', type: 't', d: '所有受伤的角色各回复 1 点体力。'},
  din:    {n: '鼓噪', type: 't', d: '其他角色依次打出【突袭】，否则受到 1 点伤害。'},
  tide:   {n: '涨潮', type: 't', d: '其他角色依次打出【闪身】，否则受到 1 点伤害。'},
  cable:  {n: '连缆', type: 't', d: '横置或重置一至两名角色；也可以不选目标，弃掉它再摸一张牌。横置的角色受到属性伤害后，会传给其他横置的角色。'},
  clear:  {n: '拨雾', type: 't', d: '抵消一张锦囊牌对一名角色的效果，也可以抵消另一张【拨雾】。'},
  fog:    {n: '困雾', type: 'd', d: '放入一名其他角色的判定区。其判定阶段判定，结果不是♥，就跳过出牌阶段。'},
  famine: {n: '断炊', type: 'd', d: '放入距离 1 以内一名其他角色的判定区。其判定阶段判定，结果不是♣，就跳过摸牌阶段。'},
  storm:  {n: '滚雷', type: 'd', d: '放入自己的判定区。判定阶段判定，结果是♠2 到 ♠9，受到 3 点雷电伤害；否则移到下一名角色的判定区。'},
  box:    {n: '连珠匣', type: 'e', slot: 'w', r: 1, d: '攻击范围 1。你使用【突袭】没有次数限制。'},
  twin:   {n: '双股刃', type: 'e', slot: 'w', r: 2, d: '攻击范围 2。你的【突袭】指定异性角色后，令其选择弃一张手牌，或让你摸一张牌。'},
  blade:  {n: '断潮刃', type: 'e', slot: 'w', r: 2, d: '攻击范围 2。你的【突袭】无视目标的防具。'},
  frost:  {n: '凝霜刃', type: 'e', slot: 'w', r: 2, d: '攻击范围 2。你的【突袭】造成伤害时，可以防止伤害，改为依次弃掉目标的两张牌。'},
  maul:   {n: '空掌锤', type: 'e', slot: 'w', r: 2, d: '攻击范围 2。你的【突袭】对没有手牌的角色伤害 +1。'},
  sabre:  {n: '回澜刀', type: 'e', slot: 'w', r: 3, d: '攻击范围 3。你的【突袭】被【闪身】抵消后，可以对同一目标再使用一张【突袭】。'},
  spear:  {n: '并蒂枪', type: 'e', slot: 'w', r: 3, d: '攻击范围 3。你可以将两张手牌当一张【突袭】使用或打出。'},
  axe:    {n: '破岩斧', type: 'e', slot: 'w', r: 3, d: '攻击范围 3。你的【突袭】被【闪身】抵消后，可以弃两张牌，令其仍然造成伤害。'},
  trident:{n: '三岔戟', type: 'e', slot: 'w', r: 4, d: '攻击范围 4。你使用的【突袭】是最后一张手牌时，可以多指定至多两名目标。'},
  fan:    {n: '赤羽扇', type: 'e', slot: 'w', r: 4, d: '攻击范围 4。你可以将普通【突袭】当火【突袭】使用。'},
  bow:    {n: '望潮弓', type: 'e', slot: 'w', r: 5, d: '攻击范围 5。你的【突袭】造成伤害后，可以弃掉目标装备区里的一张信物。'},
  mirror: {n: '铜镜甲', type: 'e', slot: 'a', d: '你需要打出【闪身】时，可以判定，结果是红色就视为打出了【闪身】。'},
  wood:   {n: '乌木盾', type: 'e', slot: 'a', d: '黑色的【突袭】对你无效。'},
  cape:   {n: '蓑衣',   type: 'e', slot: 'a', d: '普通【突袭】、【鼓噪】和【涨潮】对你无效；你受到的火焰伤害 +1。'},
  robe:   {n: '暖袍',   type: 'e', slot: 'a', d: '你受到的伤害大于 1 点时，改为 1 点；你失去装备区里的【暖袍】后，回复 1 点体力。'},
  bell:   {n: '雾铃',   type: 'e', slot: 'p', d: '其他角色到你的距离 +1。'},
  boots:  {n: '快靴',   type: 'e', slot: 'm', d: '你到其他角色的距离 -1。'}
};
CD.SLOTS = {w: '武器', a: '防具', p: '+1 信物', m: '-1 信物'};
CD.NAT = {F: '火', T: '雷'};
CD.ROLES = {
  keeper: {n: '掌灯人', c: '灯', goal: '除掉所有熄灯客和独行者'},
  guard:  {n: '护灯使', c: '护', goal: '保护掌灯人，胜负与掌灯人相同'},
  snuff:  {n: '熄灯客', c: '熄', goal: '击倒掌灯人'},
  loner:  {n: '独行者', c: '独', goal: '先除掉其他所有人，最后击倒掌灯人'}
};
CD.SETUPS = {
  8: ['keeper', 'guard', 'guard', 'snuff', 'snuff', 'snuff', 'snuff', 'loner'],
  5: ['keeper', 'guard', 'snuff', 'snuff', 'loner']
};

/* 选将：先发身份。掌灯人从 5 名里选 1 名并亮出，没选中的放回去；其他人再各从 3 名里选 1 名，候选互不重复。
   roles 按座位排，R 是随机函数。返回 {opts 各座位的候选, heroes 各座位选定的, no(座位) 是几号位（掌灯人是 1 号位，按行动顺序数）, take(座位, id), auto(座位或一组座位) 除了这些座位，让还没选的都由电脑选好} */
CD.draft = function (roles, R = Math.random) {
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }, k = roles.indexOf('keeper'), pool = mix(CD.HERO_IDS.slice());
  const d = {roles, lord: k, opts: roles.map(() => null), heroes: roles.map(() => null), no: i => (i - k + roles.length) % roles.length + 1, take(i, id) {
    if (!d.opts[i]?.includes(id)) throw Error('不在候选里：' + id); d.heroes[i] = id; if (i !== k) return;
    const left = mix(pool.filter(x => x !== id)), n = Math.min(3, left.length / (roles.length - 1) | 0); roles.forEach((_, j) => { if (j !== k) d.opts[j] = left.splice(0, n); });
  }, auto(but = -1) { const wait = [].concat(but); for (const i of [k, ...roles.keys()]) if (!wait.includes(i) && !d.heroes[i] && d.opts[i]) d.take(i, best(roles[i], d.opts[i])); }};
  /* 电脑按 CD.FIT（各角色拿到这个身份时胜率比平均高多少个百分点，tools/fit.js 算出）来选，高的更容易被选中，不是必选 */
  const best = (r, l) => { const w = l.map(id => Math.exp((CD.FIT?.[id]?.[r] || 0) / 6)); let x = R() * w.reduce((a, b) => a + b, 0); return l[w.findIndex(v => (x -= v) < 0)] || l[0]; };
  d.opts[k] = pool.slice(0, 5); return d;
};

/* 牌表：每种牌逐张列出花色和点数，共 167 张，红 81、黑 86。黑桃的毒菇带“赠”字 */
const DECK = {
  hit: '♥10 10 J ♦6 7 8 9 10 K ♠7 8 8 9 9 10 10 ♣2 3 4 5 6 7 8 8 9 9 10 10 J J', hitF: '♥4 7 10 ♦4 5', hitT: '♠4 5 6 7 8 ♣5 6 7 8',
  dodge: '♥2 2 8 9 J Q K ♦2 2 3 4 5 6 6 7 7 8 8 9 10 10 J J J', soup: '♥3 4 5 6 6 7 8 9 Q ♦2 3 Q', poison: '♠4 5 9 10 ♣4', salve: '♥A ♠A', edge: '♦9 ♠3 9 ♣3 9', dig: '♥7 8 9 J', snatch: '♦3 4 ♠3 4 J',
  toss: '♥Q ♠3 4 Q ♣3 4', duel: '♦A ♠A ♣A', blaze: '♥2 3 ♦Q', borrow: '♣Q K', market: '♥3 4', lantern: '♥A', din: '♠7 K ♣7', tide: '♥A', cable: '♠J Q ♣10 J Q K',
  clear: '♥A K ♦Q ♠J K ♣Q K', fog: '♥6 ♠6 ♣6', famine: '♠10 ♣4', storm: '♥Q ♠A', box: '♦A ♣A', twin: '♠2', blade: '♠6', frost: '♠2', maul: '♠A', sabre: '♠5', spear: '♠Q',
  axe: '♦5', trident: '♦Q', fan: '♦A', bow: '♥5', mirror: '♠2 ♣2', wood: '♣2', cape: '♠2 ♣2', robe: '♣A', bell: '♥K ♦K ♠5 ♣5', boots: '♥5 ♦K ♠K'
};
CD.makeDeck = function () {
  const d = [];
  for (const k in DECK) { let s = 0; for (const x of DECK[k].match(/[♥♦♠♣]|[0-9AJQK]+/g)) { const i = CD.SUITS.indexOf(x); if (i >= 0) { s = i; continue; } const c = {id: d.length, k: k.slice(0, 3) === 'hit' ? 'hit' : k, s, h: {A: 1, J: 11, Q: 12, K: 13}[x] || +x}; if (k === 'hitF' || k === 'hitT') c.nat = k[3]; if (k === 'poison' && s === 2) c.gift = true; d.push(c); } }
  return d;
};

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const VAL = {soup: 9, poison: 6.5, salve: 6.5, dig: 7, clear: 5.6, dodge: 5, snatch: 5.2, toss: 4.4, duel: 3.6, blaze: 2.4, borrow: 2, market: 3.4, lantern: 2.6, din: 3.2, tide: 3.2, cable: 2.5, fog: 5, famine: 4.8, storm: .6, hit: 4, edge: 4.4};
const EQV = {box: 3.6, twin: 2.5, blade: 2.8, frost: 2.6, maul: 2.5, sabre: 3, spear: 2.8, axe: 3.3, trident: 2.8, fan: 3.2, bow: 3.2, mirror: 4, wood: 3.8, cape: 2.4, robe: 3, bell: 3.4, boots: 2.6};
const DELAY = /^(fog|famine|storm)$/;
/* 并蒂枪给的主动技 */
const SPEAR = {id: 'spear', n: '并蒂枪', tag: '装备', d: CD.KINDS.spear.d, act: {why: (G, p) => p.hand.length < 2 ? '要有两张手牌' : G.whyHit(p), can: (G, p) => p.hand.length >= 2 && (p.t.hits || 0) < G.hitLimit(p), cards: {min: 2, max: 2, f: () => true}, targets: {min: 1, max: 1, f: (G, p, t) => t !== p && G.can(p, t) && (p.t.far || G.inR(p, t))},
  async run(G, p, cs, ts) { p.t.hits = (p.t.hits || 0) + 1; await G.skill(p, '并蒂枪', cs.map(c => G.cn(c)).join('、') + '当【突袭】', ts); await G.takeAll(p, cs); const was = p.t.last, x = cs.every(red) ? '红' : cs.some(red) ? '无' : '黑'; p.t.last = x; await G.attack(p, ts, {cards: cs}); G.disc.push(...cs); if (p.alive) await G.each(p, 'used', cs[0], 'hit', was, x); },
  ai(G, p) { if (p.hand.some(c => G.kind(p, c) === 'hit')) return null; const l = G.cheap(p, p.hand).filter(c => G.val(p, c) < 4.5).slice(0, 2), t = G.foes(p, G.others(p).filter(t => G.can(p, t) && G.inR(p, t) && G.soft(p, t)))[0]; return t && l.length === 2 && {score: 47, cards: l, targets: [t]}; }}};
/* 明察：八人局的掌灯人开局用一次，用过就从技能里拿掉 */
const SCOUT = CD.SCOUT = {id: 'scout', n: '明察', tag: '触发', d: '开局时，你可以查看一名角色是否为熄灯客，其他玩家也能看到结果。',
  async start(G, p) {
    p.sk = p.sk.filter(s => s !== this); const t = await G.chooseTarget(p, '「明察」：查看谁是不是熄灯客？所有人都会看到结果。', G.others(p), l => l[G.R() * l.length | 0], true); if (!t) return;
    await G.skill(p, '明察', '', [t]); const yes = t.role === 'snuff'; if (yes) t.shown = true; else t.m.safe = 1;
    G.log(`${G.nm(t)}${yes ? '是' : '不是'}熄灯客`); await G.ev('scout', {p, to: t, yes});
  }};
/* 隐匿：登场前用这张空白的脸顶着，没有技能，体力不公开。真身记在 p.veil 里 */
const VEIL = CD.VEIL = {id: 'veil', n: '蒙面人', title: '隐匿', fac: '坦', no: '000', hp: 1, line: '', sex: 'm', skills: []};
const num = (x, ...a) => typeof x === 'function' ? x(...a) : x;

const isCard = x => !!x && x.id !== undefined && x.h > 0 && !!CD.KINDS[x.k];
/* 把电脑对人的态度（att 的数字）说成话，0.8 是它挑目标时用的线 */
CD.feel = a => a >= .8 ? '敌人' : a <= -.8 ? '同伴' : '拿不准'; CD.regard = (t, a) => Math.abs(a) >= .8 ? `把${t.n}当${CD.feel(a)}` : `拿不准${t.n}是敌是友`;
class Game {
  /* o: {roles:[...], heroes:[id...], seed, rand:自带的随机函数（联机用，猜不出种子）, human:座位、一组座位或 -1, scout:false 为不发「明察」, hard:true 为电脑用困难打法（js/think.js）, why:true 为在记录里写下电脑的决策依据（js/why.js）, io:{ask,ev}} */
  constructor(o) {
    this.R = o.rand || rng(o.seed ?? (Math.random() * 1e9)); const men = [].concat(o.human); this.io = o.io || {};
    this.deck = this.shuffle(CD.makeDeck()); this.disc = []; this.out = []; /* 移出游戏的牌，不会再洗回来 */ this.round = 0; this.turnNo = 0; this.over = null; this.cur = null; this.hard = !!o.hard;
    this.logs = []; this.step = 0; this.notes = !!o.why; this.noteN = 0; this.trace = null;
    this.ps = o.heroes.map((id, i) => {
      const real = CD.HEROES[id], veil = real.skills.some(s => s.tag === '隐匿技') ? real : null, h = veil ? VEIL : real, lord = o.roles[i] === 'keeper', plus = lord ? 1 : 0;
      return {i, h, n: h.n, role: o.roles[i], shown: lord, hp: real.hp + plus, max: (real.max || real.hp) + plus, shield: 0, veil,
        hand: [], sex: h.sex, eq: {w: null, a: null, p: null, m: null}, ban: {}, judge: [], link: false, alive: true, stun: false, sk: h.skills.slice(),
        v: {}, r: {}, t: {}, m: {}, human: men.includes(i), dealt: 0, kills: 0};
    });
    if (o.scout !== false && this.ps.length === 8) this.ps.find(p => p.role === 'keeper').sk.unshift(SCOUT);
    this.sus = this.ps.map(p => p.role === 'keeper' ? -5 : 0);   // 公开行为推出的嫌疑：正数像熄灯客，负数像护灯使
  }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = this.R() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
  /* 一条记录。step 相同的是同一步（一次出牌、一次发动技能、一个阶段）引出的，界面按它归成一组；d 是画时间线要用的数据，人一律写座位号 */
  log(s, cls, d) { const l = {s, cls, round: this.round, turn: this.turnNo, ph: this.ph || '', step: this.step, d}; this.logs.push(l); if (this.io.log) this.io.log(s, cls, l); }
  phase(ph) { this.ph = ph; this.step++; }
  /* 电脑做决定时留一句理由，写进决策依据；没在记依据时什么也不做 */
  hint(s) { if (this.trace) this.trace.hint = s; }
  async ev(t, d = {}) { if (this.io.ev) await this.io.ev({t, ...d}); }

  /* ---------- 询问：真人走界面，电脑直接用 req.ai ---------- */
  async ask(p, req) {
    if (this.over || !p.alive) return req.none ?? null; if (this.notes && req.ai) req = CD.noted(this, p, req);
    if (p.human && this.io.ask) return this.io.ask(p, req);
    return req.ai ? req.ai() : (req.none ?? null);
  }
  yes(p, title, ai, d) { return this.ask(p, {t: 'yes', title, d, ai: () => !!num(ai), none: false}); }
  respond(p, title, f, ai, tag, poll) { const list = p.hand.filter(f); return list.length ? this.ask(p, {t: 'cards', tag, poll, title, list, min: 1, max: 1, opt: true, ai: () => { const c = ai(list); return c ? [c] : []; }, none: []}).then(r => r && r[0] || null) : Promise.resolve(null); }
  async chooseCards(p, o) { // o:{title,list,min,max,opt,ai,kin}。kin 和 list 一一对应，同值的牌只能选一张，例如 list.map(c => c.s) 就是花色各不相同
    if (!o.list.length) return [];
    const min = Math.min(o.min ?? 1, o.list.length), max = Math.min(o.max ?? min, o.kin ? new Set(o.kin).size : o.list.length);
    if (!o.opt && o.list.length === min) return o.list.slice();
    return await this.ask(p, {t: 'cards', opt: false, none: [], ...o, min, max, ai: o.ai || (() => o.opt ? [] : this.cheap(p, o.list).slice(0, min))}) || [];
  }
  async chooseTarget(p, title, list, ai, opt) {
    if (!list.length) return null; if (list.length === 1 && !opt) return list[0];
    const r = await this.ask(p, {t: 'targets', title, list, min: 1, max: 1, opt: !!opt, ai: () => { const x = ai(list); return x ? [x] : []; }, none: []});
    return r && r[0] || (opt ? null : list[0]);
  }
  async chooseTargets(p, o) { return o.list.length ? await this.ask(p, {t: 'targets', none: [], ...o, max: Math.min(o.max, o.list.length)}) || [] : []; }
  /* 从几个选项里选一个，返回下标；opts 为文字，可用的才列出 */
  choose(p, title, opts, ai, opt) { return opts.length === 1 && !opt ? Promise.resolve(opts[0][0]) : this.ask(p, {t: 'option', title, opts, opt: !!opt, ai, none: opt ? null : opts[0][0]}); }
  /* 从某人的手牌（背面）、装备里挑一张；judge 为真时，判定区的牌也可以选 */
  async pickFrom(p, t, title, judge) {
    const eq = this.eqs(t), jl = judge ? t.judge.map(j => j.c) : []; if (!eq.length && !t.hand.length && !jl.length) return null;
    const c = await this.ask(p, {t: 'pick', title, who: t, eq: eq.concat(jl), hand: t.hand.length, ai: () => this.pickAI(p, t, eq, jl, t.hand.length)});
    return !c || c === 'hand' ? (t.hand.length ? t.hand[this.R() * t.hand.length | 0] : eq[0] || jl[0]) : c;
  }
  /* 一次挑某人的 n 张手牌（背面）或装备，在一个弹窗里选完；不够 n 张就全拿。回答是数组，'hand' 代表一张没指明的手牌 */
  async pickSome(p, t, title, n) {
    const eq = this.eqs(t), all = this.cards(t); if (all.length <= n) return all.slice();
    const a = await this.ask(p, {t: 'pick', title, who: t, eq, hand: t.hand.length, n, ai: () => { const l = []; let h = t.hand.length; while (l.length < n) { const c = this.pickAI(p, t, eq.filter(c => !l.includes(c)), [], h); if (c === 'hand') h--; l.push(c); } return l; }}) || [];
    const h = t.hand.slice(), got = Array.from({length: n}, (_, i) => a[i] && a[i] !== 'hand' ? a[i] : h.splice(this.R() * h.length | 0, 1)[0]); return got.filter(Boolean); /* 保持点选的先后 */
  }
  /* 挑 n 张，再按顺序逐张交给 f 处理。处理前一张时引出的效果可能让后一张不在了，那就从剩下的里补挑 */
  async takeSome(p, t, n, title, f) {
    while (n > 0 && p.alive && t.alive && !this.over && this.cards(t).length) for (const c of await this.pickSome(p, t, title(n === 1 ? '一' : n === 2 ? '两' : n), n)) if (p.alive && t.alive && this.cards(t).includes(c)) { n--; await f(c); }
  }
  /* 电脑从某人那里挑一张：eq 装备、jl 判定区的牌、h 手牌张数 */
  pickAI(p, t, eq, jl, h) {
    const judge = jl.length; this.hint(this.att(p, t) < 0 ? `把${t.n}当同伴：先帮着拆判定区的牌，再拿伤害小的` : `把${t.n}当敌人：有值钱的装备（2.6 分以上）时，55% 的机会挑装备，其余抽手牌`); if (this.att(p, t) < 0) return (judge && t.judge.find(j => jk(j) !== 'storm')?.c) || jl[0] || eq.find(c => c.k === 'robe' && t.hp < t.max) || (h ? 'hand' : eq[0]);
    const g = eq.filter(c => EQV[c.k] >= 2.6 && !(c.k === 'robe' && t.hp < t.max)).sort((a, b) => EQV[b.k] - EQV[a.k])[0];
    return g && (this.R() < .55 || !h) ? g : h ? 'hand' : eq[0] || jl[0];
  }

  /* ---------- 技能钩子 ---------- */
  async each(p, h, ...a) { for (const s of p.sk.slice()) if (s[h] && p.sk.includes(s) && !this.over) await s[h](this, p, ...a); }
  async all(h, ...a) { for (const p of this.order(this.cur || this.ps[0])) if (p.alive) await this.each(p, h, ...a); }
  async anyA(p, h, ...a) { for (const s of p.sk.slice()) if (s[h]) { const x = await s[h](this, p, ...a); if (x) return x; } return null; }
  any(p, h, ...a) { for (const s of p.sk) if (s[h]) { const x = s[h](this, p, ...a); if (x) return x; } return null; }
  sum(p, h, ...a) { let r = 0; for (const s of p.sk) if (s[h]) r += s[h](this, p, ...a) || 0; return r; }
  has(p, id) { return p.sk.some(s => s.id === id); }
  async skill(p, n, txt, ts) { this.log(`${this.nm(p)}发动「${n}」${txt ? '：' + txt : ''}`, 'sk', {p: p.i, sk: n, to: (ts || []).map(t => t.i)}); await this.ev('skill', {p, n, txt: txt || '', ts: ts || []}); }
  /* 自己起作用、不用问也不记一条“发动”的技能（锁定技、放牌、加标记）：只让台面显示一下。c 是相关的牌 */
  async note(p, n, txt, ts, c) { await this.ev('note', {p, n, txt: txt || '', ts: ts || [], c: c || null}); }
  /* 没有实体牌的“视为使用”：告诉界面这一段算哪张牌，结束后回到外面那张 */
  async virtual(p, k, ts, f) { await this.ev('virtual', {p, k, ts: ts.slice()}); const r = await f(); await this.ev('shut'); return r; }
  nm(p) { return `〔${p.n}〕`; }
  cn(c) { return `【${CD.KINDS[c.k].n}${c.nat ? '·' + CD.NAT[c.nat] : ''}】${CD.SUITS[c.s]}${CD.rank(c.h)}`; }

  /* ---------- 位置 ---------- */
  alive() { return this.ps.filter(p => p.alive); }
  others(p) { return this.order(p).filter(q => q !== p); }
  order(p) { const r = []; for (let i = 0; i < this.ps.length; i++) { const q = this.ps[(p.i + i) % this.ps.length]; if (q.alive) r.push(q); } return r; }
  neighbours(p) { const o = this.others(p); return o.length ? [...new Set([o[0], o[o.length - 1]])] : []; }
  dist(a, b) {
    if (a.via) a = a.via; /* 「秘操」：从别人那里起算 */ if (a === b) return 0; if (this.any(a, 'flat', b)) return 1; /* 距离“视为 1”，别的加减都不管用 */ const al = this.alive(), i = al.indexOf(a), j = al.indexOf(b); let d = Math.abs(i - j); d = Math.min(d, al.length - d);
    if (a.eq.m) d--; if (b.eq.p) d++; if (b.m.tideCards?.length) d++;
    return Math.max(1, d + this.sum(b, 'far', a) - this.sum(a, 'near', b));
  }
  range(p) { return (p.eq.w ? CD.KINDS[p.eq.w.k].r : 1) + this.sum(p, 'range'); }
  inR(a, b) { if (a === b) return false; if (this.dist(a, b) <= this.range(a)) return true; const f = a.t.ferry; return !!(f && f.alive && f !== b && this.dist(f, b) <= this.range(f)); }
  hitLimit(p) { return 1 + (p.eq.w?.k === 'box' ? 99 : 0) + (p.t.moreHit || 0) + this.sum(p, 'moreHit'); }
  handLimit(p) { return Math.max(0, p.hp) + this.sum(p, 'handLimit'); }
  eqs(p) { return Object.values(p.eq).filter(Boolean); }
  cards(p) { return p.hand.concat(this.eqs(p)); }
  zone(p) { return this.cards(p).concat(p.judge.map(j => j.c)); }
  /* 技能放在角色身上的牌：p.v（自己的技能）和 p.m（别人放的）里的牌、牌数组、{c: 牌} 都算，新技能不用另外登记 */
  piles(p) { return [p.m, p.v].flatMap(b => Object.values(b).flat().map(x => isCard(x) ? x : isCard(x?.c) ? x.c : null).filter(Boolean)); }
  clearPiles(p) { this.disc.push(...this.piles(p)); for (const b of [p.m, p.v]) for (const k in b) if (Array.isArray(b[k]) ? b[k].some(x => isCard(x) || isCard(x?.c)) : isCard(b[k]) || isCard(b[k]?.c)) b[k] = null; }
  actives(p) { return p.eq.w?.k === 'spear' ? p.sk.concat(SPEAR) : p.sk; }
  can(p, t) { return !p.t.only || p.t.only.includes(t); }

  /* ---------- 牌的移动 ---------- */
  /* 要从牌堆拿 n 张牌：两堆加起来不够就平局，一张也不拿 */
  need(n) {
    if (this.over) return false; if (this.deck.length + this.disc.length >= n) return true;
    this.over = {side: 'draw', why: `牌堆和弃牌堆加起来不够 ${n} 张牌，平局`}; return false;
  }
  top() { if (!this.deck.length) { this.deck = this.shuffle(this.disc); this.disc = []; } return this.deck.pop() || null; }
  low() { const c = this.top(); if (c) this.deck.push(c); return this.deck.shift() || null; } // 牌堆底的一张
  async draw(p, n, quiet, low) {
    if (!p.alive || n <= 0 || !this.need(n)) return; const got = Array.from({length: n}, () => low ? this.low() : this.top()); p.hand.push(...got);
    if (!quiet) this.log(`${this.nm(p)}${low ? '从牌堆底' : ''}摸 ${n} 张牌`); await this.ev('draw', {p, n}); await this.passBane(p, got);
  }
  give(p, c) { if (!c) return; if (p.alive) p.hand.push(c); else this.disc.push(c); }
  /* 把牌拿离角色，不进弃牌堆。hide 为真表示扣着拿走（被人拿去、扣置），【毒菇】不发作 */
  async take(p, c, hide) {
    const i = p.hand.indexOf(c); if (i >= 0) { p.hand.splice(i, 1); if (c.k === 'poison' && !hide) await this.bane(p, [c]); return c; }
    for (const s in p.eq) if (p.eq[s] === c) { p.eq[s] = null; if (p.alive) { if (c.k === 'robe') await this.heal(p, 1); await this.each(p, 'lostEq', c, s); } return c; }
    const j = p.judge.findIndex(j => j.c === c); if (j >= 0) { p.judge.splice(j, 1); return c; }
    return null;
  }
  /* 正面朝上一起拿走几张：【毒菇】等都拿完再一起算 */
  async takeAll(p, cs) { const bad = cs.filter(c => c.k === 'poison' && p.hand.includes(c)); for (const c of cs) await this.take(p, c, true); if (bad.length) await this.bane(p, bad); }
  /* 【毒菇】发作：正面朝上离开手牌几张，就失去几点体力 */
  async bane(p, cs) {
    if (!p.alive || this.over || await this.anyA(p, 'noBane', cs)) return; const n = cs.length + this.sum(p, 'baneUp', cs);
    this.log(`${this.nm(p)}的${cs.map(c => this.cn(c)).join('、')}发作`); await this.ev('bane', {p, c: cs[0]}); await this.loseHp(p, n); await this.all('seeBane', p, n);
  }
  /* 亮出【毒菇】交给别人；free 为真时自己不失去体力 */
  async gift(p, t, c, free) { await this.take(p, c, true); this.give(t, c); this.log(`${this.nm(p)}亮出${this.cn(c)}交给${this.nm(t)}`); this.harm(p, t, .5); await this.ev('gift', {p, to: t, c}); if (!free) await this.bane(p, [c]); }
  /* 从牌堆摸到【毒菇】，可以马上交给别人 */
  async passBane(p, cs) {
    for (const c of cs) { if (c.k !== 'poison' || !p.hand.includes(c) || this.over) continue;
      const t = await this.chooseTarget(p, `摸到${this.cn(c)}，亮出并交给谁？这样给，你不失去体力。`, this.others(p), l => { if (this.any(p, 'keepBane')) return null; const o = l.filter(t => this.att(p, t) > -.3); return this.foes(p, l)[0] || o[this.R() * o.length | 0]; }, true);
      if (t) await this.gift(p, t, c, true); }
  }
  /* safe 为真时弃【毒菇】不失去体力 */
  async discard(p, cs, safe) { cs = cs.filter(Boolean); if (!cs.length) return; if (this.ph === 'drop' && this.cur === p) (p.t.dropped ||= []).push(...cs); const bad = safe ? [] : cs.filter(c => c.k === 'poison' && p.hand.includes(c)); for (const c of cs) { this.disc.push(c); await this.take(p, c, true); } if (p.alive && !this.inDiscard) await this.each(p, 'onDiscard', cs.length); this.log(`${this.nm(p)}弃掉${cs.map(c => this.cn(c)).join('、')}`); await this.ev('discard', {p, ph: this.ph, cs}); if (bad.length) await this.bane(p, bad); }
  async flip(p, why) { if (!this.need(1)) return {k: 'hit', s: 2, h: 1, id: -1}; /* 平局了，给张假牌让调用处走完 */ const c = this.top(); this.disc.push(c); this.log(`${this.nm(p)}进行「${why}」判定：${this.cn(c)}`); await this.ev('flip', {p, c, why}); return c; }
  async steal(p, t, c) { await this.take(t, c, true); this.give(p, c); }

  /* ---------- 体力 ---------- */
  async heal(p, n, src) {
    if (!p.alive) return 0; const k = Math.min(n, p.max - p.hp); if (k <= 0) return 0; p.hp += k; if (src) this.help(src, p, .8);
    this.log(`${this.nm(p)}回复 ${k} 点体力（${p.hp}/${p.max}）`, 'heal', {to: p.i, n: k, hp: p.hp}); await this.ev('heal', {p, n: k}); return k;
  }
  async addShield(p, n, cap = 5) { const k = Math.min(cap, p.shield + n) - p.shield; if (k <= 0) return; p.shield += k; this.log(`${this.nm(p)}获得 ${k} 点护盾（共 ${p.shield}）`); await this.ev('shield', {p, n: k}); }
  async damage(t, n, src, o = {}) {
    if (!t.alive || this.over || n <= 0) return 0;
    if (src && src !== t) this.harm(src, t, .6);
    if (!o.pierce) { if (o.nat === 'F' && t.eq.a?.k === 'cape') n++; if (n > 1 && t.eq.a?.k === 'robe') { n = 1; this.log(`${this.nm(t)}的【暖袍】把伤害减到 1 点`); } }
    const sf = await this.anyA(t, 'soften', n, src); if (sf) { n -= sf; if (n <= 0) { await this.ev('block', {p: t}); await this.each(t, 'softened'); return 0; } }
    if (await this.anyA(t, 'prevent', n, src)) { await this.ev('block', {p: t}); return 0; }
    if (t.veil && n > t.shield) { this.log(`${this.nm(t)}防止了这次伤害`); await this.debut(t); return 0; }
    const ab = Math.min(t.shield, n); t.shield -= ab; t.hp -= n - ab; if (src) { src.v.did = (src.v.did || 0) + n; src.t.did = (src.t.did || 0) + n; } /* 整局、本回合造成过多少伤害，伤到自己也算 */ if (src && src !== t) { src.dealt += n; src.t.dealt = (src.t.dealt || 0) + n; }
    this.log(`${this.nm(t)}受到${src && src !== t ? this.nm(src) + '的 ' : ' '}${n} 点${o.nat ? {F: '火焰', T: '雷电'}[o.nat] : ''}伤害${ab ? `，护盾抵 ${ab} 点` : ''}${t.veil ? '' : `（${Math.max(0, t.hp)}/${t.max}）`}`, 'dmg', {to: t.i, by: src ? src.i : -1, n, ab, hp: t.veil ? 99 : Math.max(0, t.hp)});
    await this.ev('dmg', {p: t, n, src, ab, nat: o.nat, via: o.via, card: !!o.card});
    const link = o.nat && t.link; if (link) t.link = false;
    if (t.hp <= 0) await this.dying(t, src);
    if (this.over) return n;
    if (src?.alive && src !== t) await this.each(src, 'onDeal', t, n);
    if (t.alive) { await this.each(t, 'onDamaged', n, src); await this.all('seeDamage', t, src, n); }
    if (link && !o.chain) for (const q of this.order(this.cur || t)) if (q !== t && q.alive && q.link && !this.over) { this.log(`伤害沿【连缆】传到${this.nm(q)}`); await this.damage(q, n, src, {nat: o.nat, chain: true, via: t}); }
    return n;
  }
  async loseHp(t, n, src) { if (!t.alive || this.over) return; if (t.veil) { this.log(`${this.nm(t)}没有失去体力`); await this.debut(t); return; } t.hp -= n; if (src && src !== t) this.harm(src, t, .6); this.log(`${this.nm(t)}失去 ${n} 点体力（${Math.max(0, t.hp)}/${t.max}）`, 'dmg', {to: t.i, by: src ? src.i : -1, n, hp: Math.max(0, t.hp), lose: 1}); await this.ev('dmg', {p: t, n, src, lose: true}); if (t.hp <= 0) await this.dying(t, src); }
  /* 隐匿的角色登场：要扣减体力时，或自己的回合开始时。换回真身，体力是满的，此时才有技能 */
  async debut(p) {
    const h = p.veil; if (!h || !p.alive) return; const was = this.nm(p); p.veil = null; p.h = h; p.n = h.n; p.sex = h.sex; p.sk = p.sk.concat(h.skills);
    this.log(`${was}登场，是${this.nm(p)}`, 'sk', {p: p.i, sk: '登场', to: []}); await this.ev('debut', {p}); await this.each(p, 'debut');
  }
  /* 翻面，两个方向都算 */
  async turnOver(p, say) { p.stun = !p.stun; this.log(`${this.nm(p)}${say || (p.stun ? '翻面' : '翻回正面')}`); await this.ev('mark', {p, over: p.stun}); if (p.alive) await this.each(p, 'turned'); }
  /* t 成为 src 的牌（写代号）或技能（写技能名）的目标时，能不能把自己从目标里去掉。far 为真表示这张牌选 t 时没有距离限制 */
  async spared(t, src, what, far) { return t !== src && t.alive && !this.over && !!await this.anyA(t, 'evade', src, what, !!far); }
  /* 技能波及一群人时，逐个问过，返回没有取消的那些 */
  /* 指定唯一目标后，额外指定目标。新目标也要走一遍指定目标时、成为目标时 */
  async extra(p, k, c, ts) { return p.alive && !this.over && await this.anyA(p, 'extra', k, c, ts) || []; }
  async hitBy(l, src, what) { const r = []; for (const t of l) if (!await this.spared(t, src, what)) r.push(t); return r; }
  async dying(t, src) {
    this.log(`${this.nm(t)}濒死，等待【暖汤】`, 'dmg'); await this.ev('dying', {p: t}); await this.each(t, 'onDying');
    for (const q of this.order(this.cur?.alive ? this.cur : t)) while (t.hp <= 0 && t.alive && q.alive) {
      const l = q.hand.filter(c => this.kind(q, c) === 'soup' || (q === t && c.k === 'edge')).concat(q.m.joy || []); if (!l.length) break;
      const [c] = await this.chooseCards(q, {title: (q === t ? '你已濒死，使用【暖汤】或【姜酒】自救？' : `${t.n}濒死，使用【暖汤】相救？`) + (q.m.joy ? '也可以移去一张「忘忧」。' : ''), list: l, min: 1, max: 1, opt: true, ai: () => q === t || this.att(q, t) <= -.8 ? [l.find(c => c.k === 'edge') || l[l.length - 1]] : []});
      if (!c) break; if (q.m.joy?.includes(c)) { this.dropJoy(q, c); await this.skill(q, '忘忧', '移去一张「忘忧」'); } else { const k = this.kind(q, c); await this.take(q, c); const was = await this.played(q, c, k, [t]); await this.settle(q, c); await this.heal(t, 1, q !== t ? q : null); await this.done(q, c, k, was); continue; } await this.heal(t, 1, q !== t ? q : null); }
    if (t.hp <= 0 && t.alive) await this.die(t, src);
  }
  dropJoy(p, c) { p.m.joy = p.m.joy.filter(x => x !== c); this.disc.push(c); if (!p.m.joy.length) { p.m.joy = null; p.sk = p.sk.filter(s => s.id !== 'joy'); } }
  /* 牌结算完：有技能要留下它就留下，否则进弃牌堆 */
  async settle(p, c) { if (p.alive && !this.over && await this.anyA(p, 'keepCard', c)) return; this.disc.push(c); }
  async die(t, src) {
    t.alive = false; t.shown = true; t.hp = 0; if (src && src !== t) src.kills++;
    this.log(`${this.nm(t)}出局，身份是${CD.ROLES[t.role].n}`, 'die', {to: t.i, by: src ? src.i : -1});
    const cs = this.zone(t); t.hand = []; t.eq = {w: null, a: null, p: null, m: null}; t.judge = []; t.link = false; this.disc.push(...cs);
    this.clearPiles(t);
    await this.ev('die', {p: t, src, left: this.alive().length}); this.check(); if (this.over) return; await this.all('seeDie', t, src); if (this.over) return;
    if (src?.alive && src !== t) {
      if (t.role === 'snuff') { this.log(`${this.nm(src)}击倒熄灯客，摸三张牌`); await this.draw(src, 3, true); }
      else if (t.role === 'guard' && src.role === 'keeper') { this.log(`掌灯人误伤护灯使，弃掉所有牌`); await this.discard(src, this.cards(src)); }
    }
  }
  check() {
    const a = this.alive(), k = this.ps.find(p => p.role === 'keeper'); if (this.over) return;
    if (!k.alive) this.over = a.length === 1 && a[0].role === 'loner' ? {side: 'loner', why: '独行者留到了最后'} : {side: 'snuff', why: '掌灯人倒下，灯火熄灭'};
    else if (!a.some(p => p.role === 'snuff' || p.role === 'loner')) this.over = {side: 'keeper', why: '来犯者全部出局'};
  }
  won(p) { return this.over && (this.over.side === p.role || (this.over.side === 'keeper' && p.role === 'guard')); }

  /* ---------- 用牌 ---------- */
  /* 能不能当【突袭】用或打出。有的技能让一张牌身兼两职（例如闪身也能当突袭），不能写在 as 里，写在 asHit */
  isHit(p, c) { return this.kind(p, c) === 'hit' || !!this.any(p, 'asHit', c); }
  async sayHit(p, c) { const n = this.kind(p, c) !== 'hit' && this.any(p, 'asHit', c); if (n) await this.skill(p, n, `${this.cn(c)}当【突袭】`); }
  kind(p, c) { return this.any(p, 'as', c) || c.k; }
  /* 返回本回合这之前使用的上一张牌的颜色，交给 done。resp 为真是打出；为 'use' 是响应，但规则上算使用（拨雾、对突袭用的闪身） */
  /* 牌当另一种牌用时，是哪个技能让它这么用的 */
  byAs(p, c, kind) { if (kind === c.k) return ''; const s = p.sk.find(s => s.as?.(this, p, c) === kind || (kind === 'hit' && s.asHit?.(this, p, c)) || (kind === 'clear' && s.asClear?.(this, p, c))); return s ? s.n : ''; }
  async played(p, c, kind, ts, resp) {
    const was = p.t.last; if (resp !== true) p.t.last = col(c);
    this.log(`${this.nm(p)}${resp ? '打出' : '使用'}${kind !== c.k ? `${this.cn(c)}当【${CD.KINDS[kind].n}】` : this.cn(c)}${ts && ts.length && !(ts.length === 1 && ts[0] === p) ? ' → ' + ts.map(t => t.n).join('、') : ''}`, '', {p: p.i, k: kind, to: (ts || []).map(t => t.i), resp: resp ? 1 : 0});
    await this.ev('use', {p, c, kind, ts: ts || [], resp: !!resp, by: this.byAs(p, c, kind)}); await this.each(p, 'onUse', c, kind); await this.all('seeUse', p, c, kind); return was;
  }
  /* 一张牌使用或打出并结算完之后；was 是上一张使用的牌的颜色 */
  async done(p, c, kind, was, resp) { if (this.over) return; if (p.alive && resp !== true) await this.each(p, 'used', c, kind, was, col(c)); await this.all('seeUsed', p, c, kind); }
  spec(p, c, kind) { // 返回 {list,min,max,auto}
    kind = kind || this.kind(p, c); const o = this.others(p).filter(t => this.can(p, t)); const one = l => ({list: l, min: 1, max: 1});
    switch (kind) {
      case 'hit': return {list: o.filter(t => p.t.far || this.inR(p, t)), min: 1, max: 1 + this.sum(p, 'hitTargets') + (p.eq.w?.k === 'trident' && p.hand.length === 1 && p.hand[0] === c ? 2 : 0)};
      case 'snatch': return one(o.filter(t => this.zone(t).length && this.dist(p, t) <= 1));
      case 'toss': return one(o.filter(t => this.zone(t).length));
      case 'duel': return one(o);
      case 'blaze': return one(o.filter(t => t.hand.length));
      case 'borrow': return one(o.filter(t => t.eq.w && this.others(t).some(x => this.inR(t, x))));
      case 'fog': return one(o.filter(t => !t.judge.some(j => jk(j) === 'fog')));
      case 'famine': return one(o.filter(t => this.dist(p, t) <= 1 && !t.judge.some(j => jk(j) === 'famine')));
      case 'storm': return {list: p.judge.some(j => jk(j) === 'storm') ? [] : [p], auto: true};
      case 'cable': return {list: this.order(p).filter(t => t === p || this.can(p, t)), min: 0, max: 2};
      case 'tide': case 'din': return {list: o, auto: true};
      case 'market': return {list: this.order(p).filter(t => t === p || this.can(p, t)), auto: true};
      case 'lantern': return {list: this.order(p).filter(t => t.hp < t.max && (t === p || this.can(p, t))), auto: true};
      case 'salve': return one(this.order(p).filter(t => t.hp < t.max && (t === p || this.can(p, t))));
      case 'poison': return one(c.gift ? this.others(p) : []);
      case 'dodge': case 'clear': return {list: []};
      default: return {list: [p], auto: true};
    }
  }
  usable(p, c) {
    const k = this.kind(p, c), K = CD.KINDS[k];
    if (K.type === 'e') return !p.ban[K.slot]; if (k === 'soup') return p.hp < p.max;
    if (k === 'edge') return !p.t.edge; if (k === 'hit' && (p.t.hits || 0) >= this.hitLimit(p)) return false;
    return this.spec(p, c, k).list.length > 0;
  }
  /* 牌和技能现在为什么不能用，给界面看的一句话 */
  whyHit(p) { const n = this.hitLimit(p); return n > 1 ? `本回合的 ${n} 次【突袭】都用完了` : '本回合已经用过【突袭】'; }
  why(p, c) {
    const k = this.kind(p, c), K = CD.KINDS[k];
    if (K.type === 'e') return `你的${CD.SLOTS[K.slot]}栏已经废除`;
    if (k === 'soup') return '你的体力是满的'; if (k === 'edge') return '本回合已经用过【姜酒】';
    if (k === 'dodge') return '不能主动使用，被【突袭】或【涨潮】攻击时才能打出'; if (k === 'clear') return '不能主动使用，有锦囊牌要生效时才会问你';
    if (k === 'poison' && !c.gift) return '不能主动使用，只有带“赠”字的能交给别人';
    if (k === 'hit' && (p.t.hits || 0) >= this.hitLimit(p)) return this.whyHit(p);
    if (k === 'storm') return '你的判定区里已经有【滚雷】';
    const all = this.others(p), o = all.filter(t => this.can(p, t)); if (all.length && !o.length) return '本回合不能对其他人用牌';
    return (o.length < all.length ? '你能选的人里，' : '') + ({hit: '没有人在你的攻击范围内', snatch: '距离 1 以内没有人有牌可拿', toss: '没有人有牌可弃', blaze: '没有人有手牌', borrow: o.some(t => t.eq.w) ? '装备了武器的人都打不到别人' : '没有人装备武器', fog: '每个人的判定区里都有【困雾】', famine: o.some(t => this.dist(p, t) <= 1) ? '距离 1 以内的人都有【断炊】了' : '距离 1 以内没有人', lantern: '没有人受伤', salve: '没有人受伤'}[k] || '没有可以选的目标');
  }
  whySkill(p, s) { return !s.act ? '条件满足时会自动发动，或者来问你' : s.act.targets && s.act.can?.(this, p) && !this.hasTarget(p, s) ? '现在没有可以选的人' : s.act.why ? s.act.why(this, p) : '现在还不满足发动条件'; }
  async use(p, c, ts, o = {}) {
    const k = o.as || this.kind(p, c); if (k === 'poison') return this.gift(p, ts[0], c);
    await this.ev('open'); await this.useCard(p, c, ts, o, k); await this.ev('shut'); // open、shut 之间算这张牌的结算，中途插进别的牌或技能，界面能回得来
  }
  async useCard(p, c, ts, o, k) {
    const K = CD.KINDS[k]; await this.take(p, c); c.held = false;
    if (k === 'cable' && !ts.length) { this.disc.push(c); this.log(`${this.nm(p)}重铸${this.cn(c)}`); await this.draw(p, 1); return; }
    if (k === 'hit' && !o.free) p.t.hits = (p.t.hits || 0) + 1;
    if (/^(hit|dig|snatch|toss|duel|blaze|borrow|cable|market|lantern|salve|din|tide)$/.test(k) && ts.length === 1) {
      const q = p.t.openTo; if (q && q.alive && q !== p && !ts.includes(q) && (/hit|dig|duel|cable|din|tide|market/.test(k) || (/lantern|salve/.test(k) ? q.hp < q.max : k === 'borrow' ? q.eq.w : k === 'blaze' ? q.hand.length : this.zone(q).length)) && await this.yes(p, `「纱缚」没拼赢：为【${K.n}】额外指定${q.n}为目标？`, () => /dig|lantern|market|salve/.test(k) ? this.att(p, q) <= -.8 : this.att(p, q) >= .8)) ts = ts.concat(q); }
    const was = await this.played(p, c, k, ts); let res = null;
    if (!p.alive || this.over) { this.disc.push(c); return; }
    if (K.type === 'e') { const old = p.eq[K.slot]; if (old) { this.disc.push(old); await this.take(p, old); } if (p.alive && !p.ban[K.slot]) p.eq[K.slot] = c; else this.disc.push(c); await this.ev('equip', {p, c}); await this.done(p, c, k, was); return; }
    const so = {cards: [c], far: o.far, used: true}; if (k === 'hit') res = await this.strike(p, ts, so);
    else if (k === 'soup') await this.heal(p, 1);
    else if (k === 'edge') p.t.edge = 1;
    else await this.trick(p, c, k, ts, o.far);
    if (o.keep && p.alive && o.keep(res)) { this.give(p, c); this.log(`${this.nm(p)}收回${this.cn(c)}`); } else if (!c.held) { await this.settle(p, c); if (this.disc.includes(c)) for (const q of this.alive()) await this.each(q, 'afterUse', p, c); }
    c.held = false; await this.done(p, c, k, was); if (k === 'hit') await this.hitOver(p, so.ts, res);
  }
  /* p 的突袭对 t 有没有用（不看防具），给电脑判断 */
  soft(p, t, nat) { return !t.veil && !this.any(t, 'immune', p, nat || (p.eq.w?.k === 'fan' ? 'F' : null)); }
  /* 需要【闪身】时：先问铜镜甲，再问手牌 */
  async needDodge(t, title, pierce, resp = true) {
    if (t.eq.a?.k === 'mirror' && !pierce && await this.yes(t, title.replace('打出【闪身】？', '用【铜镜甲】判定？'), () => true)) { const f = await this.flip(t, '铜镜甲'); if (red(f)) { this.log(`${this.nm(t)}视为打出【闪身】`); await this.ev('miss', {p: t}); return true; } }
    const c = await this.respond(t, title, c => this.kind(t, c) === 'dodge', l => this.cheap(t, l)[0]); if (!c) return false;
    await this.take(t, c); const was = await this.played(t, c, 'dodge', [], resp); await this.settle(t, c); await this.ev('miss', {p: t}); await this.done(t, c, 'dodge', was, resp); return true;
  }
  /* 需要打出【突袭】时 */
  async needHit(t, title, ai = () => true) {
    const c = await this.respond(t, title, c => this.isHit(t, c), l => ai() ? this.cheap(t, l)[0] : null); if (c) { await this.sayHit(t, c); await this.take(t, c); await this.played(t, c, 'hit', [], true); await this.settle(t, c); await this.done(t, c, 'hit', null, true); return true; }
    if (t.eq.w?.k === 'spear' && t.hand.length >= 2) { const cs = await this.chooseCards(t, {title: title + '（【并蒂枪】：用两张手牌代替）', list: t.hand, min: 2, max: 2, opt: true, ai: () => ai() && t.hp <= 2 ? this.cheap(t, t.hand).slice(0, 2) : []}); if (cs.length === 2) { await this.takeAll(t, cs); this.disc.push(...cs); await this.skill(t, '并蒂枪', '两张手牌当【突袭】打出'); return true; } }
    return false;
  }
  async attack(src, ts, o = {}) { o = {...o}; const r = await this.virtual(src, 'hit', ts, () => this.strike(src, ts, o)); await this.hitOver(src, o.ts, r); return r; }
  /* 一张突袭（包括视为使用的）整个结算结束后。ts 是最后还算数的目标，被取消的不在里面 */
  async hitOver(src, ts, res) { if (!this.over) await this.all('hitEnd', src, ts || [], (res || []).some(Boolean)); }
  /* 突袭的结算。先对全部目标走完一个时机，再走下一个，顺序照官方规则：
     使用时 → 指定目标时 → 成为目标时（可以取消）→ 指定目标后 → 成为目标后 → 逐个目标结算
     o.far：为真表示没有距离限制，或列出哪些目标没有。结束后 o.ts 是最后的目标 */
  async strike(src, ts, o = {}) {
    ts = o.ts = ts.slice(); // onHitUse 里可以往 ts 加目标
    const res = [], w = () => src.eq.w?.k, all = {pierce: false, mute: false, far: Array.isArray(o.far) ? o.far.slice() : []}; let dmg = 1 + (o.dmg || 0); if (src.t.edge === 1) { src.t.edge = 2; dmg++; }
    for (const s of src.sk.slice()) if (s.onHitUse) dmg += await s.onHitUse(this, src, ts, all) || 0;
    let nat = o.cards?.length === 1 ? o.cards[0].nat : null; if (!nat && w() === 'fan' && await this.yes(src, '【赤羽扇】：将这张【突袭】变成火【突袭】？', () => ts.every(t => t.eq.a?.k !== 'robe' || true))) nat = 'F';
    const col = o.cards?.length ? (o.cards.every(red) ? 'red' : o.cards.every(c => !red(c)) ? 'black' : null) : null;
    /* 对每个目标各记一份：dmg 加伤，mute 不可被响应，pierce 无视防具，lock 不可被取消 */
    const mod = new Map(ts.map(t => [t, {dmg: 0, mute: all.mute, pierce: all.pierce, lock: false}])), on = t => src.alive && t.alive && !this.over;
    for (const t of ts.slice()) if (on(t)) await this.each(src, 'aiming', t, ts, mod.get(t));
    for (const t of ts.slice()) if (on(t) && !mod.get(t).lock && await this.spared(t, src, 'hit', o.far === true || src.t.far || all.far.includes(t))) ts.splice(ts.indexOf(t), 1);
    if (o.used && ts.length === 1 && on(ts[0])) for (const t of await this.extra(src, 'hit', o.cards[0], ts)) { mod.set(t, {dmg: 0, mute: all.mute, pierce: all.pierce, lock: false}); ts.push(t); await this.each(src, 'aiming', t, ts, mod.get(t)); if (on(t) && !mod.get(t).lock && await this.spared(t, src, 'hit', o.far === true || src.t.far)) ts.splice(ts.indexOf(t), 1); }
    for (const t of ts.slice()) if (on(t)) { this.harm(o.tag || o.by || src, t, 1); /* tag、by：替人指定目标的那一位 */ await this.each(src, 'onAim', t, ts, mod.get(t)); if (on(t) && w() === 'twin' && (src.sex !== t.sex || this.any(src, 'allSex') || this.any(t, 'allSex'))) await this.twinAsk(src, t); }
    for (const t of ts.slice()) if (on(t)) await this.each(t, 'aimed', src);
    for (const t of ts) {
      if (this.over || !src.alive) break; if (!t.alive) continue;
      const plus = mod.get(t), pow = dmg + plus.dmg, mute = src.t.charm === t || plus.mute; if (src.t.charm === t) src.t.charm = null;
      if (o.cards?.length && ts.length === 1 && await this.anyA(t, 'void', src, 'hit')) { res.push(false); continue; }
      if (this.any(t, 'immune', src, nat)) { const s = t.sk.find(s => s.immune?.(this, t, src, nat)); await this.note(t, s.n, '普通【突袭】无效'); this.log(`${nat ? '' : '普通'}【突袭】对${this.nm(t)}无效`); await this.ev('block', {p: t}); res.push(false); continue; }
      const pierce = w() === 'blade' || plus.pierce, arm = pierce ? null : t.eq.a?.k;
      if ((arm === 'wood' && col === 'black') || (arm === 'cape' && !nat)) { this.log(`${this.nm(t)}的【${CD.KINDS[arm].n}】令【突袭】无效`); await this.ev('block', {p: t}); res.push(false); continue; }
      let hit = mute || !await this.needDodge(t, `${src.n}对你使用${nat ? CD.NAT[nat] : ''}【突袭】${pow > 1 ? `（伤害 ${pow}）` : ''}，打出【闪身】？`, pierce, 'use');
      if (!hit) { await this.each(src, 'onMiss', t); if (!src.alive || !t.alive || this.over) { res.push(false); continue; }
        if (w() === 'axe') { const l = this.cards(src).filter(c => c !== src.eq.w), cs = l.length < 2 ? [] : await this.chooseCards(src, {title: '【破岩斧】：弃两张牌，令【突袭】仍然造成伤害？', list: l, min: 2, max: 2, opt: true, ai: () => { const x = this.cheap(src, l).slice(0, 2); return this.att(src, t) >= .8 && (t.hp <= pow || this.val(src, x[1]) < 4.5) ? x : []; }}); if (cs.length === 2) { await this.discard(src, cs); hit = true; } }
        else if (w() === 'sabre') { const c = await this.respond(src, `【回澜刀】：对${t.n}再使用一张【突袭】？`, c => this.isHit(src, c), l => this.att(src, t) >= .8 ? this.cheap(src, l)[0] : null); if (c) await this.sayHit(src, c); if (c) await this.use(src, c, [t], {as: 'hit', free: true, far: true}); } }
      if (!hit || this.over || !src.alive || !t.alive) { res.push(false); continue; }
      if (w() === 'frost' && this.cards(t).length && await this.yes(src, `【凝霜刃】：防止对${t.n}的伤害，改为弃掉其两张牌？`, () => t.hp > pow + 1 && this.cards(t).length >= 2 && this.att(src, t) >= .8)) { await this.takeSome(src, t, 2, n => `【凝霜刃】：依次弃掉${t.n}的${n}张牌`, c => this.discard(t, [c])); res.push(false); continue; }
      const d = await this.damage(t, pow + (w() === 'maul' && !t.hand.length ? 1 : 0), src, {pierce, nat, card: 1}); res.push(d > 0); if (d > 0 && o.tag) o.tag.v.guard = Math.min(2, (o.tag.v.guard || 0) + 1);
      if (d > 0 && src.alive && !this.over) { await this.each(src, 'onHit', t, o);
        const ms = [t.eq.p, t.eq.m].filter(Boolean); if (w() === 'bow' && t.alive && ms.length) { const x = await this.chooseCards(src, {title: `【望潮弓】：弃掉${t.n}的一张信物？`, list: ms, min: 1, max: 1, opt: true, ai: () => [ms[0]]}); await this.discard(t, x); } }
    }
    if (src.alive && !this.over) await this.each(src, 'hitDone', res.some(Boolean), ts);
    return res;
  }
  async twinAsk(src, t) { const c = await this.respond(t, `${src.n}的【双股刃】：弃一张手牌，否则对方摸一张牌`, () => true, l => this.att(t, src) > -.8 && t.hand.length > 2 && this.val(t, this.cheap(t, l)[0]) < 4.5 ? this.cheap(t, l)[0] : null); if (c) await this.discard(t, [c]); else await this.draw(src, 1); }
  /* poll：一张牌对好几个目标逐个询问时，这些询问共用的记号，界面据此“这张锦囊不再问” */
  async nullified(src, t, k, bad, poll) {
    let on = true;
    for (let i = 0; i < 6; i++) { let hit = null;
      for (const q of this.order(this.cur || src)) {
        const c = await this.respond(q, on ? `${src === t ? '' : src.n + '的'}【${CD.KINDS[k].n}】即将对${t === q ? '你' : t.n}生效，打出【拨雾】抵消？` : `【拨雾】即将抵消对${t === q ? '你' : t.n}的【${CD.KINDS[k].n}】，打出【拨雾】反制？`,
          c => this.kind(q, c) === 'clear' || !!this.any(q, 'asClear', c), l => {
            const a = this.att(q, t), sev = {snatch: .55, toss: .45, duel: .45, blaze: .25, borrow: .3, tide: .4, din: .4, fog: .95, famine: .8, storm: .5, lantern: .3, salve: .35, dig: .2, market: .1, cable: .1}[k] || .3;
            let w = bad ? (a < -.7 ? sev + (t.hp <= 1 && /tide|din|duel|blaze/.test(k) ? .5 : 0) : 0) : (a > .7 ? sev : 0); if (!on) w = (bad ? a > .7 : a < -.7) ? .6 : 0; if (q === src && src !== t && on) w = 0;
            if (this.trace) this.hint(w ? `${t === q ? '这牌冲着自己来' : CD.regard(t, a)}，这张牌值得拦的程度 ${sev}，出【拨雾】的机会是 ${Math.round(Math.min(1, w) * 100)}%，掷骰决定` : t === q ? '不值得拦' : `${CD.regard(t, a)}，不去拦`);
            return this.R() < w ? this.cheap(q, l)[0] : null; }, 'clear', poll);
        if (c) { hit = [q, c]; break; } }
      if (!hit) break; const [q, c] = hit; await this.take(q, c); if (this.any(q, 'asClear', c) && c.k !== 'clear') q.r.usedClear = 1;
      const was = await this.played(q, c, 'clear', [], 'use'); await this.settle(q, c); await this.done(q, c, 'clear', was, 'use'); if (bad === on) this.help(q, t, .5); else this.harm(q, t, .3); on = !on; }
    return !on;
  }
  /* 拼点：双方各出一张手牌比点数，返回 1 / 0 / -1 */
  async contest(p, t) {
    const bonus = this.sum(p, 'contestUp'), bt = this.sum(t, 'contestUp');
    const ai = q => () => (this.hint('挑点数大又不值钱的：点数减去这张牌价值的 0.7 倍，取最高'), [q.hand.slice().sort((a, b) => (b.h - VALof(b) * .7) - (a.h - VALof(a) * .7))[0]]), VALof = c => VAL[c.k] ?? EQV[c.k];
    const [a] = await this.chooseCards(p, {title: `与${t.n}拼点，出一张手牌`, list: p.hand, min: 1, ai: ai(p)});
    const [b] = await this.chooseCards(t, {title: `${p.n}与你拼点，出一张手牌`, list: t.hand, min: 1, ai: ai(t)});
    if (!a || !b) return 0; const bane = [[p, a], [t, b]].filter(([q, c]) => c.k === 'poison'); await this.take(p, a, true); await this.take(t, b, true); this.disc.push(a, b);
    const x = Math.min(13, a.h + bonus), y = Math.min(13, b.h + bt), r = Math.sign(x - y); this.log(`拼点：${p.n} ${x}${bonus ? '（含加成）' : ''}，${t.n} ${y}${bt ? '（含加成）' : ''}`); await this.ev('contest', {p, q: t, a, b, r}); this.lastA = a; for (const [q, c] of bane) await this.bane(q, [c]); return r;
  }
  /* 视为使用一张锦囊牌 */
  async tactic(p, c, k, ts, far) { return this.virtual(p, k, ts, () => this.trick(p, c, k, ts, far)); }
  async trick(p, c, k, ts, far) {
    const bad = !/dig|lantern|market|salve/.test(k); ts = ts.slice(); for (const t of ts.slice()) if (await this.spared(t, p, k, far)) ts.splice(ts.indexOf(t), 1); if (!ts.length) return;
    if (c && ts.length === 1 && !DELAY.test(k)) for (const t of await this.extra(p, k, c, ts)) if (!await this.spared(t, p, k, far)) ts.push(t);
    if (DELAY.test(k)) { const t = ts[0]; if (t !== p) { this.harm(p, t, .7); if (await this.anyA(t, 'void', p, k)) return; } if (!t.alive) return; t.judge.push({c, k}); c.held = true; await this.ev('mark', {p: t}); return; }
    let pool = null; if (k === 'market') { const n = this.alive().length; if (!this.need(n)) return; pool = Array.from({length: n}, () => this.top()); this.log('【开市】亮出 ' + pool.map(x => this.cn(x)).join('、')); await this.ev('pool', {p, cs: pool.slice()}); }
    const poll = ts.length > 1 ? {} : null;
    for (const t of ts) {
      if (this.over || (!p.alive && !pool)) break; if (!t.alive) continue;
      if ((k === 'tide' || k === 'din') && t.eq.a?.k === 'cape') { this.log(`${this.nm(t)}的【蓑衣】令【${CD.KINDS[k].n}】无效`); continue; }
      if (bad && ts.length === 1 && k !== 'cable' && t !== p) this.harm(p, t, /snatch|toss/.test(k) && t.judge.some(j => jk(j) !== 'storm') ? 0 : .7);
      if (ts.length === 1 && t !== p && await this.anyA(t, 'void', p, k)) continue;
      if (await this.nullified(p, t, k, bad, poll)) continue; if (!t.alive || !p.alive && !pool || this.over) continue;
      if (k === 'dig') await this.draw(t, 2);
      else if (k === 'snatch') { const x = await this.pickFrom(p, t, `【暗渡】：获得${t.n}的一张牌`, true); if (x) { const pub = !t.hand.includes(x); if (t.judge.some(j => j.c === x)) this.help(p, t, .8); await this.steal(p, t, x); this.log(`${this.nm(p)}获得${this.nm(t)}的${pub ? this.cn(x) : '一张手牌'}`); await this.ev('move', {from: t, to: p, n: 1}); } }
      else if (k === 'toss') { const x = await this.pickFrom(p, t, `【掀摊】：弃掉${t.n}的一张牌`, true); if (x) { if (t.judge.some(j => j.c === x)) this.help(p, t, .8); await this.discard(t, [x]); } }
      else if (k === 'duel') { let a = t, b = p; while (a.alive && b.alive && !this.over) { const me = a, foe = b; if (!await this.needHit(a, `与${b.n}【对峙】，打出【突袭】？`, () => { const a = this.att(me, foe); this.hint(a > -.8 ? `不当${foe.n}是同伴，有【突袭】就跟` : me.hp <= 1 ? '只剩 1 点体力，只能跟' : `当${foe.n}是同伴，不跟`); return a > -.8 || me.hp <= 1; })) { await this.damage(a, 1, b, {card: 1}); break; } [a, b] = [b, a]; } }
      else if (k === 'blaze') { const [x] = await this.chooseCards(t, {title: `${p.n}的【照影】：亮出一张手牌`, list: t.hand, min: 1, ai: () => [t.hand[this.R() * t.hand.length | 0]]}); if (!x) continue; this.log(`${this.nm(t)}亮出${this.cn(x)}`); await this.ev('show', {p: t, c: x}); const d = await this.respond(p, `【照影】：弃一张${CD.SUITS[x.s]}花色的手牌，对${t.n}造成 1 点火焰伤害？`, y => y.s === x.s, l => { const y = this.cheap(p, l)[0]; return this.val(p, y) < 6 || t.hp <= 1 ? y : null; }); if (d) { await this.discard(p, [d]); await this.damage(t, 1, p, {nat: 'F', card: 1}); } }
      else if (k === 'borrow') { const w = t.eq.w; if (!w) continue; const l = this.others(t).filter(x => this.inR(t, x)); if (!l.length) continue; const v = await this.chooseTarget(p, `【借桨】：令${t.n}对谁使用【突袭】？`, l, l => this.foes(p, l)[0] || l.filter(x => x !== p)[0]);
        const h = await this.respond(t, `${p.n}的【借桨】：对${v.n}使用【突袭】，否则交出【${CD.KINDS[w.k].n}】`, x => this.isHit(t, x), l => this.att(t, v) > 0 ? this.cheap(t, l)[0] : null); if (h) await this.sayHit(t, h); if (h) await this.use(t, h, [v], {as: 'hit', free: true}); else if (t.eq.w && p.alive) { this.log(`${this.nm(p)}获得${this.cn(t.eq.w)}`); await this.steal(p, t, t.eq.w); await this.ev('move', {from: t, to: p, n: 1}); } }
      else if (k === 'market') { if (!pool.length) break; const [x] = await this.chooseCards(t, {title: '【开市】：拿走一张牌', list: pool, min: 1, ai: () => [this.cheap(t, pool).pop()]}); pool.splice(pool.indexOf(x), 1); this.give(t, x); this.log(`${this.nm(t)}拿走${this.cn(x)}`); await this.ev('take', {p: t, c: x, left: pool.length}); }
      else if (k === 'tide') { if (!await this.needDodge(t, '【涨潮】来袭，打出【闪身】？')) await this.damage(t, 1, p, {card: 1}); }
      else if (k === 'din') { if (!await this.needHit(t, '【鼓噪】来袭，打出【突袭】？')) await this.damage(t, 1, p, {card: 1}); }
      else if (k === 'lantern') await this.heal(t, 1);
      else if (k === 'salve') { await this.heal(t, 1, t === p ? null : p); const [x] = await this.chooseCards(t, {title: '【敷药】：弃掉一张【毒菇】？这样弃掉不失去体力。', list: t.hand.filter(c => c.k === 'poison'), min: 1, max: 1, opt: true, ai: () => this.any(t, 'keepBane') ? [] : [t.hand.find(c => c.k === 'poison')]}); if (x) await this.discard(t, [x], true); }
      else if (k === 'cable') { t.link = !t.link; this.log(`${this.nm(t)}${t.link ? '横置' : '重置'}`); await this.ev('mark', {p: t}); }
    }
    if (pool) this.disc.push(...pool);
  }

  /* ---------- 回合 ---------- */
  async play(p) {
    await this.all('seePlay', p); await this.each(p, 'playStart');
    for (let i = 0; i < 60 && p.alive && !this.over; i++) {
      this.step++; const a = await this.ask(p, {t: 'play', ai: () => this.hard ? CD.think(this, p) : this.aiPlay(p), none: null}); if (!a || a.end) break;
      if (a.skill) { const s = this.actives(p).find(s => s.id === a.skill); if (s && this.skillOk(p, s)) await this.ev('cast', {p, n: s.n}), await s.act.run(this, p, a.cards || [], a.targets || []); }
      else { const sp = this.spec(p, a.card); if (p.hand.includes(a.card) && this.usable(p, a.card)) await this.use(p, a.card, sp.auto ? sp.list : a.targets); else break; }
      await this.ev('idle');
    }
    this.step++; await this.playDone(p);
  }
  async playDone(p) { if (p.alive && !this.over) await this.each(p, 'playEnd'); if (p.alive && !this.over) await this.all('seePlayEnd', p); }
  /* 主动技现在能不能发动：条件满足，而且要选目标的至少有一个人可选 */
  skillOk(p, s) { return !!s.act && (!s.act.can || !!s.act.can(this, p)) && this.hasTarget(p, s); }
  hasTarget(p, s) { const t = s.act.targets; if (!t) return true; const min = typeof t.min === 'function' ? t.min(this, p, []) : t.min; return !min || this.alive().some(q => t.f(this, p, q)); }
  async turn(p) {
    this.cur = p; this.turnNo++; this.phase(p.stun ? '' : 'start'); for (const q of this.ps) q.t = {}; this.log(`—— ${p.n}的回合 ——`, 'turn', {p: p.i, hp: this.ps.map(q => !q.alive ? 0 : q.veil ? 99 : q.hp) /* 隐匿的体力不公开，写 99，走势图按满体力画 */}); await this.ev('turn', {p});
    if (p.stun) { await this.turnOver(p, '翻回正面，跳过这个回合'); return; }
    await this.debut(p);
    // 回合开始阶段：先是“回合开始时”的技能（早于其他人的、自己的、大家的），再是“准备阶段”的技能
    await this.all('seeTurn', p); await this.each(p, 'turnStart'); if (!p.alive || this.over) return; await this.all('seeStart', p); if (!p.alive || this.over) return; await this.each(p, 'prep'); if (!p.alive || this.over) return;
    let skip = false, noDraw = false;
    this.phase('judge'); if (!this.any(p, 'noJudge')) for (const j of p.judge.slice().reverse()) { // 判定阶段：后放的先判
      if (!p.alive || this.over) return; const c = j.c, k = jk(j), i = p.judge.indexOf(j); if (i < 0) continue; p.judge.splice(i, 1); await this.ev('judge', {p, c, k}); const off = await this.nullified(p, p, k, true); let away = true, r = off ? 'off' : 'safe', f = null, to = null;
      if (!off) { f = await this.flip(p, CD.KINDS[k].n); if (this.over) { this.disc.push(c); return; }
        if (k === 'fog') { if (f.s !== 0) { skip = true; r = 'hit'; this.log(`${this.nm(p)}困在雾里，跳过出牌阶段`); await this.ev('lost', {p, k: 'skip-play'}); } } else if (k === 'famine') { if (f.s !== 3) { noDraw = true; r = 'hit'; this.log(`${this.nm(p)}断了炊，跳过摸牌阶段`); await this.ev('lost', {p, k: 'skip-draw'}); } }
        else if (f.s === 2 && f.h >= 2 && f.h <= 9) { this.disc.push(c); await this.ev('judged', {p, c, k, f, r: 'hit'}); await this.damage(p, 3, null, {nat: 'T'}); continue; }
        if (k !== 'storm') await this.ev('judged', {p, c, k, f, r});
        if (k === 'fog' && f.s === 0 || k === 'famine' && f.s === 3) for (const q of this.order(p)) if (away && q.alive && await this.anyA(q, 'seePass', p, c, k)) away = false; }
      if (k === 'storm') { const q = this.others(p).find(q => !q.judge.some(j => jk(j) === 'storm')) || p; q.judge.push({c, k}); away = false; to = q; this.log(`【滚雷】移到${this.nm(q)}处`); }
      if (off || k === 'storm') await this.ev('judged', {p, c, k, f, r, to});
      if (away) this.disc.push(c); }
    if (!p.alive || this.over) return;
    this.phase('draw'); if (!noDraw) { await this.each(p, 'drawStart'); await this.draw(p, 2 + this.sum(p, 'drawN')); } if (!skip && this.any(p, 'noPlay')) { skip = true; this.log(`${this.nm(p)}跳过出牌阶段`); } if (!skip && p.alive && !this.over) { this.phase('play'); await this.play(p); }
    await this.after(p);
  }
  /* 出牌阶段之后：弃牌阶段、结束阶段 */
  async after(p) {
    if (!p.alive || this.over) return;
    this.phase('drop'); let n = 0; if (!this.any(p, 'noDiscard')) await this.each(p, 'preDiscard'); if (!p.alive || this.over) return; this.inDiscard = true; if (!this.any(p, 'noDiscard')) { n = Math.max(0, p.hand.length - this.handLimit(p)); if (n) await this.discard(p, await this.chooseCards(p, {title: `手牌超过上限，弃 ${n} 张`, list: p.hand, min: n, max: n, ai: () => this.cheap(p, p.hand).slice(0, n)})); }
    this.inDiscard = false; if (!p.alive || this.over) return; await this.each(p, 'afterDiscard', n); if (!p.alive || this.over) return; const cs = p.t.dropped; delete p.t.dropped; /* 之后可能洗牌，别再记着这几张 */ if (cs && !this.any(p, 'noDiscard')) await this.all('seeDrop', p, cs); if (!p.alive || this.over) return;
    // 回合结束阶段：先是“结束阶段”的技能，再是“回合结束时”的技能
    this.phase('finish'); await this.ev('phase'); await this.each(p, 'end'); if (!p.alive || this.over) return; await this.all('turnEnd', p);
  }
  async run() {
    for (const p of this.ps) for (let i = 0; i < 4; i++) p.hand.push(this.top()); await this.ev('start'); for (const p of this.order(this.ps.find(p => p.role === 'keeper'))) await this.passBane(p, p.hand.slice()); await this.all('start');
    const k = this.ps.findIndex(p => p.role === 'keeper');
    while (!this.over) {
      this.round++; for (const q of this.ps) q.r = {}; this.step++; this.log(`第 ${this.round} 轮`, 'round'); await this.ev('round'); await this.all('roundStart');
      for (let i = 0; i < this.ps.length && !this.over; i++) { const p = this.ps[(k + i) % this.ps.length]; if (p.alive) await this.turn(p); }
    }
    this.step++; this.log(this.over.why, 'end'); await this.ev('over'); return this;
  }

  /* ---------- 电脑的判断（只用公开信息和自己的身份） ---------- */
  harm(a, t, w) { if (a === t || a.role === 'keeper') return; const s = this.sus[t.i]; const d = t.role === 'keeper' ? 1.4 : s > 1 ? -.7 : s < -1 ? .7 : 0; this.sus[a.i] = Math.max(-5, Math.min(5, this.sus[a.i] + d * w)); }
  help(a, t, w) { if (a === t || a.role === 'keeper') return; const s = this.sus[t.i]; const d = t.role === 'keeper' ? -1.4 : s > 1 ? .7 : s < -1 ? -.7 : 0; this.sus[a.i] = Math.max(-5, Math.min(5, this.sus[a.i] + d * w)); }
  /* 正数是敌人，负数是同伴 */
  att(p, q) {
    if (p === q) return -5; const s = q.shown && q.role === 'snuff' ? 5 : q.m.safe && p.role === 'snuff' ? -5 : this.sus[q.i], left = r => this.ps.filter(x => x.alive && x.role === r).length; // 出局者身份公开，存活人数可推
    const rb = left('snuff'), gd = left('guard'), key = q.role === 'keeper';
    if (p.role === 'snuff') return key ? 3 : s < -1 ? 2 : s > 1 ? -2 : (this.round >= 4 ? .5 : .2);
    if (p.role === 'loner') {
      if (!rb) return key ? (this.alive().length > 2 ? -1.2 : 5) : 2.5;
      if (rb >= gd + 1) return key ? -1.5 : s > 1 ? 2.2 : s < -1 ? -1 : .3;
      return key ? -.9 : s < -1 ? 1.5 : s > 1 ? 1 : .4;
    }
    if (key) return -3;
    if (!rb) { const o = this.alive().filter(x => x !== p && x.role !== 'keeper'); if (o.length === 1) return 3; const m = Math.max(...o.map(x => this.sus[x.i])); return s >= m - .01 ? 1.6 : -.5; }
    return s > 1 ? 2.5 : s < -1 ? -2 : .2;
  }
  val(p, c) { const k = this.kind(p, c); if (k === 'poison') return !p.hand.includes(c) || this.any(p, 'keepBane') ? -3 : p.hp <= 1 ? 20 : VAL.poison; // 留着占一格，弃掉掉 1 点体力
    let v = VAL[k] ?? EQV[k] - (p.eq[CD.KINDS[k].slot] ? 1 : 0); if ((k === 'hit' || k === 'dodge') && p.hand.filter(x => this.kind(p, x) === k).length > 1) v -= 1.4; return v; }
  cheap(p, l) { return l.slice().sort((a, b) => this.val(p, a) - this.val(p, b)); }
  /* 有多想打 t：越恨、越脆越高。挑目标时再加 0～0.8 的随机数 */
  aim(p, t) { return this.att(p, t) * 2 - t.hp - t.shield - t.hand.length * .35 - (t.eq.a ? .5 : 0) + (this.any(p, 'pref', t) || 0) + (p.role === 'snuff' && t.role === 'keeper' ? 1 : 0); }
  foes(p, l) { return (l || this.others(p)).filter(t => t !== p && this.att(p, t) >= .8).map(t => [this.aim(p, t) + this.R() * .8, t]).sort((a, b) => b[0] - a[0]).map(x => x[1]); }
  pals(p) { return this.others(p).filter(t => this.att(p, t) <= -.8).sort((a, b) => a.hp + a.shield - b.hp - b.shield); }
  /* only 写了牌，就只在这几张里选，不看技能；牌不必在手里 */
  aiPlay(p, only) {
    let best = null; const add = (s, a) => { if (this.trace) this.trace.list.push([s, a]); if (!best || s > best[0]) best = [s, a]; };
    for (const c of only || p.hand) {
      if (!this.usable(p, c)) continue; const k = this.kind(p, c), K = CD.KINDS[k], sp = this.spec(p, c, k), f = sp.auto ? [] : this.foes(p, sp.list), one = f[0], b = this.any(p, 'orderBonus', c) || 0, go = (s, t) => add(s + b, {card: c, targets: t || []});
      if (K.type === 'e') { const o = p.eq[K.slot]; if (this.any(p, 'noEquip', c)) continue; if (!o || EQV[k] > EQV[o.k] || this.any(p, 'loveEq', c)) go(90); }
      else if (k === 'storm') { const n = this.others(p).slice(0, 3); if (n.filter(t => this.att(p, t) >= .8).length >= 2) go(8); }
      else if (k === 'dig' || k === 'market') go(95);
      else if (k === 'soup') go(p.hp <= 2 ? 88 : 12);
      else if (k === 'snatch' || k === 'toss') { const pal = sp.list.find(t => this.att(p, t) <= -.8 && t.judge.some(j => jk(j) !== 'storm')), e = f.find(t => this.cards(t).length); if (pal) go(87, [pal]); else if (e) go(k === 'snatch' ? 86 : 84, [e]); }
      else if (k === 'fog' || k === 'famine') { const t = f.slice().sort((a, b) => k === 'fog' ? b.hand.length - a.hand.length : a.hand.length - b.hand.length)[0]; if (t) go(k === 'fog' ? 70 : 69, [t]); }
      else if (k === 'duel') { const h = p.hand.filter(x => this.kind(p, x) === 'hit').length, t = f.filter(t => !t.veil && (t.hand.length <= 2 || h >= 2))[0]; if (t) go(50, [t]); }
      else if (k === 'blaze') { const l = f.filter(t => !t.veil); if (l[0] && p.hand.length >= 3) go(48, [l.find(t => t.eq.a?.k === 'cape') || l[0]]); }
      else if (k === 'borrow') { const t = f.find(t => this.others(t).some(x => x !== p && this.inR(t, x))); if (t) go(85, [t]); }
      else if (k === 'cable') { const l = f.filter(t => !t.link).slice(0, 2), hot = p.hand.some(x => x.nat || x.k === 'blaze') || p.eq.w?.k === 'fan'; if (hot && l.length === 2) go(64, l); else go(82, []); }
      else if (k === 'tide' || k === 'din') { let s = 0; for (const t of sp.list) { const a = this.att(p, t); s += (a > 0 ? a : a * 1.2) * (t.hp <= 1 ? 2 : 1) * (t.eq.a?.k === 'cape' ? 0 : 1); } if (s > 1) go(60); }
      else if (k === 'lantern') { let v = 0; for (const t of sp.list) v -= Math.sign(this.att(p, t)) * (Math.abs(this.att(p, t)) >= .8 ? 1 : .2); if (v > .5) go(p.hp <= 2 ? 87 : 45); }
      else if (k === 'salve') { const t = [p, ...this.pals(p)].filter(t => sp.list.includes(t)).sort((a, b) => a.hp - b.hp)[0]; if (t) go(t.hp <= 1 || p.hp <= 2 ? 88 : t.hp === 2 ? 58 : 30, [p.hp <= 2 && sp.list.includes(p) ? p : t]); }
      else if (k === 'edge') { const h = p.hand.find(x => this.kind(p, x) === 'hit' && this.usable(p, x)); if (h && this.foes(p, this.spec(p, h, 'hit').list).some(t => this.soft(p, t, h.nat))) go(56.5); }
      else if (k === 'hit') { const g = f.filter(t => this.soft(p, t, c.nat)).filter(t => p.eq.w?.k === 'blade' || !((t.eq.a?.k === 'cape' && !c.nat && p.eq.w?.k !== 'fan') || (t.eq.a?.k === 'wood' && !red(c)))); if (g[0]) go(55 - this.val(p, c) * .1, g.slice(0, sp.max)); }
    }
    if (!only) for (const s of this.actives(p)) if (this.skillOk(p, s)) { const a = s.act.ai(this, p); if (a) add(a.score, {skill: s.id, cards: a.cards || [], targets: a.targets || []}); }
    return best ? best[1] : {end: true};
  }
}
CD.Game = Game; CD.num = num; CD.EQV = EQV;
if (typeof module !== 'undefined') module.exports = CD;
})(typeof window !== 'undefined' ? window : globalThis);
