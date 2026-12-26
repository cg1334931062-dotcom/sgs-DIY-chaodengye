#!/usr/bin/env python3
"""新角色接入工具。流程见 docs/新角色流程.md。

  setup                          准备画图目录，检查依赖
  diff 清单.txt                  牌面清单和上次同步比，列出新卡、改过的卡（每行：id 修改时间 文件名）
  new 编号_原型名.png            按私有的对应表和设定集生成待填的 编号.json
  add 编号                       检查 编号.json，换牌名，写进 heroes.js、world.js（故事）和 rules.js
  story 文案.json                换故事文字：世界观、地方、牌的来处、角色来历，写进 world.js；正文里换行就是分段，长短都行
  art 编号 [h|f]                 出两张图并压缩（环境变量 RK=密钥），切出放大图用来看手；加 h 或 f 是重画：h 两张都重画，f 只重画角色牌那张
  hands 编号                     放大图逐张看过、手都没问题后登记；没登记的 check 和 ship 都不放行
  check 编号 [编号…]             一次跑完所有检查
  ship "提交说明"                裁字体、盖指纹、提交、推送
  done 编号 [编号…] 清单.txt     上线后更新同步清单

私有资料（对应表、原卡文字、接口地址）放在 SOP_HOME 指的目录，不进仓库。
"""
import json, os, re, shutil, subprocess, sys, time, unicodedata
from concurrent.futures import ThreadPoolExecutor
TOOLS = os.path.dirname(os.path.abspath(__file__)); HOME = os.environ.get('SOP_HOME') or sys.exit('先设 SOP_HOME：放私有资料的目录'); HERE = HOME + '/game-sop'; ROOT = HOME
GAME = os.path.dirname(TOOLS); DRAW = os.environ.get('DRAW', os.path.expanduser('~/draw'))
STATE = f'{ROOT}/game-sync/drive-state.json'; MAP = f'{HERE}/武将对应.json'
NFC = lambda s: unicodedata.normalize('NFC', s)
load = lambda f: json.load(open(f, encoding='utf-8'))
def listing(f):
    """Drive 清单：每行“id 修改时间 文件名”，或 Drive 连接器返回的 JSON"""
    t = open(f, encoding='utf-8').read().strip()
    if t[0] in '[{': d = json.loads(t); return d['files'] if isinstance(d, dict) else d
    return [dict(zip(('id', 'modifiedTime', 'title'), l.split(None, 2))) for l in t.split('\n') if l.strip()]
def save(f, d):
    with open(f, 'w', encoding='utf-8') as o: json.dump(d, o, ensure_ascii=False, indent=1)
def die(*m): print('✗', *m); sys.exit(1)
def run(cmd, **k): return subprocess.run(cmd, cwd=GAME, text=True, capture_output=True, **k)
def must(cmd):
    r = run(cmd)
    if r.returncode: die(' '.join(cmd), '\n', (r.stdout + r.stderr)[-1500:])
    return r.stdout

CONF = load(f'{HOME}/game-sop/私有配置.json'); CARDS, WORDS = CONF['牌名'], CONF['身份']
def convert(d):
    """原卡面文字 → 游戏文字：只换牌名和身份名，其余一字不动"""
    def one(m):
        x = m[1]
        if x[0] in '火雷冰' and x[1:] in CARDS: return f'{x[0]}【{CARDS[x[1:]]}】'
        return f'【{CARDS.get(x, x)}】'
    d = re.sub(r'【([^】]+)】', one, d)
    for a, b in WORDS.items(): d = d.replace(a, b)
    return d
def forbidden():
    """不能出现在公开仓库和提示词里的词。一个字的原名容易误伤，不查"""
    names = [n for r in load(MAP) for n in re.split(r'[（）]|原', r['原型']) if len(n) > 1 and n not in CONF.get('放行', [])]
    return set(names) | {k for k in CARDS if len(k) > 2 and k not in CONF.get('放行', [])} | set(CONF['禁词'])
