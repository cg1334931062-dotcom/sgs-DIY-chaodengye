(function () {
'use strict';
const CD = window.CD, {KINDS, ROLES, HEROES, HERO_IDS, ART, AUDIO: SND, SPEECH: VO, SUITS, num} = CD, $ = id => document.getElementById(id);
const store = {get(k, d) { try { return JSON.parse(localStorage.getItem('cdy-' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('cdy-' + k, JSON.stringify(v)); } catch (e) { /* 无痕模式下不保存 */ } }};
const opt = store.get('opt', {n: 8, hard: '', role: '', speed: 1, sound: true}); SND.set(opt.sound); for (const [k, v] of [['music', .7], ['fx', .7], ['voice', .8]]) SND.level(k, opt[k] ?? v); const rec = store.get('rec', {});
const SPEED = [['慢速', 1.5], ['中速', 1], ['快速', .4]], rate = () => net ? (rush ? .15 : .92) : SPEED[opt.speed][1]; // 联机时大家同速，比服务器略快一点，才不会越落越远
let G = null, me = null, req = null, sel = null, seats = [], auto = false, skipAll = false, feed = [], guess = {}, net = null, rush = false; /* net：联机时由 online.js 挂上，单人时为空；rush：画面落后了，快进追上 */ const mute = new WeakSet(); /* 点过“这张锦囊不再问”的那几轮拨雾询问 */
const FAC = CD.FAC, natIcon = c => c.nat ? `<em class="nat ${c.nat}">${CD.NAT[c.nat]}</em>` : c.gift ? '<em class="nat G">赠</em>' : '';
const RCOL = {keeper: '#a97a18', guard: '#2f8a69', snuff: '#b23a22', loner: '#6a5796'};
/* 小图标：线条，跟着文字颜色走 */
const IP = {on: 'M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11', off: 'M4 9v6h4l5 4V5L8 9zM17 9.5l5 5M22 9.5l-5 5', sun: 'M3 18h18M6 18a6 6 0 0 1 12 0M12 4v4M4.5 8.5l2.5 2.5M19.5 8.5L17 11', moon: 'M19 15A8 8 0 1 1 10 4a6.5 6.5 0 0 0 9 11z', map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14', book: 'M12 6c-2-1.6-5-2-9-2v14c4 0 7 .4 9 2 2-1.6 5-2 9-2V4c-4 0-7 .4-9 2zM12 6v14', hp: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z', shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', hand: 'M9 4h9a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM5 7v13h10', range: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 1v6M12 17v6M1 12h6M17 12h6', dist: 'M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', round: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l4 2', ppl: 'M9 5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 5.5a3 3 0 0 1 0 6M18 14.5c2.3.8 3.5 2.7 3.5 5.5', skill: 'M12 3l2.6 5.8 6.4.7-4.8 4.2 1.4 6.3L12 16.8 6.4 20l1.4-6.3L3 9.5l6.4-.7z', mark: 'M4 4h8l8 8-8 8-8-8zM8.5 8.5h.01', sword: 'M20 4L9 15M20 4h-4l-8 8M20 4v4l-8 8M5 12l7 7M8 16l-4 4', out: 'M4 11a8 8 0 1 1 16 0c0 2.6-1.2 4.2-3 5v4H7v-4c-1.8-.8-3-2.4-3-5zM9 10v2M15 10v2M12 17v3', flip: 'M4 9a8 8 0 0 1 14-3l2 2M20 3v5h-5M20 15a8 8 0 0 1-14 3l-2-2M4 21v-5h5', bolt: 'M13 2L5 13h6l-1 9 8-12h-6z', draw: 'M12 3v11M7 9.5l5 5 5-5M4 20h16', play: 'M12 21V9M7 13.5l5-5 5 5M4 4h16', drop: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', tap: 'M6 3l12 10h-6l3 7-3 1-3-7-3 3z', dice: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01', find: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L21 21', key: 'M3 6h18v12H3zM7 10h.01M12 10h.01M17 10h.01M8 14h8', ok: 'M4 12l5 6L20 6', no: 'M5 5l14 14M19 5L5 19', log: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4'};
const ic = k => `<svg class="ic i-${k}" viewBox="0 0 24 24" aria-hidden="true"><path d="${IP[k]}"/></svg>`;
const mark = (k, x = '') => `<span class="mk ${x}">${ART.mark(k)}</span>`, 
  hd = p => p.veil && (p === me || G && G.over) ? p.veil : p.h, /* 隐匿的角色登场前，只有自己看得到真身 */ fc = p => `<span class="fc" style="--f:${FAC[hd(p).fac]}">${ART.face(hd(p).id)}</span>`;
/* 身份目标画成图：打叉的是要击倒的，打勾的是要保住的 */
const goal = k => { const g = (r, t, x) => `<span class="g1 ${x}">${r ? mark(r) : `<span class="mk">${ic('ppl')}</span>`}<i>${ic(x)}</i><b>${t}</b></span>`, K = r => ROLES[r].n; return `<div class="goal">${{keeper: g('snuff', K('snuff'), 'no') + g('loner', K('loner'), 'no'), guard: g('keeper', K('keeper'), 'ok'), snuff: g('keeper', K('keeper'), 'no'), loner: g('', '先是其他人', 'no') + '<em>→</em>' + g('keeper', '最后掌灯人', 'no')}[k]}</div>`; };
/* 通用弹窗：左图右文 */
const say = (pic, title, body, row = X) => `<div class="dlg">${mark(pic, 'big')}<div><h2>${title}</h2>${body}</div></div>${row}`;
const stats = l => `<div class="sts">${l.filter(Boolean).map(([k, n, v]) => `<span>${ic(k)}${n}<b>${v}</b></span>`).join('')}</div>`;
const cardHTML = (c, x = '', tag = 'div', at = '') => `<${tag} class="card ${KINDS[c.k].type} ${x}" data-k="${c.k}" ${at}><span class="c1 s${c.s}"><b>${CD.rank(c.h)}</b><i>${SUITS[c.s]}</i></span>${natIcon(c)}${ART.icon(c.k)}<span class="cn">${KINDS[c.k].n}</span></${tag}>`;
/* 角色牌：职业字与体力在左上，称号和名字竖排，下方半透明技能框 */
const GEM = 'M13 6a5 5 0 1 0-6.5 4.8Q5.5 13 2 14.5 11 14 13 6z';
const gems = h => `<span class="gems">${Array.from({length: h.max || h.hp}, (_, i) => `<svg viewBox="0 0 15 16" class="${i < h.hp ? '' : 'off'}"><path d="${GEM}"/></svg>`).join('')}</span>`;
const faceHTML = h => `<span class="fac">${h.fac}</span>${gems(h)}<span class="side"><i>${h.title}</i><b>${h.n}</b></span>`;
/* 技能文字：技能类别和分支名加粗，选项各占一行 */
const skHTML = d => d.split('\n').map(t => `<p${/^[①②③]/.test(t) ? ' class="op"' : ''}>${t.replace(/^(锁定技|限定技|使命技|转换技|隐匿技|觉醒技|宗族技|蓄力技(（\d\/\d）)?)|成功：|失败：|弦月：|赤月：|^背水：|^[阳阴火水风]：/g, '<strong>$&</strong>').replace(/^([①②③])([零一两]项：)/, '$1<strong>$2</strong>')}</p>`).join('');
const textLen = h => h.skills.reduce((n, s) => n + s.d.length + 12 + 12 * (s.d.split('\n').length - 1), 0);
const heroCard = (h, own) => `<div class="hcard${textLen(h) > 225 ? ' dense' : ''}${textLen(h) > 330 ? ' packed' : ''}${textLen(h) > 440 ? ' jam' : ''}" style="--f:${FAC[h.fac]}">${ART.full(h.id)}${faceHTML(h)}<div class="txt">${h.skills.map(s => `<div class="sk${own && !own.includes(s) ? ' lost' : ''}"><b>${s.n}</b>${skHTML(s.d)}</div>`).join('')}<q>${h.line}</q><hr><footer><span>潮灯夜 · 原创 DIY</span><span>cdy-${h.no}</span></footer></div></div>`;
/* 故事面：和角色牌一样大，下方的技能换成来历。pin 表示地名可以点，去看那个地方 */
const HEART = {keeper: 1, snuff: 1, loner: 1}, heartIc = k => HEART[k] ? mark(k) : '<span class="mk q">?</span>';
/* 故事文字（world.js）会越写越长，首页载完才取。字符串里的 \\n 是分段 */
let PLACES, HEARTS, LORE, TALES, loreP = null;
const lore = () => loreP ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = $('lore').href; s.onload = () => { ({PLACES, HEARTS, LORE, TALES} = CD); ok(); }; s.onerror = () => { loreP = null; no(new Error('故事没取到')); }; document.head.append(s); });
const paras = s => s.split('\n').filter(Boolean).map(x => `<p>${x}</p>`).join('');
/* 卡面上只放得下一小段：长的截断，点“读全文”看完整的 */
const brief = id => { const s = TALES[id].past, long = s.length > 125 || s.includes('\n'); return `<div class="sx${long ? ' cut6' : ''}">${s.split('\n').filter(Boolean).join('')}</div>${long ? '<button class="more">读全文</button>' : ''}`; };
const taleRows = (h, pin) => { const T = TALES[h.id], P = PLACES[T.at], [m, say] = HEARTS[T.heart], at = `<img src="${ART.src('w-' + P.art)}" alt=""><span><em>住在</em><b>${P.n}</b></span>`; return `<div class="tr">${pin ? `<button class="at" data-at="${T.at}" aria-label="去看${P.n}">${at}</button>` : `<div class="at">${at}</div>`}<div class="at">${heartIc(m)}<span><em>平时的心思</em><b>${say}</b></span></div></div>`; };
const taleCard = (h, pin) => `<div class="hcard story" style="--f:${FAC[h.fac]}">${ART.full(h.id)}${faceHTML(h)}<div class="txt"><q>${h.line}</q>${brief(h.id)}${taleRows(h, pin)}</div></div>`;
/* 两端对齐：自己断行，挑各行最匀的断法，再把每行的富余摊到字间。各浏览器结果一致，字距不会忽大忽小 */
const HEADNO = /[，。；：、！？）】”〗]/, TAILNO = /[【（“〖]/, ASCII = /[\w+\-/]/;
function justify() {
  for (const p of document.querySelectorAll('.hcard .sk p:not(.set)')) {
    if (!p.offsetWidth) continue; const cs = getComputedStyle(p), em = parseFloat(cs.fontSize), op = p.classList.contains('op'), W = p.clientWidth - parseFloat(cs.paddingLeft), R = document.createRange(), C = []; p.style.whiteSpace = 'nowrap'; // 量字宽时先不换行，否则行尾的字会量错
    for (const n of [...p.childNodes]) { const t = n.nodeType === 3 ? n : n.firstChild; for (let i = 0; i < t.data.length; i++) { R.setStart(t, i); R.setEnd(t, i + 1); C.push([t.data[i], n.nodeName === 'STRONG', R.getBoundingClientRect().width]); } }
    p.style.whiteSpace = ''; const N = C.length, sum = [0], wide = c => c[2] > em * .9;
    for (let i = 0; i < N - 1; i++) { const [a, b] = [C[i], C[i + 1]]; if (wide(a) && wide(b) && (HEADNO.test(a[0]) ? HEADNO.test(b[0]) || TAILNO.test(b[0]) : TAILNO.test(a[0]) && TAILNO.test(b[0]))) a[3] = em / 2; } // 两个标点挨着时收掉半格
    for (const c of C) sum.push(sum[sum.length - 1] + c[2] - (c[3] || 0)); const hl = i => TAILNO.test(C[i][0]) && wide(C[i]) ? em / 2 : 0, hr = i => HEADNO.test(C[i][0]) && wide(C[i]) && !C[i][3] ? em / 2 : 0;
    const cut = i => i === N || !(HEADNO.test(C[i][0]) || TAILNO.test(C[i - 1][0]) || (ASCII.test(C[i][0]) && ASCII.test(C[i - 1][0]))), best = Array(N + 1).fill(null); best[N] = [0, N];
    for (let i = N - 1; i >= 0; i--) for (let j = i + 1; j <= N; j++) { if (!cut(j) || !best[j]) continue; const w = W + (op && !i ? em * 1.1 : 0) - (sum[j] - sum[i] - hl(i) - (j < N ? hr(j - 1) : 0)), k = w / Math.max(1, j - i - 1) / em; if (k < -.045) break; // 每个字最多挤掉半成
      const c = (j < N ? k * k * 1e4 * (k < 0 ? 3 : 1) : j - i < 3 ? 60 : Math.max(0, -k) ** 2 * 3e4) + best[j][0]; if (!best[i] || c < best[i][0]) best[i] = [c, j, j < N ? k : Math.min(0, k)]; }
    if (!best[0]) continue; let h = ''; for (let i = 0; i < N; i = best[i][1]) { const [, j, k] = best[i]; h += `<span style="letter-spacing:${k.toFixed(4)}em${hl(i) ? ';margin-left:-.5em' : ''}">${C.slice(i, j).map(c => { const t = c[3] ? `<i style="letter-spacing:${(k - .5).toFixed(4)}em">${c[0]}</i>` : c[0]; return c[1] ? `<strong>${t}</strong>` : t; }).join('').replace(/<\/strong><strong>/g, '')}</span>`; }
    p.classList.add('set'); p.innerHTML = h;
  }
}
const TUNE = {home: 'main', world: 'main', lobby: 'main', pick: 'heroes'}; // 哪一页放哪首歌；对局里不放歌
const show = id => { SND.song(TUNE[id] || ''); document.body.classList.toggle('play', id !== 'home'); document.body.classList.toggle('tall', id === 'game' || id === 'lobby' || (id === 'pick' && !all)); /* tall：手机要竖着用的页面 */ for (const s of ['home', 'pick', 'world', 'lobby', 'game']) $(s).hidden = s !== id; };
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------- 首页与选角色 ---------- */
$('scene').innerHTML = `<div>${ART.scene()}<i></i><i></i><i></i></div>`;
/* 首页先出来，再在空闲时备好后面要用的图；离开屏幕的角色图滚到才取 */
for (const [id, k] of [['btnRules', 'book'], ['btnWorld', 'map'], ['btnHeroes', 'ppl'], ['btnCards', 'hand']]) $(id).insertAdjacentHTML('afterbegin', ic(k));
/* 首页的五张角色牌：每次打开随机五名，职业尽量不同。中间一张是主角，过几秒换下一位；点两边的换到中间，点中间的看完整角色牌 */
let fanAt = 0, fanT = 0;
function fan() {
  const l = HERO_IDS.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; }
  const one = l.filter((x, i) => l.findIndex(y => HEROES[y].fac === HEROES[x].fac) === i), five = [...one, ...l.filter(x => !one.includes(x))].slice(0, 5); // 先每个职业各一名
  $('fan').innerHTML = five.map(id => `<button class="fcard" data-id="${id}" style="--f:${FAC[HEROES[id].fac]}"><img src="${ART.src('h-' + id)}" alt="">${faceHTML(HEROES[id])}<q>${HEROES[id].line}</q></button>`).join('');
  const F = $('fan'), n = five.length; let x0 = null, slid = false;
  [...F.children].forEach((b, i) => { b.onclick = () => { if (slid) { slid = false; return; } if (i !== fanAt) { turn(i); return; } sel1 = b.dataset.id; fac = word = $('find').value = ''; browse(); }; });
  /* 整张立绘比较大，轮到中间才取；下一位的提前取好 */
  const big = b => { if (b.dataset.big) return; b.dataset.big = 1; const m = new Image(); m.alt = ''; m.className = 'big'; m.onload = () => b.firstChild.after(m); m.src = ART.src('f-' + b.dataset.id); };
  const turn = k => { fanAt = (k + n) % n; [...F.children].forEach((b, i) => { const d = (i - fanAt + n + 2) % n - 2, h = HEROES[b.dataset.id]; b.style.setProperty('--i', d); b.style.setProperty('--k', Math.abs(d)); b.classList.toggle('on', !d); b.inert = Math.abs(d) > 1; b.setAttribute('aria-label', d ? `换成${h.n}` : `看${h.n}的角色牌`); }); big(F.children[fanAt]); wait(900).then(() => big(F.children[(fanAt + 1) % n])); clearInterval(fanT); fanT = setInterval(() => { if (!$('home').hidden && !document.hidden && !F.matches(':hover, :focus-within') && !matchMedia('(prefers-reduced-motion:reduce)').matches) turn(fanAt + 1); }, 6000); };
  F.onpointerdown = e => { x0 = e.clientX; slid = false; }; F.onpointercancel = () => { x0 = null; };
  F.onpointerup = e => { const dx = x0 === null ? 0 : e.clientX - x0; x0 = null; if (Math.abs(dx) > 30) { slid = true; turn(fanAt + (dx < 0 ? 1 : -1)); setTimeout(() => { slid = false; }, 60); } };
  turn(0);
}
/* 第一次点按就开始放歌，点哪里都算 */
for (const t of ['pointerup', 'keydown']) document.addEventListener(t, () => { if (opt.sound) SND.init(); }, {once: true, passive: true});
addEventListener('load', () => {
  wait(1200).then(SND.greet);
  wait(1200).then(lore).catch(() => {}); wait(2000).then(SND.load).catch(() => {});
  for (const b of $('optR').children) b.firstChild.innerHTML = b.dataset.v ? ART.mark(b.dataset.v) : ic('dice'); fan();
  ART.load([...HERO_IDS.slice(0, 24).map(id => 'h-' + id), 'cards', 'marks', 'back']);
  if ('serviceWorker' in navigator && location.hostname.endsWith('.github.io')) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(async () => { // 头一回打开时，把已经下载的也存起来
    await wait(4000); const c = await caches.open('cdy'), l = [...new Set(performance.getEntriesByType('resource').map(e => e.name))].filter(u => u.startsWith(location.origin) && u.includes('?v=')); for (const u of l) if (!await c.match(u)) await c.add(u).catch(() => {});
  }).catch(() => {});
});
/* 选身份时，下面一行直接写出这个身份要做什么 */
const aim = r => { $('aim').innerHTML = r ? `<b>${ROLES[r].n}</b>${ROLES[r].goal}` : '<b>随机</b>开局发一个身份，只有掌灯人公开'; };
function home() {
  VO.stop();
  show('home'); sky(0); const w = rec.w || 0, n = rec.n || 0; $('rec').hidden = !n; $('rec').innerHTML = `${n} 局 <b>${w}</b> 胜`; $('btnRules').classList.toggle('new', !n); setBtns();
  for (const [id, k] of [['optN', 'n'], ['optH', 'hard'], ['optR', 'role']]) for (const b of $(id).children) { const v = k === 'n' ? +b.dataset.v : b.dataset.v; b.className = v === opt[k] ? 'on' : ''; b.setAttribute('aria-pressed', v === opt[k]); b.onclick = () => { opt[k] = v; store.set('opt', opt); home(); };
    if (k === 'role') { b.lastChild.textContent = v ? `${CD.SETUPS[opt.n].filter(x => x === v).length} 名` : '都可能'; b.onpointerenter = e => { if (e.pointerType === 'mouse') aim(v); }; b.onpointerleave = () => aim(opt.role); } }
  aim(opt.role);
}
/* 选将：先发身份，再从候选里选一名（规则在 engine.js 的 CD.draft）。左边是候选，右边是整张角色牌。
   deals 记着还没开打的发牌，返回再进来还是同一批，不能靠反复进出换候选 */
const deals = {}; let deal = null, sel1 = '', all = false, side = 'card'; // all：正在看全部角色，不是选将
const NUM = ['', '一', '两', '三', '四', '五'];
function draft() {
  const key = opt.n + opt.role, fresh = !deals[key];
  if (fresh) { const roles = CD.SETUPS[opt.n].slice(); for (let i = roles.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [roles[i], roles[j]] = [roles[j], roles[i]]; } if (opt.role) { const i = roles.indexOf(opt.role); [roles[0], roles[i]] = [roles[i], roles[0]]; }
    const d = deals[key] = CD.draft(roles); d.key = key; d.at = d.no(0); if (d.lord) d.auto(0); }
  deal = window.__draft = deals[key]; all = false; pickPage(fresh);
}
function pickPage(fresh) {
  const role = deal.roles[0], n = deal.opts[0].length, K0 = HEROES[deal.heroes[deal.lord]] || (deal.heroes[deal.lord] ? CD.VEIL : null), K = K0 && role !== 'keeper' && K0.skills.some(s => s.tag === '隐匿技') ? CD.VEIL : K0; sel1 = deal.opts[0].includes(sel1) ? sel1 : deal.opts[0][0];
  show('pick'); $('pick').className = 'screen few n' + n; $('pickT').textContent = `从${NUM[n]}名里选一名`; $('setup').textContent = (opt.n === 8 ? '八人局' : '五人局') + (!deal.net && opt.hard ? '，困难' : ''); ART.load(deal.opts[0].map(id => 'f-' + id));
  $('lead').innerHTML = `<div data-ro="${role}">${mark(role)}<p>你是<b>${ROLES[role].n}</b></p></div>` + (K ? `<div data-h="${K.id}"><span class="fc" style="--f:${FAC[K.fac]}">${ART.face(K.id)}</span><p>掌灯人选了<b>${K.n}</b></p></div>` : `<div class="tx">${ic('eye')}<p>你先选，选完亮出，其他人再选</p></div>`) + seatRow(deal.at, opt.n);
  grid(); info(); VO.ready(deal.opts[0]); if (fresh) { reveal(role, n); VO.say(['n/open', 'n/role-' + role]); }
}
/* 座次：按行动顺序排成一排，头一个是掌灯人，自己那个亮起来。at 是自己的几号位 */
const seatRow = (at, n) => `<div class="no" data-no="${at}"><p>你是<b>${at} 号位</b></p><span class="nos" aria-hidden="true">${Array.from({length: n}, (_, i) => `<i class="${i + 1 === at ? 'on' : ''}">${i ? i + 1 : mark('keeper')}</i>`).join('')}</span></div>`;
function reveal(role, n) {
  const R = ROLES[role], k = role === 'keeper', cnt = {}; for (const r of deal.roles) cnt[r] = (cnt[r] || 0) + 1; const hint = (i, t) => `<p class="hint">${ic(i)}<span>${t}</span></p>`;
  modal(`<div class="rv" style="--c:${RCOL[role]}"><div class="rvp">${mark(role, 'huge')}</div><div class="rvb"><em>你的身份，坐 <b>${deal.at} 号位</b></em><h2>${R.n}</h2><p class="lead">${R.goal}。</p>${goal(role)}${rec.n ? '' : hint('ppl', k ? `你先从${NUM[n]}名角色里选一名。选完亮出，其他人再各从三名里选。` : `掌灯人已经从五名里选好角色并亮出。轮到你从${NUM[n]}名里选一名。`)}${!rec.n && opt.n === 8 ? hint('skill', `${k ? '开局你' : '掌灯人开局'}可以「明察」一名角色：看其是不是熄灯客，所有人都能看到结果。`) : ''}${rec.n ? '' : hint('eye', k ? '你的身份公开，由你先行动。其他人的身份要靠猜。' : '其他人的身份你不知道，他们也不知道你的。')}<div class="cnt">${Object.keys(ROLES).map(r => `<span class="${r === role ? 'on' : ''}">${mark(r)}${ROLES[r].n}<b>${cnt[r]}</b></span>`).join('')}</div><div class="row"><button class="ok" id="goo">去选角色</button></div></div></div>`, 'reveal', null);
  $('goo').onclick = close; $('goo').focus({preventScroll: true});
}
/* 全部角色：按职业筛，或搜名字、技能 */
let fac = '', word = '';
const FACS = Object.keys(FAC).filter(f => HERO_IDS.some(id => HEROES[id].fac === f)), hits = () => all ? HERO_IDS.filter(id => { const h = HEROES[id]; return (!fac || h.fac === fac) && (!word || (h.n + h.title + h.skills.map(s => s.n + s.d).join('')).includes(word)); }) : deal.opts[0];
function browse() {
  all = true; show('pick'); $('pick').className = 'screen lib'; if (!HEROES[sel1]) sel1 = HERO_IDS[0]; $('pickT').textContent = '全部角色'; $('setup').innerHTML = `${HERO_IDS.length} 名<button id="btnParade">看展览</button>`; $('btnParade').onclick = parade;
  $('facs').innerHTML = ['', ...FACS].map(f => `<button data-f="${f}" class="${f === fac ? 'on' : ''}" aria-pressed="${f === fac}"${f ? ` style="--f:${FAC[f]}"` : ''}>${f ? `<b>${f}</b>` : '全部'}<em>${f ? HERO_IDS.filter(id => HEROES[id].fac === f).length : HERO_IDS.length}</em></button>`).join('');
  for (const b of $('facs').children) b.onclick = () => { fac = b.dataset.f; browse(); }; grid(); info();
}
/* 人物展览：先放展览，点空白处退出，下面就是角色列表。内容在 show.js，点进来才取 */
let paradeP = null, paradeOff = false;
const soon = h => `<span class="soon" style="background-image:url(${ART.src('w-' + PLACES[h.at].art)})"><b>待加入游戏</b></span>`; // 还没做进游戏的人，立绘的位置
const paraded = () => paradeP ||= Promise.all([lore(), new Promise((ok, no) => { const s = document.createElement('script'); s.src = $('parade-js').href; s.onload = ok; s.onerror = no; document.head.append(s); })]).catch(e => { paradeP = null; throw e; });
addEventListener('load', () => setTimeout(() => paraded().catch(() => {}), 1500)); // 首页载完，趁空闲先取好文字，点进来不用等
function parade() {
  const box = $('parade'); SND.init(); paradeOff = false; box.innerHTML = `<i class="pbg" style="background-image:url(${ART.src('bg')})"></i><div class="pname"><b>同上灯楼</b><span>潮灯夜 · 人物展览</span></div><p class="phint">点击画面空白处退出展览</p>`; /* 内容没取到之前先放片名 */ box.hidden = false; box.onclick = () => { paradeOff = true; box.hidden = true; };
  paraded().then(() => { if (!paradeOff) CD.SHOW.play(box, {HEROES, FAC, ART, SND, PLACES, soon, read: id => tale(id), reading: () => !$('modal').hidden}); }, () => { box.hidden = true; });
}
function grid() {
  const l = hits(); $('heroes').innerHTML = (l.map(id => { const h = HEROES[id]; return `<button class="hero ${id === sel1 ? 'on' : ''}" data-id="${id}" aria-label="${h.n}" aria-pressed="${id === sel1}" style="--f:${FAC[h.fac]}">${ART.thumb(id)}${faceHTML(h)}</button>`; }).join('') || '<p class="none">没有符合的角色，换个字试试。</p>') + (all || l.length > 3 ? '' : l.map(id => `<div class="cmp" data-c="${id}">${HEROES[id].skills.map(k => `<div><b>${k.n}</b>${skHTML(k.d)}</div>`).join('')}</div>`).join('')); for (const x of $('heroes').querySelectorAll('.cmp')) x.onclick = () => { choose(x.dataset.c); SND.play('pick'); VO.enter(x.dataset.c); }; $('heroes').scrollTop = 0;
  for (const b of $('heroes').querySelectorAll('.hero')) b.onpointerenter = () => ART.load(['f-' + b.dataset.id]), b.onclick = () => { SND.init(); choose(b.dataset.id); SND.play('pick'); VO.enter(b.dataset.id); };
}
function choose(id) { sel1 = id; for (const x of $('heroes').querySelectorAll('.hero')) { const on = x.dataset.id === id; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); if (on) { const b = $('heroes'), t = x.offsetTop - b.offsetTop; if (t < b.scrollTop || t + x.offsetHeight > b.scrollTop + b.clientHeight - 20) b.scrollTop = t - (b.clientHeight - x.offsetHeight) / 2; } } info(); }
function info() {
  const h = HEROES[sel1], st = all && side === 'tale'; if (st && !TALES) { lore().then(info, () => { side = 'card'; info(); }); return; }
  $('heroInfo').innerHTML = `${all ? `<div class="wt" id="sideT">${[['card', '角色牌'], ['tale', '故事']].map(([k, n]) => `<button data-t="${k}" aria-pressed="${k === side}">${n}</button>`).join('')}</div>` : ''}${st ? taleCard(h, true) : heroCard(h)}<div class="brief"><header><b>${h.n}</b><em>${h.title}</em>${all ? '' : '<button class="btnTale">故事</button>'}<button id="btnBig">${st ? '读故事' : '看角色牌'}</button></header>${st ? `${brief(h.id)}${taleRows(h, true)}` : h.skills.map(s => `<div><b>${s.n}</b>${skHTML(s.d)}</div>`).join('')}</div>${all ? '' : `<div class="acts"><button id="btnRand" class="alt">${ic('dice')}随机</button><button class="alt btnTale">${ic('book')}故事</button><button class="go">就选这位</button></div>`}`; justify();
  if (all) for (const b of $('sideT').children) b.onclick = () => { side = b.dataset.t; info(); };
  else $('heroInfo').querySelector('.go').onclick = () => start(sel1), $('btnRand').onclick = () => { const l = hits().filter(id => id !== sel1); if (l.length) choose(l[Math.random() * l.length | 0]); SND.play('pick'); };
  for (const b of $('heroInfo').querySelectorAll('.btnTale, .more')) b.onclick = () => tale(sel1);
  bindAt($('heroInfo')); $('btnBig').onclick = () => { if (st) { tale(sel1); return; } modal(heroCard(h) + X, 'solo'); justify(); };
}
/* 读故事：左边立绘，右边正文，长短都行，正文自己滚动。给了 list 就能前后翻 */
function tale(id, list = [id]) {
  if (!TALES) { lore().then(() => tale(id, list), () => {}); return; }
  const h = HEROES[id] || CD.SHOW.GUESTS[id], T = TALES[id] || h, i = list.indexOf(id), to = d => list[(i + d + list.length) % list.length], many = list.length > 1, P = PLACES[T.at], [m, say] = HEARTS[T.heart], nav = (k, d, s) => `<button id="${k}" class="nv" aria-label="${d < 0 ? '上' : '下'}一名：${HEROES[to(d)].n}">${s}</button>`;
  modal(`<div class="read" tabindex="-1"><div class="pic" style="--f:${FAC[h.fac]}">${HEROES[id] ? ART.full(id) : soon(h)}<span class="fac">${h.fac}</span>${many ? nav('tp', -1, `<i>‹</i>${HEROES[to(-1)].n}`) + nav('tn', 1, `${HEROES[to(1)].n}<i>›</i>`) : ''}</div><article><header><h2>${h.n}</h2><em>${h.title}</em></header><q>${h.line}</q>${paras(T.past)}<footer class="home" style="background-image:url(${ART.src('w-' + P.art)})"><span><em>住在</em><b>${P.n}</b></span><span>${heartIc(m)}<span><em>平时的心思</em><b>${say}</b></span></span></footer></article></div><button data-x class="cls" aria-label="关闭">×</button>`, 'reader');
  if (many) { $('tp').onclick = () => tale(to(-1), list); $('tn').onclick = () => tale(to(1), list); ART.load([to(-1), to(1)].map(x => 'f-' + x)); }
  const el = $('sheet').querySelector(matchMedia('(max-width:820px)').matches ? '.read' : 'article'), more = () => el.classList.toggle('end', el.scrollTop + el.clientHeight > el.scrollHeight - 8); el.onscroll = more; more();
}
const bindAt = el => { for (const b of el.querySelectorAll('[data-at]')) b.onclick = () => { place = b.dataset.at; world('map'); }; };

/* ---------- 世界故事：地图、来龙去脉、牌的来处。文字在 world.js ---------- */
let place = '港', cameFrom = 'home';
const folk = k => HERO_IDS.filter(id => TALES[id].at === k);
function world(tab) {
  if (!TALES) { lore().then(() => world(tab), () => {}); return; }
  if ($('world').hidden) cameFrom = $('pick').hidden ? 'home' : 'pick'; show('world');
  $('wtabs').innerHTML = [['map', '九灯海'], ['past', '来龙去脉'], ['things', '牌的来处']].map(([k, n]) => `<button data-t="${k}" role="tab" aria-selected="${k === tab}">${n}</button>`).join(''); for (const b of $('wtabs').children) b.onclick = () => world(b.dataset.t);
  $('wbody').className = 'w-' + tab; $('wbody').innerHTML = WORLD[tab](); $('wbody').scrollTop = 0;
  $('wbody').onscroll = null; if (tab === 'past') toc();
  if (tab === 'map') { for (const b of $('wmap').querySelectorAll('button')) b.onclick = () => { place = b.dataset.p; placeInfo(); SND.play('pick'); }; placeInfo(); }
}
function placeInfo() {
  const P = PLACES[place], l = folk(place); for (const b of $('wmap').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.p === place);
  $('wside').innerHTML = `<div class="pic"><img src="${ART.src('w-' + P.art)}" width="960" height="640" alt="${P.n}"><h2>${P.n}</h2></div>${paras(P.d)}<dl><dt>${place === '冢' ? '住着' : '靠什么过活'}</dt><dd>${P.live}</dd><dt>怎么看长灯</dt><dd>${P.view}</dd></dl><h3>${l.length ? '这里的人' : ''}</h3>${l.length ? `<div class="folk">${l.map(id => `<button data-id="${id}"><span class="fc" style="--f:${FAC[HEROES[id].fac]}">${ART.face(id)}</span>${HEROES[id].n}</button>`).join('')}</div>` : '<p class="none">这里的人还没有登场。</p>'}`; $('wside').scrollTop = 0;
  for (const b of $('wside').querySelectorAll('.folk button')) b.onclick = () => tale(b.dataset.id, l);
}
/* 长灯把水推开的剖面图 */
const cut = () => `<div class="cut"><img src="${ART.src('w-cut')}" width="1200" height="750" alt="剖面图：长灯把潮水推开，港里是干的，水漫过两边低处的村镇"><b style="left:50%;top:59%">长灯港，港里是干的</b><b style="left:17%;top:43%">潮水绕开灯光</b><b style="left:79%;top:92%">低处的村镇，越淹越深</b></div>`;
/* 旧事里哪几章配风景图。章名改了就不配图，不会出错 */
const CHPIC = {各顾各: 'yan', 失了灯的地方: 'wan', 一百二十年: 'zhong', 今夜: 'gang'};
/* 旧事很长：目录跟着走，点章名跳过去，读到哪章亮哪章 */
function toc() {
  const box = $('wbody'), nav = $('toc'), bs = [...nav.children], top = b => $(b.dataset.c).getBoundingClientRect().top - box.getBoundingClientRect().top, bar = () => matchMedia('(max-width:820px)').matches ? nav.offsetHeight : 0;
  const mark = () => { let on = null; for (const b of bs) if (top(b) < bar() + 90) on = b; if (box.scrollTop + box.clientHeight > box.scrollHeight - 4) on = bs[bs.length - 1]; for (const b of bs) if ((b === on) !== (b.getAttribute('aria-current') === 'true')) { b.setAttribute('aria-current', b === on); if (b === on) nav.scrollLeft = b.offsetLeft - nav.clientWidth / 2 + b.offsetWidth / 2; } };
  for (const b of bs) b.onclick = () => { const d = top(b) - bar() - (b.dataset.c > 'c9' ? 18 : 0); box.scrollBy({top: d, behavior: Math.abs(d) > box.clientHeight * 2 || matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}); };
  box.onscroll = mark; mark();
}
const WORLD = {
  map: () => `<div class="wmapw"><div id="wmap"><img src="${ART.src('w-map')}" width="1200" height="900" alt="九灯海地图：长灯港在正中，八处环绕着它，灯冢在海底">${Object.entries(PLACES).map(([k, P]) => { const [x, y, w, h] = P.at; return `<button data-p="${k}" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%;--x:${P.tag || 50}%"><b>${P.n}</b></button>`; }).join('')}</div></div><aside id="wside"></aside>`,
  past: () => `<article class="page"><h2>${LORE.title.map(x => `<span>${x}</span>`).join('')}</h2><div class="lead">${paras(LORE.open)}</div><div class="why">${cut()}<div>${LORE.facts.map(([n, d]) => `<div class="ft"><b>${n}</b>${paras(d)}</div>`).join('')}</div></div><div class="lore"><nav id="toc" aria-label="目录">${LORE.past.map(([n], i) => `<button data-c="c${i}">${n}</button>`).join('')}<button data-c="cn" class="sep">四种心思</button><button data-c="ca">三件事</button></nav><div class="hist"><h3>九盏灯是怎么变成一盏的</h3>${paras(LORE.before)}${LORE.past.map(([n, d], i) => `<section id="c${i}"><h4>${n}</h4>${CHPIC[n] ? `<img src="${ART.src('w-' + CHPIC[n])}" width="960" height="640" alt="" loading="lazy">` : ''}${paras(d)}</section>`).join('')}<h3 id="cn">潮灯夜当晚：八支签，四种心思</h3>${paras(LORE.night)}<div class="sd">${Object.entries(LORE.sides).map(([k, [a, b, c]]) => `<div style="--c:${RCOL[k]}">${mark(k)}<div><b>${ROLES[k].n}</b><p><em>想要</em>${a}</p><p><em>理由</em>${b}</p><p><em>难处</em>${c}</p></div></div>`).join('')}</div>${paras(LORE.out)}<h3 id="ca">${LORE.askTitle}</h3><ul class="asks">${LORE.asks.map(a => `<li>${a}</li>`).join('')}</ul></div></div></article>`,
  things: () => `<article class="page"><h2>牌和规则，在故事里是什么</h2><div class="thg">${LORE.things.map(t => `<div><span class="pc2">${t.k ? t.k.map(k => ART.icon(k)).join('') : t.r ? mark(t.r) : `<i>${ic(t.i)}</i>`}</span><p><b>${t.n || t.k.map(k => KINDS[k].n).join('、')}</b>${t.d}</p></div>`).join('')}</div></article>`
};
$('btnWorld').onclick = () => world('map'); $('btnOut').onclick = () => { if (cameFrom === 'pick') browse(); else home(); };
$('find').oninput = () => { word = $('find').value.trim(); grid(); };
$('btnPick').onclick = () => { SND.init(); draft(); }; $('btnHeroes').onclick = () => { browse(); parade(); }; $('btnBack').onclick = home;
$('btnRules').onclick = rules; $('btnHelp').onclick = rules; $('btnCards').onclick = cards;

/* ---------- 弹层 ---------- */
let modalClose = null;
function modal(html, cls = '', onClose) { tipHide(); $('sheet').innerHTML = html; $('sheet').parentNode.className = 'sheet ' + cls; $('sheet').parentNode.scrollTop = 0; $('modal').className = cls === 'tray' ? 'low' : ''; $('modal').style.setProperty('--up', cls === 'tray' && innerWidth <= 820 ? innerHeight - $('handw').getBoundingClientRect().top + 'px' : '0px'); /* 手机上弹层停在手牌上方，挑牌时看得到自己的手牌 */ $('modal').hidden = false; modalClose = onClose === undefined ? close : onClose; for (const x of $('sheet').querySelectorAll('[data-x]')) x.onclick = close; }
function close() { $('modal').hidden = true; modalClose = null; if (req) render(); }
$('modal').onclick = e => { if (e.target === $('modal') && modalClose) modalClose(); };
const X = '<div class="row"><button data-x>关闭</button></div>';
const tabs = (id, list, on) => `<div class="tabs" id="${id}" role="tablist">${list.map(([k, n]) => `<button data-t="${k}" role="tab" aria-selected="${k === on}">${n}</button>`).join('')}</div>`;
const bindTabs = (id, f) => { for (const b of $(id).children) b.onclick = () => { for (const x of $(id).children) x.setAttribute('aria-selected', x === b); f(b.dataset.t); }; };
const head = (t, x = '') => `<header class="shd"><h2>${t}</h2><button data-x class="cls" aria-label="关闭">×</button>${x}</header>`;
/* 回合的六个阶段：代号、短名、全名、图标、说明、在这一阶段发动的技能钩子 */
const PH = [['start', '开始', '回合开始', 'sun', '不少技能在这时发动。先是“回合开始时”的，再是“准备阶段”的。', ['seeTurn', 'turnStart', 'seeStart', 'prep']], ['judge', '判定', '判定', 'flip', '身上有【困雾】【断炊】【滚雷】时，翻一张牌看结果。', []],
  ['draw', '摸牌', '摸牌', 'draw', '从牌堆摸两张牌。', ['drawStart']], ['play', '出牌', '出牌', 'play', '牌可以一直出，但【突袭】每回合只能用一次。', ['seePlay', 'playStart', 'playEnd', 'seePlayEnd']],
  ['drop', '弃牌', '弃牌', 'drop', '手牌最多留到和当前体力一样多，多的弃掉。', ['preDiscard', 'afterDiscard', 'seeDrop']], ['finish', '结束', '回合结束', 'moon', '也有技能在这时发动。先是“结束阶段”的，再是“回合结束时”的。', ['end', 'turnEnd']]];
/* 玩法说明：分页，每页配图 */
function rules() {
  const cnt = {}; for (const n of [8, 5]) for (const r of CD.SETUPS[n]) (cnt[r] ||= {})[n] = (cnt[r][n] || 0) + 1;
  const face = (id, n, d, x = '') => `<div class="${x}"><span class="fc">${ART.face(id)}</span><b>${n}</b><em>${d}</em></div>`, ex = (k, s, h) => cardHTML({k, s, h}), row = (a, t, d) => `<div>${a}<p><b>${t}</b>${d}</p></div>`;
  const arrow = t => `<svg class="to ${t}" viewBox="0 0 26 20"><path d="M1 7h13V1l11 9-11 9v-6H1z"/></svg>`;
  const P = {
    role: `<p class="lead">每人有一个身份，只有<b>掌灯人</b>公开。其他人是谁，要看他们帮谁、打谁。</p><div class="rl">${Object.entries(ROLES).map(([k, r]) => `<div style="--c:${RCOL[k]}"><span class="mkw">${mark(k)}<span class="role ${k}">${r.c}</span></span><div><b>${r.n}</b><p>${r.goal}</p><em>八人局 ${cnt[k][8]} 名，五人局 ${cnt[k][5]} 名</em></div></div>`).join('')}</div><div class="nt"><p>开局先发身份，再选角色。掌灯人从五名里选一名并亮出，其他人再各从三名里选一名。</p><p>掌灯人先行动，体力和上限各多 1 点。</p><p>八人局里，掌灯人开局可以「明察」：查看一名角色是否为熄灯客，所有人都能看到结果。</p><p>击倒熄灯客的人摸三张牌。</p><p>掌灯人击倒护灯使，要弃掉所有手牌和装备。</p></div>`,
    turn: `<p class="lead">从掌灯人开始，按逆时针轮流，你的下家在你右手边。轮到谁，谁就依次走完六个阶段。</p><ol class="stp">${PH.map(([, , n, i, d]) => `<li>${ic(i)}<b>${n}</b><p>${rich(d)}</p></li>`).join('')}</ol><h3>体力归零怎么办</h3><div class="pl">${row(ART.icon('soup'), '暖汤', '自己或别人都能用它救人，回复 1 点体力。')}${row(ART.icon('edge'), '姜酒', '只能救自己。')}</div><p>没人救就出局，并亮出身份。</p><h3>牌堆用完怎么办</h3><p>把弃牌堆洗匀接着用。两堆加起来还不够要拿的张数，这局就算平局。</p>`,
    dist: `<p class="lead">隔几个座位就是几点距离，两边取近的一边。出局的人不算。</p><div class="ds">${face('songxiao', '你', '起点', 'me')}${face('axu', '下家', '距离 1')}${face('wenbo', '隔一位', '距离 2')}${face('guting', '隔两位', '距离 3')}${face('niudun', '正对面', '距离 4')}</div><div class="pl">${row(ART.icon('bow'), '武器：打得更远', '空手的攻击范围是 1。【突袭】只能打到范围以内的人。')}${row(ART.icon('boots'), '快靴：离别人更近', '你到其他角色的距离减 1。')}${row(ART.icon('bell'), '雾铃：让别人更远', '其他角色到你的距离加 1。')}</div><p>轮到你时，每个头像右下角会标出“距几”。</p>`,
    card: `<p class="lead">左上角是点数和花色。<b class="rd">♥ ♦ 是红色</b>，<b>♠ ♣ 是黑色</b>。A 是 1 点，J、Q、K 是 11、12、13 点。</p><div class="cs">${[['hit', 0, 7, '基本牌', '攻击、闪避、回复。用完就弃掉。'], ['tide', 1, 1, '锦囊牌', '效果各不相同，可以被【拨雾】抵消。'], ['fog', 2, 6, '延时锦囊牌', '先放在对方面前，到其判定时才生效。'], ['mirror', 3, 2, '装备牌', '放在自己面前，一直有效，直到被换掉或拆掉。']].map(([k, s, h, n, d]) => `<div>${ex(k, s, h)}<b>${n}</b><p>${rich(d)}</p></div>`).join('')}</div><h3>几个常见说法</h3><dl><dt>${ic('flip')}判定</dt><dd>翻开牌堆顶的一张牌，看它的点数、花色或颜色。</dd><dt>${ic('bolt')}火、雷伤害</dt><dd>${rich('被【连缆】横置的角色受到后，会把同样的伤害传给其他横置的角色。')}</dd><dt>${ic('drop')}毒菇</dt><dd>${rich('弃掉、使用、打出或拼点，都算【毒菇】正面朝上离开手牌。被别人拿走、扣着放下不算。')}</dd><dt>${ic('shield')}护盾</dt><dd>比体力先扣，头像上是浅蓝色标记，最多 5 点。</dd></dl>`,
    view: `<div class="lg"><div>${arrow('harm')}<p><b>红色箭头</b>伤害或妨碍</p></div><div>${arrow('help')}<p><b>绿色箭头</b>帮助</p></div><div>${arrow('gold')}<p><b>金色箭头</b>其他效果</p></div><div><i class="bx g"></i><p><b>金框</b>正在行动的人</p></div><div><i class="bx w"></i><p><b>白框</b>可以选的目标</p></div><div><i class="bx r"></i><p><b>红框</b>正被攻击或妨碍</p></div><div><span class="tg bad">困雾</span><p><b>红色标签</b>会影响行动的状态</p></div><div><span class="tg">塔</span><p><b>灰色标签</b>技能留下的标记</p></div><div><span class="role"><i>?</i></span><p><b>圆标</b>身份，问号是还不知道</p></div></div>`,
    op: `<dl><dt>${ic('play')}出牌</dt><dd>点牌，再点目标，然后按确定。</dd><dt>${ic('eye')}看效果</dt><dd>鼠标停在牌、装备、技能或角色头像上，会弹出说明。手机上长按。</dd><dt>${ic('ppl')}看完整角色牌</dt><dd>点角色头像。</dd><dt>${ic('mark')}记身份</dt><dd>点别人头像左上角的问号，可以记下你猜的身份。</dd><dt>${ic('no')}不想逐个问拨雾</dt><dd>${rich('一张锦囊有好几个目标时，会逐个问你要不要打出【拨雾】。点“这张锦囊不再问”，直到它结算完都不再问；下一张锦囊照常问。')}</dd><dt>${ic('moon')}结束回合</dt><dd>还有牌能用时，要点两下才结束。</dd><dt>${ic('bolt')}速度、声音、托管</dt><dd>在右上角。手机上点“更多”。</dd><dt>${ic('key')}键盘</dt><dd>回车是确定，Esc 是取消。</dd></dl>`
  };
  const L = [['role', '身份'], ['turn', '回合'], ['dist', '距离'], ['card', '牌'], ['view', '看懂画面'], ['op', '操作'], ['snd', '声音']];
  modal(head('玩法说明', tabs('rt', L, 'role')) + '<div id="rp" class="rp"></div>', 'doc'); const go = k => { $('sheet').parentNode.scrollTop = 0; if (k === 'snd') sounds(); else $('rp').innerHTML = P[k]; }; bindTabs('rt', go); go('role');
}
/* 声音：总开关、两条音量，和每一种声音的试听 */
const SPIC = {'hit-none': 'hit', 'hit-heavy': 'axe', 'hit-pole': 'spear', clash: 'duel', 'eq-heavy': 'maul', 'eq-pole': 'sabre', hurt: 'hit', 'hurt-cut': 'blade', 'hurt-blunt': 'maul', 'hurt-arrow': 'bow', 'hurt-wave': 'tide', 'hurt-din': 'din', 'hurt-fire': 'fan', 'hurt-bolt': 'storm', flame: 'fan', spark: 'storm', gift: 'poison', bane: 'poison', heal: 'soup', block: 'wood', miss: 'dodge', shield: 'mirror', shieldhit: 'mirror'},
  SIC = {my: 'sun', turn: 'ppl', round: 'round', draw: 'draw', discard: 'drop', flip: 'flip', ask: 'hand', askhit: 'shield', yes: 'eye', no: 'eye', dying: 'hp', lose: 'hp', big: 'hp', mark: 'mark'};
const volHTML = () => `<div class="vol"><button id="sw"></button>${[['music', '音乐'], ['fx', '音效'], ['voice', '语音']].map(([k, n]) => `<label><span>${n}</span><input type="range" min="0" max="100" value="${Math.round(SND.vol[k] * 100)}" data-v="${k}" aria-label="${n}音量"></label>`).join('')}</div>`;
function bindVol(el) {
  const sw = () => { $('sw').textContent = opt.sound ? '声音开着' : '声音关着'; $('sw').className = opt.sound ? 'ok' : ''; }, turn = v => { opt.sound = v; SND.set(v); store.set('opt', opt); setBtns(); sw(); }; sw(); $('sw').onclick = () => { SND.init(); turn(!opt.sound); };
  for (const x of el.querySelectorAll('[data-v]')) { x.oninput = () => { opt[x.dataset.v] = x.value / 100; SND.level(x.dataset.v, x.value / 100); store.set('opt', opt); }; x.onchange = () => { if (x.dataset.v === 'fx') SND.play('hit-blade'); if (x.dataset.v === 'voice') VO.say('axu/enter'); }; }
  return turn;
}
const SONGS = '<p class="lead">首页和世界故事放的是主题曲《再借一年》，选角色和角色介绍放的是群像曲《同上灯楼》。</p>';
async function sounds() {
  const el = $('rp'); el.innerHTML = '<p class="lead">正在取声音…</p>'; await SND.load(); if (!el.isConnected || !$('rt').querySelector('[data-t=snd][aria-selected=true]')) return;
  const {V, SIG} = CD.VOICE, pic = k => { const x = SPIC[k] || k.replace(/^(hit|eq)-/, ''); return KINDS[x] ? ART.icon(x) : ic(SIC[k] || 'play'); }, by = {}; for (const [k, v] of Object.entries(V)) if (!k.startsWith('sk:')) (by[v.g] ||= []).push(`<button data-k="${k}">${pic(k)}<b>${v.n}</b></button>`);
  by['角色技能'] = HERO_IDS.flatMap(id => HEROES[id].skills.map(s => `<button data-k="sk:${id}:${s.n}"><span class="fc" style="--f:${FAC[HEROES[id].fac]}">${ART.face(id)}</span><b>${s.n}<em>${HEROES[id].n}${SIG[id] ? ' · ' + SIG[id][0] : ''}</em></b></button>`));
  el.innerHTML = `${volHTML()}${SONGS}<h3>角色语音</h3><p class="lead">语音由 AI 合成。左右滑动找人，点头像换人，点台词就能听。</p><div class="wh">${[...HERO_IDS.map(id => [id, HEROES[id].n, fc({h: HEROES[id]})]), ['m', '男声', ic('ppl')], ['f', '女声', ic('ppl')], ['n', '旁白', ic('book')]].map(([k, n, p]) => `<button data-w="${k}" aria-pressed="false">${p}<b>${n}</b></button>`).join('')}</div><div id="says" class="snds says"></div><h3>音效</h3><p class="lead">点一下就能听。同一种声音每次会有细小的不同。</p>${Object.entries(by).map(([g, l]) => `<h3>${g}</h3><div class="snds">${l.join('')}</div>`).join('')}`;
  const turn = bindVol(el), hear = async k => { for (const b of el.querySelectorAll('[data-w]')) { const on = b.dataset.w === k; b.setAttribute('aria-pressed', on); if (on) b.scrollIntoView({block: 'nearest', inline: 'nearest'}); } await VO.lines(); const l = CD.LINES && CD.LINES[k], box = $('says'); if (!box) return; box.innerHTML = l ? l.map(x => `<button data-l="${k}/${x[0]}"><b>${x[2]}<em>${x[1]}</em></b></button>`).join('') : '<p>语音没有取到，检查网络后再点一次头像。</p>';
    for (const b of box.querySelectorAll('[data-l]')) b.onclick = () => { SND.init(); if (!opt.sound) turn(true); VO.stop(); VO.say(b.dataset.l); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); }; };
  for (const b of el.querySelectorAll('[data-w]')) b.onclick = () => hear(b.dataset.w); hear(me && HEROES[me.h.id] ? me.h.id : HERO_IDS[0]);
  for (const b of el.querySelectorAll('[data-k]')) b.onclick = () => { if (!opt.sound) turn(true); SND.audition(b.dataset.k); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); };
}
/* 对局记录：第一页是走势图（谁打谁、体力怎么变），点一列看那个回合；其余几页按轮、回合、步骤排成时间线。
   电脑的决策依据（js/why.js 写的 why 条目）默认不显示，点“电脑思路”才出来 */
