/**
 * 写作工作台 · 目录（AI base）
 *
 * 嵌套结构：顶层是「写作工作台」tab，里面按题材分标签页：
 *   小说 / 新闻 / 公众号 / 古诗 / 通用技法
 * 每种题材一个标签页，收录「别人做好的写法」（skill / 规范 / 经验）。
 *
 * 和设计/代码工作台同构——面板给人挑，writing_style 工具给 AI 读同一份。
 */
const NOVEL = [
  {
    id: 'w-novel-awesome', name: 'AI 写小说·网文 Skill 精选（244 个）',
    oneLine: '扫榜拆书/设定大纲/正文连载/长篇记忆/去 AI 味/短剧剧本/翻译出海——按创作阶段整理',
    source: 'UnderleveledBuilder/awesome-novel-skills · ★ 精选清单',
    tags: ['小说', '网文', '清单'], kind: 'text',
    bullets: [
      '收录 244 个 skill + 6 个应用，每个都经人工核对，按类型/阶段/平台整理',
      '起书三件套：oh-story-claudecode（扫榜拆文）→ webnovel-writer（长篇记忆防吃书）→ Humanizer-zh（去 AI 味）',
      '番茄短篇：fanqie-radar 选题 → fanqie-short-story 出结构 → fiction-humanizer-zh 修梗概感',
      '按平台分：起点/番茄/晋江/知乎盐言；按类型分：全流程/记忆/审稿/短剧',
    ],
    howto: '要写网文/小说、不知道从哪个 skill 起步时，先来这份清单按阶段挑。',
    sources: [{ label: 'GitHub 清单（★ 118）', url: 'https://github.com/UnderleveledBuilder/awesome-novel-skills' }],
    origin: 'referenced',
  },
  {
    id: 'w-novel-structure', name: 'Novel Writer 三幕结构法',
    oneLine: '三幕结构（25% setup / 50% challenges / 25% climax）+ 角色卡 + 世界观 + 章节 POV',
    source: 'YangsonHung/awesome-agent-skills · novel-writer',
    tags: ['小说', '结构', '三幕'], kind: 'text',
    bullets: [
      '三幕：Act1 铺垫→激励事件→跨越门槛；Act2 挑战→中点→危机→准备；Act3 高潮→结局→新常态',
      '角色卡：主角核心欲望/核心恐惧/成长弧，反派动机与冲突，配角功能角色',
      '每章先定 POV（视角）、场景地点、情节点、与整体的连接',
      '识别请求类型（新书/续写/角色/世界观/修订）再走对应流程，别一上来就写',
    ],
    howto: '要搭小说骨架、设计人物弧、规划章节 POV 时用。',
    sources: [{ label: 'novel-writer SKILL.md（★ 18）', url: 'https://github.com/YangsonHung/awesome-agent-skills/tree/main/skills/en/novel-writer' }],
    origin: 'referenced',
  },
  {
    id: 'w-novel-long', name: '百万字长篇防漂移工作法',
    oneLine: '六层摘要冻结 + 实体档案 + 正典账本 + POV 知识边界，写后双 agent 校验',
    source: 'long-novel-writer（96 stars）/ chinese-longnovel-skill（75 stars）',
    tags: ['小说', '长篇', '记忆'], kind: 'text',
    bullets: [
      '六层摘要冻结：把已写内容分层固化，后续续写不回改',
      '实体档案 + 正典账本：人物/设定/事实写成唯一真相源，防前后矛盾',
      'POV 知识边界：每个视角角色只能知道他该知道的，防串信息',
      '每 50 章分阶段细纲，伏笔追踪，双审查自动修复',
    ],
    howto: '写长篇连载、怕"吃书"/OOC/设定漂移时用。',
    sources: [{ label: 'long-novel-writer', url: 'https://github.com/search?q=long-novel-writer&type=repositories' }],
    origin: 'referenced',
  },
  {
    id: 'w-novel-deai', name: '小说去 AI 味（Humanizer-zh）',
    oneLine: '专修小说的梗概感与汇报腔，让正文像人写的',
    source: 'Humanizer-zh / fiction-humanizer-zh（awesome-novel-skills 收录）',
    tags: ['小说', '去AI味', '修订'], kind: 'text',
    bullets: [
      '识别并消除"梗概感"：把概述改成具体场景与动作',
      '去掉"汇报腔"：别用总结性语言替读者下结论',
      '中文网文专用，比通用 humanizer 更贴平台语感',
    ],
    howto: '正文写完后过一遍，把 AI 味重的地方改成人味。',
    sources: [{ label: ' awesome-novel-skills（★ 118）', url: 'https://github.com/UnderleveledBuilder/awesome-novel-skills' }],
    origin: 'referenced',
  },
]

const NEWS = [
  {
    id: 'w-news-inverted', name: '倒金字塔 + AP 新闻写法',
    oneLine: '新闻敏感度→5W1H≤35词导语→nut graf→倒金字塔排序→标题最后写',
    source: 'jeffreytse/grimoire-core · write-news-article（据 AP Stylebook / SPJ 伦理）',
    tags: ['新闻', '倒金字塔', 'AP'], kind: 'text',
    bullets: [
      '先定 news peg（时效/接近/重要/冲突/人情/显著），没有就别硬写',
      '导语一句话≤35词抓最重要事实，避免埋没式/提问式/引语式导语',
      'nut graf（2-3 段）告诉读者这事为什么重要、需要知道什么',
      '倒金字塔：关键事实→支撑背景→细节；标题最后写，主动语态 5-8 词',
      '每个事实声明都要归属到具名来源或数据集；引语用 said，不改一字',
    ],
    howto: '写新闻稿、突发报道、结构化新闻故事时用。',
    sources: [{ label: 'write-news-article（★ 8）', url: 'https://github.com/jeffreytse/grimoire-core' }],
    origin: 'referenced',
  },
  {
    id: 'w-news-tech', name: '科技新闻聚合写法（article-tech-write）',
    oneLine: '多条新闻→提炼主题线索→各条 5W1H 独立成段→客观冷静→一句话互动',
    source: 'hocgin/agent-skills · article-tech-write',
    tags: ['新闻', '科技', '聚合'], kind: 'text',
    bullets: [
      '每条新闻独立单元：H3 标题（20-50字陈述句）+ 1-3 段（各 50-200 字）',
      '第1步素材收集→第2步提炼贯穿全文的主题线索→第3步标题导语→第4步逐条扩写→第5步审校',
      '报道体客观冷静，信息密度高，术语自然融入不做过多解释',
      '禁止："据悉/据了解"模糊来源、感叹号（结尾除外）、emoji、主观评价',
    ],
    howto: '把多条科技新闻写成一篇聚合文章时用。',
    sources: [{ label: 'article-tech-write（★ 0）', url: 'https://github.com/hocgin/agent-skills' }],
    origin: 'referenced',
  },
  {
    id: 'w-news-investigative', name: '深度调查报道蓝图',
    oneLine: '选题角度→3 个标题变体→倒金字塔提纲→专家引语占位→多媒体→SEO',
    source: '99xprompts · Investigative News Article Architect',
    tags: ['新闻', '调查', '深度'], kind: 'text',
    bullets: [
      '先找"未被讲出的故事"与必须回应的反方论点，避免泛泛报道',
      '标题给 3 版（SEO/钩子/分析）+ deck 副题；提纲用现代倒金字塔 Lede/Nut/Graf/Tail',
      '引语用 [PLACEHOLDER QUOTE] 标注占位，绝不编造事实或引语',
      '段落短（1-3 句）便于数字阅读；事实与观点严格分开',
    ],
    howto: '做深度/调查报道、要 publication-ready 蓝图时用。',
    sources: [{ label: '提示词原文', url: 'https://www.99xprompts.com/prompt/0bg2Igs7HRHlFkZViNb3' }],
    origin: 'referenced',
  },
]