def heroes():
    return json.loads(must(['node', '-e', "require('./js/engine.js');const C=require('./js/heroes.js');require('./js/world.js');console.log(JSON.stringify({H:C.HEROES,T:C.TALES,K:Object.values(C.KINDS).map(k=>k.n)}))"]))
def spec(no):
    f = f'{HERE}/武将/{no}.json'
    return load(f) if os.path.exists(f) else die('没有', f, '，先跑 hero.py new')
def scan(text): return sorted(w for w in forbidden() if w in text)

def setup():
    must(['git', 'pull', '-q', '--ff-only'])
    for d in ('full', 'tall'): os.makedirs(f'{DRAW}/{d}', exist_ok=True)
    print('代码', GAME, must(['git', 'log', '--oneline', '-1']).strip(), '· 画图', DRAW)
    if subprocess.run(['python3', '-c', 'import fontTools, brotli, PIL'], capture_output=True).returncode: print('缺库：pip install fonttools brotli pillow')
    print('有未提交的改动：\n' + s if (s := must(['git', '-c', 'core.quotepath=off', 'status', '--short'])) else '工作区干净')

def diff(f):
    st = {c[0]: c for c in load(STATE)['cards']}; new = []
    for x in listing(f):
        i, t, m = x['id'], NFC(x['title']), x['modifiedTime']; o = st.pop(i, None)
        if not o: new.append(t); print('新卡  ', t)
        elif NFC(o[1]) != t: print('改名  ', o[1], '→', t)
        elif o[2][:19] != m[:19]: print('改过  ', t, '→ 游戏里是', o[3], '，重新逐字核对')
    for c in st.values(): print('不见了', c[1], '（先问用户，不要自己从游戏里删）')
    if len(st) >= 3: print('少了 3 张以上：先问用户')
    if not new and not st: print('没有新卡')

def new(title):
    m = re.match(r'(?:\w+-)?(\d+)_(.+?)(?:\.\w+)?$', NFC(os.path.basename(title))) or die('文件名要像 050_原型名.png')
    no, proto = m[1], m[2]; r = next((r for r in load(MAP) if NFC(r['原型']) == proto or proto in re.split(r'[（）]|原', r['原型'])), None)
    if not r: die(f'映射里没有「{proto}」：先在映射表和设定集里拟一名新角色，再补进 {MAP}')
    if r['状态'] == '已上线': die(f'{proto} 已经上线，是', r['角色'], '；改卡直接改 js/heroes.js')
    p = next(x for x in load(f'{ROOT}/worldbook/人物表.json') if x['名'] == r['角色']); f = f'{HERE}/武将/{no}.json'
    if os.path.exists(f): die('已经有', f)
    save(f, {'编号': no, '原型': proto, '名': p['名'], '称号': p['称号'], '台词': p['台词'], '性别': p['性别'], '设定集定位': p['定位'], '样子': p['样子'], '地': p['地'], '来历': p['来历'], '心向': p['心向'],
      'id': '', '定位': '', '体力': 0, '上限': 0, '外形英文': '', '技能': [{'id': '', '名': '', '标签': '', '原文': ''}]})
    print('已生成', f, '\n对着牌面大图填：id（名字拼音）、定位、体力、上限、技能（原文逐字照抄，换行写 \\n）；外形英文按“样子”写一句。')
    if len(p['来历']) < 200: print('！来历还是初稿（一两句）。先照已上线角色的写法重写成三四百字、分段：写改变一生的那件事、想要什么、付出什么、今夜为何上灯楼；写进设定集和人物表，再改这份 json')

