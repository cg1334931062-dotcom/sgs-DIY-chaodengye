#!/usr/bin/env python3
"""把录好的台词合成每人一个 mp3，并写出 js/lines.js（台词、在文件里的位置）。
用法：python3 tools/voice.py 录音目录 台词清单.json [角色id..]   需要 ffmpeg、numpy、soundfile
写了角色 id 就只重做这几个，其他人的录音和位置照旧
清单每条是 {file: "axu-reel-1.wav", scene, text}；文件名 = 角色 id（或 m 男声、f 女声、n 旁白）-台词名"""
import sys, os, re, json, subprocess, tempfile, hashlib, numpy as np, soundfile as sf
SR, GAP, RATE = 24000, .25, '56k'
os.chdir(os.path.dirname(os.path.abspath(__file__)) + '/..'); raw, lst = sys.argv[1], json.load(open(sys.argv[2], encoding='utf-8'))
def clean(p):
    x, sr = sf.read(p, dtype='float32'); x = x if x.ndim == 1 else x[:, 0]; assert sr == SR, p
    n = SR // 50; e = np.sqrt(np.convolve(x ** 2, np.ones(n) / n, 'same')); i = np.where(e > max(.0025, e.max() * .012))[0]
    a, b = max(0, i[0] - SR // 25), min(len(x), i[-1] + SR // 12); y = x[a:b].copy(); f = min(SR // 100, len(y) // 4); y[:f] *= np.linspace(0, 1, f); f = min(SR // 20, len(y) // 4); y[-f:] *= np.linspace(1, 0, f)
    # 响度拉齐：只按有声音的部分算，峰值不超过 0.89
    w = e[a:b]; r = np.sqrt((y[w > w.max() * .1] ** 2).mean()); y *= .125 / r; k = abs(y).max()
    if k > .89: y = np.tanh(y / k * 1.6) / np.tanh(1.6) * .89 if k < 1.8 else y * .89 / k
    return y
by, out, ver = {}, {}, {}
for x in lst: k, n = x['file'][:-4].split('-', 1); by.setdefault(k, []).append((n, x))
os.makedirs('voice', exist_ok=True)
only, old, oldv = sys.argv[3:], {}, {}
if only:
    t = open('js/lines.js', encoding='utf-8').read(); old = {m[1]: json.loads(m[2]) for m in re.finditer(r'^(\w+):(\[\[.*\]\]),?$', t, re.M)}; oldv = json.loads(re.search(r'CD\.LINEV = (\{.*\});', t)[1])
for k, l in by.items():
    if only and k not in only:
        assert [r[:3] for r in old[k]] == [[n, x['scene'], x['text']] for n, x in l], f'{k} 的台词改过，要一起重做'; out[k], ver[k] = old[k], oldv[k]; continue
    at, buf, rows = GAP, [np.zeros(int(GAP * SR), 'f')], []
    for n, x in l:
        y = clean(f"{raw}/{x['file']}"); rows.append([n, x['scene'], x['text'], round(at - .03, 3), round(len(y) / SR + .08, 3)]); buf += [y, np.zeros(int(GAP * SR), 'f')]; at += len(y) / SR + int(GAP * SR) / SR
    with tempfile.NamedTemporaryFile(suffix='.wav') as t: sf.write(t.name, np.concatenate(buf), SR); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', t.name, '-ac', '1', '-b:a', RATE, '-map_metadata', '-1', f'voice/{k}.mp3'], check=True)
    out[k] = rows; ver[k] = hashlib.sha256(open(f'voice/{k}.mp3', 'rb').read()).hexdigest()[:6]
J = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
open('js/lines.js', 'w', encoding='utf-8').write('/* 自动生成（tools/voice.py），不要手改。每个声音：[台词名, 场合, 台词, 从第几秒开始, 多长]；LINEV 是录音文件的内容指纹。语音由 AI 合成 */\n(function (CD) {\nCD.LINES = {\n' + ',\n'.join(f'{k}:{J(v)}' for k, v in out.items()) + '\n};\nCD.LINEV = ' + J(ver) + ';\n})((typeof window !== "undefined" ? window : globalThis).CD);\n')
print(len(lst), '句，', sum(os.path.getsize(f'voice/{k}.mp3') for k in by) // 1024, 'KB')