const LOGF = {all: () => true, who: (l, p) => l.s.includes(p.n), hot: l => /dmg|heal|die/.test(l.cls || '')};
let whyG = null; // 哪一局打开了“电脑思路”；换一局就自动收起
/* 整理成 [{n 轮, turns: [{id, p, no, steps0 回合开始时各人体力, steps: [[条目…]…]}]}]，第 0 轮是开局 */
function story() {
  const R = []; let r = null, t = null, st = null, id = 0; const turn = (p, no, steps0) => { t = {id: id++, p, no, steps0, steps: []}; r.turns.push(t); st = null; }, open = n => { r = {n, turns: []}; R.push(r); turn(null, -1); }; open(G.logs[0]?.round || 0);
  for (const l of G.logs) { if (l.cls === 'round') open(l.round); else if (l.cls === 'end') { r.end = l.s; } else if (l.cls === 'turn') turn(G.ps[l.d.p], l.turn, l.d.hp); else { if (!st || st.id !== l.step) { st = []; st.id = l.step; t.steps.push(st); } st.push(l); } }
  return R;
}
/* 走势图。一行一个人，一列一个回合，列顶的头像是谁的回合。行里的色块是体力，一格一点，越少越红；
   红箭头从出手的人指向受伤的人，牌子上写掉几点。一列里先后发生的事从左到右排开，foc 是只看某个人 */
