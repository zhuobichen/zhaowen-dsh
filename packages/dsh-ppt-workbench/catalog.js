/**
 * PPT 设计工作台 · 目录（AI base）
 *
 * 收录 20 种 PPT / deck 设计风格，来源 alchaincyf/huashu-design 的 PPT 风格库
 * （references/design-styles.md 第 234-402 行），每种都有真实样张（1200px 级）。
 * 按气质分三派：大胆派 8 / 中性派 6 / 安静派 6 + 怎么选。
 *
 * 判据是产出形态不是题材：要翻页的 deck 走这里，可点击的站点走设计工作台。
 * 面板给人看，ppt_style 工具给 AI 读同一份。
 */

export const BOLD_STYLES = [
  {
    id: 'ppt-01', layer: 'bold',
    name: '01 新瑞士大字报 / Neo-Swiss Billboard Editorial',
    oneLine: '适配：融资路演、QBR/业务回顾、年度趋势复盘、产品发布关键页',
    source: 'Scribe $75M、Flock Safety $47M 等 AI/SaaS 路演 deck 的 Big-Number Editorial 流派；Bloomberg Businessweek 信息图；Pentagram',
    tags: ['大胆派', '还原 98%', '路演', '大字报', '数字', 'SaaS'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ppt-styles/01-neo-swiss-billboard.jpg',
    style: { colors: { bg: '#FFFFFF', ink: '#0A0A0A', accent: '#2D5BFF', border: '#E5E5E5' }, font: 'Inter / Geist / Söhne（替代 Neue Haas Grotesk）；数字配 Geist Mono' },
    bullets: [
      '配色：底 #FFFFFF / 字 #0A0A0A / 强调 #2D5BFF / 网格 #E5E5E5',
      '字体：Inter / Geist / Söhne（替代 Neue Haas Grotesk）；数字配 Geist Mono',
      '母版：①大色块章节页一个词 ②巨型数字占半屏(3.2x)+小注 ③左右分栏对比 ④全幅扁平折线/柱状',
      '标志：billboarding 大字、严格基线网格、大色块章节页',
      'HTML 实现：超大数字 clamp()；严格网格 CSS Grid；大色块 background-color；折线柱状纯 div+CSS 或内联 SVG（比贴图锐利）；数字 tabular-nums。零插画零 3D',
    ],
    howto: '做「融资路演」这类 deck 时选它；先看样张再读文字。',
    sources: [{ label: 'GitHub 原图', url: 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens/ppt/01-neo-swiss-billboard.jpg' }, { label: '风格库原文', url: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md' }],
    origin: 'referenced',
  },
  {
    id: 'ppt-02', layer: 'bold',
    name: '02 黑底巨型数字剧场 / Black Big-Number Stage',
    oneLine: '适配：产品发布主题演讲、思想演示、全员 town hall、情绪向年度回顾',
    source: 'Steve Jobs 2007 iPhone Keynote、小米 SU7 Ultra 雷军发布会、Spotify Wrapped、Presentation Zen（Garr Reynolds）',
    tags: ['大胆派', '还原 97%', '发布会', 'keynote', '黑底', '情绪'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ppt-styles/02-black-big-number-stage.jpg',
    style: { colors: { bg: '#000000', ink: '#FFFFFF', accent: '#FF6900', border: '#222222' }, font: 'Geist / Inter / 思源黑（替代 SF Pro）' },
    bullets: [
      '配色：底 #000000 / 字 #FFFFFF / 强调 #FF6900 / 网格 #222222',
      '字体：Geist / Inter / 思源黑（替代 SF Pro）',
      '母版：①标题页黑底居中一行大字 ②数据高潮页巨型数字+单位+一行注 ③左右参数对比双栏（强调色vs灰）④slogan 单页',
      '标志：大量负空间、一屏一词、单强调色高亮',
      'HTML 实现：黑底白字几行 CSS；巨型数字 clamp()+flex 居中；强调色单独 span；左右对比 CSS Grid 两列+条形高亮。去产品照改纯文字更接近 Zen',
    ],
    howto: '做「产品发布主题演讲」这类 deck 时选它；先看样张再读文字。',
    sources: [{ label: 'GitHub 原图', url: 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens/ppt/02-black-big-number-stage.jpg' }, { label: '风格库原文', url: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md' }],
    origin: 'referenced',
  },
  {
    id: 'ppt-03', layer: 'bold',
    name: '03 高饱和单色品牌撞色海报 / Mono-Brand Type-as-Hero',
    oneLine: '适配：品牌/营销策略、campaign 宣讲、town hall 文化页、活动主视觉',
    source: 'Spotify Wrapped 视觉系统、Mailchimp Brand Book（Collins）、Netflix 红黑现代复刻、COLLINS 品牌系统',
    tags: ['大胆派', '还原 96%', '品牌', '撞色', '满版', '字体当图'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ppt-styles/03-mono-brand-type-hero.jpg',
    style: { colors: { bg: '#E50914', ink: '#FFFFFF', accent: '#000000', border: '#B0070F' }, font: 'Inter / Manrope / Archivo（超粗，替代 Circular / Cavendish）' },
    bullets: [
      '配色：底 #E50914 / 字 #FFFFFF / 强调 #000000 / 网格 #B0070F',
      '字体：Inter / Manrope / Archivo（超粗，替代 Circular / Cavendish）',
      '母版：①满色块底+反白巨字 ②双色块上下/左右分割 ③巨型数字撑满',
      '标志：单色满版、字体当图、高对比撞色',
      'HTML 实现：满版 background-color；超大字 clamp() 占满；双色用两个 100vh 色块；字体当图靠 font-weight 900+负 letter-spacing。纯色块零素材',
    ],
    howto: '做「品牌/营销策略」这类 deck 时选它；先看样张再读文字。',
    sources: [{ label: 'GitHub 原图', url: 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens/ppt/03-mono-brand-type-hero.jpg' }, { label: '风格库原文', url: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md' }],
    origin: 'referenced',
  },
  {
    id: 'ppt-04', layer: 'bold',
    name: '04 全幅渐变宣言版式 / Full-Bleed Gradient Manifesto',
    oneLine: '适配：销售提案愿景页、品牌宣言、keynote 转折页、使命愿景单页',
    source: 'Zuora『Tell a Different Story』销售 deck（Andy Raskin 拆解）、Nike『Just Do It』campaign、National Geographic 跨页',
    tags: ['大胆派', '还原 82%', '愿景', '宣言', '渐变', '销售'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ppt-styles/04-full-bleed-gradient-manifesto.jpg',
    style: { colors: { bg: '#FF6B2C', ink: '#FFFFFF', accent: '#C2185B', border: '#7B1FA2' }, font: 'Archivo / Anton / Manrope（超粗）' },
    bullets: [
      '配色：底 #FF6B2C / 字 #FFFFFF / 强调 #C2185B / 网格 #7B1FA2',
      '字体：Archivo / Anton / Manrope（超粗）',
      '母版：①满幅渐变+居中反白宣言 ②应许之地愿景页 ③客户 logo 墙',
      '标志：full-bleed 出血、反白大标语、hashtag 口号',
      'HTML 实现：linear/radial-gradient 满版（纯 CSS 渐变，不做粒子光效）；反白字居中；logo 墙 grid 灰度占位。照片缺失降约 15%',
    ],
    howto: '做「销售提案愿景页」这类 deck 时选它；先看样张再读文字。',
    sources: [{ label: 'GitHub 原图', url: 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens/ppt/04-full-bleed-gradient-manifesto.jpg' }, { label: '风格库原文', url: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md' }],
    origin: 'referenced',
  },
  {
    id: 'ppt-05', layer: 'bold',
    name: '05 CS50单概念糖果舞台 / Candy-Color Lecture Stage',
    oneLine: '适配：教育课件、技术讲座、概念解释、代码教学',
    source: 'Harvard CS50（David Malan）、Lessig Method/高桥流、Presentation Zen',
    tags: ['大胆派', '还原 94%', '教学', 'CS50', '糖果色', '一屏一概念'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ppt-styles/05-candy-lecture-stage.jpg',
    style: { colors: { bg: '#0A0A0A', ink: '#FFFFFF', accent: '#FF2D95', border: '#262626' }, font: 'Inter 超粗 + JetBrains Mono（代码）' },
    bullets: [
      '配色：底 #0A0A0A / 字 #FFFFFF / 强调 #FF2D95 / 网格 #262626',
      '字体：Inter 超粗 + JetBrains Mono（代码）',
      '母版：①深黑底单个糖果色大词 ②等宽代码块语法高亮 ③舞台聚光感大字',
      '标志：深黑漂浮糖果色大字、等宽代码高亮、强舞台聚光、极少文字',
      'HTML 实现：深黑背景+单色超大字 clamp() 居中；代码块 pre+等宽字+span 上色；聚光感用极淡 radial-gradient 暗角。还原度高',
    ],
    howto: '做「教育课件」这类 deck 时选它；先看样张再读文字。',
    sources: [{ label: 'GitHub 原图', url: 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens/ppt/05-candy-lecture-stage.jpg' }, { label: '风格库原文', url: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md' }],
    origin: 'referenced',
  },
  {
    id: 'ppt-06', layer: 'bold',
    name: '06 玩味手绘极简 / Playful Maximalist Editorial',
    oneLine: '适配：有态度的品牌 deck、创意机构提案、文化向 town hall、反 SaaS 极简的营销页',
    source: 'Mailchimp Brand Book（Collins 2018）、New Yorker 漫画气质、Cooper 圆润衬线、Cavendish 荧光黄',
    tags: ['大胆派', '还原 75%', '玩味', 'Mailchimp', '荧光黄', '创意'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ppt-styles/06-playful-collins-editorial.jpg',
    style: { colors: { bg: '#FFE01B', ink: '#111111', accent: '#FF4F00', border: '#D4B800' }, font: 'Fraunces（可调圆润）/ Bree Serif（替代 Cooper）；正文 Inter' },
    bullets: [
      '配色：底 #FFE01B / 字 #111111 / 强调 #FF4F00 / 网格 #D4B800',
      '字体：Fraunces（可调圆润）/ Bree Serif（替代 Cooper）；正文 Inter',
      '母版：①荧光黄满底+怪诞标题 ②杂志式不规则留白排版 ③大字玩梗文案',
      '标志：荧光黄、圆润衬线、playful 编排、怪诞手绘气质',
      'HTML 实现：荧光黄 background；圆润衬线；杂志留白用非对称 Grid。手绘插画降级几何色块+大号 emoji+不规则 transform，降约 20%',
    ],
    howto: '做「有态度的品牌 deck」这类 deck 时选它；先看样张再读文字。',
    sources: [{ label: 'GitHub 原图', url: 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens/ppt/06-playful-collins-editorial.jpg' }, { label: '风格库原文', url: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md' }],
    origin: 'referenced',
  },
  {
    id: 'ppt-07', layer: 'bold',
    name: '07 不羁玩梗流行版 / Irreverent Pop',
    oneLine: '适配：Z 世代品牌、玩梗营销 deck、社区/创作者向、敢于不正经的提案',
    source: 'Reddit Ads 销售 deck（被 Dock 列为最有性格）、David Carson 式不羁排版、90 年代 web 复古、Memphis 玩味',
    tags: ['大胆派', '还原 80%', '玩梗', 'Reddit', '打破网格', 'Z世代'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ppt-styles/07-irreverent-pop.jpg',
    style: { colors: { bg: '#FF4500', ink: '#FFFFFF', accent: '#1A1A1A', border: '#CC3700' }, font: 'Archivo / Space Grotesk + 混搭 Inter 制造对比' },
    bullets: [
      '配色：底 #FF4500 / 字 #FFFFFF / 强调 #1A1A1A / 网格 #CC3700',
      '字体：Archivo / Space Grotesk + 混搭 Inter 制造对比',
      '母版：①fun 页玩梗大字 ②facts 页节奏转折严肃数据 ③口语标题',
      '标志：打破网格混排、橙红、玩梗口语、fun→facts 节奏反转、复古 web 质感',
      'HTML 实现：故意打破网格用 transform 旋转/重叠/混合字号；橙红+撞色块；复古质感用粗黑边 border+硬阴影（无 blur）。插画降级 emoji+几何拼贴',
    ],
    howto: '做「Z 世代品牌」这类 deck 时选它；先看样张再读文字。',
    sources: [{ label: 'GitHub 原图', url: 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens/ppt/07-irreverent-pop.jpg' }, { label: '风格库原文', url: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md' }],
    origin: 'referenced',
  },
  {
    id: 'ppt-08', layer: 'bold',
    name: '08 Y2K膨胀大字 / Maximalist 3D-Type',
    oneLine: '适配：年度回顾（情绪出圈向）、个性化数据卡、社交分享竖屏卡、品牌年终',
    source: 'Spotify Wrapped 2022/2023/2025、Memphis 撞色、Y2K/Maximalism、duotone 人像渐变',
    tags: ['大胆派', '还原 78%', 'Y2K', '膨胀', '年度回顾', '社交卡'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ppt-styles/08-y2k-inflated-wrapped.jpg',
    style: { colors: { bg: '#FF2D95', ink: '#FFFFFF', accent: '#00E5FF', border: '#00B8D4' }, font: 'Archivo Black / Anton 超粗 + 数字 Clash Display' },
    bullets: [
      '配色：底 #FF2D95 / 字 #FFFFFF / 强调 #00E5FF / 网格 #00B8D4',
      '字体：Archivo Black / Anton 超粗 + 数字 Clash Display',
      '母版：①撞色满版+巨型膨胀数字 ②duotone 人像/色块底+反白大字 ③竖屏可分享卡',
      '标志：巨型膨胀 3D 数字、撞色满版、duotone 渐变、年份金属质感、竖屏 story 卡',
      'HTML 实现：撞色满版 background；3D 膨胀数字多层 text-shadow+perspective 或 SVG stroke；duotone 用 mix-blend-mode+渐变。金属质感降约 15%',
    ],
    howto: '做「年度回顾（情绪出圈向）」这类 deck 时选它；先看样张再读文字。',
    sources: [{ label: 'GitHub 原图', url: 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens/ppt/08-y2k-inflated-wrapped.jpg' }, { label: '风格库原文', url: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md' }],
    origin: 'referenced',
  },
]

export const NEUTRAL_STYLES = [
  {
    id: 'ppt-09', layer: 'neutral',
    name: '09 Bento便当格模块网格 / Bento Grid',
    oneLine: '适配：产品功能汇总、咨询/QBR 数据汇报、销售成果页、town hall 指标页',
    source: 'Apple Keynote Bento Grid 时代、新一代 MBB Bento/Big-Type deck（2024-2026）、Stripe 年报指标卡矩阵、Pitch.com QBR 模板',
    tags: ['中性派', '还原 95%', 'Bento', '卡片网格', '指标', 'Apple'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ppt-styles/09-bento-grid.jpg',
    style: { colors: { bg: '#F5F5F7', ink: '#1D1D1F', accent: '#0071E3', border: '#D2D2D7' }, font: 'Inter / Geist + 数字 Geist Mono' },
    bullets: [
      '配色：底 #F5F5F7 / 字 #1D1D1F / 强调 #0071E3 / 网格 #D2D2D7',
      '字体：Inter / Geist + 数字 Geist Mono',
      '母版：①标题页巨型单句+留白 ②bento 页 2×2/3 列不等高卡片每卡一洞见 ③one-insight 超大数字页',
      '标志：不等高卡片网格、圆角微描边、呼吸感',
      'HTML 实现：CSS Grid grid-template-areas 做不等高 bento；卡片 border-radius+微阴影+1px hairline；sparkline 内联 SVG；icon inline SVG stroke',
    ],
    howto: '做「产品功能汇总」这类 deck 时选它；先看样张再读文字。',
    sources: [{ label: 'GitHub 原图', url: 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens/ppt/09-bento-grid.jpg' }, { label: '风格库原文', url: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md' }],
    origin: 'referenced',
  },
  {
    id: 'ppt-10', layer: 'neutral',
    name: '10 Neo-Swiss暗色终端美学 / Dark Hairline Terminal',
    oneLine: '适配：开发者工具/技术产品发布、技术路演、工程向汇报',
    source: 'Linear pitch deck、Vercel 设计语言、CS50 深黑舞台课件',
    tags: ['中性派', '还原 94%', '终端', 'Linear', '细线', '开发者'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ppt-styles/10-dark-hairline-terminal.jpg',
    style: { colors: { bg: '#0D0D0F', ink: '#EDEDED', accent: '#5B5BD6', border: '#262629' }, font: 'Inter Tight + JetBrains Mono / IBM Plex Mono' },
    bullets: [
      '配色：底 #0D0D0F / 字 #EDEDED / 强调 #5B5BD6 / 网格 #262629',
      '字体：Inter Tight + JetBrains Mono / IBM Plex Mono',
      '母版：①极简标题页一句话+mono 小标 ②hairline 分隔的数据网格 ③mono 标签的特性列表',
      '标志：1px 细线网格、mono 等宽标签、极致留白、近黑非纯黑',
      'HTML 实现：近黑背景+border:1px solid 的 hairline 网格；mono 标签等宽；微光用极淡 box-shadow。避开深蓝禁区用中性近黑',
    ],
    howto: '做「开发者工具/技术产品发布」这类 deck 时选它；先看样张再读文字。',
    sources: [{ label: 'GitHub 原图', url: 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens/ppt/10-dark-hairline-terminal.jpg' }, { label: '风格库原文', url: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md' }],
    origin: 'referenced',
  },
  {
    id: 'ppt-11', layer: 'neutral',
    name: '11 双字体咨询版 / Two-Font Consulting',
    oneLine: '适配：咨询报告、高管汇报、行业研究、权威机构提案',
    source: 'McKinsey 2019 品牌系统（Wolff Olins 设计，Bower 衬线+无衬线）、BCG Executive Perspectives、深蓝细线 pattern',
    tags: ['中性派', '还原 90%', '咨询', 'McKinsey', '双字体', '高管'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ppt-styles/11-two-font-consulting.jpg',
    style: { colors: { bg: '#F7F5F0', ink: '#051C2C', accent: '#00805A', border: '#D8D3C8' }, font: 'Playfair Display / Fraunces 衬线标题 + Inter 正文（替代 Bower）' },
    bullets: [
      '配色：底 #F7F5F0 / 字 #051C2C / 强调 #00805A / 网格 #D8D3C8',
      '字体：Playfair Display / Fraunces 衬线标题 + Inter 正文（替代 Bower）',
      '母版：①左上角结论式 action-title ②蓝色细线 pattern 装饰 ③杂志式左右分工 ④大数字 data-point 卡',
      '标志：衬线×无衬线高对比、深蓝细线 pattern、action-title、暖灰高级感',
      'HTML 实现：双字体并置；细线 pattern 用 repeating-linear-gradient 或 SVG line；data-point 卡纯 CSS',
    ],
    howto: '做「咨询报告」这类 deck 时选它；先看样张再读文字。',
    sources: [{ label: 'GitHub 原图', url: 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens/ppt/11-two-font-consulting.jpg' }, { label: '风格库原文', url: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md' }],
    origin: 'referenced',
  },
  {
    id: 'ppt-12', layer: 'neutral',
    name: '12 图谱箭头企业版 / Diagram-Driven Isotype',
    oneLine: '适配：平台/架构讲解、客户旅程、流程方法论、生态地图',
    source: 'Salesforce 销售 deck、Isotype（Otto Neurath）谱系、Gene Zelazny《Say It With Charts》、Hans Rosling/Gapminder',
    tags: ['中性派', '还原 88%', '架构', '流程图', 'Isotype', '企业'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ppt-styles/12-diagram-isotype.jpg',
    style: { colors: { bg: '#FFFFFF', ink: '#16325C', accent: '#0070D2', border: '#D8DDE6' }, font: 'Inter / IBM Plex Sans（图表友好）' },
    bullets: [
      '配色：底 #FFFFFF / 字 #16325C / 强调 #0070D2 / 网格 #D8DDE6',
      '字体：Inter / IBM Plex Sans（图表友好）',
      '母版：①横向客户旅程箭头流 ②分层平台架构图 ③图标化能力网格 ④2×2/瀑布/金字塔结构图',
      '标志：箭头流程、分层架构盒、Isotype 图标网格、流程即叙事',
      'HTML 实现：箭头 Flexbox+clip-path 三角或 SVG arrow；架构分层嵌套带边框 div；图标 inline SVG stroke；瀑布/金字塔 Grid+斜切',
    ],
    howto: '做「平台/架构讲解」这类 deck 时选它；先看样张再读文字。',
    sources: [{ label: 'GitHub 原图', url: 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens/ppt/12-diagram-isotype.jpg' }, { label: '风格库原文', url: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md' }],
    origin: 'referenced',
  },
  {
    id: 'ppt-13', layer: 'neutral',
    name: '13 单图母图概念图解 / Diagrammatic Minimalism',
    oneLine: '适配：理论框架讲解、TED 式思想传播、模型/方法论可视化、单概念 keynote',
    source: 'Simon Sinek 黄金圆环（Golden Circle）TED、Bauhaus 几何抽象、信息建筑『一图定全场』',
    tags: ['中性派', '还原 95%', '概念图', '同心圆', 'TED', '单图'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ppt-styles/13-diagrammatic-minimalism.jpg',
    style: { colors: { bg: '#FAFAFA', ink: '#111111', accent: '#FF5722', border: '#E0E0E0' }, font: 'Manrope / Futura 系（Jost 开源替代）几何感' },
    bullets: [
      '配色：底 #FAFAFA / 字 #111111 / 强调 #FF5722 / 网格 #E0E0E0',
      '字体：Manrope / Futura 系（Jost 开源替代）几何感',
      '母版：①唯一几何母图（同心圆/三角/矩阵）承载全部概念 ②由内向外箭头 ③对比案例',
      '标志：单一几何母图、嵌套同心圆/三角、大写标签、一图承载概念',
      'HTML 实现：同心圆 border-radius:50% 嵌套 div 或 SVG circle；三角 clip-path/SVG polygon；箭头 SVG marker；标签 absolute 贴图形上',
    ],
    howto: '做「理论框架讲解」这类 deck 时选它；先看样张再读文字。',
    sources: [{ label: 'GitHub 原图', url: 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens/ppt/13-diagrammatic-minimalism.jpg' }, { label: '风格库原文', url: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md' }],
    origin: 'referenced',
  },
  {
    id: 'ppt-14', layer: 'neutral',
    name: '14 Sparkline叙事波形 / Narrative Sparkline',
    oneLine: '适配：演讲结构设计、变革叙事、before/after 对照、数据故事弧线',
    source: 'Nancy Duarte《Resonate》Sparkline 叙事图谱、Al Gore《An Inconvenient Truth》、Duarte Inc. 数据叙事',
    tags: ['中性派', '还原 91%', '叙事', '波形', '演讲', '数据故事'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ppt-styles/14-narrative-sparkline.jpg',
    style: { colors: { bg: '#0B0B0B', ink: '#F5F5F5', accent: '#FF7043', border: '#2A2A2A' }, font: 'Inter + 数字 Geist Mono' },
    bullets: [
      '配色：底 #0B0B0B / 字 #F5F5F5 / 强调 #FF7043 / 网格 #2A2A2A',
      '字体：Inter + 数字 Geist Mono',
      '母版：①横贯全屏的振荡波形线 ②波形上标注点 ③上下并置对照波形 ④全黑底孤悬一条数据线 ⑤逐步 reveal',
      '标志：横贯波形线、波形标注点、橙色转折、对照波形、爬出画面的曲线',
      'HTML 实现：波形线内联 SVG path（平滑贝塞尔）；标注点 SVG circle+text；reveal 用 CSS 动画 stroke-dashoffset。纯 SVG',
    ],
    howto: '做「演讲结构设计」这类 deck 时选它；先看样张再读文字。',
    sources: [{ label: 'GitHub 原图', url: 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens/ppt/14-narrative-sparkline.jpg' }, { label: '风格库原文', url: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md' }],
    origin: 'referenced',
  },
]

export const QUIET_STYLES = [
  {
    id: 'ppt-15', layer: 'quiet',
    name: '15 断言-证据 / Assertion-Evidence / Tufte',
    oneLine: '适配：学术/工程汇报、数据严谨型咨询页、政策研报、技术评审',
    source: 'Michael Alley Assertion-Evidence（Penn State 实证）、McKinsey/BCG action-title、Edward Tufte 数据墨水比、Barbara Minto 金字塔原理',
    tags: ['安静派', '还原 93%', 'Tufte', '学术', '整句标题', '严谨'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ppt-styles/15-assertion-evidence.jpg',
    style: { colors: { bg: '#FFFFFF', ink: '#1A1A1A', accent: '#1F3A5F', border: '#E8E8E8' }, font: 'Source Serif / Lora 标题 + Inter 正文（双字体阅读级）' },
    bullets: [
      '配色：底 #FFFFFF / 字 #1A1A1A / 强调 #1F3A5F / 网格 #E8E8E8',
      '字体：Source Serif / Lora 标题 + Inter 正文（双字体阅读级）',
      '母版：①整句 action-title ②标题下单图证据 ③零 bullet',
      '标志：整句标题、单图证据、嵌入式标注、零 chartjunk、高数据墨水比',
      'HTML 实现：整句标题靠排版层级；图表纯 CSS/内联 SVG 画极简折线散点（去网格线去图例，标注 text 贴数据点）；零装饰',
    ],
    howto: '做「学术/工程汇报」这类 deck 时选它；先看样张再读文字。',
    sources: [{ label: 'GitHub 原图', url: 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens/ppt/15-assertion-evidence.jpg' }, { label: '风格库原文', url: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md' }],
    origin: 'referenced',
  },
  {
    id: 'ppt-16', layer: 'quiet',
    name: '16 瑞士机构极简 / Institutional Swiss Minimal',
    oneLine: '适配：投资路演、标准商业提案、问题-解法叙事、品牌去装饰提案',
    source: 'Sequoia 官方 10 页 pitch 模板、Airbnb 2009 种子轮 deck、Müller-Brockmann 网格、Massimo Vignelli',
    tags: ['安静派', '还原 96%', 'Sequoia', '路演', '网格', '极简'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ppt-styles/16-institutional-swiss.jpg',
    style: { colors: { bg: '#FFFFFF', ink: '#111111', accent: '#FF5A3C', border: '#DDDDDD' }, font: 'Inter / Helvetica Now（替代 Helvetica）' },
    bullets: [
      '配色：底 #FFFFFF / 字 #111111 / 强调 #FF5A3C / 网格 #DDDDDD',
      '字体：Inter / Helvetica Now（替代 Helvetica）',
      '母版：①居中 logo+slogan ②顶部一句话标题带+下方 3 栏对仗 ③TAM 大数字分层 ④2×2 竞品矩阵',
      '标志：顶部标题带、三栏对仗、单色强调、2×2 矩阵',
      'HTML 实现：Flexbox 三栏对仗；2×2 矩阵纯 CSS Grid+border；TAM 分层嵌套 div 或同心方块；一页一信息',
    ],
    howto: '做「投资路演」这类 deck 时选它；先看样张再读文字。',
    sources: [{ label: 'GitHub 原图', url: 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens/ppt/16-institutional-swiss.jpg' }, { label: '风格库原文', url: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md' }],
    origin: 'referenced',
  },
  {
    id: 'ppt-17', layer: 'quiet',
    name: '17 杂志编辑长文流 / Editorial Longform',
    oneLine: '适配：年度信/复盘叙事、深度思想长文、内部更新、研报型阅读物',
    source: 'Stripe Annual Letter（$1.9T）、Amazon 六页叙事备忘录、Benedict Evans『X eats the world』、Stripe Press',
    tags: ['安静派', '还原 95%', '年度信', 'Stripe', '散文', '长文'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ppt-styles/17-editorial-longform.jpg',
    style: { colors: { bg: '#FBFAF8', ink: '#1A1A1A', accent: '#635BFF', border: '#E5E1D8' }, font: 'Newsreader / Source Serif 正文 + Inter 辅助；数字 tabular' },
    bullets: [
      '配色：底 #FBFAF8 / 字 #1A1A1A / 强调 #635BFF / 网格 #E5E1D8',
      '字体：Newsreader / Source Serif 正文 + Inter 辅助；数字 tabular',
      '母版：①刊头大标题 ②多栏散文+内联指标卡 ③超大数字段落锚点',
      '标志：出版物阅读节奏、内联数据卡、克制留白、散文体而非 bullet',
      'HTML 实现：多栏 column-count 或 Grid；内联数据卡 float/inline-block 嵌入正文；衬线正文 max-width 控制行宽 65ch',
    ],
    howto: '做「年度信/复盘叙事」这类 deck 时选它；先看样张再读文字。',
    sources: [{ label: 'GitHub 原图', url: 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens/ppt/17-editorial-longform.jpg' }, { label: '风格库原文', url: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md' }],
    origin: 'referenced',
  },
  {
    id: 'ppt-18', layer: 'quiet',
    name: '18 人文圆角卡片 / Humanist Rounded Cards',
    oneLine: '适配：教育产品、亲和力课件、公益/非盈利 deck、温暖品牌提案',
    source: 'Khan Academy Wonder Blocks 设计系统、Source Serif Pro 衬线、森林绿品牌、友善人文主义',
    tags: ['安静派', '还原 80%', 'Khan', '教育', '圆角', '温暖'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ppt-styles/18-humanist-rounded-cards.jpg',
    style: { colors: { bg: '#FDFBF7', ink: '#0A5C4B', accent: '#14BF96', border: '#E3EDE9' }, font: 'Source Serif 4 标题 + Nunito Sans / Inter 正文' },
    bullets: [
      '配色：底 #FDFBF7 / 字 #0A5C4B / 强调 #14BF96 / 网格 #E3EDE9',
      '字体：Source Serif 4 标题 + Nunito Sans / Inter 正文',
      '母版：①圆角卡片组件组 ②衬线标题+亲和正文 ③真实摄影位',
      '标志：森林绿、衬线标题、大圆角卡片、人文温暖、不完美亲和质感',
      'HTML 实现：大圆角 border-radius 卡片+柔和 box-shadow；衬线标题；暖米白底。真实摄影降级绿色系几何/圆角色块，降约 18%',
    ],
    howto: '做「教育产品」这类 deck 时选它；先看样张再读文字。',
    sources: [{ label: 'GitHub 原图', url: 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens/ppt/18-humanist-rounded-cards.jpg' }, { label: '风格库原文', url: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md' }],
    origin: 'referenced',
  },
  {
    id: 'ppt-19', layer: 'quiet',
    name: '19 研报密集图表 / Dense Research Report',
    oneLine: '适配：趋势研报、行业数据复盘、密集数据汇报、市场地图',
    source: 'Mary Meeker《Internet Trends》（BOND）、CB Insights《State of AI》、McKinsey Global Institute《Year in Charts》、FT/Bloomberg 数据新闻',
    tags: ['安静派', '还原 92%', '研报', 'Meeker', '密集', '趋势'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ppt-styles/19-dense-research-report.jpg',
    style: { colors: { bg: '#FFFFFF', ink: '#111111', accent: '#0066FF', border: '#E6E6E6' }, font: 'Inter + IBM Plex Sans + 数字 tabular Geist Mono' },
    bullets: [
      '配色：底 #FFFFFF / 字 #111111 / 强调 #0066FF / 网格 #E6E6E6',
      '字体：Inter + IBM Plex Sans + 数字 tabular Geist Mono',
      '母版：①结论句标题+满页单图 ②logo 网格 market map ③大数字 KPI 卡 ④密集多图网格+脚注',
      '标志：结论句标题、零留白研报感、单色阶梯高亮、logo 市场地图、来源脚注规范',
      'HTML 实现：密集图表全用纯 CSS/内联 SVG（柱/折线/堆叠/散点）；logo market map 用 Grid+文字占位格；KPI 卡 CSS；脚注小字',
    ],
    howto: '做「趋势研报」这类 deck 时选它；先看样张再读文字。',
    sources: [{ label: 'GitHub 原图', url: 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens/ppt/19-dense-research-report.jpg' }, { label: '风格库原文', url: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md' }],
    origin: 'referenced',
  },
  {
    id: 'ppt-20', layer: 'quiet',
    name: '20 纯文字宣言备忘录 / All-Text Manifesto',
    oneLine: '适配：文化宣言、价值观宣讲、深度备忘录、反 PPT 的纯文档演示',
    source: 'Netflix Culture Deck（2009，125 页）、Amazon 六页叙事备忘录（Bezos）、Tufte 反 PowerPoint 主张、Matthew Carter 阅读级排印',
    tags: ['安静派', '还原 97%', 'Netflix', '宣言', '纯文字', '文化'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ppt-styles/20-all-text-manifesto.jpg',
    style: { colors: { bg: '#FFFFFF', ink: '#1A1A1A', accent: '#E50914', border: '#E5E5E5' }, font: 'Newsreader / Source Serif（阅读级）或 Inter（宣言式）；标题可 Archivo 超粗' },
    bullets: [
      '配色：底 #FFFFFF / 字 #1A1A1A / 强调 #E50914 / 网格 #E5E5E5',
      '字体：Newsreader / Source Serif（阅读级）或 Inter（宣言式）；标题可 Archivo 超粗',
      '母版：①满版底+金句断言 ②口语化坦诚段落 ③制度名词高亮（Keeper Test）④六页散文+附录表',
      '标志：纯文字一页一观点、零图零 bullet、单色高亮金句、口语坦诚、silent-read 文档感',
      'HTML 实现：纯排版：金句大字 clamp() 左对齐层级；散文 max-width 控制行宽；唯一强调色 span 高亮；附录极简 table',
    ],
    howto: '做「文化宣言」这类 deck 时选它；先看样张再读文字。',
    sources: [{ label: 'GitHub 原图', url: 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens/ppt/20-all-text-manifesto.jpg' }, { label: '风格库原文', url: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md' }],
    origin: 'referenced',
  },
]

export const GUIDE_ENTRIES = [
  {
    id: 'ppt-guide-choose', layer: 'guide',
    name: '怎么选：先看产出形态，再看场合',
    oneLine: '要翻页的 deck 走这里；可点击站点走设计工作台；一张以数据为主角的图走信息图',
    source: 'huashu-design · design-styles.md 的选型原则',
    tags: ['指南', '选型'], kind: 'text',
    swatch: { a: '#1C2833', b: '#2E86AB', fg: '#F4F6F6', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '判据是产出形态不是题材：可点击的站点→设计工作台；要翻页的→PPT；一张(组)以数据为主角能独立阅读的图→信息图',
      '先看样张，再读文字：每个分区有总览图，每条有单张大图；文字说它是什么，样张说做到位是什么样',
      '模型只读风格名，做出来的是它对风格的平均印象——所以必须配样张',
      '大胆派适合路演/发布/品牌（情绪冲击）；中性派适合产品/咨询/技术（专业克制）；安静派适合学术/研报/文化（阅读级）',
      '借的是版式与气质，不是内容：样张里的题材和数字都是虚构的',
    ],
    howto: '不知道选哪种风格时先读这条，再按派别翻样张。',
    sources: [{ label: 'GitHub 风格库', url: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md' }],
    origin: 'referenced',
  },
]

export const LAYERS = [
  { id: 'bold', name: '大胆派', hint: '路演 / 发布 / 品牌：大字、撞色、满版、情绪冲击', entries: BOLD_STYLES },
  { id: 'neutral', name: '中性派', hint: '产品 / 咨询 / 技术：网格、卡片、图表、克制专业', entries: NEUTRAL_STYLES },
  { id: 'quiet', name: '安静派', hint: '学术 / 研报 / 文化：阅读级排印、数据墨水比、纯文字', entries: QUIET_STYLES },
  { id: 'guide', name: '怎么选', hint: '按产出形态与场合选风格', entries: GUIDE_ENTRIES },
]

export const ALL_ENTRIES = LAYERS.flatMap((l) => l.entries)

export const TAGS = [...new Set(ALL_ENTRIES.flatMap((e) => e.tags || []))].sort()

export function findEntry(id) { return ALL_ENTRIES.find((e) => e.id === id) || null }
export function layerOf(id) { return LAYERS.find((l) => l.entries.some((e) => e.id === id)) || null }

/** 引用给 AI 的索引 */
export function refOf(entry) {
  const layer = layerOf(entry.id)
  const lines = [`用 PPT 设计工作台里的「${entry.name}」（${layer ? layer.name : ''} · ${entry.id}），按这个风格来。`]
  const src = Array.isArray(entry.sources) ? entry.sources : []
  const img = src.find((s) => typeof s.url === 'string' && /\.(jpe?g|png|webp)$/i.test(s.url))
  const doc = src.find((s) => typeof s.url === 'string' && !/\.(jpe?g|png|webp)$/i.test(s.url))
  if (img) lines.push(`风格样张：${img.url}`)
  if (doc) lines.push(`风格库原文：${doc.url}`)
  lines.push(`要看完整规格：ppt_style op=get ${entry.id}`)
  return lines.join("\n")
}

/** 完整规格 */
export function specOf(entry) {
  const layer = layerOf(entry.id)
  const lines = [
    `【PPT 风格】${entry.name}（${layer ? layer.name : ''}）`,
    `适配：${entry.oneLine.replace(/^适配：/, '')}`,
    `参考：${entry.source}`,
    '', '要点：', ...(entry.bullets || []).map((b) => `  - ${b}`),
    '', `怎么用：${entry.howto}`,
  ]
  const src = Array.isArray(entry.sources) ? entry.sources : []
  if (src.length) lines.push('', '原始材料：', ...src.map((s) => `  - ${s.label}：${s.url || s.path}`))
  return lines.join("\n")
}