def add(no):
    s = spec(no); D = heroes(); H = D['H']; bad = []
    ids = {k['id'] for h in H.values() for k in h['skills']}; clan = {k['id'] for k in s['技能'] if k['标签'] == '宗族技'}  # 宗族技几个人共用一个 id
    if not re.fullmatch(r'[a-z]+', s['id']): bad.append('id 要用小写拼音')
    if s['id'] in H: bad.append(f"id {s['id']} 已存在")
    for h in H.values():
        if h['no'] == no: bad.append(f"编号 {no} 已被 {h['n']} 用了")
        if h['n'] == s['名']: bad.append('重名')
    for k in ('地', '来历', '心向'):
        if not s.get(k): bad.append(f'没有「{k}」：从设定集抄进来')
    if s['定位'] not in list('法刺战射辅坦'): bad.append('定位只能是 法刺战射辅坦')
    if not 1 <= s['体力'] <= (s['上限'] or 9): bad.append('体力、上限没填对')
    if not s['技能'] or not s['技能'][0]['原文']: bad.append('技能没填')
    for k in s['技能']:
        if not re.fullmatch(r'[a-zA-Z]+', k['id']) or k['id'] in ids - clan: bad.append(f"技能 id「{k['id']}」没填或重复")
        ids.add(k['id'])
        if not k['标签']: bad.append(f"「{k['名']}」没填标签")
        for x in re.findall(r'【([^】]+)】', convert(k['原文'])):
            if x not in D['K']: bad.append(f"「{k['名']}」里的【{x}】不是游戏里的牌名")
    look = s['外形英文']
    if len(look) < 60 or re.search('[\u4e00-\u9fff]', look): bad.append('外形英文没写，或混了中文')
    if bad: die('\n  '.join(['先改好：'] + bad))
    if s['定位'] != s['设定集定位']: print(f"注意：卡面定位 {s['定位']}，设定集是 {s['设定集定位']}，以卡面为准，设定集记得改")
    q = lambda t: "'" + t.replace('\\', '\\\\').replace("'", "\\'").replace('\n', '\\n') + "'"
    x = ([f"max: {s['上限']}"] if s['上限'] and s['上限'] != s['体力'] else []) + (["sex: 'f'"] if s['性别'] == '女' else [])
    body = ',\n'.join(f"  {{id: '{k['id']}', n: {q(k['名'])}, tag: '{k['标签']}', d: {q(convert(k['原文']))},\n    /* 还没写 */}}" for k in s['技能'])
    code = f"add('{s['id']}', '{s['名']}', '{s['称号']}', '{s['定位']}', '{no}', {s['体力']}, {q(s['台词'])}, [\n{body}\n]{', {' + ', '.join(x) + '}' if x else ''});\n\n"
    f = GAME + '/js/heroes.js'; t = open(f, encoding='utf-8').read(); a = "for (const id of ['axu'"; assert t.count(a) == 1
    open(f, 'w', encoding='utf-8').write(t.replace(a, code + a))
    f = GAME + '/js/world.js'; t = open(f, encoding='utf-8').read(); a = '/* 新角色加在这一行上面 */'; assert t.count(a) == 1
    open(f, 'w', encoding='utf-8').write(t.replace(a, f"tale('{s['id']}', '{s['地']}', '{s['心向']}', {q(s['来历'] if re.search('[。？！”]$', s['来历']) else s['来历'] + '。')});\n{a}"))
    f = GAME + '/test/rules.js'; t = open(f, encoding='utf-8').read(); i = t.rindex('(async () => { let bad')
    stub = ''.join(f"test('{s['名']}「{k['名']}」', async () => {{ const G = mk(['{s['id']}', ...H.slice(1, 4)]), [a, b] = G.ps; assert.fail('还没写'); }});\n" for k in s['技能'])
    open(f, 'w', encoding='utf-8').write(t[:i] + stub + t[i:])
    print('已写入 js/heroes.js、js/world.js（故事）和 test/rules.js。接着写技能逻辑（对照 docs/技能钩子.md）和测试，把“还没写”都换掉。')