function chart(R, foc) {
  const n = G.ps.length, slim = innerWidth <= 820, H = n > 5 ? slim ? 31 : 34 : 40, T = 40, S = slim ? 29 : 32, W0 = 26, F = 20, cy = i => T + i * H + H / 2, nm = i => G.ps[i] === me ? '你' : G.ps[i].n, HID = 99;
  let hp = G.ps.map(p => p.veil ? HID : p.max), x = 0, last = -1; const cols = [], run = G.ps.map(() => []), put = i => { const l = run[i], z = l[l.length - 1]; if (!z || z[1] !== hp[i]) l.push([x, hp[i]]); };
  for (const r of R.slice(-60)) for (const t of r.turns) {
    const m = t.p && t.steps0; if (m) { hp = m.slice(); hp.forEach((_, i) => put(i)); } const sl = []; let s = null;
    const slot = (i, src, kind) => { const o = s && s.on.get(i); if (!s || s.kind !== kind || o && o.out || kind === 'hit' && (s.src !== src || s.on.has(src))) sl.push(s = {on: new Map(), kind, src}); if (!s.on.has(i)) s.on.set(i, {kind, n: 0, ab: 0}); return s.on.get(i); };
    for (const l of t.steps.flat()) { const d = l.d; if (!d) continue; if (l.cls === 'sk' && d.sk === '登场') { hp[d.p] = G.ps[d.p].max; sl.push(s = {on: new Map([[d.p, {kind: 'show', hp: hp[d.p]}]]), src: undefined}); } if (d.to === undefined) continue;
      if (l.cls === 'dmg') { const o = slot(d.to, d.by >= 0 && d.by !== d.to ? d.by : -1, 'hit'); o.n += d.n - (d.ab || 0); o.ab += d.ab || 0; o.hp = d.hp; } else if (l.cls === 'heal') { const o = slot(d.to, -1, 'cure'); o.n += d.n; o.hp = d.hp; } else if (l.cls === 'die') { const o = s && s.on.get(d.to) || slot(d.to, -1, 'hit'); o.out = 1; o.hp = 0; } }
    if (!t.p && !sl.length) continue; const c = {r: r.n, t, x, w: Math.max(W0, sl.length * S + 4), sl}; if (!run[0].length) hp.forEach((_, i) => put(i)); const from = x;
    sl.forEach((s, j) => { s.x = x = from + c.w / 2 + (j - (sl.length - 1) / 2) * S; for (const [i, o] of s.on) { hp[i] = o.hp; put(i); } }); x = from + c.w; cols.push(c);
  }
  if (!cols.length) return ''; const w = x, h = T + n * H + 2, far = (...a) => foc !== null && !a.includes(foc) ? ' far' : ''; let g = '', top = '', html = '';
  const face = (p, X, Y, k = '') => `<span class="fc${k}" style="--f:${FAC[hd(p).fac]};left:${X - F / 2}px;top:${Y - F / 2}px">${ART.face(hd(p).id)}</span>`;
  cols.forEach((c, j) => { if (j % 2) g += `<rect class="odd" x="${c.x}" y="${T}" width="${c.w}" height="${h - T}"/>`; });
  run.forEach((l, i) => { const Y = T + i * H + 4, B = H - 8, u = B / G.ps[i].max; let bar = '', cut = ''; l.forEach(([a, v], j) => { const b = l[j + 1] ? l[j + 1][0] : w; if (v <= 0 || b <= a) return; const q = Math.min(1, v / G.ps[i].max), k = v >= HID ? 'hid' : v <= 1 || q <= .3 ? 'lo' : q <= .6 ? 'mid' : 'hi'; bar += `<rect class="trk" x="${a}" y="${Y}" width="${b - a}" height="${B}"/><rect class="b-${k}" x="${a}" y="${Y + B - (k === 'hid' ? B : q * B)}" width="${b - a}" height="${k === 'hid' ? B : q * B}"/>`; if (k !== 'hid') for (let z = 1; z < G.ps[i].max; z++) cut += `M${a} ${Y + B - z * u}H${b}`; });
    g += `<g class="${far(i)}">${bar}<path class="cut" d="${cut}"/>${G.ps[i] === me ? `<path class="meb" d="M0 ${Y - 3}H${w}M0 ${Y + B + 3}H${w}"/>` : ''}</g>`; });
  for (const c of cols) { if (c.r !== last) { g += `<path class="rl" d="M${c.x + .5} 0V${h}"/><text class="rn" x="${c.x + 4}" y="12">${slim ? c.r : `第 ${c.r} 轮`}</text>`; last = c.r; }
    if (c.t.p) html += face(c.t.p, c.x + c.w / 2, T - 13);
    for (const s of c.sl) { if (s.src >= 0) html += face(G.ps[s.src], s.x, cy(s.src), ' by' + far(s.src, ...s.on.keys()));
      for (const [i, o] of s.on) { const Y = cy(i), k = o.kind === 'show' ? 'shw' : o.out ? 'out' : o.kind === 'cure' ? 'cur' : o.n ? 'hit' : 'abs', word = k === 'shw' ? '登场' : k === 'out' ? '出局' : k === 'cur' ? '+' + o.n : k === 'abs' ? '挡' + o.ab : '−' + o.n, W = k === 'out' || k === 'shw' ? S + 1 : S - 4, f = far(i, s.src);
        if (s.src >= 0 && o.kind === 'hit') { const v = i > s.src ? 1 : -1, a = cy(s.src) + v * F / 2, b = Y - v * 9; g += `<g class="arr ${k === 'abs' ? 'weak' : ''}${f}"><path d="M${s.x} ${a}V${b - v * 6}" stroke-width="${2 + Math.min(4, o.n) * .7}"/><path class="tip" d="M${s.x} ${b}l-6 ${-v * 8}h12z"/></g>`; }
        top += `<g class="pl-${k}${f}"><rect x="${s.x - W / 2}" y="${Y - 9}" width="${W}" height="18" rx="9"/><text x="${s.x}" y="${Y + 4.5}">${word}</text></g>`; } } }
  const ats = cols.map(c => `<rect class="at" x="${c.x}" y="0" width="${c.w}" height="${h}" data-id="${c.t.id}"/>`).join('');
  return `<div class="ln0"><div class="lnm" style="padding-top:${T}px">${G.ps.map((p, i) => `<button data-i="${i}" style="height:${H}px" aria-pressed="${foc === i}" class="${p === me ? 'me' : ''}${p.alive ? '' : ' gone'}">${fc(p)}<span>${p === me ? '你' : hd(p).n}<em>${p.alive ? p.veil ? '体力 ?' : `${Math.max(0, p.hp)}/${p.max}${p.shield ? ` 盾${p.shield}` : ''}` : '出局'}</em></span></button>`).join('')}</div><div class="lsc"><div style="width:${w}px"><svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="每个回合谁打了谁、各人体力怎么变">${g}${top}${ats}</svg>${html}</div></div></div>${foc === null ? `<p class="lgd"><span><i class="b b1"></i><i class="b b2"></i><i class="b b3"></i>体力，越少越红</span><span><svg width="26" height="12" viewBox="0 0 26 12"><path d="M0 4.5h16V0l10 6-10 6V7.5H0z"/></svg>谁打谁</span><span><i class="p p1">−2</i>掉体力</span><span><i class="p p2">+1</i>回复</span><span><i class="p p3">挡1</i>护盾抵掉</span></p>` : `<p class="lgd one">${tally(R, foc)}</p>`}`;
}
/* 只看一个人时的合计：打了谁几点，被谁打了几点 */
function tally(R, i) {
  const a = new Map(), b = new Map(), add = (m, k, n) => m.set(k, (m.get(k) || 0) + n); for (const r of R) for (const t of r.turns) for (const l of t.steps.flat()) if (l.cls === 'dmg' && l.d && l.d.to !== undefined && l.d.by >= 0 && l.d.by !== l.d.to) { if (l.d.by === i) add(a, l.d.to, l.d.n); if (l.d.to === i) add(b, l.d.by, l.d.n); }
  const nm = k => G.ps[k] === me ? '你' : hd(G.ps[k]).n, say = m => [...m].sort((x, y) => y[1] - x[1]).map(([k, n]) => `${nm(k)} <b>${n}</b>`).join('、') || '没有'; return `<span><b>${nm(i)}</b>打了：${say(a)}</span><span>被打：${say(b)}</span><button id="lall">看全部人</button>`;
}
/* 一条决策依据 */
function whyHTML(l, cur) {
  const d = l.d, p = G.ps[d.p], play = !d.ask, more = Math.max(0, (d.rows || []).length - 10), feel = v => v >= .8 ? 'bad' : v <= -.8 ? 'pal' : '', nm = p === me ? '你（托管）' : p.n, about = play ? '' : (d.ask.match(/「[^」]+」/) || d.ask.match(/【[^】]+】/) || [''])[0];
  const rows = (d.rows || []).filter((r, i) => i < 10 || r[2]).map(r => `<tr class="${r[2] ? 'on' : ''}"><td>${r[2] ? ic('ok') : ''}</td><td>${rich(r[0], true)}${r[3] ? `<em>${r[3]}</em>` : ''}</td><td>${r[1]}</td></tr>`).join('');
  const see = (d.see || []).map(([i, a, k]) => `<span class="${feel(a)}">${G.ps[i] === me ? '你' : G.ps[i].n} <b>${CD.feel(a)} ${a}</b>${play ? `<em>想打 ${k}</em>` : ''}</span>`).join('');
  return `<details class="wy"><summary>${p === cur && play ? '' : `<b>${nm}</b>`}<span>${about ? `<em>${rich(about, true)}</em>` : ''}${play ? '' : rich(d.pick, true) + (l.s ? '：' : '')}${rich(l.s, true)}</span></summary><div>${d.ask ? `<p class="wq">${rich(d.ask, true)}</p>` : ''}${rows ? `<table>${rows}</table>` : ''}${more ? `<p class="wn">还有 ${more} 个更低的没列出</p>` : ''}
    ${d.skip?.length ? `<p><b>能用但没打算用</b>${rich(d.skip.join('、'), true)}</p>` : ''}${d.hand ? `<p><b>当时手牌</b>${d.hand.length ? rich(d.hand.join('、'), true) : '没有'}</p>` : ''}<p><b>自己</b>${ROLES[d.role].n}，体力 ${d.hp}</p>${see ? `<p class="see"><b>怎么看别人</b>${see}</p>` : ''}
    ${d.mode === 'easy' ? '<p class="wn">先后分是给每种牌、每个技能定好的次序，高的先做，不是胜率。</p>' : d.mode === 'hard' ? `<p class="wn">胜率是把看不到的牌和身份随机补上，试打到后面 ${CD.THINK.turns} 个回合估出来的。只试了 8 遍的，是第一轮就淘汰的。${d.late ? '这一步时间不够，没试完。' : ''}</p>` : d.rows?.length && /分$/.test(d.rows[0][1]) ? '<p class="wn">分数是这张牌留在手里的价值。</p>' : ''}</div></details>`;
}
/* 一步：第一条是做了什么，其余是引出的结果。相连的小事并成一行 */
function stepHTML(st, cur, why) {
  const MK = {dmg: '伤', heal: '回', sk: '技', die: '亡'}, l = st.filter(x => x.cls !== 'why'), a = l[0], cut = s => cur && s.startsWith(`〔${cur.n}〕`) ? s.slice(cur.n.length + 2) : s; let out = '', small = [], idle = [];
  const flush = () => { if (small.length) out += `<p>${small.map(s => rich(s, true)).join('；')}</p>`; small = []; }, rest = () => { if (idle.length > 1) out += `<details class="wy"><summary><span>${idle.length} 次没有出【拨雾】</span></summary><div>${idle.map(x => whyHTML(x, cur)).join('')}</div></details>`; else if (idle.length) out += whyHTML(idle[0], cur); idle = []; };
  for (const x of st) { if (x === a) continue; if (x.cls === 'why') { if (!why) continue; flush(); if (x.d.no) idle.push(x); else { rest(); out += whyHTML(x, cur); } } else { rest(); if (MK[x.cls]) { flush(); out += `<p class="l-${x.cls}"><i>${MK[x.cls]}</i>${rich(x.s, true)}</p>`; } else small.push(x.s); } } flush(); rest();
  if (!a) return out ? `<li class="q"><u>${ic(st[0].ph === 'play' ? 'ok' : 'dice')}</u><div>${st[0].d.ask ? '' : '<p class="hdl">不再出牌</p>'}${out}</div></li>` : '';
  const d = a.d || {}, ph = PH.find(x => x[0] === a.ph), low = !a.cls && cur && /^(draw|drop)$/.test(a.ph), use = d.k && KINDS[d.k];
  return `<li class="${low ? 'q' : ''} l-${a.cls || ''}"><u>${use ? ART.icon(d.k) : a.cls === 'sk' ? ic('skill') : a.cls === 'die' ? ic('out') : a.cls === 'dmg' || a.cls === 'heal' ? ic('hp') : ic(cur && ph ? ph[3] : 'mark')}</u><div><p class="hdl">${rich(use ? cut(a.s).replace(/^使用/, '') : cut(a.s), true)}</p>${out}</div></li>`;
}
function logs(back) {
  back = typeof back === 'function' ? back : null; let who = me, cur = 'map', foc = null, pick = null; const nm = () => who === me ? '我' : who.n, R = story(), any = G.logs.some(l => l.cls === 'why');
  modal(head('对局记录', `<div class="lt0">${tabs('lt', [['map', '走势'], ['all', '全部'], ['who', '和<u class="pk" title="点这里换角色"><span></span><i>▾</i></u>有关'], ['hot', '伤害与回复']], 'map')}</div><div id="lw" class="lw" hidden>${G.ps.map((p, i) => `<button data-i="${i}">${fc(p)}${p === me ? '我' : p.n}</button>`).join('')}</div>`).replace('<button data-x', `<button id="lq" aria-pressed="false">${ic('eye')}电脑思路</button><button data-x`) + '<div id="lp" class="lp"></div>', 'doc logs');
  if (back) { modalClose = back; for (const x of $('sheet').querySelectorAll('[data-x]')) x.onclick = back; }
  const box0 = $('sheet').parentNode, on = () => whyG === G, hit = st => { const l = st.filter(x => x.cls !== 'why'); return cur === 'all' || cur === 'map' ? l.length || on() : l.some(x => LOGF[cur](x, who)); };
  const digest = r => { const l = r.turns.flatMap(t => t.steps.flat()), n = l.reduce((a, x) => a + (x.cls === 'dmg' && x.d ? x.d.n : 0), 0), o = l.filter(x => x.cls === 'die' && x.d).map(x => G.ps[x.d.to] === me ? '你' : G.ps[x.d.to].n); return [n ? `受伤共 ${n} 点` : '', o.length ? o.join('、') + '出局' : ''].filter(Boolean).join('，'); };
  const body = (r, only) => r.turns.map(t => { if (only && t !== only) return ''; const s = t.steps.filter(hit).map(x => stepHTML(x, t.p, on())).join(''); if (!s && !only && !(t.p && cur === 'all')) return '';
    return `<section class="${t.p === me ? 'mine' : ''}" data-no="${t.no}">${t.p ? `<h4>${fc(t.p)}${t.p === me ? '你' : t.p.n}的回合${s || t.no === G.turnNo && !G.over ? '' : '<em>什么也没发生</em>'}</h4>` : ''}<ul>${s}</ul></section>`; }).join('') + (r.end && (!only || only === r.turns[r.turns.length - 1]) ? `<p class="fin">${r.end}</p>` : '');
  const fill = d => { if (!d.dataset.ok) { d.dataset.ok = 1; d.lastChild.innerHTML = body(R[d.dataset.i]); } };
  /* 只排打开的那几轮，超长局也不卡 */
  const go = keep => { if (cur === 'map') { if (!keep) map(); else look(); return; } const l = R.map((r, i) => [r, i]).filter(([r]) => r.end || r.turns.some(t => t.steps.some(hit) || (t.p && cur === 'all'))), from = l.length - (cur === 'all' ? 2 : 12), top = box0.scrollTop, was = new Set([...$('lp').querySelectorAll('details.rnd[open]')].map(d => +d.dataset.i));
    $('lp').innerHTML = (on() && !G.over ? '<p class="spoil">下面会露出电脑的手牌和身份。</p>' : '') + (l.map(([r, i], j) => `<details class="rnd" data-i="${i}" ${(keep ? was.has(i) : j >= from) ? 'open' : ''}><summary><b>${r.n ? `第 ${r.n} 轮` : '开局'}</b><em>${digest(r)}</em></summary><div></div></details>`).join('') || '<p>还没有记录。</p>');
    for (const d of $('lp').querySelectorAll('details.rnd')) { if (d.open) fill(d); d.ontoggle = () => { if (d.open) fill(d); }; } box0.scrollTop = keep ? top : 1e6; };
  const pk = $('lt').querySelector('.pk'), open = v => { $('lw').hidden = !v; pk.classList.toggle('open', v); }, name = () => { pk.firstChild.textContent = nm(); for (const b of $('lw').children) b.setAttribute('aria-pressed', G.ps[b.dataset.i] === who); };
  bindTabs('lt', () => go()); for (const b of $('lt').children) { const f = b.onclick; b.onclick = e => { const k = b.dataset.t, again = k === cur; cur = k; if (!again) f(e); open(k === 'who' && (e.target.closest('.pk') || again) && $('lw').hidden); }; } // 点名字，或再点一次这一页，展开角色
  for (const b of $('lw').children) b.onclick = () => { who = G.ps[b.dataset.i]; name(); open(false); go(); };
  /* 走势图：点一列看那个回合的经过，点人名只看这个人打了谁、被谁打 */
  const look = () => { const r = R.find(r => r.turns.some(t => t.id === pick)), t = r && r.turns.find(t => t.id === pick); for (const x of $('lp').querySelectorAll('.at')) x.classList.toggle('sel', +x.dataset.id === pick); $('ld').innerHTML = t ? `${on() && !G.over ? '<p class="spoil">下面会露出电脑的手牌和身份。</p>' : ''}<p class="ldh">${r.n ? `第 ${r.n} 轮` : '开局'}<em>点图上的一列，换一个回合看</em></p>${body(r, t)}` : ''; };
  const map = x => { const old = $('lp').querySelector('.lsc'), left = x && old ? old.scrollLeft : 1e6, c = chart(R, foc); $('lp').innerHTML = c ? `<div id="ln">${c}</div><div id="ld"></div>` : '<p>还没有人行动过。</p>'; if (!c) return; const sc = $('lp').querySelector('.lsc'); sc.scrollLeft = left; if (!x) box0.scrollTop = 0; if (pick === null) pick = +[...sc.querySelectorAll('.at')].pop().dataset.id; look();
    sc.onclick = e => { const a = e.target.closest('.at'); if (a) { pick = +a.dataset.id; look(); } }; for (const b of $('lp').querySelectorAll('.lnm button')) b.onclick = () => { foc = foc === +b.dataset.i ? null : +b.dataset.i; map(true); }; if ($('lall')) $('lall').onclick = () => { foc = null; map(true); }; };
  const q = $('lq'), qs = () => q.setAttribute('aria-pressed', on()); q.onclick = () => { if (!any) { q.innerHTML = G.notes || G.over ? '还没有电脑的决定' : '打完这局才能看'; return; } whyG = on() ? null : G; qs(); go(true); }; qs();
  name(); go();
}
function cards() {
  modal(head('全部牌面', tabs('ct', Object.entries(TYPE), 'b')) + '<div id="cp" class="klist"></div>', 'doc');
  const go = t => { $('cp').innerHTML = Object.entries(KINDS).filter(([, v]) => v.type === t).map(([k, v]) => `<div>${ART.icon(k)}<p><b>${v.n}</b>${v.slot ? `<em>${CD.SLOTS[v.slot]}</em>` : ''}<br>${v.d}</p></div>`).join(''); $('sheet').parentNode.scrollTop = 0; }; bindTabs('ct', go); go('b');
}
/* 别人放在这名角色身上的标记，说法写在 heroes.js 的 mark() 里 */
const marks = p => Object.entries(CD.MARKS).filter(([k]) => Array.isArray(p.m[k]) ? p.m[k].length : p.m[k]);
/* 限定技、使命技的状态：头像小签上的短字，和点开后的整句 */
const PACT = {ready: ['未用', '还没用，每局一次'], live: ['生效中', '已用，正在生效'], spent: ['已用', '已经用掉'], doing: ['进行中', '还在进行'], won: ['成功', '已成功'], lost: ['失败', '已失败']};
const pacts = p => p.sk.map(k => [k, CD.skillState(G, p, k)]).filter(x => x[1]);
const pactSay = (k, s) => `${k.once ? '限定技' : '使命技'}「${k.n}」${PACT[s][1]}`;
function status(p) {
  const st = []; if (p.veil) st.push('隐匿中：没有技能和体力值，自己的回合开始时，或要扣减体力时登场，那次扣减会被防止'); if (p.judge.length) st.push('判定区有' + p.judge.map(j => `【${KINDS[CD.jk(j)].n}】`).join('')); if (p.link) { const l = G.ps.filter(q => q !== p && q.alive && q.link); st.push(`【${KINDS.cable.n}】横置中：受到火焰或雷电伤害后解开，${l.length ? '并把伤害传给' + l.map(q => q === me ? '你' : q.n).join('、') : '再有别人横置，伤害就会传过去'}`); } if (p.h.clan) { const l = G.ps.filter(q => q !== p && q.alive && q.h.clan === p.h.clan); st.push(`${p.h.clan}一族：${l.length ? '同场的同族有' + l.map(q => q === me ? '你' : q.n).join('、') : '场上没有其他同族'}`); } if (p.stun) st.push('翻面中：下个回合跳过，并翻回正面'); for (const [k, x] of pacts(p)) st.push(pactSay(k, x)); for (const [k, M] of marks(p)) st.push(M.say(p.m[k]));
  if (p.t.only) st.push('本回合只能对' + p.t.only.map(t => t.n).join('、') + '用牌'); const ban = Object.keys(p.ban).filter(s => p.ban[s]).map(s => CD.SLOTS[s]); if (ban.length) st.push('没有' + ban.join('、') + '栏');
  return st;
}
function detail(p) {
  const e = G.eqs(p).map(c => `<div>${ART.icon(c.k)}<p><b>${KINDS[c.k].n}</b><em>${CD.SLOTS[KINDS[c.k].slot]}</em><br>${KINDS[c.k].d}</p></div>`).join('');
  const st = status(p);
  const stash = p.sk.map(s => s.stash && s.stash(p)).filter(x => x && x[1]?.length && (x[2] || p === me));
  const h = hd(p); modal(`<div class="detail">${h === CD.VEIL ? `<div class="hcard" style="--f:${FAC[h.fac]}">${ART.full(h.id)}</div>` : heroCard(h, p.veil ? null : p.sk)}<div><header><h2>${h.n}</h2><div class="idn">${p.shown || p === me ? `${mark(p.role)}<b>${ROLES[p.role].n}</b>` : `<span class="mk">${ic('eye')}</span><b>身份未知</b>`}</div></header>${seatStats(p)}${e ? `<h3>装备</h3><div class="klist gear">${e}</div>` : ''}${st.length ? `<h3>状态</h3>${chips(st)}` : ''}${stash.map(x => `<h3>${x[0]}</h3><div class="tray"><div class="cards">${x[1].map(c => cardHTML(c)).join('')}</div></div>`).join('')}${TALES && TALES[h.id] ? `<h3>故事</h3><div class="past">${brief(h.id)}</div>${taleRows(h)}` : ''}${X}</div></div>`, 'wide'); justify(); const b = $('sheet').querySelector('.more'); if (b) b.onclick = () => tale(h.id); }