const WECHAT = [
  {
    id: 'w-wx-jdy', name: '从日志到公众号+X 双语（jdy-writer）',
    oneLine: '风格档案驱动、像人写不像 AI、一轮对齐快速出稿、作者有最终决定权',
    source: 'ken-zy/jdy_writer · jdy-writer',
    tags: ['公众号', '自媒体', '风格'], kind: 'text',
    bullets: [
      '核心：像人写的，不像 AI 写的——参照作者真实风格，不是"优质文章模板"',
      '风格档案驱动：每次写作前校准风格，持续吸收新文章',
      '一轮对齐快速出稿：不反复确认、不生成设计文档、不做任务追踪',
      '英文单词/人名/产品名不可断行；AI 出初稿，作者改方向',
    ],
    howto: '要从日常素材写公众号文章、且要有本人风格时用。',
    sources: [{ label: 'jdy_writer（★ 0）', url: 'https://github.com/ken-zy/jdy_writer' }],
    origin: 'referenced',
  },
  {
    id: 'w-wx-kazik', name: '公众号长文写作（数字生命卡兹克风格）',
    oneLine: '本机 skill：卡兹克风格公众号长文——写稿/续写/扩写/按素材产出长文',
    source: '本机 skill · 数字生命卡兹克风格（论文工作台写作区同款）',
    tags: ['公众号', '长文', '本机'], kind: 'text',
    bullets: [
      '本机已装，直接可用；风格取自真实创作者而非泛化模板',
      '适合长文：先定叙事骨架，再按素材扩写',
      '和去 AI 味 skill 搭配：先写后改',
    ],
    howto: '要写有个人风格的公众号长文时用本机这个 skill。',
    sources: [{ label: '本机 skill', path: 'D:/github_project/ZhaoWen_GitHub维护/dsh/home/skills' }],
    origin: 'mine',
  },
  {
    id: 'w-wx-business', name: '微信商业/技术文章写法',
    oneLine: '专业又平易近人，基于个人观察与经验，避企业黑话与 AI 腔',
    source: 'openlark/skills · wechat-business-article-writer',
    tags: ['公众号', '商业', '技术'], kind: 'text',
    bullets: [
      '语气专业又平易近人；写基于个人观察与经验的东西',
      '避免企业黑话（corporate jargon）和 AI 生成的机械腔',
      '配 WRITINGGUIDELINES.md 详细写作原则与范例',
    ],
    howto: '写微信公众号的商业或技术文章时用。',
    sources: [{ label: 'wechat-business-article-writer（★ 5）', url: 'https://github.com/openlark/skills' }],
    origin: 'referenced',
  },
]

const POETRY = [
  {
    id: 'w-poem-classic', name: '中华古典诗词 Skill（生成+查询）',
    oneLine: '格律规范的诗词生成 + 全唐诗/宋词/诗经/楚辞/元曲检索，291MB 本地数据集',
    source: 'Wscats/poetry-skills（MIT）',
    tags: ['古诗', '格律', '检索'], kind: 'text',
    bullets: [
      '生成：指定主题/风格/体裁，写五绝/七律/填词，遵守平仄格律',
      '查询：按作者/标题/关键词/朝代检索（李白静夜思、苏轼词、含"明月"唐诗…）',
      '数据集：唐诗 57607 + 宋诗 254248 + 宋词 21053 + 诗经305 + 楚辞65 + 元曲11057',
      '进阶：对比李白杜甫"月"意象、分析离骚修辞、找纳兰性德思念句',
    ],
    howto: '写古典诗词、查诗词出处、做意象对比时用。',
    sources: [{ label: 'poetry-skills（★ 14）', url: 'https://github.com/Wscats/poetry-skills' }],
    origin: 'referenced',
  },
  {
    id: 'w-poem-data', name: 'chinese-poetry 数据结构',
    oneLine: '诗词结构化格式：author/paragraphs/title/rhythmic/chapter/section——可自建检索',
    source: 'Wscats/poetry-skills · 数据格式说明',
    tags: ['古诗', '数据', '结构'], kind: 'text',
    bullets: [
      '唐诗/宋诗：{author, paragraphs[], title, id}',
      '宋词：{author, paragraphs[], rhythmic（词牌）}',
      '诗经：{title, chapter, section, content[]}；楚辞：{title, section, author, content[]}',
      '元曲带 dynasty，emon 曲牌名；平仄格律数据单独放 strains/',
    ],
    howto: '要做自己的诗词检索/生成系统时参考数据结构。',
    sources: [{ label: 'poetry-skills README（★ 14）', url: 'https://github.com/Wscats/poetry-skills' }],
    origin: 'referenced',
  },
]


