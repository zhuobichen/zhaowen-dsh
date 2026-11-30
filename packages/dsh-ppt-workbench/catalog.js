/**
 * PPT 设计工作台 · 目录（AI base）
 *
 * 数据来源：D:/github_project/ZhaoWen_GitHub维护/PPT_Control（真实项目，非编造）
 *   · PPT制作规范.md v2.0（263 行）
 *   · 京津冀平台ppt/ 4 个专题页（指南 / 讲稿 / prompts / component png / pptx）
 *   · PPT组装工作台/assemble.py · 生图工作台/generate.py
 *   · output/ 已产出的 PPTX
 *
 * 面板给人看，ppt_style 工具给 AI 读同一份。
 */

export const SPEC_ENTRIES = [
  {
    id: 'spec-principles',
    layer: 'spec',
    name: '基本原则（6 条铁律）',
    oneLine: '一人制作、每页独立、提示词分离、讲稿配套、面向甲方、直接出 PPTX',
    source: 'PPT制作规范.md · 一、基本原则',
    tags: ['规范', '原则'],
    kind: 'text',
    swatch: { a: '#1C2833', b: '#2E86AB', fg: '#F4F6F6', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '一人制作：不出现负责人、分工、个人姓名',
      '每页独立：一页一个文件夹，所有文件归拢在内',
      '提示词分离：画图提示词独立为 .md，通过 @prompt:组件ID 引用',
      '讲稿配套：每页一份讲稿',
      '面向甲方：内容精炼、数字突出、不讲实现细节',
      '直接出 PPTX：不写 HTML/CJS 中间层',
    ],
    howto: '开工前对一遍，六条都是硬约束。',
    sources: [
      { label: 'GitHub 原文', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/PPT制作规范.md' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/PPT制作规范.md' },
    ],
    origin: 'mine',
  },
  {
    id: 'spec-structure',
    layer: 'spec',
    name: '目录结构（每页一文件夹）',
    oneLine: '页面文件夹内含：制作指南 / 讲稿 / pptx / component-*.png / prompts/',
    source: 'PPT制作规范.md · 二、目录结构',
    tags: ['规范', '目录'],
    kind: 'text',
    swatch: { a: '#1C2833', b: '#2E86AB', fg: '#F4F6F6', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '京津冀平台ppt/02_措施量化评估/ 每页一个文件夹',
      '夹内：0X_XX_PPT制作指南.md + 0X_讲稿_XX.md + 0X_XX.pptx',
      'component-*.png 从生图工作台复制过来',
      'prompts/component-a.md 独立目录',
    ],
    howto: '新建一页时先按这个结构建文件夹。',
    sources: [
      { label: 'GitHub 原文', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/PPT制作规范.md' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/PPT制作规范.md' },
    ],
    origin: 'mine',
  },
  {
    id: 'spec-naming',
    layer: 'spec',
    name: '文件命名规则',
    oneLine: '制作指南 {序号}_{短标题}_PPT制作指南.md、讲稿 {序号}_讲稿_{短标题}.md、PPTX {序号}_{短标题}.pptx',
    source: 'PPT制作规范.md · 三、文件命名',
    tags: ['规范', '命名'],
    kind: 'text',
    swatch: { a: '#1C2833', b: '#2E86AB', fg: '#F4F6F6', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '制作指南：02_完善措施量化评估_PPT制作指南.md',
      '讲稿：02_讲稿_完善措施量化评估.md',
      'PPTX：02_完善措施量化评估.pptx',
      '提示词：component-a.md',
      '图片：component-a.png',
    ],
    howto: '建文件时照抄命名格式，脚本靠它识别。',
    sources: [
      { label: 'GitHub 原文', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/PPT制作规范.md' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/PPT制作规范.md' },
    ],
    origin: 'mine',
  },
  {
    id: 'spec-guide',
    layer: 'spec',
    name: '制作指南格式（4 节）',
    oneLine: '本页讲什么 / PPT 布局(ASCII) / 内容要点(简表) / 图片组件(组件·提示词·位置·尺寸)',
    source: 'PPT制作规范.md · 四、制作指南格式',
    tags: ['规范', '制作指南'],
    kind: 'text',
    swatch: { a: '#1C2833', b: '#2E86AB', fg: '#F4F6F6', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '一、本页讲什么：一句话核心叙事 + 2~3 个关键数字',
      '二、PPT 布局：ASCII 布局图',
      '三、内容要点：简表 位置 → 文字/数据',
      '四、图片组件：组件 / 提示词 / 位置 / 尺寸（英寸）',
      '禁止出现：负责人分工、代码引用、HTML/CSS/JS、演讲备注',
    ],
    howto: '写每一页的制作指南时按这 4 节填。',
    sources: [
      { label: 'GitHub 原文', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/PPT制作规范.md' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/PPT制作规范.md' },
    ],
    origin: 'mine',
  },
  {
    id: 'spec-script',
    layer: 'spec',
    name: '讲稿格式与原则',
    oneLine: '时长 + 一段连续正文 + 要点备忘表 + 可能追问；不用「我/我们」，用人名/版本号',
    source: 'PPT制作规范.md · 五、讲稿格式',
    tags: ['规范', '讲稿'],
    kind: 'text',
    swatch: { a: '#1C2833', b: '#2E86AB', fg: '#F4F6F6', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '按从左到右、从上到下顺序讲',
      '不用「我」「我们」，用「平台」「系统」',
      '不出现人名、版本号、文件名',
      '正文一段连续文本，按 PPT 视觉顺序叙述',
      '附「要点备忘」关键词表 + 「可能追问」Q&A',
    ],
    howto: '写完制作指南后同步写讲稿。',
    sources: [
      { label: 'GitHub 原文', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/PPT制作规范.md' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/PPT制作规范.md' },
    ],
    origin: 'mine',
  },
  {
    id: 'spec-prompt',
    layer: 'spec',
    name: '生图提示词规范（8 项硬约束）',
    oneLine: '画布尺寸/元素尺寸/精确色值/字号层级/间距对齐/连接符号/禁止项/收尾质量',
    source: 'PPT制作规范.md · 六、提示词规范',
    tags: ['规范', '提示词', '生图'],
    kind: 'text',
    swatch: { a: '#1C2833', b: '#2E86AB', fg: '#F4F6F6', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '画布：Canvas: 1792x1024 pixels (16:9) 固定比例避免裁切',
      '元素尺寸：~38% canvas width / ~85% width 控制布局比例',
      '精确色值：#3B7DD8、#1C2833、#AAB7B8 与 PPT 配色一致',
      '字号层级：large bold / medium / small tiny 三到四档',
      '间距对齐：evenly spaced / centered horizontally / left-aligned',
      '连接符号：thick right-pointing arrows (→) 精确描述',
      '禁止项：no 3D / no gradients / no photo elements 保持扁平矢量',
      '收尾：crisp edges, professional infographic, corporate presentation grade',
    ],
    howto: '写 prompts/component-x.md 时逐项对照这张表。',
    sources: [
      { label: 'GitHub 原文', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/PPT制作规范.md' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/PPT制作规范.md' },
    ],
    origin: 'mine',
  },
  {
    id: 'spec-assemble',
    layer: 'spec',
    name: 'PPTX 组装（ppt-assembler skill）',
    oneLine: '读制作指南 → 按双卡片模板生成 build.py → 运行出 .pptx；card() 已固化不重写',
    source: 'PPT制作规范.md · 七、PPTX 组装',
    tags: ['规范', '组装', 'pptx'],
    kind: 'text',
    swatch: { a: '#1C2833', b: '#2E86AB', fg: '#F4F6F6', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '调用：/ppt-assembler 组装 <页面文件夹路径>',
      'skill 读 *_PPT制作指南.md → 生成 build.py → 出 .pptx',
      'card() 函数固化在 skill 中，不重写',
      '每页只改标题、文字、图片路径三个参数',
      '备选：PPT组装工作台/assemble.py 走 LLM 生成 python-pptx 代码',
    ],
    howto: '图片齐了要出 pptx 时用。',
    sources: [
      { label: 'GitHub 规范原文', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/PPT制作规范.md' },
      { label: 'GitHub assemble.py', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/PPT组装工作台/assemble.py' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/PPT制作规范.md' },
    ],
    origin: 'mine',
  },
  {
    id: 'spec-workflow',
    layer: 'spec',
    name: '制作流程（4 步）',
    oneLine: '明确需求 → 建文件夹+编写（指南/prompts/讲稿/build.py）→ 生图 → 组装 PPTX',
    source: 'PPT制作规范.md · 八、制作流程',
    tags: ['规范', '流程'],
    kind: 'text',
    swatch: { a: '#1C2833', b: '#2E86AB', fg: '#F4F6F6', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '1 明确需求：读 ppt制作需求.md → 确定每页主题',
      '2 建文件夹 + 编写：制作指南 / prompts / 讲稿 / build.py',
      '3 生图：cd 生图工作台 && python generate.py --page XX，图片在 output/ 复制到页面文件夹',
      '4 组装：/ppt-assembler 组装 <页面文件夹路径>',
    ],
    howto: '做一整份 deck 时按这 4 步走。',
    sources: [
      { label: 'GitHub 原文', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/PPT制作规范.md' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/PPT制作规范.md' },
    ],
    origin: 'mine',
  },
  {
    id: 'spec-narrative',
    layer: 'spec',
    name: '整体叙事结构（钩子→收束）',
    oneLine: '钩子 1 页 → 背景 1-2 页 → 主体 3-5 页 → 收束 1 页',
    source: 'PPT制作规范.md · 十、整体叙事结构（借鉴 guizang-ppt-skill）',
    tags: ['规范', '叙事'],
    kind: 'text',
    swatch: { a: '#1C2833', b: '#2E86AB', fg: '#F4F6F6', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '钩子（1 页）：甩一个数字/问题让人停下来',
      '背景（1-2 页）：交代平台是什么、为什么做',
      '主体（3-5 页）：核心功能介绍，每页一个主题',
      '收束（1 页）：总结 + 下一步',
    ],
    howto: '排全 deck 页面顺序时用。',
    sources: [
      { label: 'GitHub 原文', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/PPT制作规范.md' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/PPT制作规范.md' },
    ],
    origin: 'mine',
  },
  {
    id: 'spec-checklist',
    layer: 'spec',
    name: '交付前检查清单',
    oneLine: '7 项：文件夹命名/指南无负责人/提示词独立/图片16:9/备注已填/讲稿口语/无「我我们」',
    source: 'PPT制作规范.md · 十一、检查清单',
    tags: ['规范', '检查'],
    kind: 'text',
    swatch: { a: '#1C2833', b: '#2E86AB', fg: '#F4F6F6', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '文件夹命名 XX_短标题',
      '制作指南无负责人、无代码、无 HTML/JS',
      '提示词独立为 prompts/component-x.md',
      '图片已生成且等比 16:9',
      'PPTX 演讲备注已填入',
      '讲稿为一段连续文本，面向甲方口语',
      '全文件无「我」「我们」「XX 负责」',
    ],
    howto: '交付甲方前逐项打勾。',
    sources: [
      { label: 'GitHub 原文', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/PPT制作规范.md' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/PPT制作规范.md' },
    ],
    origin: 'mine',
  },
]

export const PAGES_ENTRIES = [
  {
    id: 'page-02',
    layer: 'pages',
    name: '02_完善措施量化评估',
    oneLine: '第（2）页：完善措施量化评估 · 组件 2 / 提示词 2 / 产出 2 份',
    source: 'PPT_Control/京津冀平台ppt/02_完善措施量化评估',
    tags: ['页面', '专题'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/京津冀平台ppt/02_完善措施量化评估/component-a.png',
    bullets: [
      '制作指南：02_完善措施量化评估_PPT制作指南.md',
      '讲稿：02_讲稿_完善措施量化评估.md',
      '提示词：component-a.md, component-b.md',
      '组件图：component-a.png, component-b.png',
      '产出：02_完善措施量化评估.pptx, 02_完善措施量化评估_升级版.pptx',
    ],
    howto: '要复刻这一页的排版/叙事时，先看制作指南和讲稿。',
    files: ['02_完善措施量化评估_PPT制作指南.md', '02_讲稿_完善措施量化评估.md', '02_完善措施量化评估.pptx', '02_完善措施量化评估_升级版.pptx'],
    sources: [
      { label: 'GitHub 页面目录', url: 'https://github.com/zhuobichen/PPT_Control/tree/main/京津冀平台ppt/02_完善措施量化评估' },
      { label: '本地文件夹', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/京津冀平台ppt/02_完善措施量化评估' },
    ],
    origin: 'mine',
  },
  {
    id: 'page-03',
    layer: 'pages',
    name: '03_费效一体化',
    oneLine: '第（3）页：费效一体化 + 协同评估 · 组件 0 / 提示词 2 / 产出 0 份',
    source: 'PPT_Control/京津冀平台ppt/03_费效一体化',
    tags: ['页面', '专题'],
    kind: 'text',
    swatch: { a: '#F4F6F6', b: '#D5DBDB', fg: '#2C3E50', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '制作指南：03_费效一体化_PPT制作指南.md',
      '讲稿：03_讲稿_费效一体化.md',
      '提示词：component-a.md, component-b.md',
      '组件图：（未生成）',
      '产出：（未组装）',
    ],
    howto: '要复刻这一页的排版/叙事时，先看制作指南和讲稿。',
    files: ['03_费效一体化_PPT制作指南.md', '03_讲稿_费效一体化.md'],
    sources: [
      { label: 'GitHub 页面目录', url: 'https://github.com/zhuobichen/PPT_Control/tree/main/京津冀平台ppt/03_费效一体化' },
      { label: '本地文件夹', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/京津冀平台ppt/03_费效一体化' },
    ],
    origin: 'mine',
  },
  {
    id: 'page-04',
    layer: 'pages',
    name: '04_减排路径优化',
    oneLine: '第（4）页：减排路径优化（反算） · 组件 0 / 提示词 1 / 产出 0 份',
    source: 'PPT_Control/京津冀平台ppt/04_减排路径优化',
    tags: ['页面', '专题'],
    kind: 'text',
    swatch: { a: '#F4F6F6', b: '#D5DBDB', fg: '#2C3E50', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '制作指南：04_减排路径优化_PPT制作指南.md',
      '讲稿：04_讲稿_减排路径优化.md',
      '提示词：component-a.md',
      '组件图：（未生成）',
      '产出：（未组装）',
    ],
    howto: '要复刻这一页的排版/叙事时，先看制作指南和讲稿。',
    files: ['04_减排路径优化_PPT制作指南.md', '04_讲稿_减排路径优化.md'],
    sources: [
      { label: 'GitHub 页面目录', url: 'https://github.com/zhuobichen/PPT_Control/tree/main/京津冀平台ppt/04_减排路径优化' },
      { label: '本地文件夹', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/京津冀平台ppt/04_减排路径优化' },
    ],
    origin: 'mine',
  },
  {
    id: 'page-05',
    layer: 'pages',
    name: '05_存在的问题',
    oneLine: '第（5）页：存在的问题 · 组件 0 / 提示词 0 / 产出 0 份',
    source: 'PPT_Control/京津冀平台ppt/05_存在的问题',
    tags: ['页面', '专题'],
    kind: 'text',
    swatch: { a: '#F4F6F6', b: '#D5DBDB', fg: '#2C3E50', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '制作指南：05_存在的问题_PPT制作指南.md',
      '讲稿：05_讲稿_存在的问题.md',
      '提示词：（无）',
      '组件图：（未生成）',
      '产出：（未组装）',
    ],
    howto: '要复刻这一页的排版/叙事时，先看制作指南和讲稿。',
    files: ['05_存在的问题_PPT制作指南.md', '05_讲稿_存在的问题.md'],
    sources: [
      { label: 'GitHub 页面目录', url: 'https://github.com/zhuobichen/PPT_Control/tree/main/京津冀平台ppt/05_存在的问题' },
      { label: '本地文件夹', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/京津冀平台ppt/05_存在的问题' },
    ],
    origin: 'mine',
  },
]

export const PROMPTS_ENTRIES = [
  {
    id: 'prompt-02-ca',
    layer: 'prompts',
    name: '部门扩展演进漏斗图',
    oneLine: '02_完善措施量化评估 · component-a · 完整英文提示词（可复制去生图）',
    source: 'PPT_Control/京津冀平台ppt/02_完善措施量化评估/prompts/component-a.md',
    tags: ['提示词', '生图', '组件'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/京津冀平台ppt/02_完善措施量化评估/component-a.png',
    bullets: [
      '组件 ID：component-a',
      '所属页：02_完善措施量化评估',
      '画布 1792×1024（16:9），扁平矢量，无 3D/渐变/照片',
      '已按规范写满：色值 / 字号层级 / 间距 / 连接符号 / 禁止项',
    ],
    howto: '要画同类信息图时，复制这条提示词改数字和文案。',
    body: 'A high-quality infographic "expanding funnel" showing incremental department coverage growth. Canvas: 1792x1024 pixels (16:9).\n\nCore design: Each card shows only what was NEWLY ADDED at that stage. The "新增 X → 共 Y 部门" label on each card makes the growth chain self-explanatory — no need to repeat inherited items at the top. No dimmed "[inherited]" tags anywhere.\n\nLayout: 4 rectangular rounded cards stacked vertically, each ~80% of row width, centered. Downward chevron arrows (▼) between cards. White background #FFFFFF.\n\n---\n\nCard 1 (top, narrowest, ~35% canvas width):\n- Background: light gray #D5D8DC\n- Left badge: ".NET 版" in #5D6D7E\n- Icons with labels: (lightning bolt + "电力") (factory + "工业水泥") (truck + "交通")\n- Below icons: bold "3 大行业 · 17项措施" in #2C3E50\n\nCard 2 (wider, ~55% width):\n- Background: blue #3B7DD8, white text\n- Left badge: "v2.0" in white\n- NEW icons (7 items, 2 rows):\n  Row 1: (boiler + "工业锅炉") (steel beam + "钢铁") (glass pane + "平板玻璃")\n  Row 2: (aluminum can + "铝") (coke pile + "焦化") (oil tower + "炼油") (molecule + "乙烯")\n- Below icons: bold "新增 7 个工业部门 → 共 10 部门" in white\n- Bottom-right: "+7"\n\nCard 3 (wider, ~65% width):\n- Background: teal #009688, white text\n- Left badge: "v2.3" in white\n- NEW icons (4 items):\n  (tractor + "农业") (spray can + "溶剂使用") (flame + "开放燃烧") (house + "民用")\n- Below icons: bold "新增 4 个非工业部门 → 共 14 部门" in white\n- Bottom-right: "+4"\n\nCard 4 (bottom, widest, ~80% width):\n- Background: green #4CAF50, white text\n- Left badge: "v2.5" in white\n- NEW icon (prominent): (oil storage tank + "油气储运") with subtitle "17子项" in tiny text\n- Below: bold "新增油气储运 → 共 15 部门 · 73子部门" in large white\n- Bottom-right: "+1, 全覆盖" in green-gold highlight\n\nStyle: Clean flat vector. No 3D. No photo. No gradients. Solid colors. Arrow connectors thick dark gray #5D6D7E. Icons are simple geometric outlines with consistent stroke weight.\n\nQuality: crisp vector, perfect alignment, professional government presentation infographic.',
    sources: [
      { label: 'GitHub 提示词原文', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/京津冀平台ppt/02_完善措施量化评估/prompts/component-a.md' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/京津冀平台ppt/02_完善措施量化评估/prompts/component-a.md' },
    ],
    origin: 'mine',
  },
  {
    id: 'prompt-02-cb',
    layer: 'prompts',
    name: '三层计算流程图',
    oneLine: '02_完善措施量化评估 · component-b · 完整英文提示词（可复制去生图）',
    source: 'PPT_Control/京津冀平台ppt/02_完善措施量化评估/prompts/component-b.md',
    tags: ['提示词', '生图', '组件'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/京津冀平台ppt/02_完善措施量化评估/component-b.png',
    bullets: [
      '组件 ID：component-b',
      '所属页：02_完善措施量化评估',
      '画布 1792×1024（16:9），扁平矢量，无 3D/渐变/照片',
      '已按规范写满：色值 / 字号层级 / 间距 / 连接符号 / 禁止项',
    ],
    howto: '要画同类信息图时，复制这条提示词改数字和文案。',
    body: 'A high-quality 3-step horizontal process flow diagram. Canvas: 1792x1024 pixels (16:9).\n\nLayout: Three equal-width rounded-rectangle boxes arranged horizontally, evenly spaced, connected by right-pointing arrow symbols between them. Below the boxes, a full-width thin banner.\n\nBox 1 (left, blue #3B7DD8, white text):\n- Top: small wrench/spanner icon\n- Title line 1: "Step 1" in small light text\n- Title line 2: "技改技术" in large bold white\n- Subtitle: "子部门级" in medium white text below\n- Inner content area (lightened background #5A9BD5): two bullet items\n  - "末端治理 βt=max(βx·η, βb)"\n  - "能效提升 e/(1+σt·p)"\n\nBox 2 (center, orange #E8913A, white text):\n- Top: small bar chart with arrow icon\n- Title line 1: "Step 2" in small light text\n- Title line 2: "活动水平" in large bold white\n- Subtitle: "部门级 / 子部门级" in medium white text below\n- Inner content: single formula "E₂ = E₁ × r" in centered large monospace white text\n\nBox 3 (right, green #4CAF50, white text):\n- Top: small chemistry flask icon\n- Title line 1: "Step 3" in small light text\n- Title line 2: "工艺革新" in large bold white\n- Subtitle: "按行业选用适配公式" in medium white text below\n- Inner content: brief formula types in 2 lines of small white text:\n  - top line: "电力型 / 工业型 / 炼油型 / 民用溶剂型"\n  - bottom line: "农业畜禽型 / 氮肥型 / 秸秆焚烧型 / 储运型"\n\nConnecting arrows between boxes: white or light color, thick (#FFFFFF, 4pt stroke), simple triangle arrowhead.\n\nBottom banner (full width, dark #1C2833 background):\n- Single line text in light gray #AAB7B8: "数据流: base_emission → measure_tech → activity_change_rate → measure_process → result_emission"\n- Font size proportional to banner height, centered horizontally\n\nStyle: Clean flat vector, no photo elements, no 3D, no gradients. Chinese text. White background #FFFFFF for the entire canvas. Box corners slightly rounded (radius ~8px). All elements perfectly aligned.\n\nQuality: crisp vector graphics, professional infographic, corporate presentation grade.',
    sources: [
      { label: 'GitHub 提示词原文', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/京津冀平台ppt/02_完善措施量化评估/prompts/component-b.md' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/京津冀平台ppt/02_完善措施量化评估/prompts/component-b.md' },
    ],
    origin: 'mine',
  },
  {
    id: 'prompt-03-ca',
    layer: 'prompts',
    name: '全流程费效一体化评估管线图',
    oneLine: '03_费效一体化 · component-a · 完整英文提示词（可复制去生图）',
    source: 'PPT_Control/京津冀平台ppt/03_费效一体化/prompts/component-a.md',
    tags: ['提示词', '生图', '组件'],
    kind: 'text',
    swatch: { a: '#1C2833', b: '#2E86AB', fg: '#F4F6F6', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '组件 ID：component-a',
      '所属页：03_费效一体化',
      '画布 1792×1024（16:9），扁平矢量，无 3D/渐变/照片',
      '已按规范写满：色值 / 字号层级 / 间距 / 连接符号 / 禁止项',
    ],
    howto: '要画同类信息图时，复制这条提示词改数字和文案。',
    body: 'A clean 6-stage horizontal pipeline flow diagram. Canvas: 1792x1024 pixels (16:9).\n\nLayout: Six equal-width rounded-rectangle stage boxes in one horizontal row, evenly spaced, connected by right-pointing arrows (→). Below all boxes, a full-width thin banner.\n\nStage specifications (left to right):\n\nStage 1 — Blue #3B7DD8:\n- Icon: gear/cogwheel\n- Title: "措施量化"\n- Subtitle: "15部门·73子行业"\n\nStage 2 — Teal #009688:\n- Icon: yuan coin\n- Title: "减排成本评估"\n- Subtitle: "ICET边际成本曲线"\n\nStage 3 — Orange #E8913A:\n- Icon: 3D wireframe surface mesh\n- Title: "RSM浓度响应"\n- Subtitle: "响应面模拟"\n\nStage 4 — Crimson #C0392B:\n- Icon: grid with scattered dots\n- Title: "SMAT数据融合"\n- Subtitle: "模型-监测融合校正"\n\nStage 5 — Purple #7B4FBF:\n- Icon: heart with cross\n- Title: "健康效益评估"\n- Subtitle: "BenMAP暴露响应"\n\nStage 6 — Green #4CAF50:\n- Icon: two interlocking circles\n- Title: "协同效益分析"\n- Subtitle: "AQB+CRB→SI"\n\nArrows between boxes: thick light-gray #BDC3C7, simple triangle arrowhead.\n\nBottom banner (full width, dark #1C2833, light gray #AAB7B8 text):\n"措施量化 → 成本评估 → RSM浓度响应 → SMAT数据融合 → 健康效益 → 协同指数，全流程贯通"\n\nStyle: Clean flat vector. Solid color fills. White background #FFFFFF. No 3D, no gradients, no shadows, no photo. Chinese text. Rounded corners ~6px.\n\nQuality: Professional infographic, crisp edges, perfect alignment.',
    sources: [
      { label: 'GitHub 提示词原文', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/京津冀平台ppt/03_费效一体化/prompts/component-a.md' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/京津冀平台ppt/03_费效一体化/prompts/component-a.md' },
    ],
    origin: 'mine',
  },
  {
    id: 'prompt-03-cb',
    layer: 'prompts',
    name: '协同效益评估维度图',
    oneLine: '03_费效一体化 · component-b · 完整英文提示词（可复制去生图）',
    source: 'PPT_Control/京津冀平台ppt/03_费效一体化/prompts/component-b.md',
    tags: ['提示词', '生图', '组件'],
    kind: 'text',
    swatch: { a: '#1C2833', b: '#2E86AB', fg: '#F4F6F6', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '组件 ID：component-b',
      '所属页：03_费效一体化',
      '画布 1792×1024（16:9），扁平矢量，无 3D/渐变/照片',
      '已按规范写满：色值 / 字号层级 / 间距 / 连接符号 / 禁止项',
    ],
    howto: '要画同类信息图时，复制这条提示词改数字和文案。',
    body: 'A clean synergy evaluation concept diagram. Canvas: 1792x1024 pixels (16:9).\n\nLayout: Two parallel evaluation dimension cards side by side at equal height, with a single result badge centered below spanning across both. Thin vertical connector lines from each card leading down to the badge.\n\nLeft card (AQB):\n- Rounded rectangle, blue #3B7DD8 fill, white text, ~42% canvas width\n- Top: yuan ¥ icon\n- Title: "AQB 空气质量效益" in bold white\n- Subtitle: "大气污染物减排的健康收益"\n\nRight card (CRB):\n- Rounded rectangle, green #4CAF50 fill, white text, ~42% canvas width\n- Top: CO2 molecule icon with downward arrow\n- Title: "CRB 碳减排效益" in bold white\n- Subtitle: "二氧化碳减排的碳社会成本"\n\nResult badge (centered below):\n- Dark #1C2833 with gold #D4A017 border 2.5pt\n- "SI 协同指数" in large bold gold\n- Formula: "SI = 1 − |nAQB − nCRB| / |nAQB + nCRB|" in white monospace\n- "[0, 1] · SI 越高 = 减污降碳协同性越强" in small gold\n\nStyle: Clean flat vector. Solid color fills. White background #FFFFFF. No 3D, no gradients, no shadows, no photo. Chinese text. Rounded corners ~8px.\n\nQuality: Professional infographic, crisp edges, perfect alignment.',
    sources: [
      { label: 'GitHub 提示词原文', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/京津冀平台ppt/03_费效一体化/prompts/component-b.md' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/京津冀平台ppt/03_费效一体化/prompts/component-b.md' },
    ],
    origin: 'mine',
  },
  {
    id: 'prompt-04-ca',
    layer: 'prompts',
    name: '减排路径优化——反算求解流程',
    oneLine: '04_减排路径优化 · component-a · 完整英文提示词（可复制去生图）',
    source: 'PPT_Control/京津冀平台ppt/04_减排路径优化/prompts/component-a.md',
    tags: ['提示词', '生图', '组件'],
    kind: 'text',
    swatch: { a: '#1C2833', b: '#2E86AB', fg: '#F4F6F6', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '组件 ID：component-a',
      '所属页：04_减排路径优化',
      '画布 1792×1024（16:9），扁平矢量，无 3D/渐变/照片',
      '已按规范写满：色值 / 字号层级 / 间距 / 连接符号 / 禁止项',
    ],
    howto: '要画同类信息图时，复制这条提示词改数字和文案。',
    body: 'A clean horizontal 3-stage pipeline diagram showing the inverse optimization workflow. Canvas: 1792x1024 pixels (16:9).\n\nThree rounded-rectangle stage cards arranged left to right in one horizontal row, evenly spaced, connected by thick right-pointing arrows (→). Each card is ~30% canvas width, centered vertically.\n\nStage 1 (left, blue #3B7DD8, white text):\n- Top: target/bullseye icon\n- Title: "目标设定"\n- Subtitle: "PM2.5/O3 浓度目标"\n- Bottom small text: "基准年差距分析"\n\nStage 2 (center, orange #E8913A, white text):\n- Top: DNA helix icon\n- Title: "GA 迭代寻优"\n- Subtitle: "种群20·迭代50代"\n- Middle detail box (lightened bg #F5A623):\n  "全部达标 → fitness=成本(越低越好)"\n  "未达标 → fitness=1+超标量/达标率²"\n  in small white text\n- Bottom: "达标优先 + 达标后选成本最低" in tiny white\n\nStage 3 (right, green #4CAF50, white text):\n- Top: podium/trophy icon\n- Title: "Top 方案输出"\n- Subtitle: "按成本升序排列"\n- Bottom small text: "成本最低 = 最优路径"\n\nArrows between cards: thick light-gray #BDC3C7, simple triangle arrowhead.\n\nBelow all three cards, a full-width annotation line in dark text: "未达标方案 fitness>1，天然排在所有达标方案之后 → 先保证空气质量合格，再挑成本最低的"\n\nStyle: Clean flat vector. Solid color fills. White background #FFFFFF. No 3D, no gradients, no shadows. Chinese text. Rounded corners ~8px.\n\nQuality: Professional infographic, crisp edges, perfect alignment.',
    sources: [
      { label: 'GitHub 提示词原文', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/京津冀平台ppt/04_减排路径优化/prompts/component-a.md' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/京津冀平台ppt/04_减排路径优化/prompts/component-a.md' },
    ],
    origin: 'mine',
  },
]

export const VISUAL_ENTRIES = [
  {
    id: 'vis-color',
    layer: 'visual',
    name: '配色（Swiss Style，单一强调色）',
    oneLine: '标题栏 #1C2833 / 背景 #F4F6F6 / 正文 #2C3E50 / 强调 #2E86AB / 辅助 #7F8C8D',
    source: 'PPT制作规范.md · 九、视觉规范',
    tags: ['视觉', '配色'],
    kind: 'text',
    swatch: { a: '#1C2833', b: '#2E86AB', fg: '#F4F6F6', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '标题栏背景 #1C2833 深灰蓝',
      '页面背景 #F4F6F6 浅灰白',
      '正文文字 #2C3E50 近黑',
      '强调色 #2E86AB 整份 deck 只用这一个，不混搭',
      '辅助文字 #7F8C8D 灰',
      '禁止：渐变、阴影、圆角；一页不混用多个强调色',
    ],
    howto: '定配色、审设计稿时用。',
    sources: [
      { label: 'GitHub 原文', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/PPT制作规范.md' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/PPT制作规范.md' },
    ],
    origin: 'mine',
  },
  {
    id: 'vis-type',
    layer: 'visual',
    name: '字体层级（越大越细、越小越粗）',
    oneLine: '≥28pt Light 大标题 / 18-24 副标题 / 14-18 正文 / 11-13 标注；投屏最小 11pt',
    source: 'PPT制作规范.md · 九、视觉规范',
    tags: ['视觉', '字体'],
    kind: 'text',
    swatch: { a: '#1C2833', b: '#2E86AB', fg: '#F4F6F6', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '≥28pt Regular/Light：页面大标题',
      '18-24pt Regular：副标题、章节标签',
      '14-18pt Regular：正文、列表',
      '11-13pt Regular/Bold：标注、脚注',
      '越大越细、越小越粗——大标题 Light，小标注 Bold',
      '投屏最小 11pt',
      '字体：微软雅黑（中文）+ Arial（数字/英文）',
    ],
    howto: '排版选字号字重时用。',
    sources: [
      { label: 'GitHub 原文', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/PPT制作规范.md' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/PPT制作规范.md' },
    ],
    origin: 'mine',
  },
  {
    id: 'vis-title',
    layer: 'visual',
    name: '标题规则（左对齐、≤12 字）',
    oneLine: '中文标题 ≤12 字/行，超了拆行或改写；不居中，左对齐更专业',
    source: 'PPT制作规范.md · 九、视觉规范',
    tags: ['视觉', '标题'],
    kind: 'text',
    swatch: { a: '#1C2833', b: '#2E86AB', fg: '#F4F6F6', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '中文标题 ≤12 字/行',
      '超了就拆行或改写',
      '标题不居中，左对齐更专业',
    ],
    howto: '写标题时控制字数和对齐。',
    sources: [
      { label: 'GitHub 原文', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/PPT制作规范.md' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/PPT制作规范.md' },
    ],
    origin: 'mine',
  },
  {
    id: 'vis-image',
    layer: 'visual',
    name: '图片规则（上限 3 张、常态 2 张）',
    oneLine: '框架页 1 张 / 成果页 ~2 张 / 问题页 0-1 张；每张意思不能重复；全部 16:9',
    source: 'PPT制作规范.md · 九、视觉规范',
    tags: ['视觉', '图片'],
    kind: 'text',
    swatch: { a: '#1C2833', b: '#2E86AB', fg: '#F4F6F6', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '框架/概念页 1 张：一张结构对比图讲清楚',
      '成果/数据页 ~2 张：每张讲不同维度',
      '问题/总结页 0~1 张：纯文字/表格更干净',
      '上限 3 张，常态 2 张——图越多焦点越散',
      '每张图表达的意思不能重复：图A和图B讲同一件事 → 砍一张',
      '所有生成图 16:9（1.75），放置时等比缩放居中',
    ],
    howto: '决定一页放几张图、砍不砍图时用。',
    sources: [
      { label: 'GitHub 原文', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/PPT制作规范.md' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/PPT制作规范.md' },
    ],
    origin: 'mine',
  },
]

export const TOOLS_ENTRIES = [
  {
    id: 'tool-assemble',
    layer: 'tools',
    name: 'assemble.py（指南→LLM→pptx）',
    oneLine: '读制作指南 → GPT 生成 python-pptx 代码 → 运行出 .pptx',
    source: 'PPT_Control/PPT组装工作台/assemble.py',
    tags: ['工具', '组装'],
    kind: 'text',
    swatch: { a: '#1C2833', b: '#2E86AB', fg: '#F4F6F6', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '用法：python assemble.py ../京津冀平台ppt/05_存在的问题/',
      '需要环境变量 GPT_API_KEY / GPT_BASE_URL',
      '默认模型 gpt-5.5（PPT_ASSEMBLE_MODEL 可改）',
      '自动找 *_PPT制作指南.md 和 component-*.png',
      '输出 {页面文件夹名}.pptx',
    ],
    howto: '要让 LLM 直接生成组装代码时用这个脚本。',
    sources: [
      { label: 'GitHub 上的 assemble.py', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/PPT组装工作台/assemble.py' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/PPT组装工作台/assemble.py' },
      { label: 'build_continuity_test.py', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/PPT组装工作台/build_continuity_test.py' },
      { label: 'build_zhiyin_editorial.py', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/PPT组装工作台/build_zhiyin_editorial.py' },
      { label: 'build_zhiyin_history.py', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/PPT组装工作台/build_zhiyin_history.py' },
    ],
    origin: 'mine',
  },
  {
    id: 'tool-generate',
    layer: 'tools',
    name: 'generate.py（提示词→生图）',
    oneLine: '扫制作指南的 @prompt:id → 读 prompts/*.md → GPT-Image2 → output/*.png',
    source: 'PPT_Control/生图工作台/generate.py',
    tags: ['工具', '生图'],
    kind: 'text',
    swatch: { a: '#1C2833', b: '#2E86AB', fg: '#F4F6F6', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      'python generate.py：扫描所有指南，列出每页需要哪些组件',
      'python generate.py --page 02：为第 2 页生图',
      'python generate.py --page 02 --dry-run：预览所有提示词',
      'python generate.py --all：批量生图',
      'python generate.py --component component-a：按组件 ID 直接生成',
    ],
    howto: '要批量出图时用。',
    sources: [
      { label: 'GitHub 上的 generate.py', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/生图工作台/generate.py' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/生图工作台/generate.py' },
      { label: '生图工作台 README', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/生图工作台/README.md' },
    ],
    origin: 'mine',
  },
]

export const OUTPUT_ENTRIES = [
  {
    id: 'out-知音漫客发展历史_5页',
    layer: 'output',
    name: '知音漫客发展历史_5页.pptx',
    oneLine: '成品 PPTX · 3051 KB',
    source: 'PPT_Control/output/知音漫客发展历史_5页.pptx',
    tags: ['成品', 'pptx'],
    kind: 'text',
    swatch: { a: '#F4F6F6', b: '#D5DBDB', fg: '#2C3E50', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '文件：知音漫客发展历史_5页.pptx',
      '大小：3051 KB',
      '可直接打开交付/复用',
    ],
    howto: '要看已完成的成品长什么样时用。',
    sources: [
      { label: 'GitHub 上的成品', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/output/知音漫客发展历史_5页.pptx' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/output/知音漫客发展历史_5页.pptx' },
    ],
    origin: 'mine',
  },
  {
    id: 'out-知音漫客发展历史_编辑设计版',
    layer: 'output',
    name: '知音漫客发展历史_编辑设计版.pptx',
    oneLine: '成品 PPTX · 7428 KB',
    source: 'PPT_Control/output/知音漫客发展历史_编辑设计版.pptx',
    tags: ['成品', 'pptx'],
    kind: 'text',
    swatch: { a: '#F4F6F6', b: '#D5DBDB', fg: '#2C3E50', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '文件：知音漫客发展历史_编辑设计版.pptx',
      '大小：7428 KB',
      '可直接打开交付/复用',
    ],
    howto: '要看已完成的成品长什么样时用。',
    sources: [
      { label: 'GitHub 上的成品', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/output/知音漫客发展历史_编辑设计版.pptx' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/output/知音漫客发展历史_编辑设计版.pptx' },
    ],
    origin: 'mine',
  },
  {
    id: 'out-知音漫客发展历史_视觉增强版',
    layer: 'output',
    name: '知音漫客发展历史_视觉增强版.pptx',
    oneLine: '成品 PPTX · 5035 KB',
    source: 'PPT_Control/output/知音漫客发展历史_视觉增强版.pptx',
    tags: ['成品', 'pptx'],
    kind: 'text',
    swatch: { a: '#F4F6F6', b: '#D5DBDB', fg: '#2C3E50', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '文件：知音漫客发展历史_视觉增强版.pptx',
      '大小：5035 KB',
      '可直接打开交付/复用',
    ],
    howto: '要看已完成的成品长什么样时用。',
    sources: [
      { label: 'GitHub 上的成品', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/output/知音漫客发展历史_视觉增强版.pptx' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/output/知音漫客发展历史_视觉增强版.pptx' },
    ],
    origin: 'mine',
  },
  {
    id: 'out-知音漫客发展历史_配图版',
    layer: 'output',
    name: '知音漫客发展历史_配图版.pptx',
    oneLine: '成品 PPTX · 5035 KB',
    source: 'PPT_Control/output/知音漫客发展历史_配图版.pptx',
    tags: ['成品', 'pptx'],
    kind: 'text',
    swatch: { a: '#F4F6F6', b: '#D5DBDB', fg: '#2C3E50', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '文件：知音漫客发展历史_配图版.pptx',
      '大小：5035 KB',
      '可直接打开交付/复用',
    ],
    howto: '要看已完成的成品长什么样时用。',
    sources: [
      { label: 'GitHub 上的成品', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/output/知音漫客发展历史_配图版.pptx' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/output/知音漫客发展历史_配图版.pptx' },
    ],
    origin: 'mine',
  },
  {
    id: 'out-风格连续性测试',
    layer: 'output',
    name: '风格连续性测试.pptx',
    oneLine: '成品 PPTX · 2210 KB',
    source: 'PPT_Control/output/风格连续性测试.pptx',
    tags: ['成品', 'pptx'],
    kind: 'text',
    swatch: { a: '#F4F6F6', b: '#D5DBDB', fg: '#2C3E50', accent: '#2E86AB', pattern: 'grid' },
    bullets: [
      '文件：风格连续性测试.pptx',
      '大小：2210 KB',
      '可直接打开交付/复用',
    ],
    howto: '要看已完成的成品长什么样时用。',
    sources: [
      { label: 'GitHub 上的成品', url: 'https://github.com/zhuobichen/PPT_Control/blob/main/output/风格连续性测试.pptx' },
      { label: '本地文件', path: 'D:/github_project/ZhaoWen_GitHub维护/PPT_Control/output/风格连续性测试.pptx' },
    ],
    origin: 'mine',
  },
]

export const LAYERS = [
  { id: 'spec', name: '制作规范', hint: '原则 / 目录 / 命名 / 指南 / 讲稿 / 提示词 / 组装 / 流程 / 叙事 / 检查', entries: SPEC_ENTRIES },
  { id: 'pages', name: '页面库', hint: '京津冀平台 4 个专题页：指南 + 讲稿 + 提示词 + 组件图 + pptx', entries: PAGES_ENTRIES },
  { id: 'prompts', name: '生图提示词', hint: '可直接复用的英文信息图提示词（含完整正文）', entries: PROMPTS_ENTRIES },
  { id: 'visual', name: '视觉规范', hint: 'Swiss Style 配色 / 字体层级 / 标题 / 图片规则', entries: VISUAL_ENTRIES },
  { id: 'tools', name: '工具链', hint: 'assemble.py 组装 / generate.py 生图', entries: TOOLS_ENTRIES },
  { id: 'output', name: '成品', hint: '已产出的 PPTX', entries: OUTPUT_ENTRIES },
]

export const ALL_ENTRIES = LAYERS.flatMap((l) => l.entries)

export const TAGS = [...new Set(ALL_ENTRIES.flatMap((e) => e.tags || []))].sort()

export function findEntry(id) { return ALL_ENTRIES.find((e) => e.id === id) || null }
export function layerOf(id) { return LAYERS.find((l) => l.entries.some((e) => e.id === id)) || null }

/** 引用给 AI 的索引（一行说清用哪条 + 完整规格入口） */
export function refOf(entry) {
  const layer = layerOf(entry.id)
  const lines = [`用 PPT 设计工作台里的「${entry.name}」（${layer ? layer.name : ''} · ${entry.id}），按这个来。`]
  const src = Array.isArray(entry.sources) ? entry.sources : []
  const cloud = src.find((s) => typeof s.url === 'string' && s.url !== '')
  const local = src.find((s) => typeof s.path === 'string' && s.path !== '')
  if (cloud) lines.push(`原始材料：${cloud.url}`)
  else if (local) lines.push(`本地文件：${local.path}`)
  lines.push(`要看完整规格：ppt_style op=get ${entry.id}`)
  return lines.join("\n")
}

/** 完整规格 */
export function specOf(entry) {
  const layer = layerOf(entry.id)
  const lines = [
    `【PPT 参考】${entry.name}（${layer ? layer.name : ''}）`,
    `一句话：${entry.oneLine}`,
    `出处：${entry.source}`,
    '', '要点：', ...(entry.bullets || []).map((b) => `  - ${b}`),
    '', `怎么用：${entry.howto}`,
  ]
  if (entry.body) lines.push('', '完整提示词：', entry.body)
  if (Array.isArray(entry.files) && entry.files.length) lines.push('', '文件：', ...entry.files.map((f) => `  - ${f}`))
  const src = Array.isArray(entry.sources) ? entry.sources : []
  if (src.length) lines.push('', '原始材料：', ...src.map((s) => `  - ${s.label}：${s.url || s.path}`))
  return lines.join("\n")
}