$('btnLog').onclick = () => logs();
$('btnQuit').onclick = () => { if (!G || G.over) { quit(); return; } modal(say('leave', '离开这局？', `${G.round ? stats([['round', '已打', G.round + ' 轮'], ['ppl', '在场', `${G.alive().length}/${G.ps.length} 人`]]) : ''}<p>${net ? '你的座位交给电脑接着打，这一局回不来了。只是想歇一下，可以用托管。' : '进度不会保留，也不计入战绩。'}</p>`, `<div class="row"><button data-x>继续玩</button><button class="ok" id="q1">离开</button></div>`)); $('q1').onclick = quit; };
function quit() { tipHide(); if (net) { net.leave(); return; } const r = req; if (G) { const g = G; G = null; g.over = g.over || {side: 'none', why: '离开'}; } req = null; $('modal').hidden = true; modalClose = null; if (r) r.resolve(r.none ?? null); home(); }
/* 手机顶栏放不下，除了离开都收进“更多” */
function menu() {
  modal(head('更多') + `<div class="mo"><div class="spd">${ic('bolt')}<b>速度</b><div class="seg">${SPEED.map(([n], i) => `<button data-i="${i}">${n}</button>`).join('')}</div></div>${volHTML()}<div class="mb"><button id="m1">${ic('flip')}${auto ? '取消托管' : '托管'}</button><button id="m2">${ic('log')}记录</button><button id="m3">${ic('book')}玩法</button></div></div>`);
  const sp = [...$('sheet').querySelectorAll('.spd [data-i]')], on = () => sp.forEach((b, i) => { b.className = i === opt.speed ? 'on' : ''; b.setAttribute('aria-pressed', i === opt.speed); }); on(); sp.forEach((b, i) => { b.onclick = () => { opt.speed = i; store.set('opt', opt); setBtns(); on(); }; });
  bindVol($('sheet')); $('m1').onclick = () => { close(); $('btnAuto').onclick(); }; $('m2').onclick = () => logs(); $('m3').onclick = rules;
}
$('btnMore').onclick = menu;
const setBtns = () => { $('btnAuto').textContent = auto ? '托管中' : '托管'; $('btnSpeed').textContent = SPEED[opt.speed][0]; $('btnSound').textContent = opt.sound ? '声音开' : '声音关'; $('btnMute').innerHTML = ic(opt.sound ? 'on' : 'off'); $('btnMute').setAttribute('aria-label', opt.sound ? '关声音' : '开声音'); $('btnAuto').className = auto ? 'on' : ''; $('btnAuto').setAttribute('aria-pressed', auto); };
$('btnSpeed').onclick = () => { opt.speed = (opt.speed + 1) % 3; store.set('opt', opt); setBtns(); };
$('btnMute').onclick = $('btnSound').onclick = () => { opt.sound = !opt.sound; SND.init(); SND.set(opt.sound); store.set('opt', opt); setBtns(); };
$('btnAuto').onclick = () => { if (net) { net.auto(!auto); return; } auto = !auto; setBtns(); if (auto && req) answer(req.ai ? req.ai() : req.none ?? null); };