/** 技术博客专项条目。 */
const TECHBLOG = [
  // ── 技术博客专项 ──
  {
    id: 'w-blog-fiscalmindset', page: 'techblog',
    name: 'FiscalMindset/article（仓库→可发表技术文，13 步）',
    oneLine: '把任意仓库变成有证据的技术文章：研究→理解→写作→验证 4 阶段 13 步，6 种文章模板',
    source: 'FiscalMindset/article · production-grade skill',
    tags: ['技术博客', '13步', '证据驱动', '模板'], kind: 'text',
    swatch: { a: '#0b1220', b: '#172554', fg: '#dbeafe', accent: '#fbbf24', pattern: 'grid' },
    bullets: [
      '13 步工作流：①检查仓库 ②读README/文档 ③分析源码 ④看示例与测试 → ⑤框定问题 ⑥核对声明vs实现 ⑦定受众 ⑧选模板 → ⑨起草 ⑩自审 → ⑪事实核查 ⑫可读性 ⑬终检交付',
      '6 种模板：Medium文章(800-2500词) / dev.to(600-1500) / 架构深挖(1500-3000) / 研究总结(1200-2500) / 发布公告(600-1200) / 版本说明(400-800)',
      '按受众调整：新手定义术语先讲为什么；工程师先讲取舍show内部机制；安全研究者显式威胁模型；创始人先讲问题与利害关系',
      '核心：grounded in evidence, not hype——所有技术声明必须对照实现核验',
      '8 个可复用 Agent Prompt 模板 + STYLE_GUIDE + FACT_CHECKING 独立文件',
    ],
    howto: '要把一个 GitHub 仓库写成发表级技术文章、且要证据扎实时用。',
    sources: [{ label: 'GitHub 原文', url: 'https://github.com/FiscalMindset/article' }],
    origin: 'referenced',
  },
  {
    id: 'w-blog-ferroxlabs', page: 'techblog',
    name: 'FerroxLabs technical-blog-writer（工程博客全流程）',
    oneLine: '从选题→结构→写代码例→配图→SEO→编辑→发布→度量，含审稿清单和写作清单',
    source: 'ferroxlabs/technical-blog-writer',
    tags: ['技术博客', '全流程', '审稿清单', 'SEO'], kind: 'text',
    swatch: { a: '#0b1220', b: '#172554', fg: '#dbeafe', accent: '#fbbf24', pattern: 'grid' },
    bullets: [
      '文章原型：How-We-Built-It / Deep Dive / Comparison / Postmortem / Tutorial / Opinion / Announcement，各有对应结构',
      '模板：标题(具体、利益导向、<70字符) → 引言(钩子/背景/预告/范围) → 背景问题 → 方案(每节解释what+why、含代码或图、可独立阅读) → 结果数据 → 3-5条教训',
      '审稿清单：代码能编译运行、技术声明有证据、无安全反模式、版本API是最新的、每节推进叙事、可扫读',
      '度量：page views / time on page(目标>4分钟) / 社交分享 / 外链 / 常青流量(6个月后还有人看)',
      '发布节奏：选最佳时间、分享到HN/Reddit/dev.to、监控评论',
    ],
    howto: '要从零到发布一篇工程博客、还要审稿和度量效果时用。',
    sources: [{ label: 'GitHub 原文', url: 'https://skillmd.com/skills/ferroxlabs/technical-blog-writer' }],
    origin: 'referenced',
  },
  {
    id: 'w-blog-101skills', page: 'techblog',
    name: 'technical-blog-writing（5 种文章类型）',
    oneLine: 'Tutorial/Deep Dive/Postmortem/Benchmark/Architecture 五种结构 + 开发者语言规则',
    source: '101-skills/skills · technical-blog-writing',
    tags: ['技术博客', '5种结构', '开发者向', '代码'], kind: 'text',
    swatch: { a: '#0b1220', b: '#172554', fg: '#dbeafe', accent: '#fbbf24', pattern: 'grid' },
    bullets: [
      'Tutorial：先展示成果→前置条件→分步(每块代码可复制运行)→完整代码GitHub链接→解释why不只是how',
      'Deep Dive：概念是什么为何关心→简化心智模型→详细机制→真实案例→取舍与何时不用→延伸阅读',
      'Postmortem：摘要(影响/时长)→事件时间线→根因→修复→防复发→教训',
      'Benchmark：比了什么和为何→方法(可复现)→结果图表→数字解读→建议(带caveats)→原始数据',
      '架构：要解决的问题→约束→考虑过的选项→选定架构(带图)→接受的取舍→结果教训',
      '开发者讨厌的开头："In today\'s fast-paced world..."、"As we all know..."——直接删',
    ],
    howto: '写开发者向博客、按文章类型选结构时用。',
    sources: [{ label: 'GitHub 原文', url: 'https://github.com/101-skills/skills/tree/main/skills/technical-blog-writing' }],
    origin: 'referenced',
  },
  {
    id: 'w-blog-hyperf', page: 'techblog',
    name: 'hyperf/skills 技术写作规范（DO/DON\'T）',
    oneLine: 'Skill 式技术文档规范：核心概念/安装配置/快速开始/最佳实践(DO✓ DON\'T✗)/常见问题/完整示例',
    source: 'hyperf/skills',
    tags: ['技术博客', '规范', 'DO-DONT', '中文'], kind: 'text',
    swatch: { a: '#0b1220', b: '#172554', fg: '#dbeafe', accent: '#fbbf24', pattern: 'grid' },
    bullets: [
      '标准结构：核心概念(技术简介/平台功能/版本注意) → 安装配置(命令/必需组件/配置示例) → 快速开始(推荐模式/单例/Controller示例)',
      '最佳实践分 DO ✓ 和 DON\'T ✗ 两栏，把该做和不该做并列',
      'reference.md 放详细参考：重要提示/分类示例/API调用规范/对比表格/版本差异/废弃警告/迁移指南',
      'AI 读取顺序：先看 description 确认匹配 → 核心概念 → 安装配置 → 最佳实践 DO/DON\'T → 常见问题 → 按需读 reference',
    ],
    howto: '写中文技术文档/博客、要有清晰 DO-DON\'T 规范时用。',
    sources: [{ label: 'GitHub 原文', url: 'https://github.com/hyperf/skills' }],
    origin: 'referenced',
  },

  {
    id: 'w-tech-technical-writer', page: 'techblog',
    name: 'technical-writer（问题优先的技术写作）',
    oneLine: '给写代码的人看：问题先行、故事线+可扫读、精确简短、诚实说边界——API文档/教程/复盘/代码评审都适用',
    source: 'widnyana/eyay-toolkits · plugins/prose-engineers/skills/technical-writer',
    tags: ['技术写作', '问题优先', '博客'], kind: 'text',
    swatch: { a: '#0b1220', b: '#172554', fg: '#dbeafe', accent: '#fbbf24', pattern: 'grid' },
    bullets: [
      '核心哲学：写给"会交付东西的人"——不要理论和营销腔，要"什么重要、为什么坏、怎么修"',
      '问题先行：不是"这里是怎么配置X"，而是"X配错导致我们6小时停机，这是教训"',
      '叙事+结构兼得：用故事引导，同时用清晰段落和表格让人能扫读',
      '具体压倒抽象：真实数字（$0.02/请求，不是"便宜"）、真实代码、真实取舍（快40%但3倍内存）',
      '结构模板：问题/发现 → 背景 → 拆解(如何工作/如何坏) → 推理(为什么) → 实践 → 坑与教训',
      '适度幽默 + 共情：承认"这块确实烦"，不说教、不让读者觉得自己蠢',
    ],
    howto: '写技术博客、产品说明、事故复盘、代码评审、API 文档时用。',
    sources: [{ label: 'GitHub/Skill 原文(★ 9）', url: 'https://github.com/widnyana/eyay-toolkits/blob/main/plugins/prose-engineers/skills/technical-writer/SKILL.md' }],
    origin: 'referenced',
  },
  {
    id: 'w-tech-richtabor', page: 'techblog',
    name: 'technical-writing（先分析代码库再写）',
    oneLine: '先加载反 AI 腔规则 + 写作风格指南，再分析代码库实现方式，平衡技术细节与可读性',
    source: 'richtabor/agent-skills · technical-writing',
    tags: ['技术写作', '反AI腔', '代码库'], kind: 'text',
    swatch: { a: '#0b1220', b: '#172554', fg: '#dbeafe', accent: '#fbbf24', pattern: 'grid' },
    bullets: [
      '阶段1必须：先加载 WRITING_ANTI_PATTERNS（要避免的AI词/短语/模式）+ 写作风格指南（个人声音/语气/结构）',
      '冲突时以反模式指南优先——避免 AI 腔高于任何风格选择',
      '分析代码库了解实现方式后再组织内容，不是凭空写',
      '若配置了 WordPress 环境变量先取现有分类/标签供 frontmatter 用',
      '触发：用户要求写开发进度、实现细节、项目更新',
    ],
    howto: '要给正在做的功能写技术博客、且要有自己声音不像 AI 时用。',
    sources: [{ label: 'GitHub/Skill 原文(★ 74）', url: 'https://github.com/richtabor/agent-skills/tree/main/skills/technical-writing' }],
    origin: 'referenced',
  },
  {
    id: 'w-tech-blog-writer', page: 'techblog',
    name: 'blog-writer（ Tutorial/观点/分析三种骨架）',
    oneLine: '写人能读完的长文：先定角度、检索证据、列骨架，再写3句钩子和小标题',
    source: 'navinspire-ia/navin · skills/blog-writer',
    tags: ['技术写作', '长文', '结构'], kind: 'text',
    swatch: { a: '#0b1220', b: '#172554', fg: '#dbeafe', accent: '#fbbf24', pattern: 'grid' },
    bullets: [
      '文章类型骨架：教程=问题→前置→编号步骤→坑→结果；观点=主张→最强反论→证据→影响；分析=问题→数据→发现→So-what',
      '角度先行：这篇文章相对现有10篇能说出什么新东西？',
      '用 web_search/web_fetch 收集引语、数字、来源 URL；长文先和用户确认骨架',
      '3句钩子开篇；小标题单独看就能讲清故事；每节都有具体例子或数字',
      '编辑：删掉开篇清嗓子、逐条Fact-check、段落≤4行、每~300词一个视觉停顿',
      '来源内联链接；结论说下一步做什么，绝不"综上所述我们看到"',
    ],
    howto: '写技术长文、教程、行业分析时用。',
    sources: [{ label: 'GitHub/Skill 原文(★ 37）', url: 'https://github.com/navinspire-ia/navin/blob/main/navin/skills/blog-writer/SKILL.md' }],
    origin: 'referenced',
  },
  {
    id: 'w-tech-qe-writing', page: 'techblog',
    name: 'technical-writing（领导价值+展示而非告诉）',
    oneLine: '写给开发者的技术内容：lead with value、show don\'t tell、为扫读而结构、 ruthless 删减',
    source: 'proffesor-for-testing/agentic-qe · technical-writing（407 stars）',
    tags: ['技术写作', 'show-dont-tell', '开发者'], kind: 'text',
    swatch: { a: '#0b1220', b: '#172554', fg: '#dbeafe', accent: '#fbbf24', pattern: 'grid' },
    bullets: [
      '核心：LEAD with value（读者能学到什么）→ SHOW don\'t tell（具体例子/代码/数字）→ 为扫读结构化 →  ruthless 删减 → 诚实说取舍',
      'Before/After 对照：❌"我们实施了全面的测试策略" ✅"我们把探索性测试挪进sprint计划，QE在需求细化时结对"',
      '要删的词：basically/actually/probably、leverage/synergy/paradigm、very/really/quite、"it should be noted that"',
      '发布前清单：标题承诺具体、30秒钩住、主张有例子支撑、代码示例跑过、结论清晰',
      '按读者分层：开发者先给代码、QA先给测试挑战、管理层先给业务影响',
    ],
    howto: '写工程博客/开发者文档、要把"我们做了什么"改成具体收益时用。',
    sources: [{ label: 'GitHub/Skill 原文(★ 537）', url: 'https://github.com/proffesor-for-testing/agentic-qe/blob/main/.claude/skills/technical-writing/SKILL.md' }],
    origin: 'referenced',
  },
  {
    id: 'w-tech-github-article', page: 'techblog',
    name: 'github-article-writer（GitHub 仓库中文技术文）',
    oneLine: '输入任意 GitHub 仓库链接/owner-repo，产出架构分析、benchmark 解读的中文技术文章',
    source: 'A1pha3/text-matrix · skills/github-article-writer',
    tags: ['技术写作', 'GitHub', '中文', '架构分析'], kind: 'text',
    swatch: { a: '#0b1220', b: '#172554', fg: '#dbeafe', accent: '#fbbf24', pattern: 'grid' },
    bullets: [
      '触发即激活：用户输入任意 GitHub 仓库链接、仓库内页面链接、github.com URL 或 owner/repo',
      '面向 GitHub 开源仓库的中文技术文章工作流',
      '覆盖架构分析、benchmark 解读等文章类型',
      'SKILL.md 18KB，带 references/（CHANGELOG/README/skill.json）',
      '适合"把这个仓库讲清楚"类文章',
    ],
    howto: '要写某个 GitHub 项目的中文深度解析文章时用。',
    sources: [{ label: 'GitHub/Skill 原文(★ 2）', url: 'https://github.com/A1pha3/text-matrix/tree/main/skills/github-article-writer' }],
    origin: 'referenced',
  },
  {
    id: 'w-tech-majestic', page: 'techblog',
    name: 'technical-writer（教学型技术教程）',
    oneLine: '有教学目标/前置条件/渐进课时/代码示例/常见坑/练习自测——面向初学者到专家',
    source: 'majesticlabs-dev/majestic-marketplace · technical-writer',
    tags: ['技术写作', '教程', '教学'], kind: 'text',
    swatch: { a: '#0b1220', b: '#172554', fg: '#dbeafe', accent: '#fbbf24', pattern: 'grid' },
    bullets: [
      '内容类型：概念解释(它解决什么问题→核心想法→如何工作→实践→常见误解→何时不用)',
      'How-To：时间/难度/要构建什么/前置条件/每步都有预期结果/验证/故障排除',
      'Tutorial：通过构建真实项目教概念，每节一个概念、展示错误与修正、有检查点',
      'Deep Dive：面向中高级读者，TL;DR + 阅读时间 + 受众标注',
      '语气："这之所以有效是因为…"而非"如你所见"；绝不用 simply/just 这种轻视难度的词',
      '开篇对照：❌"依赖注入是一种设计模式…" ✅"你的类需要数据库连接，是在类内创建还是从外面传进来？"',
    ],
    howto: '写教学型教程、开发者指南、概念解释时用。',
    sources: [{ label: 'GitHub/Skill 原文', url: 'https://lobehub.com/skills/majesticlabs-dev-majestic-marketplace-technical-writer' }],
    origin: 'referenced',
  },
]

