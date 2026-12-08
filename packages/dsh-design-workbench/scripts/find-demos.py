import json, urllib.request, base64, re, time

repos = [d['repo'] for d in json.load(open('lg-repos.json', encoding='utf-8'))]
out = {}
for r in repos:
    try:
        req = urllib.request.Request('https://api.github.com/repos/%s/readme' % r,
                                     headers={'User-Agent': 'dsh-design/1.0'})
        with urllib.request.urlopen(req, timeout=20) as resp:
            d = json.load(resp)
        text = base64.b64decode(d['content']).decode('utf-8', 'ignore')
        urls = re.findall(r'https?://[^\s\)\]\>"\'`]+', text)
        demos = [u.rstrip('.,;') for u in urls
                 if not re.search(r'github\.com|githubusercontent|npmjs|img\.shields|badge|licen|opencollective|twitter|discord', u, re.I)]
        seen, uniq = set(), []
        for u in demos:
            if u not in seen:
                seen.add(u); uniq.append(u)
        out[r] = uniq[:4]
        print('%-44s %s' % (r, ' | '.join(uniq[:2]) if uniq else '(README 里没有 demo 链接)'))
    except Exception as e:
        print('%-44s ERR %s' % (r, str(e)[:40]))
    time.sleep(0.5)
json.dump(out, open('lg-demos.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