/* ---------- 开局 ---------- */
/* 逆时针入座：自己在下方，下家在右手边。CELL 是手机上的行和列 */
const strand = d => `<path class="r1" d="${d}"/><path class="r2" d="${d}"/><path class="r3" d="${d}"/>`; // 一股绳：深色描边、麻色绳身、绳纹
const POS = {7: [[92, 76], [92, 32], [71, 19], [50, 17], [29, 19], [8, 32], [8, 76]], 4: [[91, 56], [67, 19], [33, 19], [9, 56]]};
const CELL = {7: ['2/4', '1/4', '1/3', '1/2', '1/1', '2/1', '2/2'], 4: ['1/4', '1/3', '1/2', '1/1']};
/* 横置：缆绳绕过牌身打结。绳子一直在，靠 .link 绕上、松开 */
const ROPE = `<svg class="rope" viewBox="0 0 140 60" preserveAspectRatio="none" aria-hidden="true">${['M-6 17C40 27 100 21 146 11', 'M-6 38C44 30 96 43 146 47'].map(strand).join('')}</svg><svg class="knot" viewBox="0 0 48 48" aria-hidden="true">${['M20 25C12 32 10 38 12 46', 'M28 25C36 31 39 36 38 44', 'M24 24C8 8 4 26 24 24C44 22 40 40 24 24'].map(strand).join('')}</svg>`;
function start(heroId) {
  SND.init(); if (deal.net) { net.pick(heroId); return; }
  const d = deal, roles = d.roles; d.take(0, heroId); d.auto(); delete deals[d.key]; const heroes = d.heroes;
  ART.load(heroes.map(id => 'h-' + (id !== heroId && HEROES[id].skills.some(s => s.tag === '隐匿技') ? 'veil' : id)));
  const g = new CD.Game({roles, heroes, human: 0, hard: !!opt.hard, why: true, io: {}});
  g.io = {ask: (p, r) => g === G ? ask(p, r) : (r.none ?? null), ev: e => g === G ? onEv(e) : null, log: (s, c) => { if (g !== G) return; feed.push([s, c]); if (feed.length > 5) feed.shift(); }};
  table(g, 0); g.run().catch(e => { console.error(e); if (g === G) modal(say('lose', '对局出错了', `<p>${String(e.message).replace(/[<&]/g, '')}</p>`, `<div class="row"><button class="ok" id="eh">回首页</button></div>`), '', null), $('eh').onclick = quit; });
}
/* 摆好桌子：seat 是自己的座位，永远画在下方，其他人按行动顺序排 */
function table(g, seat) {
  const n = g.ps.length; G = g; me = g.ps[seat]; auto = skipAll = false; req = null; feed = []; guess = {}; window.__G = g; ART.load(g.ps.map(p => 'h-' + hd(p).id)); VO.reset(); VO.ready(g.ps.map(p => p === me && p.veil ? p.veil.id : p.h.id)); if (!g.round) VO.enter((me.veil || me.h).id);
  show('game'); setBtns(); $('played').innerHTML = ''; $('lines').innerHTML = ''; judging = null; heldBy = new Map(); $('hand').innerHTML = ''; now = base = lastSk = null; outer = []; arrows = new Map(); cardEl = new Map(); from = null;
  $('seats').innerHTML = ''; $('me').innerHTML = ''; seats = g.ps.map((p, i) => { const at = (i - seat + n) % n, el = document.createElement('div'); el.className = 'seat'; el.dataset.p = i; el.tabIndex = 0; el.setAttribute('role', 'button');
    el.innerHTML = `<div class="fl"><div class="por"></div><div class="bk"></div><div class="wx"><i class="fog"></i><i class="famine"></i><i class="storm"></i></div></div>${ROPE}<div class="jz"></div><button class="role" data-r="${i}" aria-label="身份标记"></button><div class="tags"></div><div class="eqs"></div><div class="nm"><div class="n1"><b></b><span class="hc"></span></div><div class="n2"><span class="pips"></span><span class="far"></span></div></div>`;
    if (at) { const [x, y] = POS[n - 1][at - 1]; el.style.left = x + '%'; el.style.top = y + '%'; el.style.gridArea = CELL[n - 1][at - 1]; if (x > 70) el.classList.add('r'); $('seats').append(el); } else $('me').append(el);
    el.onclick = () => clickSeat(p); el.onkeydown = e => { if (e.target === el && (e.key === ' ')) { e.preventDefault(); clickSeat(p); } };
    el.querySelector('.role').onclick = e => { e.stopPropagation(); if (p.shown || p === me) { modal(say(p.role, ROLES[p.role].n, `<p>${ROLES[p.role].goal}。</p>${goal(p.role)}`)); return; } const o = ['', 'snuff', 'guard', 'loner']; guess[i] = o[(o.indexOf(guess[i] || '') + 1) % 4]; render(); };
    return el; });
  render();
}
function sky(f) { const r = document.documentElement.style; r.setProperty('--d', Math.max(0, (f - .55) / .45).toFixed(3)); }

/* ---------- 事件动画 ---------- */
/* 颜色只有三种含义：harm 伤害与妨碍，help 帮助，gold 其他。箭头、目标框和结果标签都用同一套。 */
const TONE = {hit: 'harm', duel: 'harm', blaze: 'harm', borrow: 'harm', din: 'harm', tide: 'harm', toss: 'harm', snatch: 'harm', fog: 'harm', famine: 'harm', storm: 'harm', soup: 'help', lantern: 'help', market: 'help', salve: 'help', poison: 'harm'};
const tone = k => TONE[k] || 'gold';
const T = CD.PACE;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, pace = () => Math.min(1, rate());
let now = null, base = null, outer = [], lastSk = null, arrows = new Map(), cardEl = new Map(), from = null; // now：台面上正在结算的一步；base：正在结算的那张牌，被技能打断后要回到它；outer：外面几层的 base；lastSk：刚发动的技能，视为使用的牌要标上它；from：自己刚打出的牌原来的位置
const who = p => `<b>${p === me ? '你' : p.n}</b>`, many = ts => ts.length > 3 ? `<b>${ts.length} 人</b>` : ts.map(who).join('、'), kn = k => `【${KINDS[k].n}】`;
const box = el => el.getBoundingClientRect(), seatBox = p => box(seats[p.i]);