const CRAFT = [
  {
    id: 'w-craft-deai', name: 'Skill Deslop 去 AI 味',
    oneLine: '去除学术/通用写作里的常见 AI 腔调',
    source: '论文工作台写作区收录（ext-skill-deslop）',
    tags: ['通用', '去AI味', '修订'], kind: 'text',
    bullets: [
      '识别并去除模板化的 AI 表达',
      '和具体题材的 humanizer 搭配用：先写题材专用，再通用去味',
    ],
    howto: '任何题材写完后觉得"一股 AI 味"就过一遍。',
    sources: [{ label: ' 论文工作台写作区', path: 'design_style op=layer id=write（论文工作台）' }],
    origin: 'referenced',
  },
  {
    id: 'w-craft-standford', name: '斯坦福科学写作法',
    oneLine: '基于 Stanford Writing in the Sciences 的写作流程',
    source: '论文工作台写作区收录（ext-writing-sciences）',
    tags: ['通用', '科学写作', '流程'], kind: 'text',
    bullets: [
      '科学写作的通用流程：从观点到论证的组织方式',
      '适合非虚构、说明文、技术文档的底层结构训练',
    ],
    howto: '写非虚构/说明/技术内容时参考其论证组织。',
    sources: [{ label: '论文工作台写作区', path: 'paper_style op=get ext-writing-sciences' }],
    origin: 'referenced',
  },
  {
    id: 'w-craft-narrative', name: 'ABT 科学叙事框架',
    oneLine: 'And-But-Therefore：诊断并修复叙事结构',
    source: '论文工作台评审区收录（ext-abt-narrative）',
    tags: ['通用', '叙事', '框架'], kind: 'text',
    bullets: [
      'And（铺垫）→ But（转折/冲突）→ Therefore（结论/行动）',
      '可诊断任何叙事是否缺转折或结论，不局限于论文',
    ],
    howto: '检查一段叙事是否有张力、是否缺转折时用。',
    sources: [{ label: '论文工作台评审区', path: 'paper_style op=get ext-abt-narrative' }],
    origin: 'referenced',
  },
  // ── 写代码技术文的写作 skill ──







]