def story(src):
    """文案.json 的结构：世界观、地方、牌的来处、角色{id: [名字, 来历]}。只换文字，版面不用动"""
    D = load(src); W = D['世界观']; H = heroes()['H']; f = GAME + '/js/world.js'; t = open(f, encoding='utf-8').read()
    text = lambda s: '\n'.join(x.strip() for x in ('\n'.join(s) if isinstance(s, list) else s).split('\n') if x.strip())
    q = lambda s: "'" + text(s).replace('\\', '\\\\').replace("'", "\\'").replace('\n', '\\n') + "'"
    def put(pat, rep):
        nonlocal t; t, n = re.subn(pat, rep, t, flags=re.S | re.M)
        if n != 1: die('world.js 里没找到要换的位置', pat)
    rows = lambda l: ',\n    '.join('[' + ', '.join(map(q, x)) + ']' for x in l)
    if bad := [f"{k} {v[0]}" for k, v in D['角色'].items() if k not in H or H[k]['n'] != v[0]]: die('文案里的角色和游戏对不上', bad)
    for k, p in D['地方'].items(): put(rf"^(  {k}: \{{n: )'[^\n]*?'(, art.*?, )d: '[^\n]*'\}}", lambda m: f"{m[1]}{q(p['n'])}{m[2]}d: {q(p['d'])}, live: {q(p['live'])}, view: {q(p['view'])}}}")
    kind = lambda k, n: f"i: {q(k[0])}, n: {q(n)}" if k[0] in ('dist', 'flip', 'hp', 'shield') else f"r: {q(k[0])}, n: {q(n)}" if k[0] in ('keeper', 'guard', 'snuff', 'loner') else 'k: [' + ', '.join(map(q, k)) + ']'
    a, _, b = W['标题'].partition('，'); title = ', '.join(q(x) for x in ([a + '，', b] if b else [a]))
    lore = f"""CD.LORE = {{
  title: [{title}],
  open: {q(W['开头'])},
  facts: [{rows(W['facts'])}],
  before: {q(W['旧事引子'])},
  past: [{rows(W['past'])}],
  night: {q(W['潮灯夜当晚'])},
  sides: {{{(','+chr(10)+'    ').join(f"{k}: [{', '.join(map(q, v))}]" for k, v in W['sides'].items())}}},
  out: {q(W['落灯'])},
  askTitle: {q(W['asks标题'])},
  asks: [{', '.join(map(q, W['asks']))}],
  /* 牌的来处：写了 k 的配牌图，写了 r 的配身份徽记，写了 i 的配小图标 */
  things: [{(','+chr(10)+'    ').join('{' + kind(k, n) + ', d: ' + q(d) + '}' for k, n, d in D['牌的来处'])}]
}};
"""
    i, j = t.index('CD.LORE = {'), t.index('/* 每名角色：'); t = t[:i] + lore + t[j:]
    for k, (n, s) in D['角色'].items(): put(rf"^(tale\('{k}', '[^']*', '[^']*', )'[^\n]*'\);", lambda m: f"{m[1]}{q(s)});")
    open(f, 'w', encoding='utf-8').write(t); must(['node', '--check', 'js/world.js']); live = set(D['角色'])
    print('已换好', len(live), '名角色和世界观的文字。' + (f"还是旧文字的角色：{'、'.join(H[k]['n'] for k in H if k not in live)}。" if live != set(H) else ''), '接着跑 test/rules.js 和 test/browser.js，再 ship。')

HANDS = f'{DRAW}/待看手.json'
def unseen(): return load(HANDS) if os.path.exists(HANDS) else []
def zoom(k):
    """每张原图切成四块、放大一倍，手指才数得清"""
    from PIL import Image
    out = f'/tmp/hands-{k}'; shutil.rmtree(out, ignore_errors=True); os.makedirs(out)
    for n, f in (('h', f'{DRAW}/full/h-{k}.jpg'), ('f', f'{DRAW}/tall/h-{k}.jpg')):
        im = Image.open(f).convert('RGB'); W, H = im.size; w, h = int(W * .56), int(H * .56)
        for i, (x, y) in enumerate(((0, 0), (W - w, 0), (0, H - h), (W - w, H - h))): im.crop((x, y, x + w, y + h)).resize((w * 2, h * 2), Image.LANCZOS).save(f'{out}/{n}{i + 1}.jpg', quality=90)
    return out
def hands(no):
    k = spec(no)['id']; l = unseen()
    if k not in l: die(k, '没有待看的图')
    save(HANDS, [x for x in l if x != k]); print('已登记', k, '的手没有问题')