/* 声音从谁那边来：座位在屏幕左边就偏左 */
const from2 = p => { if (!p || p === me) return 0; const b = seatBox(p); return ((b.left + b.right) / innerWidth - 1) * .6; };
async function onEv(e) {
  if (e.t === 'over') { render(); await wait(700); if (G) result(); return; }
  if (skipAll) return; stale(); const g = G; let ms = T[e.t] || 0;
  if (e.t === 'round') sky(Math.min(.55, g.round / 24));
  SND.ev(e, me, from2(e.from || e.p), opt.speed === 2); VO.ev(e, me, from2(e.from || e.p), opt.speed === 2);
  if (e.t === 'open' || e.t === 'virtual') outer.push(base); if (e.t === 'shut') base = outer.pop() || null; if (e.t === 'idle' && now) now.cast = false;
  if (e.t === 'turn') { act(null); base = lastSk = null; outer = []; if (e.p === me) { ms = T.mine; banner(`${fc(me)}你的回合`); } }
  else if (e.t === 'use' && e.resp) { ms = T.resp; back(); reply(e.p, e.c, e.kind, '打出', e.by); }
  else if (e.t === 'use') {
    const ts = e.ts.filter(t => t !== e.p), K = KINDS[e.kind], by = e.by || (now && now.cast && now.src === e.p ? now.word : ''); if (!ts.length) ms = T.solo;
    act({src: e.p, c: e.c, by, ts, tone: tone(e.kind), head: `${who(e.p)}${ts.length ? ` 对 ${many(ts)}` : ''} ${K.type === 'e' ? '装备' : '使用'}${e.kind !== e.c.k ? `${kn(e.c.k)}当` : ''}${kn(e.kind)}`}); if (e.kind !== 'soup') base = now; // 救人的暖汤不算，救完还要回到原来那张牌
  }
  else if (e.t === 'cast' || e.t === 'skill' || e.t === 'note') { // cast：刚点下技能，还在选牌选人；skill：选完了；note：自己起作用的技能
    const ts = (e.ts || []).filter(t => t !== e.p), cast = e.t === 'cast' || e.t === 'skill' && !!now && now.cast && now.src === e.p; if (e.t !== 'note') lastSk = {p: e.p, n: e.n};
    act({src: e.p, word: e.n, sk: true, cast, c2: e.c, ts, tone: 'gold', head: `${who(e.p)}${ts.length ? ` 对 ${many(ts)}` : ''} ${e.t === 'note' ? '' : '发动'}「${e.n}」${e.txt ? `<small>${e.txt}</small>` : ''}`}); }
  else if (e.t === 'virtual') { const ts = e.ts.filter(t => t !== e.p), n = lastSk && lastSk.p === e.p ? lastSk.n : ''; act({src: e.p, word: n, sk: !!n, cast: !!now && now.cast && now.src === e.p, v: e.k, ts, tone: tone(e.k), head: `${who(e.p)}${ts.length ? ` 对 ${many(ts)}` : ''} 使用${kn(e.k)}`}); base = now; }
  else if (e.t === 'debut') { ms = T.skill; ART.load(['h-' + e.p.h.id, 'f-' + e.p.h.id]); act({src: e.p, word: '登场', sk: true, ts: [], tone: 'gold', head: `${who(e.p)} 登场`}); }
  else if (e.t === 'mark' && e.over !== undefined) { ms = T.over; pop(e.p, e.over ? '翻面' : e.p === g.cur && !g.ph ? '跳过回合' : '翻回正面', 'gold'); }
  else if (e.t === 'mark' && seats[e.p.i].classList.contains('link') !== e.p.link) { ms = T.link; pop(e.p, e.p.link ? '横置' : '重置', 'gold'); }
  else if (e.t === 'scout') { chip(e.to, e.yes ? '是熄灯客' : '不是熄灯客', e.yes ? 'harm' : 'help'); banner(`<span>${fc(e.to)}${e.to === me ? '你' : e.to.n}</span><span>${e.yes ? '是' : '不是'}${mark('snuff')}${ROLES.snuff.n}</span>`); }
  else if (e.t === 'judge') { judging = e; act({src: e.p, c: {...e.c, k: e.k}, ts: [], tone: 'gold', head: `${who(e.p)} 要判定${kn(e.k)}`}); }
  else if (e.t === 'judged') { const w = VERDICT[e.k], hit = e.r === 'hit'; if (e.f && now) { now.head = `${who(e.p)} 判定${kn(e.k)}：${SUITS[e.f.s]}${CD.rank(e.f.h)}，${w[2](hit)}`; now.tone = hit ? 'harm' : 'help'; const h = $('played').querySelector('.hl'); if (h) { h.innerHTML = now.head; h.className = 'hl ' + now.tone; } } pop(e.p, e.r === 'off' ? '抵消' : hit ? w[0] : w[1], hit ? 'harm' : 'help'); if (hit && e.k === 'storm') strike(e.p); judging = null; }
  else if (e.t === 'flip' && judging && judging.p === e.p) act({src: e.p, c: {...judging.c, k: judging.k}, c2: e.c, ts: [], tone: 'gold', head: `${who(e.p)} 判定${kn(judging.k)}`, deck: true});
  else if (e.t === 'flip') act({src: e.p, c: e.c, ts: [], tone: 'gold', head: `${who(e.p)} 判定「${e.why}」`, deck: true});
  else if (e.t === 'gift') act({src: e.p, c: e.c, ts: [e.to], tone: 'harm', head: `${who(e.p)} 把${kn(e.c.k)}交给 ${who(e.to)}`});
  else if (e.t === 'bane') act({src: e.p, c: e.c, ts: [], tone: 'harm', head: `${who(e.p)} 的${kn(e.c.k)}发作`});
  else if (e.t === 'show') { if (now && now.av.has(e.p)) reply(e.p, e.c, null, '亮出'); else act({src: e.p, c: e.c, ts: [], tone: 'gold', head: `${who(e.p)} 亮出一张手牌`}); }
  else if (e.t === 'contest') { act({src: e.p, c: e.a, c2: e.b, ts: [e.q], tone: 'gold', head: `${who(e.p)} 与 ${who(e.q)} 拼点`}); chip(e.p, e.r > 0 ? '赢' : e.r < 0 ? '输' : '平', e.r > 0 ? 'help' : 'harm'); chip(e.q, e.r < 0 ? '赢' : e.r > 0 ? '输' : '平', e.r < 0 ? 'help' : 'harm'); }
  else if (e.t === 'dmg') { if (e.via) { act({src: e.via, ts: [e.p], tone: 'harm', word: '连缆', head: `伤害沿${kn('cable')}传到 ${who(e.p)}`}); } else if (e.card && base && base.av.has(e.p)) back(); if (!now || !now.av.has(e.p)) { const s = e.src && e.src !== e.p ? e.src : null; act({src: s || e.p, ts: s ? [e.p] : [], tone: 'harm', word: '伤害', head: s ? `${who(s)} 对 ${who(e.p)} 造成伤害` : `${who(e.p)} ${e.lose ? '失去体力' : '受到伤害'}`}); } hurt(e.p); pop(e.p, '-' + e.n, 'harm'); }
  else if (e.t === 'heal') pop(e.p, '+' + e.n, 'help'); else if (e.t === 'shield') pop(e.p, '护盾 +' + e.n, 'help'); else if (e.t === 'block') pop(e.p, '无效', 'gold'); else if (e.t === 'miss') pop(e.p, '闪开', 'gold');
  else if (e.t === 'pool') { if (e.n) act({src: e.p, ts: [], tone: 'gold', word: '亮出', pool: e.cs.map(c => ({c, p: null})), head: `${who(e.p)}「${e.n}」亮出 ${e.cs.length} 张牌`}); else back(); if (now && !e.n) { now.pool = e.cs.map(c => ({c, p: null})); now.head = `${who(now.src)} 使用${kn('market')}，每人拿一张`; act(now, true); } }
  else if (e.t === 'take') { back(); const i = now && now.pool ? now.pool.findIndex(x => x.c === e.c) : -1; if (i >= 0) { now.pool[i].p = e.p; const el = $('played').querySelectorAll('.pc')[i]; el.outerHTML = pcell(now.pool[i]); fly(cardHTML(e.c), box($('played').querySelectorAll('.pc')[i]), seatBox(e.p)); } if (!e.left) ms += 900; }
  else if (e.t === 'draw') { const a = box($('clock')); for (let i = 0; i < Math.min(3, e.n); i++) fly('<div class="card back"></div>', a, seatBox(e.p), i * 70); }
  else if (e.t === 'move') for (let i = 0; i < Math.min(3, e.n); i++) fly('<div class="card back"></div>', seatBox(e.from), seatBox(e.to), i * 70);
  else if (e.t === 'discard') { const a = e.p === me ? box($('hand')) : seatBox(e.p); e.cs.slice(0, 4).forEach((c, i) => fly(cardHTML(c), a, box($('feed')), i * 60, i * 26 - 13 * Math.min(3, e.cs.length - 1))); }
  else if (e.t === 'die') { chip(e.p, '出局', 'harm'); banner(`<span>${fc(e.p)}${e.p === me ? '你' : e.p.n}出局，</span><span>身份是${mark(e.p.role)}${ROLES[e.p.role].n}</span>`); }
  if (e.t === 'mark' && e.over === undefined && !ms && now && now.c && e.p.judge.some(j => j.c === now.c)) ms = T.put;
  render(); ms *= rate(); if (ms) await wait(ms); if (!net) await reading(g);
}
/* 换了阶段，台面上的旧内容就收起 */
function stale() { if (now && (now.ph !== G.ph || now.turn !== G.turnNo)) { act(null); base = null; } }
/* 群体牌结算到一半插进别的技能时，回到那张牌，已有的结果保留 */
function back() { if (!base || now === base) return; const old = base.ch; act(base, true); for (const [p, x] of old) chip(p, ...x); }
/* 台面：谁，用什么，对谁，结果如何 */
const avatar = p => `<span class="av" data-i="${p.i}" style="--f:${FAC[hd(p).fac]}"><span class="fc">${ART.face(hd(p).id)}</span><em>${p === me ? '你' : p.n}</em></span>`;
/* 开市：亮出的牌排成一行，谁拿走就在牌下标出谁 */
const pcell = x => `<span class="pc${x.p ? ' got' : ''}${x.p === me ? ' mine' : ''}">${cardHTML(x.c)}${x.p ? `<em>${fc(x.p)}${x.p === me ? '你' : x.p.n}</em>` : '<em></em>'}</span>`;
/* 手机屏幕矮时，台面剩的高度放不下这一行，就整行缩小，不让操作区切掉 */
function fit() { const w = $('played').querySelector('.rw'); if (!w) return; w.style.zoom = ''; if (innerWidth > 820) return; const r = box(w), k = (box($('stage')).bottom - 3 - r.top) / r.height; if (k < 1) w.style.zoom = Math.max(.5, k).toFixed(3); }
/* 技能牌：立绘、技能名，装备给的技能换成那件装备 */
const skCard = a => { const k = KN[a.word], s = SN[a.word] || SN[a.word.split('·')[0]]; return `<span class="av skc${a.word.length > 3 ? ' ln' : ''}" data-i="${a.src.i}"${k ? ` data-k="${k}"` : s ? ` data-s="${s}"` : ''} style="--f:${FAC[hd(a.src).fac]}"><span class="sp">${k ? ART.icon(k) : ART.portrait(hd(a.src).id)}</span><b>${a.word}</b></span>`; };
/* 视为使用的牌：没有花色点数 */
const vCard = k => `<div class="card vt ${KINDS[k].type}" data-k="${k}"><span class="c1">视为</span>${ART.icon(k)}<span class="cn">${KINDS[k].n}</span></div>`;
const byTag = n => n ? `<span class="by">${n}</span>` : '', played = (c, n) => cardHTML(c).replace(/<\/div>$/, byTag(n) + '</div>');
function act(a, again) {
  const el = $('played'); if (!a) { now = null; el.innerHTML = ''; return; }
  now = a; a.ph = G.ph; a.turn = G.turnNo; a.ch = new Map(); a.id = (act.n = (act.n || 0) + 1);
  el.innerHTML = `<p class="hl ${a.tone}">${a.head}</p><div class="rw${a.ts.length > 4 ? ' lots' : ''}${a.pool ? ' pool' : ''}">${a.sk ? skCard(a) : avatar(a.src)}${a.c ? played(a.c, a.by) : a.v ? vCard(a.v) : a.sk ? '' : `<span class="plq" style="--f:${FAC[a.src.h.fac]}">${a.word}</span>`}${a.pool ? `<span class="pcs">${a.pool.map(pcell).join('')}</span>` : ''}${a.ts.length && !a.pool ? `<svg class="to ${a.tone}" viewBox="0 0 26 20" aria-hidden="true"><path d="M1 7h13V1l11 9-11 9v-6H1z"/></svg>` : ''}${a.c2 ? cardHTML(a.c2) : ''}<span class="avs">${a.pool ? '' : a.ts.map(avatar).join('')}</span><span class="rs"></span></div>`;
  fit(); a.av = new Map([...el.querySelectorAll('.av')].map(x => [G.ps[x.dataset.i], x]));
  if (again) return; const c = el.querySelectorAll('.card'); if (a.pool) { for (const x of c) enter(x, box($('clock'))); } else if (a.deck && c[1]) enter(c[1], box($('clock'))); /* 要判的牌已经摆着，翻开的牌从时钟那里飞进来 */ else { if (c[0]) enter(c[0], a.deck ? box($('clock')) : a.src === me && from ? from : seatBox(a.src)); if (c[1]) enter(c[1], seatBox(a.ts[0])); } from = null;
}
function reply(p, c, kind, verb = '打出', by = '') { const r = $('played').querySelector('.rs'); if (!r) return; r.innerHTML = `${played(c, by)}<em>${p === me ? '你' : p.n}${verb}${kind && kind !== c.k ? '，当' + kn(kind) : ''}</em>`; enter(r.firstChild, p === me && from ? from : seatBox(p)); from = null; chip(p, verb, 'gold'); }
function chip(p, s, c) { const a = now && now.av.get(p); if (!a) return; now.ch.set(p, [s, c]); let x = a.querySelector('i'); if (!x) a.append(x = document.createElement('i')); x.textContent = s; x.className = ''; void x.offsetWidth; x.className = 'go1 ' + c; }
function pop(p, s, c) { chip(p, s, c); const d = document.createElement('div'); d.className = 'pop ' + c + (c === 'harm' && s.length > 2 && s[0] !== '-' ? ' wd' : ''); d.textContent = s; seats[p.i].append(d); setTimeout(() => d.remove(), 1100); }
function hurt(p) { const e = seats[p.i]; e.classList.remove('hurt'); void e.offsetWidth; e.classList.add('hurt'); }
function banner(s) { const b = $('banner'); b.hidden = true; void b.offsetWidth; const t = 1500 * Math.max(.65, pace()); b.style.animationDuration = t + 'ms'; b.innerHTML = s; b.hidden = false; clearTimeout(banner.t); banner.t = setTimeout(() => { b.hidden = true; }, t); }
/* 牌从 r 的位置飞到自己的位置 */
function enter(el, r) { if (calm) return; const b = box(el); if (!b.width) return; el.animate([{transform: `translate(${r.left + r.width / 2 - b.left - b.width / 2}px,${r.top + r.height / 2 - b.top - b.height / 2}px) scale(.5)`, opacity: .2}, {opacity: 1, offset: .4}, {transform: 'none'}], {duration: 380 * pace(), easing: 'cubic-bezier(.2,.8,.3,1)'}); }
function fly(h, a, b, delay = 0, dx = 0) {
  if (calm || document.querySelectorAll('.fly').length > 10) return; const d = document.createElement('div'); d.className = 'fly'; d.innerHTML = h; document.body.append(d);
  const at = (r, x) => `translate(${r.left + r.width / 2 + x}px,${r.top + r.height / 2}px) translate(-50%,-50%)`;
  d.animate([{transform: at(a, 0) + ' scale(.35)', opacity: 0}, {opacity: 1, offset: .25}, {opacity: 1, offset: .75}, {transform: at(b, dx) + ' scale(.45)', opacity: 0}], {duration: 520 * pace(), delay: delay * pace(), easing: 'ease-in-out', fill: 'both'}).onfinish = () => d.remove();
}
/* 箭头：选目标时画预览，结算时一直留到这一步结束 */
function aims() {
  if (req && sel && sel.targets.length) { const t = req.t === 'play' && !sel.skill && sel.cards[0] ? tone(G.kind(me, sel.cards[0])) : 'gold'; return sel.targets.filter(p => p !== me).map(p => [me, p, t, 'aim']); }
  if (!now || G.over || (req && req.t === 'play')) return []; return now.ts.length > 3 ? [] : /* 人多时只亮框，不画线 */ now.ts.filter(p => p !== now.src).map(p => [now.src, p, now.tone, now.id]);
}
/* 一名角色占的地方：自己算整块操作区的上沿；正在行动的人连同牌下的小标签一起算 */
function spot(p, R) {
  const r = seatBox(p), q = {l: r.left - R.left, t: r.top - R.top, r: r.right - R.left, b: r.bottom - R.top};
  if (p === me) { q.t = box($('mine')).top - R.top; q.b = R.height; } else if (p === G.cur && innerWidth > 820) q.b += 24; return q;
}
/* 电脑版画法：试遍两张牌各边的出入口和弯度，挑一条短、不穿过别人的牌、也不和已有的线挤在一起的 */
function curve(A, B, toMe, fromMe, walls, R, used, card) {
  const ports = (q, own) => own ? [.2, .46, .72, .98, 1.16, 1.34].map(k => [q.l + (q.r - q.l) * k, q.t - 5, 0, -1]) : [.24, .5, .76].flatMap(k => { const x = q.l + (q.r - q.l) * k, y = q.t + (q.b - q.t) * k; return [[q.l - 5, y, -1, 0], [q.r + 5, y, 1, 0], [x, q.b + 5, 0, 1], ...(k < .5 ? [] : [[x, q.t - 5, 0, -1]])]; });
  const inn = (q, x, y, m) => x > q.l - m && x < q.r + m && y > q.t - m && y < q.b + m; let best = null, low = 1e9; const tight = (q, own, o) => ports(q, own).filter(p => p[3] !== 1 || o.t - q.b > 46); // 自己和正上方那张牌只隔一条窄缝时，改从牌的侧面进出
  for (const [ax, ay, au, av] of toMe ? tight(A, false, B) : ports(A, fromMe)) for (const [bx, by, bu, bv] of fromMe ? tight(B, false, A) : ports(B, toMe)) { const D = Math.hypot(bx - ax, by - ay);
    let base = 0; for (const u of used) { if (Math.hypot(u[0][0] - ax, u[0][1] - ay) < 22) base += 160; }
    for (const h of [.2, .45, .8]) for (const k of [.2, .45, .8]) { if (D + base >= low) continue; const x1 = ax + au * Math.max(10, D * h), y1 = ay + av * Math.max(10, D * h), x2 = bx + bu * Math.max(10, D * k), y2 = by + bv * Math.max(10, D * k), pt = []; let c = base, len = 0, turn = 0, was = null;
      for (let i = 0; i <= 28 && c + len < low; i++) { const v = i / 28, u = 1 - v, x = u * u * u * ax + 3 * u * u * v * x1 + 3 * u * v * v * x2 + v * v * v * bx, y = u * u * u * ay + 3 * u * u * v * y1 + 3 * u * v * v * y2 + v * v * v * by, o = pt[i - 1]; pt.push([x, y]);
        if (o) { len += Math.hypot(x - o[0], y - o[1]); const an = Math.atan2(y - o[1], x - o[0]); if (was !== null) turn += Math.abs(Math.atan2(Math.sin(an - was), Math.cos(an - was))); was = an; }
        if (walls.some(q => inn(q, x, y, 11)) || inn(A, x, y, 1) || inn(B, x, y, 1)) c += 500; if (x < 10 || x > R.width - 10 || y < 46) c += 300; if (i > 5) for (const w of used) if (w.some(z => Math.abs(z[0] - x) < 11 && Math.abs(z[1] - y) < 11)) c += 30; if (inn(card, x, y, 0)) c += 9; }
      c += len + turn * turn * 36 + Math.max(0, 34 - len) * 14; if (c < low) { low = c; best = pt; } } }
  return best;
}
/* 手机画法：座位挨得很紧，绕着走反而乱，直接从牌的正中心连到牌的正中心 */
function straight(a, b, R) {
  const [p, q] = [a, b].map(x => { const r = seatBox(x); return [(r.left + r.right) / 2 - R.left, (r.top + r.bottom) / 2 - R.top]; }), n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3) + 2;
  return Array.from({length: n + 1}, (_, i) => [p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n]);
}
let meTop = 0;
function drawArrows(list, still) {
  const s = $('lines'), R = box($('game')), small = innerWidth <= 820, keep = new Set(list.map(([a, b, t, id]) => `${id}-${a.i}-${b.i}-${t}`)); s.setAttribute('viewBox', `0 0 ${R.width} ${R.height}`);
  for (const [k, g] of arrows) if (still || !keep.has(k)) { arrows.delete(k); if (still) g.remove(); else { g.classList.add('out'); setTimeout(() => g.remove(), 240); } }
  const at = new Map(G.ps.map(p => [p, spot(p, R)])), C = box($('played')), M = box($('mine')), mine = {l: M.left - R.left, r: M.right - R.left, t: M.top - R.top + 8, b: R.height};
  for (const [a, b, t, id] of list) {
    const key = `${id}-${a.i}-${b.i}-${t}`; if (arrows.has(key)) continue; const A = at.get(a), B = at.get(b);
    const pt = small ? straight(a, b, R) : curve(A, B, b === me, a === me, G.ps.filter(p => p !== a && p !== b && p !== me).map(p => at.get(p)).concat(mine), R, [...arrows.values()].map(g => g.pts), {l: C.left - R.left, r: C.right - R.left, t: C.top - R.top, b: C.bottom - R.top});
    const len = pt.reduce((n, q, i) => i ? n + Math.hypot(q[0] - pt[i - 1][0], q[1] - pt[i - 1][1]) : 0, 0), k = Math.min(small ? .72 : 1, Math.max(.55, len / 46)), [x, y] = pt[pt.length - 1]; let j = pt.length - 2; while (j > 1 && Math.hypot(pt[j][0] - x, pt[j][1] - y) < 15 * k) j--;
    const an = Math.atan2(y - pt[j][1], x - pt[j][0]) * 180 / Math.PI, d = 'M' + pt.slice(0, j + 1).map(q => q.map(n => n.toFixed(1)).join(' ')).join('L');
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', `ar ${t}${still ? ' still' : ''}`); g.innerHTML = `<path class="u" pathLength="1" d="${d}"/><path class="l" pathLength="1" d="${d}"/><path class="h" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${an.toFixed(1)}) scale(${k.toFixed(2)})" d="M1 0L-19-11l4 11-4 11z"/>`; g.pts = pt; s.append(g); arrows.set(key, g);
  }
}
/* 正要用属性伤害打一名横置的人，或正看着其中一人：把会一起受伤的人标出来 */
function caught() {
  if (!G) return; const c = req && req.t === 'play' && sel && !sel.skill && sel.cards[0], k = c && G.kind(me, c), hit = c && (k === 'blaze' || (k === 'hit' && c.nat)) && sel.targets.find(p => p.link), at = hit || (tipEl && tipEl.dataset.p && G.ps[tipEl.dataset.p]), on = !!(at && at.link && at.alive);
  G.ps.forEach((p, i) => seats[i].classList.toggle('tied', on && p !== at && p.link && p.alive));
}
addEventListener('resize', () => { if (G && !$('game').hidden) { render(); drawArrows(aims(), true); } });

