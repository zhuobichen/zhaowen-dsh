import json, os, urllib.request, time

data = json.load(open('type-repos.json', encoding='utf-8'))
OUT = 'D:/github_project/ZhaoWen_GitHub维护/zhaowen-dsh/packages/dsh-design-workbench/covers/type'
os.makedirs(OUT, exist_ok=True)

def slug(r):
    return r.replace('/', '-').lower()

ok = 0
for d in data:
    repo = d['repo']
    p = os.path.join(OUT, slug(repo) + '.png')
    if os.path.exists(p) and os.path.getsize(p) > 3000:
        ok += 1
        continue
    for attempt in range(3):
        try:
            req = urllib.request.Request('https://opengraph.githubassets.com/1/' + repo,
                                         headers={'User-Agent': 'dsh-design/1.0'})
            with urllib.request.urlopen(req, timeout=20) as r:
                blob = r.read()
            if len(blob) > 3000:
                open(p, 'wb').write(blob)
                print('OK   %-38s %6d B' % (repo, len(blob)))
                ok += 1
                break
        except Exception as e:
            if '429' in str(e):
                time.sleep(8)
            else:
                print('ERR  %-38s %s' % (repo, str(e)[:50]))
                break
    time.sleep(1.2)
print('\n共 %d 张 → %s' % (ok, OUT))