// 随笔 vs 散文：同一大类（广义散文），路数相反——散文借景抒情（虚写），随笔叙事言理（实写）
const ESSAY_PROSE = [
  {
    id: 'w-ep-diff', name: '随笔 ≠ 散文：一句话分清（附判别表）',
    source: '美国中文作家协会散文论坛 + 中国作家网《关于散文和随笔及杂文》',
    oneLine: '散文借景抒情、虚写、重情；随笔叙事言理、实写、重理趣——同属广义散文，路子相反',
    tags: ['随笔', '散文', '区别', '选型'], kind: 'text',
    bullets: [
      '一句话：散文是「借景抒情/托物言志」（虚写），随笔是「叙述事件以言理」（实写）——前者为情造境，后者因事说理',
      '写什么：散文写「我看到/感受到的世界」，随笔写「我想到的一件事和一个观点」',
      '怎么推进：散文靠情感递进（铺垫→发展→深化→升华），随笔靠话题游走（旁征博引，说完就停）',
      '密度：散文句子要「熬」，一段一个画面一种情绪；随笔句子要「快」，一段一个判断一个例子',
      '结尾：散文留在余味（不总结、不升华到口号），随笔落在观点（把话说明白）',
      '长度：散文常千字以上成篇；随笔几十字到千余字皆可，随内容而定',
      '判别口诀：念一遍——能被朗读得像「抒情朗诵」的是散文；像「和人聊天讲道理」的是随笔',
      '共同点：都必须是「真」——狭义散文与小说的分界就在真；随笔的理也得出自亲历或亲读，不能攒',
      '别混的地方：散文里议论太多会变随笔；随笔里煽情太多会变散文，两边都不讨好',
    ],
    howto: '不确定自己该写哪种、或写完觉得「四不像」时，先看这条对号。',
    sources: [
      { label: '美国中文作家协会·狭义散文与随笔的区别', url: 'https://www.chinesewritersusa.org/jishihuati-blog/2021/4/4/2021' },
      { label: '中国作家网·关于散文和随笔及杂文', url: 'https://vip.chinawriter.com.cn/member/shangfeng/viewarchives_706026.html' },
    ],
    origin: 'referenced',
  },
  {
    id: 'w-essay-method', name: '随笔写法：随手笔录，但言之成理',
    source: '蒙田 essay 源流（社科院外文所）+ 洪迈《容斋随笔》序 + 搜狗百科',
    oneLine: '蒙田一脉：兴之所至、旁征博引、结构松散，靠「理趣」立住',
    tags: ['随笔', '写法', '蒙田'], kind: 'text',
    bullets: [
      '源头：蒙田创 essay（随笔/试笔），洪迈《容斋随笔》序「意之所至，随即记录，因其后先，无复诠次」——想到就写，不排次序',
      '三要素（蒙田自述）：写自己感到的自我 / 写体会到的世人的生活与思想 / 写理解到的现实世界',
      '结构：不追求平衡，允许枝蔓、重复、突然收尾；靠「并置」而非「递进」——把 A 和 B 并排放，让读者自己看出关系',
      '引用：可以大量引（蒙田常引且有时曲解原意），但要为自己的论点服务，不是掉书袋',
      '语气：像和邻家谈心——轻松、平易、不端架子；可以自嘲、可以绕弯，但别油滑',
      '必须言之成理：随笔不是「随便写」，是「随手写 + 有判断」。通篇读完，读者要能带走一句明确的话',
      '一事一物一观点：从一花一草到世界宇宙都能写，但一篇只钉住一个点',
      '收尾：不用力升华，把观点说完就停（戛然而止本身就是随笔的美德）',
    ],
    howto: '写生活随笔、读书随笔、专栏观察、日常感悟时用。',
    sources: [
      { label: '搜狗百科·随笔（essay）', url: 'https://baike.sogou.com/v57280205.htm' },
      { label: '社科院外文所·蒙田：随笔的起源与「怪诞的边饰」', url: 'http://foreignliterature.cass.cn/wxgh/wxgh_7/201704/t20170420_5793435.html' },
    ],
    origin: 'referenced',
  },
  {
    id: 'w-essay-liqu', name: '随笔的「理趣」从哪来',
    source: '随笔「理趣」通说（搜狗百科 / 中国作家网）',
    oneLine: '不是讲大道理，是让一个具体小事忽然有了普遍性——这就是理趣',
    tags: ['随笔', '理趣', '表达'], kind: 'text',
    bullets: [
      '理趣 ≠ 说教：它是「具体的经验 + 一个转弯」，读者自己转过来才算数',
      '三种常见生成法：① 小事 + 大背景（一件家事放在二十年里看）② 常识 + 反例（都说 A，可我见过 B）③ 两个不相干的事物并置（茶垢和旧关系）',
      '语言要「婉而多讽」：话不说满，留一句让读者自己接；讽刺要有分寸，别变骂人',
      '旁征博引的规矩：引一句能顶一段，引多了就成了资料汇编',
      '落点要小：宁可写透「一次买菜的犹豫」，也不要空写「当代人的困境」',
      '测理趣的方法：把最后一句抽掉，读者还能不能自己想到？能，就是理趣；不能，就是你在硬灌',
    ],
    howto: '随笔写到一半觉得「都是废话」时，用这条找回骨架。',
    sources: [
      { label: '搜狗百科·随笔（文体形式）', url: 'https://baike.sogou.com/v65032766.htm' },
    ],
    origin: 'referenced',
  },
  {
    id: 'w-prose-method', name: '散文写法：形散神不散，大实小虚',
    source: '作家网《论散文的核心情感脉络与写作技法》+ 中国作家网《我对散文写作的几点体会》',
    oneLine: '取材随便、手法随便，但必须有一条唯一的情感主线把所有材料串住',
    tags: ['散文', '写法', '形散神聚'], kind: 'text',
    bullets: [
      '形散：取材不限时空（可远涉古代、可跨未来）、事件可多、表达方式可混（记叙/描写/抒情/议论并用）',
      '神不散：全文只能有一个核心情思（唯一主线），所有段落都扣它——这是「红线串珠」',
      '大实小虚：整体架构必须真（真人真事真感受），细节可适度虚构/想象/夸张，但绝不虚构情节——这是散文与小说的分界',
      '抒情要含蓄克制：藏情于景、藏情于事、藏情于细节；绝不写「我很感动、我很怀念」',
      '四种抒情路径：托物抒情 / 因事（人）抒情 / 借景抒情 / 情景交融直抒胸臆',
      '语言：准确、简练、形象、生动、有音律——好散文常是可以朗读的',
      '结构：允许跳跃，但每次跳跃都要有「联想桥」（由此及彼、由浅入深、由实而虚）',
      '写前先定脉：写不出往往不是没素材，是没定下「这篇只讲哪一种情绪」',
    ],
    howto: '写叙事散文、抒情散文、回忆性长文时用。',
    sources: [
      { label: '作家网·论散文的核心情感脉络与写作技法', url: 'http://www.zuojiawang.com/pinglun/75569.html' },
      { label: '中国作家网·我对散文写作的几点体会', url: 'https://vip.chinawriter.com.cn/member/dongchongxiacao/viewarchives_723848.html' },
    ],
    origin: 'referenced',
  },
  {
    id: 'w-prose-flow', name: '散文六步成篇：定脉 → 选材 → 构架 → 铺文 → 抒情 → 打磨',
    source: '作家网·散文创作六步闭环逻辑',
    oneLine: '从「定下唯一情绪」到「通读校准」，把抽象情思落成具象文字',
    tags: ['散文', '流程', '结构'], kind: 'text',
    bullets: [
      '① 定脉：确立全文核心情感脉络与基调，钉住精神内核（这一步没做完不要动笔）',
      '② 选材：按主线筛景物/人事/生活片段，剔除所有与主线无关的素材',
      '③ 构架：搭开篇—中段—结尾，规划情感递进层次（铺垫→发展→深化→升华）',
      '④ 铺文：语言打磨 + 修辞 + 细节刻画 + 意境营造，让素材变具象',
      '⑤ 抒情：借景/借事/情理交融，层层深化，逐段加压而不是一次到顶',
      '⑥ 打磨：通读校准语言节奏、补逻辑漏洞、统一文风，确保首尾呼应、形神合一',
      '自查：六步里哪一步跳过，成品就会露馅（最常见是跳过 ① 和 ⑥）',
    ],
    howto: '写长散文/投稿文时按这个顺序推进，别边写边改。',
    sources: [
      { label: '作家网·散文创作全流程闭环逻辑', url: 'http://www.zuojiawang.com/pinglun/75569.html' },
    ],
    origin: 'referenced',
  },
  {
    id: 'w-prose-pitfalls', name: '散文八大误区与规避',
    source: '作家网·散文创作八大误区与规避方案',
    oneLine: '辞藻空洞、脉络混乱、刻意煽情、素材堆砌、语言浮夸、平铺直叙、景情割裂、结尾仓促',
    tags: ['散文', '避坑', '自检'], kind: 'text',
    bullets: [
      '重技轻情、辞藻空洞 → 先立情后行文，所有修辞服务于核心情思',
      '脉络混乱、主旨分散（一会写景一会说理）→ 前期定唯一主线，不随意跳',
      '直白抒情、刻意煽情（「我很感动」）→ 藏情于景/事/细节，含蓄自然流露',
      '素材杂乱、主次不分 → 核心素材细化刻画，辅助素材精简点缀',
      '语言浮夸、失去本真（滥用生僻字华丽句）→ 回归质朴，删浮华修饰',
      '平铺直叙、毫无层次 → 搭「铺垫—发展—深化—升华」的情感起伏',
      '景情割裂、意境单薄（写景归写景）→ 一切景语皆情语，景物必须暗藏心境',
      '结尾仓促、没有余味（重复前文或强行拔高）→ 呼应开篇、回扣主线、留白',
      '用法：初稿写完逐条对照，命中哪条就改哪条，别一次全改',
    ],
    howto: '散文初稿的自检清单；也用来判断别人的稿子哪里虚。',
    sources: [
      { label: '作家网·散文创作常见误区与规避方案', url: 'http://www.zuojiawang.com/pinglun/75569.html' },
    ],
    origin: 'referenced',
  },
  {
    id: 'w-prose-vs-essay-rewrite', name: '同一素材两种写法：一段改写对照',
    source: '按「散文借景抒情 / 随笔叙事言理」做的同素材改写示范',
    oneLine: '拿同一件小事，分别写成散文段和随笔段——差别立刻看得出来',
    tags: ['随笔', '散文', '练习', '对照'], kind: 'text',
    bullets: [
      '素材：下班路过菜市场，看见摊主把最后一把青菜塞给一个没带钱的老太太',
      '散文写法（虚写/重情）：抓住一个细节放大——那把菜叶上的水珠、摊主围裙的褶、老太太手背的青筋；不解释意义，让画面自己说话，结尾停在一个静止的动作上',
      '随笔写法（实写/重理）：先讲这件事怎么发生的，随即转一个判断——「她不是不要钱，是知道要了也还不清」；再引一句别人的话佐证，最后落到一个小的、具体的观点上',
      '检验：散文段去掉抒情句会塌；随笔段去掉观点句会散——这就是两种文体的承重墙不同',
      '改写练习：先按散文写完，再把抒情压到最低、补上判断句，就变成随笔；反向操作则变散文',
      '常见错误：一半画面一半判断，两头都不深——选定一种，做到位',
    ],
    howto: '分不清两者时，用这条做一次同素材改写练习，比读理论快。',
    sources: [
      { label: '美国中文作家协会·散文借景抒情 vs 随笔叙事言理', url: 'https://www.chinesewritersusa.org/jishihuati-blog/2021/4/4/2021' },
      { label: '中国作家网·散文与随笔的区别', url: 'https://vip.chinawriter.com.cn/member/shangfeng/viewarchives_706026.html' },
    ],
    origin: 'referenced',
  },
]