def art(no, redo=''):
    if redo not in ('', 'h', 'f'): die('重画只能写 h 或 f')
    s = spec(no); k = s['id']; w = scan(s['外形英文'])
    if w: die('外形描述里有不能写的词', w)
    if not os.environ.get('RK'): die('缺环境变量 RK（接口密钥）。只在运行时传，不写进任何文件')
    looks = TOOLS + '/looks.json'; d = load(looks); d[k] = s['外形英文']; save(looks, d); env = {**os.environ, 'IMG_API': CONF['接口'], 'GAME': GAME, 'DRAW': DRAW}
    for d in {'h': ('full', 'tall'), 'f': ('tall',)}.get(redo, ()):
        for x in ('jpg', 'id'): os.path.exists(p := f'{DRAW}/{d}/h-{k}.{x}') and os.remove(p)
    save(HANDS, sorted({*unseen(), k}))
    for cmd, out in ((['draw.py', 'h-' + k], f'full/h-{k}.jpg'), (['draw_tall.py', k], f'tall/h-{k}.jpg')):
        subprocess.run(['python3', f'{TOOLS}/{cmd[0]}', *cmd[1:]], cwd=DRAW, env=env)
        if not os.path.exists(f'{DRAW}/{out}'): die('没画出来：看上一行的报错。被误判违规就换个说法；重画加 h 或 f')
    subprocess.run(['python3', TOOLS + '/shrink.py'], check=True, env=env)
    shutil.copy(f'{DRAW}/full/h-{k}.jpg', f'{ROOT}/game-art/原图/'); shutil.copy(f'{DRAW}/tall/h-{k}.jpg', f'{ROOT}/game-art/原图-竖版/')
    print(f'画好了：{GAME}/art/h-{k}.webp 和 f-{k}.webp。先看整张：人物完整、脸在上半部、没有文字。\n再看手：{zoom(k)}/ 里 8 张放大图逐张打开，每只手数手指。多指少指、畸形、多手断手、握持不对，有一处就重画（art {no} h 或 f）。都没问题再运行 hands {no}')

