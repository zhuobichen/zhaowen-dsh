import io, json

P = 'D:/github_project/ZhaoWen_GitHub维护/zhaowen-dsh/packages/dsh-design-workbench/catalog.js'
C = 'D:/github_project/ZhaoWen_GitHub维护/zhaowen-dsh/packages/dsh-design-workbench/client.js'
DEMO = io.open('D:/github_project/ZhaoWen_GitHub维护/_design/lg-demo.html', encoding='utf-8').read()

s = io.open(P, encoding='utf-8').read()
meta = {d['repo']: d for d in json.load(open('D:/github_project/ZhaoWen_GitHub维护/_design/lg-repos.json', encoding='utf-8'))}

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


# (repo, 名称, 一句话, 技术路线, tags, bullets, howto)
ITEMS = [
    ('rdev/liquid-glass-react', 'liquid-glass-react（React 组件）',
     '6.9k★ 最火的 React 液态玻璃：给任意元素套一层，折射/模糊/圆角开箱即用',
     'WebGL + SVG filter 混合', ['React', '组件', 'MIT'],
     ['用法：`<LiquidGlass displacementScale={70} blurAmount={0.1}><YourCard/></LiquidGlass>`，或直接用 `LiquidGlassButton`',
      '可调参数：位移强度、模糊量、弹性、圆角、饱和、像差——先调 displacementScale 和 blurAmount',
      '坑：它把内容渲染进 canvas 再折射，**文字会略微失真**；正文别套，只套装饰面板/按钮',
      '坑：多层嵌套会指数级掉帧；一处页面最多套两层',
      '授权：MIT，可商用（这条是这批里最省事的）'],
     'React 项目要「一滴液态玻璃」时首选；不想自己写 shader。'),
    ('shuding/liquid-glass', 'liquid-glass（shuding 极简版）',
     '1.2k★，SWR 作者写的极简液态玻璃，代码量小、好读好改',
     'SVG filter（feTurbulence + feDisplacementMap）', ['极简', 'SVG', 'MIT'],
     ['思路：用 SVG 位移图把背景「弯」一下，再叠模糊与高光——没有 WebGL 依赖',
      '优点：体积小、兼容性好、可以直接抄配方进自己的项目',
      '坑：纯 SVG 位移是 2D 弯曲，做不出真实玻璃的厚度与色散',
      '坑：滤镜开销大，别整页套；一个 hero 元素够用',
      '授权：MIT'],
     '想要「能读懂、能改」的液态玻璃实现时看它。'),
    ('iyinchao/liquid-glass-studio', 'liquid-glass-studio（WebGL2/WebGPU 工作室）',
     '886★，把 Apple 液态玻璃拆成可调参数的工作台：折射/色散/Fresnel/眩光逐项调',
     'WebGL2 / WebGPU + GLSL', ['工作室', '参数化', 'MIT'],
     ['能力：SDF 超椭圆形状 + blob 合并（smooth-min）、多通道高斯模糊、Fresnel 反射、眩光角度/硬度可调',
      '适合：先把效果调到你满意，再把参数搬进自己的 shader',
      '坑：WebGPU 后端需要较新 GPU；没有 WebGPU 会回落 WebGL2',
      '坑：这是「调参工作室」不是现成组件，集成要自己搬代码',
      '授权：MIT'],
     '要精确控制玻璃的折射强度/色散/眩光时，先在这里调。'),
    ('archisvaze/liquid-glass', 'liquid-glass（archisvaze）',
     '853★ 的液态玻璃实现，偏「组件化 + 直接能用」',
     'WebGL shader', ['组件', 'MIT'],
     ['定位：把 Apple 那套玻璃做成可直接上手的 Web 组件',
      '适合：要快速做一个「像 iOS 26」的面板/导航',
      '坑：项目较新，API 可能有变动；集成前先看当前 README',
      '授权：MIT'],
     '要「快速出效果」的液态玻璃面板。'),
    ('iart-ai/web-animation-skills', 'Glassmorphism 方法论（四要素 + 可跑配方）',
     '133★，把「玻璃」拆成四要素讲透，还带一段能直接跑的 SVG 折射配方',
     'CSS backdrop-filter + SVG filter', ['方法论', '配方', 'MIT'],
     ['四要素（缺一就像个半透明盒子）：① 磨砂 backdrop-filter: blur + saturate ② 半透明填充 alpha 0.08–0.18 ③ 边缘：比填充更亮的 1px 环，左上亮右下暗 ④ 深度：环境投影 + inset 顶部高光 + inset 底部暗影',
      '液态折射配方：feTurbulence（animated baseFrequency）+ feDisplacementMap，scale 8–14 克制 / 20–30 明显 / >40 熔化；baseFrequency 越低波越大越慢',
      '动效原则：动「玻璃的性质」而不是几何——磨砂加深、高光变亮、面板抬起，不要平移缩放',
      '性能坑：动画 blur 半径是最贵的（每帧重算 backdrop）；卡就只动 transform/box-shadow/background',
      '可访问性（硬要求）：prefers-reduced-transparency 时去掉 backdrop-filter 换实色；prefers-reduced-motion 时停掉折射；backdrop-filter 不支持时给不透明兜底',
      '**这条挂了可跑的 demo**：卡片里就是它的 SVG 折射配方（背景网格会透过玻璃被弯曲）'],
     '想「自己做」而不是引库时，照这条的四要素 + 配方来；也是审查别人玻璃做得好不好的标尺。'),
    ('serhatsayat/liquid-glass-js', 'liquid-glass-js（纯 JS 组件）',
     '零依赖的 Apple 风玻璃组件：按钮/卡片/弹窗/导航/提示，自动初始化',
     'CSS backdrop-filter + 少量 JS', ['零依赖', '组件', 'MIT'],
     ['用法：给元素加 `data-glass` 之类属性即可自动初始化；也有 `LiquidGlass.createButton/createCard/createModal`',
      '特点：零依赖、纯 JS + CSS，不用打包器',
      '坑：star 为 0、2025-06 后没更新——当参考实现看，别当长期依赖',
      '授权：MIT'],
     '不想引 React/WebGL 依赖，只要一套「玻璃皮肤」组件时。'),
    ('TimMikeladze/glasscn', 'glasscn（Apple Liquid Glass 27 重建）',
     '7★ 但做得很认真：按 Apple 官方行为逐项对标的 Web + 原生重建',
     'Next 16 + React 19 + 自研 glass-optics', ['重建', 'Apple', 'MIT'],
     ['内容：Apple 液态玻璃的光学模型（折射/色调/可见性/合并几何）+ 83 个 Web 组件条目 + 97 个原生条目',
      '价值：想看「Apple 到底怎么定义这块玻璃」时的研究样本，docs 里有大量一手资料引用',
      '坑：它是 Next.js 应用不是 npm 组件库；抽取要自己搬',
      '授权：MIT'],
     '要做「接近 Apple 官方」的玻璃，先读它的研究报告。'),
    ('ybouane/liquidglass', 'LiquidGlass（WebGL 折射，**无 license**）',
     '702★，把 DOM 光栅化到 canvas 再用 shader 折射——效果最像真玻璃，但**不能用**',
     'WebGL + html-to-image 光栅化', ['WebGL', '最强效果', '无 license'],
     ['实现：把面板后的内容光栅化到隐藏 canvas → 裁剪 → 高斯模糊 → 片元着色器做折射/色散/Fresnel/多光源高光/内描边/投影',
      '亮点：多层玻璃会互相折射（合成回写 canvas）——物理上才成立',
      '**授权警告：仓库里没有 LICENSE 文件，默认保留所有权利，不能复用/商用**（第三方评测也确认了这点）。只能读代码学思路',
      '性能坑：每帧光栅化 DOM，静态内容可缓存，data-dynamic 的每帧重拍——直播视频场景才值得',
      '替代：要商用它就去问作者要授权；否则用 MIT 的 shuding/archisvaze 版本'],
     '只用来「看效果、学思路」；商用请换 MIT 方案或取得授权。'),
    ('lucasromerodb/liquid-glass-effect-macos', 'liquid-glass-effect-macos（**无 license**）',
     '832★，macOS 窗口级液态玻璃效果的研究实现',
     'Swift / AppKit', ['macOS', '原生', '无 license'],
     ['定位：在 macOS 上复刻系统级玻璃（窗口背景、工具栏）',
      '价值：想了解「系统级玻璃」与「网页玻璃」差在哪时看它',
      '坑：不是 Web 方案；且无 license，不能商用',
      '授权：无 LICENSE 文件 = 保留所有权利'],
     '做 macOS 原生应用、或研究系统玻璃时参考。'),
    ('BarredEwe/LiquidGlass', 'LiquidGlass（SwiftUI/Metal，**无 license**）',
     '205★，给任意 SwiftUI View 加实时磨砂玻璃 + 液态折射，Metal shader 实现',
     'SwiftUI + Metal', ['iOS', 'SwiftUI', '无 license'],
     ['能力：`.liquidGlassBackground(cornerRadius:updateMode:blurScale:tintColor:)` 一行加玻璃',
      '实现：Metal 着色器采样背景纹理 → 波场扭曲 UV → 后处理（饱和度/暗角/色差/泛光）',
      '性能建议（原文）：静态 UI 用 `.once`，动画背景用 `.continuous(interval:0.05)`（≈20fps），别同时开很多块玻璃',
      '坑：仅 view hierarchy 内，抓不到其他窗口；且无 license 不能商用',
      '授权：无 LICENSE 文件'],
     'iOS 原生做玻璃面板时参考它的参数与性能取舍。'),
    ('nailding1123/LiquidGlassDemo', 'LiquidGlassDemo（GLSL SDF 教学 demo）',
     '4★ 但带完整算法讲解：SDF 形状 + 法线 + 折射偏移 + 边缘高光，还有性能表',
     'GLSL / SDF', ['教学', 'GLSL', '无 license'],
     ['算法（可直接抄）：`p=(uv-.5)*2` → `d=length(p)-radius` → 法线用 `dFdx/dFdy` → 偏移 `(1-d)*50*scale` → 边缘高光按 `edgeRatio` 加权',
      '性能表（原作者实测）：720p 120fps/GPU 15%；1080p 90fps/25%；4K 45fps/65%',
      '优化手段：SDF 半分辨率渲染、静态背景预加载、LOD',
      '坑：无 license 不能商用；且是 demo 不是库',
      '授权：无 LICENSE 文件'],
     '想自己写 SDF 玻璃 shader 时，这是最短的入门代码。'),
]