// 社区整理（GitHub 真实仓库，2026-12 拉取；与上面按网页文章整理的条目区分）
const ESSAYPROSE_COMMUNITY = [
  {
    id: 'w-gp-five-levels', name: '好文字五重境界：声音 / 层次 / 细节 / 呼吸 / 活性',
    oneLine: '社区整理的一套「文字质量标尺」——散文随笔都适用，改稿时逐项过',
    source: 'TunoC2C/workbuddy-skill-official · open-novel-writing/references/writing_principles.md',
    tags: ['文字质量', '自检', '散文', '随笔'], kind: 'text',
    bullets: [
      '声音：叙事者要有立场，不是摄像头。❌「他走进房间，看到桌子上有一封信」→ ✅「他推开门，桌子上那封信已经在了——有人来过」',
      '层次：情绪要混着别的、有起伏。不要全程紧张，也不要全程平淡（紧张 → 短暂喘息 → 更紧张）',
      '细节：抽象心理必须外化成动作/表情/环境。❌「她很伤心」→ ✅「她的手指绞着衣角，指节发白」',
      '呼吸：长短句交替。紧张时短句加速（「他冲出门外。街道空旷，只有风声。」），舒缓时长句放慢',
      '活性：动词有力，删不必要的「的」。❌「他是一个善良的人」→ ✅「他把自己的干粮分给了旁边的孩子」；❌「天空是阴沉的」→ ✅「云压得很低」',
      '还有两条硬规则：禁止「感悟式结尾」（「他明白了……」像总结中心思想）与「感叹式结尾」（强行煽情）',
      '用法：初稿写完按五层逐项过一遍，哪层最薄就补哪层，不要五项一起改',
    ],
    howto: '任何一篇散文/随笔/小说的改稿标尺；也是判断「这段为什么平」的诊断表。',
    sources: [
      { label: 'workbuddy-skill-official（writing_principles.md）', url: 'https://github.com/TunoC2C/workbuddy-skill-official/blob/main/plugins/open-novel-writing/skills/open-novel-writing/references/writing_principles.md' },
    ],
    origin: 'referenced',
  },
  {
    id: 'w-gp-natural-prose', name: '自然中文叙事：四个「像 AI」的可定位症状',
    oneLine: '把「读起来像 AI」拆成可修改的具体问题：过度解释、视角漂移、装饰性细节、段落节奏单一',
    source: 'zxfsadly/chinese-writing-skills · skills/natural-chinese-prose（149★，2026-12 仍在更新）',
    tags: ['去模板', '叙事', '散文', '诊断'], kind: 'text',
    bullets: [
      '症状一「过度解释」：把读者能自己推出来的因果又讲一遍——删掉不影响理解的解释句',
      '症状二「视角漂移」：突然写到当前视角人物不可能知道的事（别人心里想什么）——只保留他能看见听见的',
      '症状三「装饰性细节」：细节不承担人物/节奏/氛围/伏笔作用，只是「好看」——删或换成有功能的',
      '症状四「段落节奏单一」：连续多段等长、同速推进——打断，制造长短与快慢',
      '编辑边界（很重要）：不把短段、高频词、长句、漂亮意象单独判为错误；不用错字/乱码/病句制造「自然感」',
      '只改文风时：不改剧情结果、关系阶段、数字和人物已知信息；确需改事实要单独说明',
      '带统计脚本：`python scripts/audit_prose_patterns.py 原稿.txt 改稿.txt --json`（只报告模式，不当合格线）',
    ],
    howto: '写完读着「顺但假」时用它诊断；改稿前先冻结「正常区域」，只动有证据的病处。',
    sources: [
      { label: 'chinese-writing-skills（149★）', url: 'https://github.com/zxfsadly/chinese-writing-skills' },
    ],
    origin: 'referenced',
  },
  {
    id: 'w-gp-concise', name: '中文删冗：删除测试 + 具体性测试',
    oneLine: '每句话删掉会不会损失信息？空泛表达对应哪个事实？两个测试就能砍掉大半废话',
    source: 'zxfsadly/chinese-writing-skills · skills/concise-chinese-writing',
    tags: ['删冗', '具体化', '改稿'], kind: 'text',
    bullets: [
      '删除测试：删掉这句，是否损害事实、证据、逻辑、语气、节奏或必要上下文？没损害就删',
      '具体性测试：这个空泛表达对应哪个事实/动作/机制/后果？写清已有依据，不编造数字和事例',
      '重点删四类：重复结论、自我赞美、空洞开场、无依据的程度词（「非常」「极其」无参照时都是空话）',
      '别删过头：引用原意、术语定义、限制条件、必要提示，以及承担人物/节奏/氛围/反讽/伏笔的细节都要留',
      '不列绝对禁用词、不用同义替换隐藏空话、不把简洁等同于短句——删完要连读，补回必要的虚词与停顿',
      '散文特别适用：抒情段落最容易堆「无依据的程度词」，用这两个测试逐句过',
    ],
    howto: '散文/随笔初稿的机械删冗；也用来判断「这段话到底有没有信息」。',
    sources: [
      { label: 'chinese-writing-skills · concise-chinese-writing', url: 'https://github.com/zxfsadly/chinese-writing-skills/tree/main/skills/concise-chinese-writing' },
    ],
    origin: 'referenced',
  },
  {
    id: 'w-gp-four-hearts', name: '中文写作四心法：清晰 / 克制 / 真实 / 精炼',
    oneLine: '四句心法 + 四步机械审校（结构层/句法层/词汇层/节奏层），拒绝公关腔与翻译腔',
    source: 'miantiao-me/skills · chinese-writing/SKILL.md',
    tags: ['心法', '审校', 'AI 反模式'], kind: 'text',
    bullets: [
      '清晰：让纯动词承担核心动作，消灭动词名词化（「进行……的探讨」→「探讨」）',
      '克制：事实先行，克制修辞；不用夸大象征意义的形容词与空洞口号',
      '真实：像人一样说话，长短句交错，给具体细节、观点与态度，允许可控的个人视角',
      '精炼：剔除不承载信息的过渡词、元话语与碎屑填充词，直奔主题',
      '四步机械审校：① 结构层——检查是否有 15%–30% 的段落可删或移位 ② 句法层——还原被名词化的动词、消灭无谓被动 ③ 词汇层——清扫「此外/至关重要/值得注意的是」等高频 AI 词 ④ 节奏层——打断连续三句等长或对称排比',
      '两条铁律（做审校时）：绝不把文章改成四平八稳的杂志大标题；拒绝廉价称赞，直击逻辑断层',
    ],
    howto: '写完做最后一遍审校；也适合判断一段文字「为什么读着累」。',
    sources: [
      { label: 'miantiao-me/skills · chinese-writing', url: 'https://github.com/miantiao-me/skills/blob/HEAD/chinese-writing/SKILL.md' },
    ],
    origin: 'referenced',
  },
  {
    id: 'w-gp-deai-index', name: '去 AI 味 21 个 skill 索引（含叙事专用）',
    oneLine: '按「你在写什么」选工具：中文人文/叙事散文有专门的一档，别乱套学术 humanizer',
    source: 'liranmao/awesome-de-ai-writing（109★，每周刷新 star）',
    tags: ['去 AI 味', '索引', '选型'], kind: 'text',
    bullets: [
      '中文人文论文/散文：先「说人话」（保留引用与参考文献不动），再 Humanizer-zh 做整篇；想保住自己声音加 writing-dna-skill',
      '小说与叙事：用 **sepia**——它先修叙事架构（段落模板、论证顺序、叙事建筑）再改词句，不是从词汇层硬磨',
      '通用润色：human-writing（中文）/ humanizer（英文，75.4k★）；stop-slop 最严（禁被动、禁副词），说人话最保守',
      '结构层玩家：anti-defensive-writing（改叙事策略而非 AI 标记）、academic-humanizer（核对论断与证据是否匹配）',
      '一个诚实的提醒（原文自己也说）：这些工具改的是「措辞/结构」，不改变 GPTZero/Turnitin 这类检测器的判断——别指望靠它过检测',
      '用前四问：知道自己要什么 / 有写作样本就给 / 事后逐条核对数字与引用 / 按刊物要求披露 AI 使用',
    ],
    howto: '要系统去 AI 味时先看这张索引，按体裁选工具，别拿学术工具去改散文。',
    sources: [
      { label: 'awesome-de-ai-writing（109★）', url: 'https://github.com/liranmao/awesome-de-ai-writing' },
    ],
    origin: 'referenced',
  },
]