def check(*nos):
    S = [spec(n) for n in nos]; ids = [s['id'] for s in S]; D = heroes(); bad = []; warn = []
    src = open(GAME + '/js/heroes.js', encoding='utf-8').read(); rules = open(GAME + '/test/rules.js', encoding='utf-8').read()
    if '还没写' in src + rules: bad.append('还有“还没写”的占位')
    for s in S:
        h = D['H'].get(s['id'])
        if s['id'] in unseen(): bad.append(f"{s['名']} 的图还没放大看过手，看完用 hands 登记")
        if not h: bad.append(f"{s['名']} 不在 heroes.js 里"); continue
        got = (h['n'], h['title'], h['fac'], h['hp'], h.get('max') or h['hp'], h['line'], h['sex']); want = (s['名'], s['称号'], s['定位'], s['体力'], s['上限'] or s['体力'], s['台词'], 'f' if s['性别'] == '女' else 'm')
        if got != want: bad.append(f'{s["名"]} 资料对不上：{got} ≠ {want}')
        if (t := D['T'].get(s['id'])) and s.get('地') and (t['at'], t['heart'], t['past'].rstrip('。')) != (s['地'], s['心向'], s['来历'].rstrip('。')): bad.append(f"{s['名']} 的故事和设定集不一致")
        for a, k in zip(h['skills'], s['技能']):
            if (a['n'], a['tag'], a['d']) != (k['名'], k['标签'], convert(k['原文'])): bad.append(f"{s['名']}「{k['名']}」的文字和牌面不一致")
            if not re.search(rf"^test\('{s['名']}.*「{k['名']}」", rules, re.M): bad.append(f"{s['名']}「{k['名']}」没有测试")
        if len(h['skills']) != len(s['技能']): bad.append(s['名'] + ' 技能数对不上')
    world = open(GAME + '/js/world.js', encoding='utf-8').read(); live = {h['n'] for h in D['H'].values()}
    if l := [n for n in live if f"{{n: '{n}'" in open(GAME + '/js/show.js', encoding='utf-8').read()]: bad.append(f'{l} 已经上线：js/show.js 里 GUESTS 的那条挪到 BRIEF，id 和 heroes.js 一致')
    if l := [p['名'] for p in load(f'{ROOT}/worldbook/人物表.json') if p['名'] not in live and p['名'] in world]: bad.append(f'故事里提到了还没登场的角色 {l}')
    for i in D['H']:
        if i not in D['T']: bad.append(f"{D['H'][i]['n']} 没有故事，补进 js/world.js")
        for p in 'hf':
            if not os.path.exists(f'{GAME}/art/{p}-{i}.webp'): bad.append(f'缺图 art/{p}-{i}.webp')
    for f in must(['git', '-c', 'core.quotepath=off', 'ls-files', '-co', '--exclude-standard']).split('\n'):
        if re.search(r'\.(js|html|css|md|sh|py|json)$', f):
            w = scan(open(f'{GAME}/{f}', encoding='utf-8').read())
            if w: bad.append(f'{f} 里有不能公开的词 {w}')
    warn += fonts()  # 先裁好字体，截图里的新名字才不会缺字
    env = {**os.environ, 'NODE_PATH': os.environ.get('NODE_PATH', '/opt/node-tools/node_modules')}; shots = '/tmp/hero-shots'; os.makedirs(shots, exist_ok=True)
    J = {'规则': ['node', 'test/rules.js'], '全员八人局': ['node', 'test/sim.js', '600', '8'], '全员五人局': ['node', 'test/sim.js', '300', '5'], '界面': ['node', 'test/browser.js', '10', shots, *ids]}
    for i in ids: J['新角色 ' + i] = ['node', 'test/sim.js', '1000', '8', i]
    if any(b.startswith('缺图') for b in bad): J.pop('界面'); warn.append('缺图时不跑界面测试，补图后再跑一次')
    with ThreadPoolExecutor(4) as ex: R = dict(zip(J, ex.map(lambda c: run(c, env=env), J.values())))
    for n, r in R.items():
        if r.returncode: bad.append(f'{n}没过：\n' + (r.stdout + r.stderr)[:1500])
        else: print('✓', n, r.stdout.strip().split('\n')[0 if '局' in n or '新' in n else -1])
    for s in S:
        o = R['新角色 ' + s['id']].stdout; m = re.findall(r"'(.+?)' +│ ([\d.]+) │", o); w = dict((a, float(b)) for a, b in m)
        for l in re.findall(r'^.+没有发动记录$', o, re.M): warn.append(l + '：锁定技可以不管；其余要么电脑不会用，要么没调用 G.skill')
        if s['名'] in w:
            rest = [v for k, v in w.items() if k != s['名']]; lo, hi = min(rest), max(rest); v = w[s['名']]
            print(f"  {s['名']} 电脑对局胜率 {v}%，其他角色 {lo}% 到 {hi}%")
            if not lo - 3 <= v <= hi + 3: warn.append(f"{s['名']} 胜率明显{'偏高' if v > hi else '偏低'}：先查实现和电脑打法，确认无误就如实告诉用户，不要改其设计")
    for w in warn: print('！', w)
    if bad: die('\n✗ '.join(bad))
    print('全部通过。再看一眼', shots, '里的截图（pick0 是选角色页）。')

def fonts():
    """重裁字体，并确认标题字体里有新名字用到的字"""
    ft = f'{ROOT}/game-sync/'; must(['sh', 'build-font.sh', ft + 'LXGWWenKai-Medium.ttf', ft + 'MaShanZheng-Regular.ttf']); must(['sh', 'stamp.sh'])
    from fontTools.ttLib import TTFont
    out = []
    T = heroes()['T']
    for f, get in (('bi', lambda h: h['fac'] + h['title'] + h['n'] + ''.join(k['n'] for k in h['skills'])), ('deng', lambda h: h['line'] + ''.join(k['d'] for k in h['skills'])), ('shi', lambda h: T.get(h['id'], {}).get('past', ''))):
        has = {**TTFont(f'{GAME}/font/{f}.woff2').getBestCmap(), **(TTFont(f'{GAME}/font/deng.woff2').getBestCmap() if f == 'shi' else {})}
        lost = sorted({c for h in heroes()['H'].values() for c in get(h) if ord(c) not in has and not c.isspace()})
        if lost: out.append(f'字体 {f} 缺字 {"".join(lost)}')
    return out