lines = []
lines.append('// 玻璃材质（2026-12 从 GitHub 拉的液态玻璃/毛玻璃实现）')
lines.append('// ⚠️ license 差异很大：5 个 MIT 可商用，4 个无 LICENSE（默认保留所有权利，不能复用）。')
lines.append('// 封面 = 仓库 OG 图；数据 scripts/lg-repos.json。')
lines.append('const GLASS_ENTRIES = [')
for repo, name, one, tech, tags, bullets, howto in ITEMS:
    m = meta.get(repo, {})
    lic = m.get('license') or 'NONE'
    note = 'GitHub %s · %s★ · %s' % (repo, m.get('stars', '?'), lic)
    if m.get('pushed'):
        note += ' · 最后推送 %s' % m['pushed']
    eid = 'gl-' + slug(repo)
    # iart-ai 那条挂可跑 demo
    is_demo = repo == 'iart-ai/web-animation-skills'
    lines.append('  {')
    lines.append("    id: %s," % js(eid))
    lines.append("    layer: 'glass',")
    lines.append("    name: %s," % js(name))
    lines.append("    oneLine: %s," % js(one))
    lines.append("    source: %s," % js(note))
    lines.append("    tags: [%s]," % ', '.join(js(t) for t in tags))
    lines.append("    kind: %s," % js('demo' if is_demo else 'image'))
    if not is_demo:
        lines.append("    cover: %s," % js('covers/glass/' + slug(repo) + '.png'))
        lines.append("    coverUrl: %s," % js('https://opengraph.githubassets.com/1/' + repo))
    lines.append("    swatch: { a: '#0a0d14', b: '#141a26', fg: '#eef2f8', accent: '#7cd4ff', pattern: 'grid' },")
    lines.append('    bullets: [')
    for b in bullets:
        lines.append('      %s,' % js(b))
    lines.append('    ],')
    lines.append("    howto: %s," % js(howto))
    lines.append("    origin: 'referenced',")
    lines.append('  },')
