import io, json

P = 'D:/github_project/ZhaoWen_GitHub维护/zhaowen-dsh/packages/dsh-design-workbench/catalog.js'
s = io.open(P, encoding='utf-8').read()
meta = {d['repo']: d for d in json.load(open('D:/github_project/ZhaoWen_GitHub维护/_design/type-repos.json', encoding='utf-8'))}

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


ITEMS = [
    ('atelier-anchor/smiley-sans', '得意黑 Smiley Sans',
     '宽扁 + 6° 倾斜的美术标题字，视频字幕和海报上最常见的中文「设计感」',
     ['美术字', '标题', '倾斜', '海报'],
     ['形态：字身宽扁、整体右倾 6°，大写高、重心低，一眼「潮」',
      '适用：视频字幕、网页标题、海报主视觉、活动 H5——不适合正文（倾斜会累）',
      '用法：标题字号够大（≥48px）才有味道；小字号倾斜会显脏',
      '配套：常和黑体正文搭配，标题得意黑 + 正文思源黑',
      '授权：OFL，可商用；2024-12 后停更（字体本身稳定）'],
     '要「有设计感的中文标题」时首选；PPT/海报/视频封面。'),
    ('Buernia/Tiejili', '铁蒺藜体 Tiejili',
     '基于 Reggae One 的装饰体，笔画粗犷带刺，适合硬派/音乐/街头',
     ['装饰体', '粗犷', '街头'],
     ['形态：笔画末端带尖锐突起，整体厚重、有「毛刺感」',
      '适用：嘻哈/摇滚/街头/游戏的海报与封面，不适合正文',
      '用法：大字号 + 深色底最出效果；配粗描边或做镂空',
      '坑：字形复杂，小字会糊；一张图最多两处',
      '授权：OFL；2023 后停更'],
     '要「狠」的标题：音乐、球鞋、活动票根、潮牌。'),
    ('Chenyu-otf/chenyuluoyan_thin', '辰宇落雁体',
     '高中生手写采集的瘦长手写体，笔触真实、没有商业气',
     ['手写', '文艺', '瘦长'],
     ['形态：瘦长、略歪、连笔自然，像用细笔在纸上写',
      '适用：个人信件、社交媒体配图、文艺向海报、诗集封面',
      '用法：字号中等（24–40px）最像手写；太大反而暴露细节抖动',
      '坑：字形不全（生僻字可能缺），长文排版前先试字',
      '授权：OFL'],
     '文艺/私人文案：明信片、书签、朋友圈长图。'),
    ('lxgw/yozai-font', '悠哉字体 Yozai',
     '衍生于 YozFont 的中文手写字型，轻盈、规整、略带圆润',
     ['手写', '轻盈', '圆润'],
     ['形态：比常规手写体更规整，笔画细、间距匀，像认真写的字',
      '适用：轻阅读正文、笔记体排版、温馨品牌',
      '用法：字重单一，靠字号与间距调层次',
      '坑：2026-11 仍在更新，但字重只有一档',
      '授权：OFL'],
     '想要「手写但清晰」的正文或副标题。'),
    ('lxgw/LxgwWenKai', '霞鹜文楷 LXGW WenKai',
     '27k★ 的开源楷体，兼顾手写灵动与印刷规范，最适合长文阅读',
     ['楷体', '阅读', '手写感'],
     ['形态：基于 Fontworks Klee One 改制，楷体骨架、略带手写起伏',
      '适用：电子书阅读、笔记软件、正文排版——是「中文开源楷体」事实标准',
      '用法：正文 16–18px 极舒适；标题加粗后也好看',
      '坑：字重少（Light/Regular/Medium），标题重压时配思源黑',
      '授权：OFL；2026-11 仍在更新'],
     '任何「想读着舒服」的中文长文；替代商业楷体。'),
    ('TrionesType/zhuque', '朱雀仿宋 Zhuque Fangsong',
     '仿宋风格，转折刚劲、横竖有度，带浓重书卷气',
     ['仿宋', '书卷', '文学'],
     ['形态：横细竖粗、起笔收笔有顿，接近宋版刻本气质',
      '适用：文学类标题、诗词排版、公文/正式文书',
      '用法：适合「短篇 + 大留白」，密排会显闷',
      '坑：目前只有 Regular，做层级要靠字号与颜色',
      '授权：OFL；2026-07 仍在更新'],
     '要「书卷气」的标题：诗词、散文集、文化类海报。'),
    ('SolidZORO/zpix-pixel-font', '最像素 Zpix',
     '3k★ 的中文像素字，8-bit 复古游戏感，中英日全覆盖',
     ['像素', '复古', '游戏'],
     ['形态：每个字按像素格栅设计，边缘硬、无抗锯齿',
      '适用：8-bit/16-bit 风格游戏 UI、复古海报、技术向文章配图',
      '用法：必须整数倍缩放（1x/2x/3x），非整数倍会糊成一团',
      '坑：像素字「字号」其实是格数，10px 起才认得出',
      '授权：OFL；2026-09 更新'],
     '复古游戏/像素艺术；给技术文章做「老机器」气质。'),
    ('TakWolf/ark-pixel-font', '方舟像素 Ark Pixel',
     '5k★ 的泛拉丁 + 泛中日韩像素字体，10/12/16px 三档点阵',
     ['像素', 'CJK', '点阵'],
     ['形态：按 10/12/16px 三种点阵尺寸分别设计，不是缩放得来',
      '适用：跨语言的像素 UI（汉/日/韩/拉丁同屏），RPG/模拟器风',
      '用法：选对应尺寸的文件（10px 版真正清晰只在该尺寸）',
      '坑：混用不同尺寸档会大小不一，先定基准尺寸',
      '授权：OFL；2026-12 仍在更新'],
     '像素游戏里要中文 + 日文 + 英文同屏时。'),
    ('TakWolf/fusion-pixel-font', '缝合像素 Fusion Pixel',
     '3.6k★ 的黑体风格像素字，比 Ark 更「现代黑体」',
     ['像素', '黑体', 'UI'],
     ['形态：像素化的黑体，横平竖直、没有衬线装饰',
      '适用：像素风的界面、仪表盘、终端主题',
      '用法：同 Ark——整数倍缩放 + 对应尺寸档',
      '坑：和 Ark 二选一即可，别混排（笔画粗细不同）',
      '授权：OFL；2026-12 更新'],
     '像素风 UI/仪表盘；技术海报的「终端感」。'),
    ('SpeedyOrc-C/HoYo-Glyphs', '米哈游架空文字 HoYo-Glyphs',
     '984★ 的架空文字设计（原神/崩坏等游戏里的虚构文字），纯粹的「造字」样本',
     ['架空文字', '造字', '游戏'],
     ['内容：提瓦特/须弥等地区的虚构文字字形与对照表',
      '价值：想「造一套自己的文字」时的参考——看它怎么用笔画规律维持系统感',
      '用法：做世界观设定、Game Jam、密码/彩蛋设计',
      '坑：这是「造字参考」不是可直接排版的字库；商用看原项目说明',
      '授权：见仓库（非 OFL，逐项看）'],
     '做架空世界观/游戏 UI/解密彩蛋时的造字参考。'),
    ('maoken-fonts/MaokenAssortedSans', '猫啃什锦黑',
     '213★ 的「什锦」黑体：同一套里混了多种笔画气质，热闹但不打架',
     ['黑体', '什锦', '活泼'],
     ['形态：不同字的笔画粗细/收笔略有差异，整体仍统一，像手写黑体',
      '适用：轻松的品牌、活动页、儿童/宠物类设计',
      '用法：适合短标题；长文会因为「每字略不同」读着累',
      '坑：活跃更新中（2026-12），版本间字形有调整',
      '授权：OFL'],
     '要「不那么严肃的黑体」时；活动/亲子/宠物主题。'),
    ('Warren2060/ChillRound', 'ChillRound 圆体',
     '412★ 的圆体拓展计划：基于思源黑体做圆角化，字重多',
     ['圆体', '亲和', '字重多'],
     ['形态：思源黑体圆角化，笔画端点全部变圆，视觉柔和',
      '适用：亲和力产品、儿童/教育、健康/医疗类界面',
      '用法：字重齐全（多档），标题正文都能用同一家族',
      '坑：圆角在极小字号下会糊成黑体，正文别小于 13px',
      '授权：OFL；2026-01 更新'],
     '要「柔和亲切」的中文界面；替代商业圆体。'),
    ('adobe-fonts/source-han-serif', '思源宋体 Source Han Serif',
     '9.9k★ 的基石级开源宋体，7 字重、字符集极全',
     ['宋体', '衬线', '基石'],
     ['形态：标准宋体，横细竖粗、有衬线装饰，印刷气质',
      '适用：正式文档、书籍正文、需要「权威感」的标题',
      '用法：正文 16px 起；标题可与黑体混排做对比',
      '坑：文件极大（全字重全字符集数 GB），网页用只取子集',
      '授权：OFL；2024-07 更新（稳定，不必频繁更新）'],
     '正式/权威的中文排版基石；和思源黑体配对使用。'),
    ('lxgw/LxgwWenKaiTC', '霞鹜文楷 TC（繁中）',
     '霞鹜文楷的繁体中文补充版，字形按台湾/香港习惯调整',
     ['楷体', '繁中', '阅读'],
     ['形态：与简体版同源，但按繁中书写习惯调整了部分字形',
      '适用：繁体中文长文阅读、台港市场内容',
      '用法：繁中内容别用简体版直排（字形不合当地习惯）',
      '坑：简体版和繁中版不要混排',
      '授权：OFL；2026-11 更新'],
     '做繁体中文内容时的楷体首选。'),
]