/* ---------- 询问玩家 ---------- */
const only = r => r.t === 'cards' && r.list.length === 1 && r.min <= 1 && r.max >= 1; // 只有一张能选：先替玩家选上
let askAt = 0, endArm = false, endT = 0; // askAt：这次询问出现的时刻；endArm：还有牌能用时，“结束回合”已经点过一下
const early = () => only(req) && performance.now() - askAt < 350; // 刚弹出就点到的“确定”多半是上一步的连点，不算
function arm() { endArm = true; clearTimeout(endT); endT = setTimeout(() => { if (endArm) { endArm = false; if (req) render(); } }, 4000); SND.play('nope'); render(); }
function ask(p, r) {
  if (r.poll && mute.has(r.poll)) return Promise.resolve(r.none);
  if (!net && (auto || skipAll)) return wait(auto && !skipAll ? 200 * SPEED[opt.speed][1] : 0).then(() => r.ai ? r.ai() : r.none ?? null);
  if (r.t === 'cards' && G.ph === 'drop' && G.cur === me) VO.say('n/drop');
  return new Promise(resolve => { req = {...r, resolve}; sel = {cards: only(r) ? r.list.slice() : [], targets: [], skill: null}; endArm = false; askAt = performance.now(); stale(); if (r.t !== 'play') { SND.play(base && base.tone === 'harm' && base.ts.includes(me) && r.t === 'cards' ? 'askhit' : 'ask'); if (base && base.ts.includes(me) && !(now && now.av.has(me))) back(); }
    if (innerWidth > 820 && r.t === 'cards' && base && base.pool && r.list.every(c => base.pool.some(x => x.c === c))) { back(); req.pool = true; }
    else if (r.t === 'pick' || (r.t === 'cards' && !r.list.every(c => me.hand.includes(c)))) tray(); render(); seek(); });
}
function answer(v) { if (!pinned) tipHide(); const r = req; if (!r) return; req = null; sel = null; if (r.tray) $('modal').hidden = true, modalClose = null; render(); r.resolve(v); }
/* 同类只能选一张时（r.kin），点了同类的另一张，就把原来那张换下来 */
const rival = (r, l, c) => r.kin && l.find(x => x !== c && r.kin[r.list.indexOf(x)] === r.kin[r.list.indexOf(c)]);
function tray() { // 不在手牌里的牌，用弹层挑；要选几张都在这一个弹层里选完
  const r = req; r.tray = true; const pick = r.t === 'pick', one = pick && !r.n, min = pick ? r.n || 1 : r.min, max = pick ? r.n || 1 : r.max, backs = pick ? Array.from({length: r.hand}, () => ({})) : [], all = [...backs, ...(pick ? r.eq : r.list)]; let S = only(r) ? r.list.slice() : [];
  modal(`<h2 class="q">${pict(r.title)}</h2><div class="cards">${all.map((c, i) => i < backs.length ? `<button class="card back" data-i="${i}" aria-label="一张手牌"></button>` : r.by ? `<span class="own">${cardHTML(c, '', 'button', `data-i="${i}"`)}<em>${r.by[i]}</em></span>` : cardHTML(c, '', 'button', `data-i="${i}"`)).join('')}</div>${one ? '' : `<div class="row">${max > 1 ? '<span class="sofar" id="tc" aria-live="polite"></span>' : ''}${r.opt ? '<button id="tn">不选</button>' : ''}<button class="ok" id="ty">确定</button></div>`}`, 'tray', null);
  const bs = [...$('sheet').querySelectorAll('.card')], draw = () => { bs.forEach((b, i) => { const on = S.includes(all[i]); b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); if (r.order && on) b.dataset.n = S.indexOf(all[i]) + 1; else delete b.dataset.n; }); if (one) return; $('ty').disabled = S.length < min || S.length > max; if (max > 1) $('tc').textContent = `已选 ${S.length} 张，${min === max ? `要选 ${max} 张` : `最多 ${max} 张`}`; };
  bs.forEach((b, i) => b.onclick = () => { const c = all[i]; if (one) { SND.play('pick'); answer(i < backs.length ? 'hand' : c); return; } const x = rival(r, S, c); if (S.includes(c)) S = S.filter(y => y !== c); else if (x) S[S.indexOf(x)] = c; else if (max === 1) S = [c]; else if (S.length < max) S.push(c); else { SND.play('nope'); return; } SND.play('pick'); draw(); });
  if (!one) { $('ty').onclick = () => { if (!early()) answer(pick ? S.map(c => backs.includes(c) ? 'hand' : c) : S); }; if (r.opt) $('tn').onclick = () => answer([]); } draw();
}
const span = (a, b) => a === b ? a : b > 9 ? `至少 ${a}` : `${a}–${b}`;
/* 当前可选的牌、目标与是否可以确定 */
function state() {
  const o = {cards: [], targets: [], ok: false, title: '', sub: ''}; if (!req) return o; const r = req;
  if (r.t === 'yes') return {...o, title: r.title, ok: true};
  if (r.t === 'cards') return {...o, cards: r.list, title: r.title, sub: r.pool ? '点台面上亮着的牌。' : '', ok: sel.cards.length >= r.min && sel.cards.length <= r.max, max: r.max};
  if (r.t === 'option') return {...o, title: r.title};
  if (r.t === 'targets') return {...o, targets: r.list, title: r.title, ok: sel.targets.length >= r.min, tmax: r.max};
  if (r.t !== 'play') return o;
  if (sel.skill) { const s = sel.skill, a = s.act, c = a.cards, t = a.targets, cmin = c ? num(c.min, G, me) : 0, cmax = c ? num(c.max, G, me) : 0, tmin = t ? num(t.min, G, me, sel.cards) : 0, tmax = t ? num(t.max, G, me, sel.cards) : 0; o.max = c ? cmax : 0; o.tmax = tmax; o.title = `「${s.n}」`; o.sub = ([cmax ? `选 ${span(cmin, cmax)} 张牌` : '', t && (tmax || !cmin) ? `选 ${span(tmin, tmax)} 名角色` : ''].filter(Boolean).join('，再') || '按确定发动') + '。' + (TOUCH ? '长按' : '指着') + '技能名看说明。';
    if (c) o.cards = me.hand.filter(x => c.f(G, me, x)); if (t && tmax && sel.cards.length >= cmin) o.targets = G.alive().filter(q => t.f(G, me, q, sel.cards)); o.ok = sel.cards.length >= cmin && sel.targets.length >= tmin && sel.targets.length <= tmax && (!a.valid || a.valid(G, me, sel.cards, sel.targets)); return o; }
  o.cards = me.hand.filter(c => G.usable(me, c)); o.max = 1; const c = sel.cards[0];
  if (sel.peek && !c) return {...o, title: `${kn(sel.peek.k)}现在不能用`, sub: G.why(me, sel.peek) + '。'};
  if (sel.why && !c) return {...o, title: `「${sel.why.n}」${sel.why.act ? '现在不能用' : '不用点'}`, sub: G.whySkill(me, sel.why) + '。'};
  if (endArm && !c) return {...o, title: '还有牌能用，真的结束？', sub: '再点一次就结束回合，点牌可以接着出。'};
  if (!c) return {...o, title: '轮到你出牌', sub: o.cards.length ? '选一张亮着的牌，或点金色的技能。' : '没有能用的牌了，可以结束回合。'};
  const k = G.kind(me, c), sp = G.spec(me, c, k); o.title = `【${KINDS[k].n}】`; o.sub = KINDS[k].d; if (sp.auto) o.ok = true; else { o.targets = sp.list; o.tmax = sp.max; o.ok = sel.targets.length >= sp.min && sel.targets.length <= sp.max; } return o;
}
function autoTarget() { const s = state(); if (req && req.t === 'play' && !sel.targets.length && s.targets.length === 1 && s.tmax >= 1) sel.targets = s.targets.slice(); }
function clickCard(c) { if (!req || !sel || req.tray) return; endArm = false; const s = state(); let snd = 'pick'; if (sel.cards.includes(c)) { sel.cards = sel.cards.filter(x => x !== c); snd = 'drop'; } else if (s.cards.includes(c)) { const x = rival(req, sel.cards, c); if (x) sel.cards[sel.cards.indexOf(x)] = c; else if (s.max === 1) sel.cards = [c]; else if (sel.cards.length < s.max) sel.cards.push(c); else return; } else { if (req.t === 'play' && !sel.skill) { sel = {cards: [], targets: [], skill: null, peek: c}; SND.play('nope'); render(); } return; } sel.peek = sel.why = null; SND.play(snd); if (req.t === 'play' && !(sel.skill && sel.skill.act.valid)) sel.targets = []; autoTarget(); render(); }
function clickSeat(p) { const s = req && sel ? state() : null; if (s && s.targets.includes(p)) { if (sel.targets.includes(p)) sel.targets = sel.targets.filter(x => x !== p); else { if (s.tmax === 1) sel.targets = [p]; else if (sel.targets.length < s.tmax) sel.targets.push(p); } SND.play('aim'); render(); } else if (G) detail(p); }
function confirm() { const s = state(); if (!req || !s.ok || early()) return; SND.play('ok'); const r = req, pe = cardEl.get(sel.cards[0]); from = pe ? box(pe) : null; if (r.t === 'yes') answer(true); else if (r.t === 'cards') answer(sel.cards); else if (r.t === 'targets') answer(sel.targets); else if (r.t === 'play') answer(sel.skill ? {skill: sel.skill.id, cards: sel.cards, targets: sel.targets} : {card: sel.cards[0], targets: sel.targets}); }
function cancel() { if (!req || req.tray) return; SND.play('cancel'); endArm = false; const r = req; if (r.t === 'play') { sel = {cards: [], targets: [], skill: null}; render(); } else if (r.t === 'yes') answer(false); else if (r.t === 'option') { if (r.opt) answer(null); } else if (r.opt) answer([]); }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && pinned) { tipHide(); return; } if (!$('modal').hidden) { if (e.key === 'Escape' && modalClose) modalClose(); return; } if ($('game').hidden) return; if (e.key === 'Enter' && document.activeElement.tagName !== 'BUTTON') confirm(); else if (e.key === 'Escape') cancel(); });

/* ---------- 悬停气泡：牌、装备、技能、角色（手机上长按） ---------- */
const TOUCH = matchMedia('(hover: none)').matches, KN = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [v.n, k])), SK = {}; for (const h of Object.values(HEROES)) for (const k of h.skills) SK[k.id] = k; SK.scout = CD.SCOUT;
const SN = Object.fromEntries(Object.values(SK).map(k => [k.n, k.id])), TYPE = {b: '基本牌', t: '锦囊牌', d: '延时锦囊牌', e: '装备牌'};
/* 文字里的牌名、技能名可以指着看说明；记录里再标出人名和花色 */
function rich(t, log) {
  t = t.replace(/【([^】·]+)(·.)?】([♠♥♦♣])?(10|[2-9AJQK])?/g, (m, n, x = '', u, r = '') => `<span class="kw"${KN[n] ? ` data-k="${KN[n]}"` : ''}>${log ? n + x : `【${n}${x}】`}${u ? `<b class="${/[♥♦]/.test(u) ? 'rd' : ''}">${u}${r}</b>` : ''}</span>${u ? '' : r}`).replace(/「([^」]+)」/g, (m, n) => { const sk = SN[n] || SN[n.split('·')[0]]; return sk || KN[n] ? `<span class="kw sk1" data-${sk ? 's' : 'k'}="${sk || KN[n]}">${log ? n : m}</span>` : m; });
  return log && G ? G.ps.reduce((a, p) => a.replace(new RegExp(`〔${p.n}〕|${p.n}(?![^<]*>)`, 'g'), `<b class="pn${p === me ? ' me' : ''}">${p === me ? '你' : p.n}</b>`), t).replace(/〔([^〕]+)〕/g, '$1') : t;
}
/* 提示里的牌名配小图，人名配头像，技能名配星标 */
const pict = t => { t = rich(t).replace(/<span class="kw" data-k="(\w+)">/g, (m, k) => m + ART.icon(k)).replace(/<span class="kw sk1"[^>]*>/g, m => m + ic('skill')); return G ? G.ps.reduce((a, p) => a.replace(new RegExp(`${p.n}(?![^<]*>)`, 'g'), `<span class="pw">${fc(p)}${p.n}</span>`), t) : t; };
const chips = st => `<div class="chs">${st.map(x => `<span>${/【/.test(x) ? '' : ic(/^翻面/.test(x) ? 'flip' : 'mark')}<div>${pict(x)}</div></span>`).join('')}</div>`;
const seatStats = p => `<div class="sts"><span class="hpv">${p.veil ? '<b>体力未公开</b>' : Array.from({length: p.max}, (_, i) => `<i class="${i < p.hp ? '' : 'off'}"></i>`).join('')}${p.veil ? '' : `<b>${Math.max(0, p.hp)}/${p.max}</b>`}</span>${[p.shield && ['shield', '护盾', p.shield], ['hand', '手牌', p.hand.length], ['range', '攻击范围', G.range(p)], p !== me && p.alive && me.alive && ['dist', '和你距离', G.dist(me, p)]].filter(Boolean).map(([k, n, v]) => `<span>${ic(k)}${n}<b>${v}</b></span>`).join('')}</div>`;
const SH = {}; for (const h of Object.values(HEROES)) for (const k of h.skills) SH[k.id] = h;
const skillTip = k => { const h = SH[k.id]; if (!h) return `<div class="tk c">${mark('keeper')}<div><div class="t1"><b>${k.n}</b><em>八人局掌灯人的技能</em></div>${skHTML(k.d)}</div></div>`; return `<div class="tk"><span class="fc" style="--f:${FAC[h.fac]}">${ART.face(h.id)}</span><div class="t1"><b>${k.n}</b><em>${h.n}的技能</em></div></div>${skHTML(k.d)}`; };
const cardTip = k => { const v = KINDS[k]; return `<div class="tk c">${ART.icon(k)}<div><div class="t1"><b>${v.n}</b><em>${v.slot ? CD.SLOTS[v.slot] : TYPE[v.type]}</em></div><p>${v.d}</p></div></div>`; };
function roleTip(p) {
  if (p.shown || p === me) return `<div class="tk c">${mark(p.role)}<div><div class="t1"><b>${ROLES[p.role].n}</b><em>${p === me ? '你' : p.n}</em></div><p>${ROLES[p.role].goal}。</p></div></div>${goal(p.role)}`;
  const g = guess[p.i]; return `<div class="t1"><b>${g ? '你猜是' + ROLES[g].n : '身份未知'}</b></div><p>${g ? '点一下换成别的猜测。' : '点一下，记下你猜的身份。'}</p><div class="goal">${['snuff', 'guard', 'loner'].map(r => `<span class="g1${r === g ? ' cur' : ''}">${mark(r)}<b>${ROLES[r].n}</b></span>`).join('')}</div>`;
}
function seatTip(p) {
  const k = p.shown || p === me ? p.role : guess[p.i], r = p.shown || p === me ? ROLES[k].n : k ? `你猜是${ROLES[k].n}` : '身份未知', e = G.eqs(p), st = status(p);
  return `<div class="tk">${fc(p)}<div class="t1"><b>${hd(p).n}</b><em>${hd(p).title}</em></div><i class="idt">${k ? mark(k) : ic('eye')}${r}</i></div>${seatStats(p)}${e.length ? `<p class="t3">${e.map(c => `<span>${ART.icon(c.k)}${KINDS[c.k].n}</span>`).join('')}</p>` : ''}${st.length ? chips(st) : ''}${p.sk.map(k => `<div class="t4"><b>${k.n}</b><div>${skHTML(k.d)}</div></div>`).join('')}`;
}
const heroTip = h => `<div class="tk"><span class="fc" style="--f:${FAC[h.fac]}">${ART.face(h.id)}</span><div class="t1"><b>${h.n}</b><em>${h.title}</em></div></div>${h.skills.map(k => `<div class="t4"><b>${k.n}</b><div>${skHTML(k.d)}</div></div>`).join('')}`;
/* 阶段条的气泡：这一阶段做什么，场上谁有技能在这时发动 */
function phTip(k) {
  const [, , n, i, d, hs] = PH.find(x => x[0] === k), l = G ? G.alive().flatMap(p => p.sk.filter(s => hs.some(h => s[h])).map(s => `<span>${fc(p)}${p === me ? '你' : p.n}「${s.n}」</span>`)) : [];
  return `<div class="tk c">${ic(i)}<div><div class="t1"><b>${n}阶段</b></div><p>${rich(d)}</p></div></div>${l.length ? `<p class="t3">${l.join('')}</p>` : ''}`;
}
const tip = document.createElement('div'); tip.id = 'tip'; tip.hidden = true; document.body.append(tip);
let tipEl = null, tipW = null, tipT = 0, tipM = 0, swallow = false, pinT = 0, pinned = false; // tipW：等着弹出的元素；tipM：鼠标上次移动的时刻；pinned：鼠标停满 PIN 毫秒，气泡固定住，点别处才收
const PIN = 2000;
const tipFind = t => t.closest ? t.closest('[data-ph],[data-k],[data-h],[data-ro],[data-no],[data-s],.role[data-r],.seat[data-p],#game .av[data-i]') : null;
function tipHTML(e) { const d = e.dataset; if (d.ph) return phTip(d.ph); if (d.h) return heroTip(HEROES[d.h] || CD.VEIL); if (d.ro) return `<div class="tk c">${mark(d.ro)}<div><div class="t1"><b>${ROLES[d.ro].n}</b><em>${e.closest('#home') ? `${opt.n === 8 ? '八' : '五'}人局里有 ${CD.SETUPS[opt.n].filter(r => r === d.ro).length} 名` : '你'}</em></div><p>${ROLES[d.ro].goal}。</p></div></div>${goal(d.ro)}`; if (d.no) return `<div class="tk c">${mark('keeper')}<div><div class="t1"><b>${d.no} 号位</b><em>你</em></div><p>从掌灯人开始按行动顺序数。${+d.no === 1 ? '你每轮最先行动。' : `你每轮第 ${d.no} 个行动，和掌灯人的距离是 ${Math.min(d.no - 1, opt.n - d.no + 1)}。`}</p></div></div>`; if (d.j && G) { const p = G.ps[d.j]; return cardTip(d.k) + `<p class="t3"><span>${fc(p)}在${p === me ? '你' : p.n}的判定区，这张是 ${d.f}</span></p>`; } if (d.k) return cardTip(d.k); if (d.r) return G ? roleTip(G.ps[d.r]) : ''; if (d.s) return SK[d.s] ? skillTip(SK[d.s]) : ''; return G ? seatTip(G.ps[d.p ?? d.i]) : ''; }
function tipShow(e) {
  const h = tipHTML(e); if (!h) return; tipEl = e; put(tip, h); tip.hidden = false; const r = box(e), w = tip.offsetWidth, H = tip.offsetHeight, W = innerWidth, V = innerHeight, m = 8; let x = r.left + r.width / 2 - w / 2, y = (e.closest('#mine') ? box($('mine')).top : r.top) - H - 10; // 自己这边的气泡浮在操作区上方，不挡提示和按钮
 
  if (y < m) { if (r.bottom + H + 10 < V - m) y = r.bottom + 10; else { y = Math.max(m, Math.min(V - H - m, r.top)); x = r.right + 10 + w < W ? r.right + 10 : r.left - w - 10; } }
  tip.style.left = Math.max(m, Math.min(W - w - m, x)) + 'px'; tip.style.top = y + 'px';
}
function tipHide() { clearTimeout(tipT); clearTimeout(pinT); pinned = false; tip.className = ''; tipEl = tipW = null; tip.hidden = true; caught(); }
function tipSync() { if (pinned) { const h = tipEl.isConnected && tipHTML(tipEl); if (h) put(tip, h); return; } if (tipEl) { if (tipEl.isConnected) tipShow(tipEl); else tipHide(); } }
/* 台面上的牌会自己换到鼠标下面，鼠标动了才算指着它 */
const inStage = t => !!t && $('played').contains(t);
function hover(e) { if (e.pointerType === 'touch' || pinned) return; const mv = e.type === 'pointermove', t = tipFind(e.target); if (mv) { tipM = performance.now(); if (!inStage(t)) return; } if (t && (t === tipEl || t === tipW)) return; if (!mv || t) tipHide(); if (!t || (!mv && inStage(t))) return; tipW = t; const d = t.dataset.p || t.dataset.i ? 450 : 220; tipT = setTimeout(() => { if (!t.isConnected) return; tipShow(t); caught(); if (tipEl) { tip.style.setProperty('--pin', PIN - d + 'ms'); tip.className = 'wait'; } }, d); pinT = setTimeout(() => { if (tipEl === t && t.isConnected) { pinned = true; tip.className = 'pin'; } }, PIN); }
document.addEventListener('pointerover', hover); document.addEventListener('pointermove', hover);
/* 正在看台面上的说明时，结算停下来等，最多 8 秒 */
async function reading(g) { while (g === G && !G.over && inStage(tipEl) && performance.now() - tipM < 8000) await wait(80); }
document.addEventListener('pointerdown', e => { if (pinned && tip.contains(e.target)) return; const shut = pinned && e.target === $('modal'); /* 固定的气泡叠在弹窗上时，点空白先只收气泡 */ tipHide(); swallow = shut; if (e.pointerType !== 'touch') return; tipM = performance.now(); const t = tipFind(e.target); if (t) tipT = setTimeout(() => { tipShow(t); swallow = true; }, 420); });
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, () => clearTimeout(tipT)); document.addEventListener('scroll', () => { if (!pinned) tipHide(); }, true);
document.addEventListener('click', e => { if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation(); } }, true);
document.addEventListener('contextmenu', e => { if (TOUCH && tipFind(e.target)) e.preventDefault(); });

