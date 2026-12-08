import json, urllib.request, base64, os, time

OUT = 'D:/github_project/ZhaoWen_GitHub维护/_design/readme-imgs'
os.makedirs(OUT, exist_ok=True)

# (repo, 仓库内路径, 保存名)
TARGETS = [
 ('rdev/liquid-glass-react', 'assets/card.png', 'rdev-card.png'),
 ('rdev/liquid-glass-react', 'assets/button.png', 'rdev-button.png'),
 ('iyinchao/liquid-glass-studio', '.github/assets/screen-shot-1.png', 'iyinchao-shot1.png'),
 ('BarredEwe/LiquidGlass', 'Docs/Example.gif', 'barredewe-example.gif'),
 ('nailding1123/LiquidGlassDemo', 'docs/demo.gif', 'nailding-demo.gif'),
 ('iart-ai/web-animation-skills', 'showcase.gif', 'iart-showcase.gif'),
]
for repo, path, name in TARGETS:
    try:
        req = urllib.request.Request('https://api.github.com/repos/%s/contents/%s' % (repo, path),
                                     headers={'User-Agent': 'dsh-design/1.0'})
        with urllib.request.urlopen(req, timeout=25) as r:
            d = json.load(r)
        blob = base64.b64decode(d['content'])
        p = os.path.join(OUT, name)
        open(p, 'wb').write(blob)
        print('OK  %-30s %8d B' % (name, len(blob)))
    except Exception as e:
        print('ERR %-30s %s' % (name, str(e)[:50]))
    time.sleep(0.5)
