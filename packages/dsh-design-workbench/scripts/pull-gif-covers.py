import json, urllib.request, base64, os, time

PKG = 'D:/github_project/ZhaoWen_GitHub维护/zhaowen-dsh/packages/dsh-design-workbench'
OUT = PKG + '/covers/glass-gif'
os.makedirs(OUT, exist_ok=True)

# GIF 直接当封面（浏览器会动的）；cover 路由的 MEDIA 表已支持 .gif
TARGETS = [
    ('BarredEwe/LiquidGlass', 'Docs/Example.gif', 'barredewe.gif'),
    ('rdev/liquid-glass-react', 'assets/project-liquid.gif', 'rdev-project.gif'),
    ('iart-ai/web-animation-skills', 'showcase.gif', 'iart-showcase.gif'),
]

for repo, path, name in TARGETS:
    try:
        req = urllib.request.Request('https://api.github.com/repos/%s/contents/%s' % (repo, path),
                                     headers={'User-Agent': 'dsh-design/1.0'})
        with urllib.request.urlopen(req, timeout=25) as r:
            meta = json.load(r)
        sha = meta.get('sha')
        req2 = urllib.request.Request('https://api.github.com/repos/%s/git/blobs/%s' % (repo, sha),
                                      headers={'User-Agent': 'dsh-design/1.0'})
        with urllib.request.urlopen(req2, timeout=60) as r2:
            b = json.load(r2)
        blob = base64.b64decode(b['content'])
        open(os.path.join(OUT, name), 'wb').write(blob)
        print('OK  %-22s %8d B' % (name, len(blob)))
    except Exception as e:
        print('ERR %-22s %s' % (name, str(e)[:55]))
    time.sleep(0.6)