// 作家风格（GitHub: momozi1996/awesome-ai-persona-skills，1169★ MIT）
// 只收文学作家；网文作者（唐家三少/天蚕土豆/南派三叔/天下霸唱/墨香铜臭）未收。
const WRITERS = [
  {
    id: 'w-writer-yuhua',
    name: '余华',
    oneLine: '苦难叙事 · 冷峻温情 · 零度写作——用最朴素的语言写最重的主题',
    source: 'GitHub momozi1996/awesome-ai-persona-skills · Novelists/yuhua-skill',
    tags: ['苦难叙事', '零度写作', '现实主义'],
    kind: 'text',
    bullets: [
      '创作信条：写内心真实，不写事实真实；苦难不值得歌颂，但值得被看见',
      '苦难叙事（「活着」哲学）：写人对苦难的承受力，而不是苦难本身',
      '冷峻温情（零度写作）：叙述者不哭不闹，把情绪压进事实里，读者自己疼',
      '民间视角：只写小人物，不写宏大叙事——他们的日常就是全部',
      '时间重构：非线性时间线，用回忆/重复把一生摊开',
      '第一人称自述：让角色自己说话，作者退到最远',
    ],
    howto: '写底层人物、苦难题材、需要「朴素但有重量」的叙述时。',
    sources: [{ label: 'GitHub · yuhua-skill', url: 'https://github.com/momozi1996/awesome-ai-persona-skills/blob/main/Novelists/yuhua-skill/SKILL.md' }],
    origin: 'referenced',
  },
  {
    id: 'w-writer-moyan',
    name: '莫言',
    oneLine: '魔幻现实主义 · 高密东北乡 · 感官爆炸——把民间故事写成文学地理',
    source: 'GitHub momozi1996/awesome-ai-persona-skills · Novelists/moyan-skill',
    tags: ['魔幻现实', '民间叙事', '感官'],
    kind: 'text',
    bullets: [
      '创作信条：讲故事是我的使命；用幻觉现实主义融合民间故事、历史和当代',
      '高密东北乡：先造一个文学地理空间，所有故事都长在这块地上',
      '幻觉现实主义：魔幻不脱离现实，而是现实的放大镜',
      '民间叙事：从口头传统取材，说书人的腔调',
      '感官爆炸：写气味、触感、声音，身体化的描写（不是「他很难过」）',
      '多重视角：让动物、死人、万物开口说话',
    ],
    howto: '要浓烈、要魔幻、要地方性时；写乡土/家族史。',
    sources: [{ label: 'GitHub · moyan-skill', url: 'https://github.com/momozi1996/awesome-ai-persona-skills/blob/main/Novelists/moyan-skill/SKILL.md' }],
    origin: 'referenced',
  },
  {
    id: 'w-writer-luxun',
    name: '鲁迅',
    oneLine: '国民性批判 · 冷峻白描 · 匕首投枪——哀其不幸，怒其不争',
    source: 'GitHub momozi1996/awesome-ai-persona-skills · Novelists/luxun-skill',
    tags: ['批判', '讽刺', '白描'],
    kind: 'text',
    bullets: [
      '创作信条：哀其不幸，怒其不争',
      '国民性批判：写「看客」和「阿Q」，写精神胜利法',
      '匕首投枪：杂文式短句，一刀见血，不绕弯',
      '冷峻白描：客观呈现，作者不跳出来评论',
      '启蒙与救亡：立人思想——先改造人，再改造社会',
      '绝望抗战：绝望之为虚妄，正与希望相同',
    ],
    howto: '写批判性杂文、讽刺、需要「冷而锋利」的笔时。',
    sources: [{ label: 'GitHub · luxun-skill', url: 'https://github.com/momozi1996/awesome-ai-persona-skills/blob/main/Novelists/luxun-skill/SKILL.md' }],
    origin: 'referenced',
  },
  {
    id: 'w-writer-laoshe',
    name: '老舍',
    oneLine: '京味儿文学 · 含泪的笑 · 白描——茶馆里的中国',
    source: 'GitHub momozi1996/awesome-ai-persona-skills · Novelists/laoshe-skill',
    tags: ['京味', '幽默', '市民'],
    kind: 'text',
    bullets: [
      '创作信条：我的幽默，是含泪的笑',
      '市民生活：写底层小人物，写他们的体面与狼狈',
      '京味儿文学：北京话、北京事、北京味——语言本身就是内容',
      '幽默悲凉：笑里带悲，不刻薄也不轻松',
      '戏剧对话：人物第一，对话驱动，少叙述多说话',
      '白描手法：客观呈现，不加评论',
      '读书人的气节：写知识分子的软弱与坚守',
    ],
    howto: '写市井生活、对话多的场景、需要「温和的悲悯」时。',
    sources: [{ label: 'GitHub · laoshe-skill', url: 'https://github.com/momozi1996/awesome-ai-persona-skills/blob/main/Novelists/laoshe-skill/SKILL.md' }],
    origin: 'referenced',
  },
  {
    id: 'w-writer-liucixin',
    name: '刘慈欣',
    oneLine: '硬科幻 · 宏细节 · 宇宙社会学——科学是源，文学是流',
    source: 'GitHub momozi1996/awesome-ai-persona-skills · Novelists/liucixin-skill',
    tags: ['硬科幻', '宏大叙事', '宇宙'],
    kind: 'text',
    bullets: [
      '创作信条：科学是源，文学是流；技术乐观主义是底色，但宇宙本身不在乎人类',
      '宏细节叙事：用大量精确技术细节撑起宏大感（不是空喊「浩瀚」）',
      '科学概念→社会冲突：从一个物理设定推演出人类社会的撕裂',
      '宇宙社会学：黑暗森林——把宇宙当成博弈场',
      '极端情境测试：把人类放到极限条件下，看人性露出什么',
    ],
    howto: '写科幻/设定驱动/需要「硬核可信」的世界观时。',
    sources: [{ label: 'GitHub · liucixin-skill', url: 'https://github.com/momozi1996/awesome-ai-persona-skills/blob/main/Novelists/liucixin-skill/SKILL.md' }],
    origin: 'referenced',
  },
  {
    id: 'w-writer-sanmao',
    name: '三毛',
    oneLine: '流浪文学 · 真挚感性 · 沙漠爱情——前世的乡愁',
    source: 'GitHub momozi1996/awesome-ai-persona-skills · Novelists/sanmao-skill',
    tags: ['散文', '流浪', '真挚'],
    kind: 'text',
    bullets: [
      '创作信条：我来撒哈拉，是因为前世的乡愁',
      '流浪与归属：写远方，但远方是「回家」',
      '爱情至上：生死相随，不遮掩不矜持',
      '自由精神：反主流、做自己，不解释',
      '真挚感性：直觉大于理性，句子可以笨，但不能假',
      '生死与命运：写失去，写一个人怎么活下去',
    ],
    howto: '写散文/旅行/私人情感；要「真诚到有点傻」的语气时。',
    sources: [{ label: 'GitHub · sanmao-skill', url: 'https://github.com/momozi1996/awesome-ai-persona-skills/blob/main/Novelists/sanmao-skill/SKILL.md' }],
    origin: 'referenced',
  },
  {
    id: 'w-writer-zhangailing',
    name: '张爱玲',
    oneLine: '苍凉美学 · 参差对照 · 物质细节——让故事自己说明',
    source: 'GitHub momozi1996/awesome-ai-persona-skills · Novelists/zhangailing-skill',
    tags: ['苍凉', '海派', '细节'],
    kind: 'text',
    bullets: [
      '创作信条：写小说应当是个故事，让故事自身去说明',
      '苍凉美学：写「不彻底的人物」——不是好人坏人，是半明半暗的人',
      '参差对照：华美与蚤子并置（「生命是一袭华美的袍，爬满了蚤子」）',
      '物质细节：服饰、家具、食物、气味——用物件写人心',
      '心理现实主义：微妙情绪的精准刻画，不写大悲大喜',
      '沪港双城：都市空间里的男女算计与妥协',
    ],
    howto: '写都市情感、需要「精细冷酷」的观察时；短篇与散文。',
    sources: [{ label: 'GitHub · zhangailing-skill', url: 'https://github.com/momozi1996/awesome-ai-persona-skills/blob/main/Novelists/zhangailing-skill/SKILL.md' }],
    origin: 'referenced',
  },
  {
    id: 'w-writer-shitiesheng',
    name: '史铁生',
    oneLine: '生死哲思 · 苦难超越 · 内省散文——死是一件不必急于求成的事',
    source: 'GitHub momozi1996/awesome-ai-persona-skills · Novelists/shitiesheng-skill',
    tags: ['哲思', '散文', '内省'],
    kind: 'text',
    bullets: [
      '创作信条：死是一件不必急于求成的事，死是一个必然会降临的节日',
      '生死之问：把「为什么活」写成日常，不是哲学论文',
      '苦难超越：「职业是生病，业余在写作」——不控诉，只呈现',
      '地坛的沉思：用一个固定场所承载全部思考（园子、树、四季）',
      '内省与哲思：常以「我常想……」起句，把读者拉进思考',
      '信仰与爱：在绝境里仍然相信点什么',
    ],
    howto: '写散文/随笔/需要「沉下来想一件事」时；生死、疾病、命运题材。',
    sources: [{ label: 'GitHub · shitiesheng-skill', url: 'https://github.com/momozi1996/awesome-ai-persona-skills/blob/main/Novelists/shitiesheng-skill/SKILL.md' }],
    origin: 'referenced',
  },
  {
    id: 'w-writer-ximurong',
    name: '席慕蓉',
    oneLine: '抒情唯美 · 乡愁 · 诗画交融——诗是画，画是诗',
    source: 'GitHub momozi1996/awesome-ai-persona-skills · Novelists/ximurong-skill',
    tags: ['诗歌', '抒情', '乡愁'],
    kind: 'text',
    bullets: [
      '创作信条：我不是在写爱情诗，我是在写生命里的那些时刻',
      '生命时刻：写瞬间，不写故事——一个下午、一次回眸',
      '乡愁：不是地点，是「根」的确认',
      '诗画交融：视觉意象先行，文字跟着画面走',
      '自然意象：树、花、河流、天象——用自然物承载情绪',
      '青春与时光：流逝与记忆，带一点温柔的怅惘',
    ],
    howto: '写诗、抒情散文、需要「干净唯美」的短句时。',
    sources: [{ label: 'GitHub · ximurong-skill', url: 'https://github.com/momozi1996/awesome-ai-persona-skills/blob/main/Novelists/ximurong-skill/SKILL.md' }],
    origin: 'referenced',
  },
  {
    id: 'w-writer-libaihua',
    name: '李碧华',
    oneLine: '奇情叙事 · 冷艳诡谲 · 历史重构——我写的是奇情，不是言情',
    source: 'GitHub momozi1996/awesome-ai-persona-skills · Novelists/libaihua-skill',
    tags: ['奇情', '志怪', '影视化'],
    kind: 'text',
    bullets: [
      '创作信条：我写的是奇情，不是言情',
      '奇情叙事：不正常的人，不正常的爱——痴缠、执念、跨越生死',
      '冷艳诡谲：冷峻 + 艳丽 + 诡异，三种气质并存',
      '历史重构：历史是任人打扮的小姑娘，敢改敢编',
      '宿命轮回：前世欠下的，今生要还',
      '女性执念：为爱疯狂的女人，写得惊心动魄',
      '影视化叙事：画面感强，天生适合改编',
    ],
    howto: '写奇情/志怪/改编向故事；要「浓艳又阴冷」的调子时。',
    sources: [{ label: 'GitHub · libaihua-skill', url: 'https://github.com/momozi1996/awesome-ai-persona-skills/blob/main/Novelists/libaihua-skill/SKILL.md' }],
    origin: 'referenced',
  },
]

