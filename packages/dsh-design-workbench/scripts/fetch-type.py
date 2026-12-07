import json, urllib.request, time

REPOS = [
 'atelier-anchor/smiley-sans', 'Buernia/Tiejili', 'Chenyu-otf/chenyuluoyan_thin',
 'lxgw/yozai-font', 'lxgw/LxgwWenKai', 'TrionesType/zhuque',
 'SolidZORO/zpix-pixel-font', 'TakWolf/ark-pixel-font', 'TakWolf/fusion-pixel-font',
 'SpeedyOrc-C/HoYo-Glyphs', 'maoken-fonts/MaokenAssortedSans', 'Warren2060/ChillRound',
 'adobe-fonts/source-han-serif', 'lxgw/LxgwWenKaiTC',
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
                    'desc': (d.get('description') or '')[:120]})
        print('OK  %-38s %6s★ %s' % (r, d.get('stargazers_count'), (d.get('pushed_at') or '')[:10]))
    except Exception as e:
        print('ERR %-38s %s' % (r, str(e)[:50]))
    time.sleep(0.4)
json.dump(out, open('type-repos.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('\n%d 个' % len(out))
