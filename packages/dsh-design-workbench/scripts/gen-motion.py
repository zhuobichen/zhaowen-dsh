import io, json

P = 'D:/github_project/ZhaoWen_GitHub维护/zhaowen-dsh/packages/dsh-design-workbench/catalog.js'
s = io.open(P, encoding='utf-8').read()
items = json.load(open('D:/github_project/ZhaoWen_GitHub维护/_design/motion-items.json', encoding='utf-8'))
meta = {d['repo']: d for d in json.load(open('D:/github_project/ZhaoWen_GitHub维护/_design/motion-repos.json', encoding='utf-8')) if 'error' not in d}

BS = chr(92)
SQ = chr(39)

def js(x):
    body = str(x)
    body = body.replace(BS, BS + BS)
    body = body.replace(SQ, BS + SQ)
    body = body.replace(chr(13), '')
    body = body.replace(chr(10), BS + 'n')
    return SQ + body + SQ

def slug(r):
    return r.replace('/', '-').lower()

lines = []
lines.append('// 动效效果库（2026-12 从 GitHub 拉的真实库，封面 = 仓库 OG 图）')
lines.append('// star / 最后推送 / 许可证来自 GitHub API；封面在 covers/motion/。')
lines.append('const MOTION_LIBS = [')
for repo, name, one, tags, bullets, howto in items:
    m = meta.get(repo, {})
    note = 'GitHub %s · %s★' % (repo, m.get('stars', '?'))
    if m.get('pushed'):
        note += ' · 最后推送 %s' % m['pushed']
    if m.get('license'):
        note += ' · %s' % m['license']
    lines.append('  {')
    lines.append("    id: 'mo2-%s'," % slug(repo))
    lines.append("    layer: 'motion',")
    lines.append("    name: %s," % js(name))
    lines.append("    oneLine: %s," % js(one))
    lines.append("    source: %s," % js(note))
    lines.append("    tags: [%s]," % ', '.join(js(t) for t in tags))
    lines.append("    kind: 'image',")
    lines.append("    cover: %s," % js('covers/motion/' + slug(repo) + '.png'))
    lines.append("    coverUrl: %s," % js('https://opengraph.githubassets.com/1/' + repo))
    lines.append("    swatch: { a: '#0f172a', b: '#1e293b', fg: '#e2e8f0', accent: '#38bdf8', pattern: 'grid' },")
    lines.append('    bullets: [')
    for b in bullets:
        lines.append('      %s,' % js(b))
    lines.append('    ],')
    lines.append("    howto: %s," % js(howto))
    lines.append("    origin: 'referenced',")
    lines.append('  },')
lines.append(']')
lines.append('')

anchor = 'export const LAYERS = ['
if anchor not in s:
    raise SystemExit('找不到 LAYERS')
s = s.replace(anchor, chr(10).join(lines) + chr(10) + anchor, 1)
s = s.replace('entries: MOTION_ENTRIES },', 'entries: [...MOTION_ENTRIES, ...MOTION_LIBS] },', 1)
s = s.replace(
    "{ id: 'motion', name: '动效设计', hint: '时间 / 缓动 / 编排 / 转场：界面「高级感」的那一半'",
    "{ id: 'motion', name: '动效设计', hint: '原则 / 缓动 / 转场 + 17 个真实效果库（入场·悬停·加载·滚动·文字·弹簧·自动布局）'",
    1)
io.open(P, 'w', encoding='utf-8').write(s)
print('已写入 17 条并合并进 motion 层')
