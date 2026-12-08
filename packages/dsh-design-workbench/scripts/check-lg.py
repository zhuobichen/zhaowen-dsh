import json, urllib.request, time

REPOS = [
 'ybouane/liquidglass', 'iyinchao/liquid-glass-studio', 'serhatsayat/liquid-glass-js',
 'nailding1123/LiquidGlassDemo', 'TimMikeladze/glasscn', 'iart-ai/web-animation-skills',
 'BarredEwe/LiquidGlass', 'rdev/liquid-glass-react', 'shuding/liquid-glass',
 'lucasromerodb/liquid-glass-effect-macos', 'archisvaze/liquid-glass',
]
out = []
for r in REPOS:
    try:
        req = urllib.request.Request('https://api.github.com/repos/' + r,
                                     headers={'User-Agent': 'dsh-design/1.0'})
        with urllib.request.urlopen(req, timeout=15) as resp:
            d = json.load(resp)
        out.append({'repo': r, 'stars': d.get('stargazers_count'),
                    'pushed': (d.get('pushed_at') or '')[:10],
                    'license': (d.get('license') or {}).get('spdx_id'),
                    'desc': (d.get('description') or '')[:110],
                    'lang': d.get('language')})
        print('OK  %-44s %6s★ %-6s %s' % (r, d.get('stargazers_count'),
              (d.get('license') or {}).get('spdx_id') or 'NONE', (d.get('pushed_at') or '')[:10]))
    except Exception as e:
        print('ERR %-44s %s' % (r, str(e)[:50]))
    time.sleep(0.4)
json.dump(out, open('lg-repos.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('\n%d 个' % len(out))