def ship(msg):
    if l := unseen(): die('这些图还没看过手，看完用 hands 登记', *l)
    if w := scan(msg): die('提交说明里有不能公开的词', w)
    if m := fonts(): print('！', *m)
    old = must(['git', 'rev-parse', 'HEAD']).strip(); must(['git', 'add', '-A'])
    if run(['git', 'diff', '--cached', '--quiet']).returncode: must(['git', '-c', 'user.name=Claude', '-c', 'user.email=noreply@anthropic.com', 'commit', '-q', '-m', msg])
    must(['git', '-c', 'user.name=Claude', '-c', 'user.email=noreply@anthropic.com', 'pull', '-q', '--rebase'])
    for i in range(4):
        r = run(['git', 'push', '-q', 'origin', 'HEAD:main'])
        if not r.returncode: break
        time.sleep(2 ** (i + 1))
    else: die('推送失败', r.stderr[-600:])
    share = ROOT + '/game'; fs = [f for f in must(['git', '-c', 'core.quotepath=off', 'diff', '--name-only', old, 'HEAD']).split('\n') if f and os.path.exists(f'{GAME}/{f}')]
    for f in fs: os.makedirs(os.path.dirname(f'{share}/{f}') or share, exist_ok=True); shutil.copy(f'{GAME}/{f}', f'{share}/{f}')
    gone = [f for f in must(['git', '-c', 'core.quotepath=off', 'diff', '--name-only', '--diff-filter=D', old, 'HEAD']).split('\n') if f]
    for f in gone: os.path.exists(f'{share}/{f}') and os.remove(f'{share}/{f}')
    must(['git', 'bundle', 'create', '-q', '/tmp/repo.bundle', 'main']); shutil.copy('/tmp/repo.bundle', share)
    print('已推送', must(['git', 'log', '--oneline', '-1']).strip(), '。约一分钟后线上更新。\n试玩网页要更新的文件：')
    print(json.dumps([{'as': f, 'path': f'{GAME}/{f}'} for f in fs if re.match(r'(index\.html|style\.css|js/|art/|font/.*woff2)', f)], ensure_ascii=False))
    if gone: print('要从试玩网页删掉的：', json.dumps(gone, ensure_ascii=False))

def done(*a):
    st = load(STATE); mp = load(MAP); by = {x['id']: x for x in listing(a[-1])}
    for no in a[:-1]:
        s = spec(no); x = next((x for x in by.values() if re.match(rf'(\w+-)?{no}_', x['title'])), None) or die('清单里没有编号', no)
        st['cards'] = [c for c in st['cards'] if c[0] != x['id']] + [[x['id'], x['title'], x['modifiedTime'], s['id']]]
        for r in mp:
            if r['角色'] == s['名']: r.update({'状态': '已上线', 'id': s['id'], '编号': no}); row = mp.index(r) + 2
        print(f"映射表第 {row} 行（按角色名核对）改成：A '{no}  F {s['定位']}  G '{s['体力']}{'/' + str(s['上限']) if s['上限'] and s['上限'] != s['体力'] else ''}  H {'、'.join(k['名'] for k in s['技能'])}  I 已上线  J {s['id']}")
    save(STATE, st); save(MAP, mp); print('同步清单已更新，共', len(st['cards']), '张')

if __name__ == '__main__':
    c = {f.__name__: f for f in (setup, diff, new, add, story, art, hands, check, ship, done)}
    if len(sys.argv) < 2 or sys.argv[1] not in c: print(__doc__); sys.exit(1)
    c[sys.argv[1]](*sys.argv[2:])