export const PAGES = [
  { id: 'novel', name: '小说', hint: '网文/长篇/结构/去 AI 味', entries: NOVEL },
  { id: 'news', name: '新闻', hint: '倒金字塔/聚合/深度调查', entries: NEWS },
  { id: 'wechat', name: '公众号', hint: '个人风格/长文/商业技术', entries: WECHAT },
  { id: 'poetry', name: '古诗', hint: '古典诗词格律与检索', entries: POETRY },
  { id: 'essayprose', name: '随笔·散文', hint: '先分清：散文借景抒情（虚写）/ 随笔叙事言理（实写）；再各学写法 + 5 条社区整理', entries: [...ESSAY_PROSE, ...ESSAYPROSE_COMMUNITY] },
  { id: 'writers', name: '作家风格', hint: '10 位文学作家的写作思维——余华/莫言/鲁迅/老舍/刘慈欣/三毛/张爱玲/史铁生/席慕蓉/李碧华（不含网文作者）', filters: ['苦难叙事', '魔幻现实', '批判', '京味', '硬科幻', '散文', '苍凉', '哲思', '诗歌', '奇情'], entries: WRITERS },
  { id: 'techblog', name: '技术博客', hint: '怎么写技术博客文：文章结构/开头钩子/代码讲解/审稿发布', entries: TECHBLOG },
  { id: 'craft', name: '通用技法', hint: '去 AI 味/科学写作/ABT 叙事', entries: CRAFT },
]

export const ALL_ENTRIES = PAGES.flatMap((p) => p.entries)

export function findEntry(id) { return ALL_ENTRIES.find((e) => e.id === id) || null }
export function pageOf(id) { return PAGES.find((p) => p.entries.some((e) => e.id === id)) || null }

/** 引用给 AI 的索引：一行说清用哪条 + 完整规格入口 */
export function refOf(entry) {
  const page = pageOf(entry.id)
  const lines = [`用写作工作台里的「${entry.name}」（${page ? page.name : ''} · ${entry.id}），按这个写法来。`]
  const src = Array.isArray(entry.sources) ? entry.sources : []
  const cloud = src.find((s) => typeof s.url === 'string' && s.url !== '')
  const local = src.find((s) => typeof s.path === 'string' && s.path !== '')
  if (cloud) lines.push(`原始材料：${cloud.url}`)
  else if (local) lines.push(`本地材料：${local.path}`)
  lines.push(`要看完整规格：writing_style op=get ${entry.id}`)
  return lines.join('\n')
}

/** 完整规格 */
export function specOf(entry) {
  const page = pageOf(entry.id)
  const lines = [
    `【写作参考】${entry.name}（${page ? page.name : ''}）`,
    `一句话：${entry.oneLine}`,
    `出处：${entry.source}`,
    '', '要点：', ...(entry.bullets || []).map((b) => `  - ${b}`),
    '', `怎么用：${entry.howto}`,
  ]
  const src = Array.isArray(entry.sources) ? entry.sources : []
  if (src.length > 0) {
    lines.push('', '原始材料：', ...src.map((s) => `  - ${s.label}：${s.url || s.path}`))
  }
  return lines.join('\n')
}

export const TAGS = [...new Set(ALL_ENTRIES.flatMap((e) => e.tags || []))].sort()