/* ---------- 画面刷新：只改变了的部分，才能有过渡 ---------- */
const put = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } };
function pips(el, p) {
  if (p.veil) { el.innerHTML = ''; el.className = 'pips'; el.dataset.x = '隐匿' + (p.shield ? '，护盾 ' + p.shield : ''); return; }
  const n = p.max + Math.min(3, p.shield), hp = Math.max(0, p.hp); while (el.children.length < n) el.append(document.createElement('i')); while (el.children.length > n) el.lastChild.remove();
  [...el.children].forEach((x, i) => { x.className = i >= p.max ? 'sh' : i < hp ? '' : 'off'; }); el.className = 'pips' + (n > 6 ? ' many' : '') + (hp === 1 && p.alive ? ' low' : ''); el.dataset.x = p.shield > 3 ? '×' + p.shield : '';
}
/* 判定区：每张锦囊是一枚挂在牌边的圆图标，立绘上再罩一层对应的天色。正在判定的那张从判定区拿走了，也先留着，判完才走 */
let judging = null, heldBy = new Map(); // heldBy：每张判定牌上次挂在谁那里，换人时从那边飞过来
const VERDICT = {fog: ['跳过出牌', '雾散了', h => h ? '不是 ♥，跳过出牌阶段' : '是 ♥，没有影响'], famine: ['跳过摸牌', '没断炊', h => h ? '不是 ♣，跳过摸牌阶段' : '是 ♣，没有影响'], storm: ['落雷', '没落雷', h => h ? '落雷，受到 3 点伤害' : '没落雷，移到下一名角色']};
function judges(el, p) {
  const z = el.querySelector('.jz'), l = p.alive ? p.judge.map(j => ({c: j.c, k: CD.jk(j)})) : [], cur = judging && judging.p === p && p.alive ? judging : null; if (cur && !l.some(j => j.c === cur.c)) l.push(cur);
  const id = c => c.id ?? `${c.k}${c.s}${c.h}`, old = new Map([...z.children].map(x => [x.dataset.c, x]));
  for (const [k, x] of old) if (!l.some(j => k === id(j.c) + j.k)) x.remove();
  for (const {c, k} of l) {
    let x = old.get(id(c) + k); if (!x) {
      x = document.createElement('span'); x.className = 'jc'; Object.assign(x.dataset, {c: id(c) + k, k, j: p.i, f: SUITS[c.s] + CD.rank(c.h)}); x.innerHTML = ART.icon(k); z.append(x);
      const was = heldBy.get(id(c)), a = now && now.c === c && $('played').querySelector('.rw>.card') || (was !== undefined && was !== p.i && seats[was]); if (a && !calm) { const r = box(a), b = box(x); x.animate([{transform: `translate(${r.left + r.width / 2 - b.left - b.width / 2}px,${r.top + r.height / 2 - b.top - b.height / 2}px) scale(2.2)`}, {transform: 'none'}], {duration: 460 * pace(), easing: 'cubic-bezier(.3,.7,.3,1)'}); }
    }
    heldBy.set(id(c), p.i); x.classList.toggle('now', !!cur && c === cur.c);
  }
  for (const k of ['fog', 'famine', 'storm']) el.classList.toggle('w-' + k, l.some(j => j.k === k));
}
/* 滚雷劈下来 */
function strike(p) { const d = document.createElement('div'); d.className = 'strike'; d.innerHTML = '<svg viewBox="0 0 60 120" aria-hidden="true"><path d="M36 0 14 62h15L20 120 50 48H33L46 0z"/></svg>'; seats[p.i].append(d); setTimeout(() => d.remove(), 700); }
/* 横置和翻面直接画在牌上，不用标签。头像右上角：红色是会影响行动的状态，全部显示；灰色是技能标记，最多两个，其余点开看；带“限”“命”圆印的是限定技和使命技，一直显示 */
function tags(p) {
  if (!p.alive) return ''; const bad = [], mk = [], S = p.m;
  for (const [k, M] of marks(p)) if (M.bad) bad.push(M.tag(S[k]));
  for (const k of p.sk) { const b = k.badge && k.badge(p); if (b) mk.push(`${b[0]} ${b[1]}`); }
  for (const [k, M] of marks(p)) if (!M.bad && M.tag) mk.push(M.tag(S[k]));
  const more = mk.length > 2 ? mk.length - 1 : 0; return bad.map(x => `<span class="bad">${x}</span>`).join('') + pacts(p).map(([k, x]) => `<span class="pact ${x}"><i>${k.once ? '限' : '命'}</i><b>${k.n}</b><em>${PACT[x][0]}</em></span>`).join('') + (more ? mk.slice(0, 1) : mk).map(x => `<span>${x}</span>`).join('') + (more ? `<span>+${more}</span>` : '');
}
function render() {
  if (!G) return; const s = state(), play = !!(req && req.t === 'play'), ar = aims(), busy = now && !play && !G.over, hit = new Map(busy && !(sel && sel.targets.length) ? now.ts.map(p => [p, now.tone]) : ar.map(x => [x[1], x[2]]));
  put($('clock'), G.round ? `<span>第 ${G.round} 轮</span><span class="of">牌堆 ${G.deck.length}</span>` : '入夜');
  const ph = $('phase'), at = PH.findIndex(x => x[0] === G.ph); ph.hidden = !G.cur || !!G.over;
  if (!ph.hidden) { ph.classList.toggle('me', G.cur === me); put($('who'), `<div data-t="${G.turnNo}"><span class="fc" style="--f:${FAC[G.cur.h.fac]}">${ART.face(G.cur.h.id)}</span><b>${G.cur === me ? '你' : G.cur.n}的回合</b></div>`); [...$('steps').children].forEach((x, i) => { x.className = i === at ? 'on' : i < at ? 'done' : ''; }); }
  G.ps.forEach((p, i) => { const el = seats[i], h = hd(p); if (el._id !== h.id) { el._id = h.id; el.style.setProperty('--f', FAC[h.fac]); el.querySelector('.por').innerHTML = ART.portrait(h.id); el.querySelector('.n1 b').textContent = h.n; }
    const role = p.shown || p === me ? p.role : guess[i], can = s.targets.includes(p), on = !!(sel && sel.targets.includes(p)), C = (n, v) => el.classList.toggle(n, !!v);
    C('turn', p === me && G.cur === me && p.alive && !G.over); C('dead', !p.alive); C('link', p.alive && p.link); if (el._over !== p.stun) { if (el._over !== undefined && !calm && p.alive) el.querySelector('.fl').animate([{transform: 'none'}, {transform: 'scaleX(0) skewY(7deg)', easing: 'ease-out'}, {transform: 'none'}], {duration: 520, easing: 'ease-in'}); el._over = p.stun; C('over', p.stun); } el.setAttribute('aria-label', h.n + (p.link ? '，横置' : '') + (p.stun ? '，翻面' : '') + (p.alive ? pacts(p).map(([k, x]) => '，' + pactSay(k, x)).join('') : '')); C('dying', p.alive && p.hp <= 0); C('can', can && !on); C('dim', p.alive && !can && p !== me && s.targets.length); C('src', busy && now.src === p && p.alive); for (const t of ['harm', 'help', 'gold']) C('to-' + t, p.alive && (hit.get(p) || (on ? 'gold' : '')) === t);
    const rl = el.querySelector('.role'); rl.className = 'role ' + (role || '') + (role && !p.shown && p !== me ? ' guess' : ''); put(rl, role ? ROLES[role].c : '<i>?</i>');
    const hc = el.querySelector('.hc'), n = String(p.hand.length); if (hc.textContent !== n) { hc.textContent = n; if (!calm) hc.animate([{transform: 'scale(1.5)'}, {transform: 'none'}], 260); }
    pips(el.querySelector('.pips'), p); put(el.querySelector('.far'), play && p !== me && p.alive ? `距${G.dist(me, p)}` : '');
    put(el.querySelector('.tags'), tags(p)); judges(el, p); put(el.querySelector('.eqs'), G.eqs(p).map(c => `<span data-k="${c.k}">${ART.icon(c.k)}</span>`).join('')); });
  put($('feed'), feed.slice(-3).map(([t, c]) => `<p class="l-${c || ''}">${t}</p>`).join(''));
  $('mine').className = req ? 'need' : '';
  // 技能与装备
  const as = me.alive ? G.actives(me) : [];
  put($('skills'), as.map(k => `<button data-s="${k.id}">${k.once ? `<i class="seal">限</i>` : ''}${k.n}</button>`).join('') + (me.alive ? G.eqs(me).map(c => `<span class="eqp" data-k="${c.k}">${ART.icon(c.k)}${KINDS[c.k].n}</span>`).join('') : ''));
  for (const b of $('skills').querySelectorAll('[data-s]')) { const k = as.find(x => x.id === b.dataset.s), ok = play && G.skillOk(me, k); b.className = (ok ? 'use ' : '') + (CD.skillState(G, me, k) === 'spent' ? 'spent ' : '') + (sel && sel.skill === k ? 'on' : ''); b.onclick = () => { endArm = false; if (!ok) { if (!play) { detail(me); return; } sel = {cards: [], targets: [], skill: null, why: k}; SND.play('nope'); render(); return; } sel = {cards: [], targets: [], skill: sel.skill === k ? null : k}; SND.play('pick'); autoTarget(); render(); }; }
  hand(s);
  /* 【开市】在台面上直接挑 */
  const pcs = now && now.pool ? $('played').querySelectorAll('.pc') : []; pcs.forEach((el, i) => { const c = now.pool[i].c, can = !!(req && req.pool && s.cards.includes(c)); el.classList.toggle('can', can); el.classList.toggle('sel', can && sel.cards.includes(c)); el.firstChild.onclick = can ? () => clickCard(c) : null; });
  // 提示与按钮
  const bt = $('btns'); bt.innerHTML = ''; bt.className = req && req.t === 'option' && req.opts.length === 6 ? 'six' : ''; const add = (t, f, c = '', d = false) => { const b = document.createElement('button'); b.textContent = t; b.className = c; b.disabled = d; b.onclick = f; bt.append(b); };
  if (!me.alive && !G.over) { $('ask').innerHTML = `你出局了，身份是${mark(me.role)}${ROLES[me.role].n}。`; if (!skipAll && !net) add('快进到结局', () => { skipAll = true; G.hard = false; render(); }, 'ok'); }
  else if (!req) $('ask').textContent = G.over ? '' : net && net.pend && G.ph !== 'play' ? '等待回应' : G.cur ? (G.cur === me ? '你的回合' : at < 0 ? `等待${G.cur.n}行动` : G.ph === 'start' || G.ph === 'finish' ? `${G.cur.n}的${PH[at][2]}阶段` : `等待${G.cur.n}${PH[at][1]}`) : '';
  else { $('ask').innerHTML = `${pict(s.title)}${s.sub ? `<small>${s.sub}</small>` : ''}`; if (!req.tray) {
    if (play) { if (sel.skill || sel.cards.length) { add('取消', cancel); add('确定', confirm, 'ok', !s.ok); } else add(endArm ? '再点一次结束' : '结束回合', () => { if (s.cards.length && !endArm) { sel = {cards: [], targets: [], skill: null}; arm(); return; } endArm = false; SND.play('end'); answer({end: true}); }, endArm ? 'arm' : s.cards.length || sel.peek ? '' : 'ok'); }
    else if (req.t === 'option') { if (req.opt) add('不发动', cancel); for (const [v, t] of req.opts) add(t, () => { SND.play('ok'); answer(v); }, 'pickone' + (/^[♥♦]$/.test(t) ? ' rd' : '')); }
    else if (req.t === 'yes') { add('不发动', cancel); add('发动', confirm, 'ok'); } else { if (req.poll) add('这张锦囊不再问', () => { mute.add(req.poll); req.poll.mute = true; answer([]); }); if (req.opt) add(req.t === 'targets' ? '不发动' : '不出', cancel); add('确定', confirm, 'ok', !s.ok); } } }
  const cu = $('cursor'), R = box($('game')); cu.firstChild.textContent = G.cur && G.cur !== me ? (at < 0 ? '行动中' : G.ph === 'start' || G.ph === 'finish' ? PH[at][2] : PH[at][1] + '中') : ''; cu.hidden = !(G.cur && G.cur !== me && G.cur.alive && !G.over); if (!cu.hidden) { const r = seatBox(G.cur), z = seats[G.cur.i]; Object.assign(cu.style, {left: r.left - R.left - 4 + 'px', top: r.top - R.top - 4 + 'px', width: z.offsetWidth + 8 + 'px', height: z.offsetHeight + 8 + 'px'}); }
  if (net) net.draw(bt);
  fit(); const y = box(seats[me.i]).top, mv = Math.abs(y - meTop) > 2; meTop = y; drawArrows(ar, mv && arrows.size > 0); /* 操作区变高变矮，自己的头像会跟着挪，箭头重画 */ $('played').classList.toggle('old', play);
  tipSync(); caught();
}
/* 手牌：每张牌的元素一直留着，新牌滑入，其余的牌平移让位 */
function hand(s) {
  const h = $('hand'), order = Object.keys(KINDS), list = me.hand.slice().sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k) || a.h - b.h), old = new Map(); for (const [c, el] of cardEl) old.set(c, el.offsetLeft);
  for (const [c, el] of cardEl) if (!list.includes(c)) { el.remove(); cardEl.delete(c); } h.querySelector('.none')?.remove();
  list.forEach((c, i) => { let el = cardEl.get(c); if (!el) { const t = document.createElement('template'); t.innerHTML = cardHTML(c, '', 'button'); el = t.content.firstChild; el.onclick = () => clickCard(c); cardEl.set(c, el); } if (h.children[i] !== el) h.insertBefore(el, h.children[i] || null); el.classList.toggle('sel', !!(sel && sel.cards.includes(c))); if (req && req.order && sel && sel.cards.includes(c)) el.dataset.n = sel.cards.indexOf(c) + 1; else delete el.dataset.n; el.classList.toggle('no', !!(req && !req.tray && !req.pool && !s.cards.includes(c))); });
  lap();
  if (!calm) for (const [c, el] of cardEl) { const x = old.get(c), y = el.offsetLeft; if (x === undefined) el.animate([{transform: 'translateY(-46px) scale(.8)', opacity: 0}, {transform: 'none', opacity: 1}], {duration: 320, easing: 'ease-out'}); else if (x !== y) el.animate([{transform: `translateX(${x - y}px)`}, {transform: 'none'}], {duration: 240, easing: 'ease-out'}); }
  if (!list.length) h.innerHTML = `<span class="none">${me.alive ? '没有手牌' : '你已出局，可以继续旁观，或直接看结局。'}</span>`;
}
/* 手牌放不下就叠紧，每张至少露出点数和花色；再放不下才左右滑，两头标出还有几张 */
let step = 0;
function lap() {
  const h = $('hand'), l = h.querySelectorAll('.card'), W = h.clientWidth - 8, w = l.length ? l[0].offsetWidth : 0; if (!w || W <= 0) { more(); return; }
  step = Math.min(w + 6, Math.max(innerWidth <= 820 ? 34 : 44, (W - w) / Math.max(1, l.length - 1))); h.style.setProperty('--lap', (step - w - 6).toFixed(2) + 'px'); h.classList.toggle('tight', step < w + 5.5); more();
}
function more() {
  const h = $('hand'), l = [...h.querySelectorAll('.card')], a = h.scrollLeft, b = a + h.clientWidth, L = l.filter(e => e.offsetLeft + step * .5 < a).length, R = l.filter(e => e.offsetLeft + step * .7 > b).length;
  for (const [id, n, t] of [['hl', L, `‹ 还有 ${L} 张`], ['hr', R, `还有 ${R} 张 ›`]]) { const x = $(id); x.hidden = !n; if (n && x.textContent !== t) x.textContent = t; }
}
const slide = x => $('hand').scrollTo({left: x, behavior: calm ? 'auto' : 'smooth'});
$('hand').addEventListener('scroll', more); $('hl').onclick = () => slide(0); $('hr').onclick = () => slide(1e5);
/* 轮到自己选牌时，能用的牌全在外面，就滑到第一张 */
function seek() {
  const h = $('hand'), l = [...h.querySelectorAll('.card:not(.no)')]; if (!req || req.tray || req.pool || !l.length) return; const a = h.scrollLeft, b = a + h.clientWidth;
  if (!l.some(e => e.offsetLeft >= a - 4 && e.offsetLeft + step * .9 <= b)) slide(l[0].offsetLeft - 48);
}
function result() {
  const w = G.won(me), even = G.over.side === 'draw'; if (req) { req = null; } rec.n = (rec.n || 0) + 1; rec.w = (rec.w || 0) + (w ? 1 : 0); store.set('rec', rec); SND.play(even ? 'even' : w ? 'win' : 'fail'); const star = !even && (w ? me : G.ps.find(p => G.won(p) && p.alive) || G.ps.find(p => G.won(p))); VO.say(even ? ['n/even'] : ['n/end-' + G.over.side, star ? hd(star).id + '/win' : '', w ? 'n/win' : 'n/lose'], {add: true}); if (G.over.side === 'keeper') sky(1);
  /* 先看谁赢：胜方放大排在前面，出局的人只要阵营赢了也算；存活与否只作小字 */
  const SIDE = {keeper: '掌灯人一方', snuff: '熄灯客', loner: '独行者'}, win = G.ps.filter(p => G.won(p)), rest = G.ps.filter(p => !G.won(p)), nm = p => `<b>${hd(p).n}${p === me ? '<u>你</u>' : net && net.name(p.i) ? `<u>${net.name(p.i)}</u>` : ''}</b>`, rn = p => `<span class="rn">${mark(p.role)}${ROLES[p.role].n}</span>`, kd = p => `<span class="kd">${ic('sword')}${p.dealt}${ic('out')}${p.kills}</span>`, out = p => p.alive ? '' : '<em class="ko">出局</em>';
  const show = () => { modal(say(even ? 'leave' : w ? 'win' : 'lose', even ? '平局' : w ? '你赢了' : '你输了', `<p class="lead">${even ? '' : `<b>${SIDE[G.over.side]}获胜</b>，`}${G.over.why}。</p>${stats([['round', '打了', G.round + ' 轮'], ['sword', '你的伤害', me.dealt], ['out', '击倒', me.kills]])}`, '')
    + (even ? '' : `<h3 class="rh"><i>胜</i>${SIDE[G.over.side]}</h3><div class="wins${win.length < 2 ? ' one' : ''}">${win.map(p => `<div><span class="wp">${ART.portrait(hd(p).id)}${out(p)}</span>${nm(p)}${rn(p)}${kd(p)}</div>`).join('')}</div><h3 class="rh no"><i>负</i>其他人</h3>`)
    + `<div class="res">${rest.map(p => `<div>${fc(p)}<p>${nm(p)}${out(p)}</p>${rn(p)}${kd(p)}</div>`).join('')}</div><div class="row"><button id="r1">回首页</button><button id="r2">看记录</button><button class="ok" id="r3">再来一局</button></div>`, '', null);
  $('r1').onclick = () => { if (net) { net.leave(); return; } G = null; close(); home(); }; $('r3').onclick = () => { G = null; close(); sky(0); if (net) net.again(); else draft(); }; if (net) $('r3').textContent = '回房间'; $('r2').onclick = () => logs(show); }; show();
}
home();
/* 给联机（online.js）用的入口 */
CD.UI = {$, ic, mark, fc, head, show, modal, close, home, render, table, onEv, ask, answer, wait, say, store, SND, justify,
  get G() { return G; }, get req() { return req; }, set net(x) { net = x; document.body.classList.toggle('net', !!x); }, set rush(x) { rush = x; }, set auto(x) { auto = x; setBtns(); },
  log(l) { for (const x of l) { G.logs.push(x); feed.push([x.s, x.cls]); } feed = feed.slice(-5); },
  /* 离开牌桌，扔掉没答完的询问 */
  drop() { const r = req; G = null; req = sel = null; $('modal').hidden = true; modalClose = null; if (r) r.resolve(null); },
  /* 联机选将：借用单人的选角色页，自己排在第一位 */
  draft(d) { const n = CD.SETUPS[d.size].slice(); n.splice(n.indexOf(d.role), 1); const same = deal && deal.net && $('pick').hidden === false; opt.n = d.size;
    deal = {net: true, at: d.no, roles: [d.role, ...n], opts: [d.opts], lord: d.isLord ? 0 : 1, heroes: [d.mine, d.isLord ? null : d.lord]}; all = false; if (!same) sel1 = ''; pickPage(!same); }};
})();
