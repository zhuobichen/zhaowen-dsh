import json, urllib.request, time

REPOS = [
 'animate-css/animate.css','IanLunn/Hover','miniMAC/magic','ConnorAtherton/loaders.css',
 'gudh/ihover','elrumordelaluz/csshake','michalsnik/aos','greensock/GSAP',
 'eakbulut/dolly','DhruvilChauahan0210/ink-scroll','shshaw/Splitting','lukePeavey/SplitType',
 'alexmacarthur/typeit','tol-is/use-scramble','pmndrs/react-spring','argyleink/open-props',
 'formkit/auto-animate','ingram-software/animxyz',
]
out = []
for r in REPOS:
    url = 'https://api.github.com/repos/' + r
    try:
        req = urllib.request.Request(url, headers={'User-Agent':'dsh-design/1.0','Accept':'application/vnd.github+json'})
        with urllib.request.urlopen(req, timeout=15) as resp:
            d = json.load(resp)
        out.append({
            'repo': r,
            'full_name': d.get('full_name'),
            'stars': d.get('stargazers_count'),
            'desc': (d.get('description') or '')[:160],
            'license': (d.get('license') or {}).get('spdx_id'),
            'pushed': (d.get('pushed_at') or '')[:10],
            'archived': d.get('archived'),
            'homepage': d.get('homepage') or '',
            'lang': d.get('language'),
        })
        print('OK  %-32s %6s stars  %s' % (r, d.get('stargazers_count'), (d.get('pushed_at') or '')[:10]))
    except Exception as e:
        print('ERR %-32s %s' % (r, str(e)[:60]))
        out.append({'repo': r, 'error': str(e)[:100]})
    time.sleep(0.3)

json.dump(out, open('motion-repos.json','w',encoding='utf-8'), ensure_ascii=False, indent=1)
print('\n写入 motion-repos.json，%d 条' % len(out))
