import json, urllib.request, base64, os, time
from PIL import Image

OUT = 'D:/github_project/ZhaoWen_GitHub维护/_design/readme-imgs'
os.makedirs(OUT, exist_ok=True)

# 用 git blobs API 拿大文件（contents API 对 >1MB 返回空 content）
TARGETS = [
    ('BarredEwe/LiquidGlass', 'Docs/Example.gif', 'barredewe-example'),
    ('iart-ai/web-animation-skills', 'showcase.gif', 'iart-showcase'),
    ('nailding1123/LiquidGlassDemo', 'docs/demo.gif', 'nailding-demo'),
]

for repo, path, name in TARGETS:
    try:
        # 1. contents 拿 sha
        req = urllib.request.Request('https://api.github.com/repos/%s/contents/%s' % (repo, path),
                                     headers={'User-Agent': 'dsh-design/1.0'})
        with urllib.request.urlopen(req, timeout=25) as r:
            meta = json.load(r)
        sha = meta.get('sha')
        size = meta.get('size', 0)
        if not sha:
            print('ERR %-20s 拿不到 sha' % name)
            continue
        # 2. blobs 拿完整内容
        req2 = urllib.request.Request('https://api.github.com/repos/%s/git/blobs/%s' % (repo, sha),
                                      headers={'User-Agent': 'dsh-design/1.0'})
        with urllib.request.urlopen(req2, timeout=40) as r2:
            b = json.load(r2)
        blob = base64.b64decode(b['content'])
        gif_path = os.path.join(OUT, name + '.gif')
        open(gif_path, 'wb').write(blob)
        # 3. 取首帧转 png（动图第一帧通常已把效果摆好）
        im = Image.open(gif_path)
        im.seek(0)
        frame = im.convert('RGB')
        png_path = os.path.join(OUT, name + '.png')
        frame.save(png_path, 'PNG')
        print('OK  %-20s gif %8d B → png %dx%d  %6d B'
              % (name, len(blob), frame.width, frame.height, os.path.getsize(png_path)))
    except Exception as e:
        print('ERR %-20s %s' % (name, str(e)[:60]))
    time.sleep(0.6)