lines = []
lines.append('// 艺术字（2026-12 从 GitHub 拉的中文开源字体，封面 = 仓库 OG 图）')
lines.append('// star / 最后推送 / 许可证来自 GitHub API；封面在 covers/type/。')
lines.append('const TYPE_ENTRIES = [')
for repo, name, one, tags, bullets, howto in ITEMS:
    m = meta.get(repo, {})
    note = 'GitHub %s · %s★' % (repo, m.get('stars', '?'))
    if m.get('pushed'):
        note += ' · 最后推送 %s' % m['pushed']
    if m.get('license'):
        note += ' · %s' % m['license']
    lines.append('  {')
    lines.append("    id: 'ty-%s'," % slug(repo))
    lines.append("    layer: 'type',")
    lines.append("    name: %s," % js(name))
    lines.append("    oneLine: %s," % js(one))
    lines.append("    source: %s," % js(note))
    lines.append("    tags: [%s]," % ', '.join(js(t) for t in tags))
    lines.append("    kind: 'image',")
    lines.append("    cover: %s," % js('covers/type/' + slug(repo) + '.png'))
    lines.append("    coverUrl: %s," % js('https://opengraph.githubassets.com/1/' + repo))
    lines.append("    swatch: { a: '#f5f0e6', b: '#e8dfd0', fg: '#1a1a1a', accent: '#b45309', pattern: 'none' },")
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

# 加层：放在「前端设计」之后（字体属于视觉基础，但独立成层）
old = "  { id: 'video', name: '视频风格',"
new = ("  { id: 'type', name: '艺术字', hint: '中文美术字 / 标题字 / 手写体 / 像素字 / 架空文字——14 个开源字体（封面 = 仓库 OG 图）', filters: ['美术字', '标题', '手写', '像素', '宋体', '楷体', '圆体'], entries: TYPE_ENTRIES },\n"
       "  { id: 'video', name: '视频风格',")
if old not in s:
    raise SystemExit('找不到 video 层')
s = s.replace(old, new, 1)

io.open(P, 'w', encoding='utf-8').write(s)
print('已写入 14 条艺术字 + type 层')