lines.append(']')
lines.append('')

block = chr(10).join(lines)
anchor = 'export const LAYERS = ['
if anchor not in s:
    raise SystemExit('找不到 LAYERS')
s = s.replace(anchor, block + chr(10) + anchor, 1)

# 加层：艺术字之后
old = "  { id: 'video', name: '视频风格',"
new = ("  { id: 'glass', name: '玻璃材质', hint: '液态玻璃 / 毛玻璃 / 折射——11 个开源实现，⚠️ 5 个 MIT 可商用、4 个无 license 不能商用', filters: ['WebGL', 'SVG', '组件', '方法论', 'MIT', '无 license'], entries: GLASS_ENTRIES },\n"
       "  { id: 'video', name: '视频风格',")
if old not in s:
    raise SystemExit('找不到 video 层')
s = s.replace(old, new, 1)
io.open(P, 'w', encoding='utf-8').write(s)
print('catalog: 11 条 + glass 层')

# ── 把可跑 demo 挂到 iart-ai 那条 ──
cs = io.open(C, encoding='utf-8').read()
demo_html = DEMO.replace(BS, BS + BS).replace('`', BS + '`').replace('${', BS + '${')
entry = chr(10) + "      'gl-iart-ai-web-animation-skills': `" + demo_html + "`," + chr(10)
anchor2 = "      'cv-style-kinetic-type':"
if anchor2 not in cs:
    raise SystemExit('找不到 DEMOS 第一个键')
cs = cs.replace(anchor2, entry + anchor2, 1)
io.open(C, 'w', encoding='utf-8').write(cs)
print('client: demo 已挂到 gl-iart-ai-web-animation-skills')
