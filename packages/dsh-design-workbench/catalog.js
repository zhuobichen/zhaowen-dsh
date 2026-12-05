import { MEMBERS } from './collections.js'

/**
 * 设计资料库 —— 五层：App 设计 / 前端设计 / 视频风格 / 代码生视频 / 漫画。
 *
 * 每一条都指到**本机真实存在的东西**（路径可点开核对），少数是外部方法层
 * （huashu-design 的 App 范式），会明确写来源 URL，不冒充本机资产。
 *
 * 字段约定：
 *   kind    —— image（有封面图）/ tokens（用同一块迷你界面换皮预览）/ text（只有文字卡）
 *   cover   —— 绝对路径，由 /design-workbench/cover/<id> 提供给面板（白名单，只认本文件里写的）
 *   style   —— kind=tokens 时的样式对象（颜色/圆角/密度…），见下方 STYLES
 *   prompt  —— 「引用给 AI」的正文，点一下整段复制走
 */

/** 规格页只留一句要求；详细数值都在上面，不重复啰嗦。 */
const ASK = '按上面这套来就行；要新颜色/新档位先问我。'

/**
 * 「漫画」层引用的两套外部风格库装在哪。
 *
 * 它们不是本仓库的东西，是本地参考副本（约 740 MB），所以目录位置可以换：
 *   - 默认 D:/github_project/ZhaoWen_GitHub维护/code-to-film
 *   - 用环境变量 DESIGN_COMIC_SRC 指到别处即可（封面、本地副本链接、云端映射都跟着走）
 *   - 丢了就用 `node scripts/fetch-libs.mjs` 重新拉回来
 */
const COMIC_SRC = process.env.DESIGN_COMIC_SRC || 'D:/github_project/ZhaoWen_GitHub维护/code-to-film'
const LEMO = COMIC_SRC + '/lemo-opuscar/styles'
const MG15 = COMIC_SRC + '/mg-styles-15'

/** 八种前端样式（量自本机代码，见 README「怎么量出来的」）。 */
export const STYLES = [
  {
    id: 'dsh-native',
    name: 'DSH 原生基线',
    oneLine: '全部走宿主语义变量，深浅色自动跟着主题走',
    source: 'packages/dsh-image-gen/client/client.js · packages/dsh-deliverables-index/client/client.js',
    tags: ['稳妥', '跟随主题', '零维护'],
    layout: 'panel',
    colors: { bg: '#ffffff', surface: '#f7f7f8', text: '#1b1b1b', muted: '#8a8a8a', border: 'rgba(0,0,0,0.10)', accent: '#4d6bfe', accentSoft: 'rgba(77,107,254,0.12)', ok: '#22c55e', warn: '#f59e0b', danger: '#d97070' },
    shape: { radius: '8px', radiusSm: '6px', shadow: 'none', font: 'inherit', mono: 'ui-monospace, Consolas, monospace', density: 8 },
    craft: ['1px 描边分层，不靠阴影', '状态色只出现在文字/圆点上'],
    when: '新面板、工具卡片、任何要跟着深浅主题自动变的地方',
    avoid: '需要一眼抓住的强视觉主张时（它太中性）',
    tokens: ['background: var(--dsw-alias-bg-base)', 'color: var(--dsw-alias-label-primary)', 'border: 1px solid var(--dsw-alias-border-l2)', 'border-radius: 8px', '强调色: var(--dsw-alias-brand-primary)（实测 #4d6bfe）'],
  },
  {
    id: 'dash-compact',
    name: '紧凑仪表盘',
    oneLine: '等宽数字 + pill 标签 + 虚线分隔，一屏塞下最多信息',
    source: 'packages/dsh-mowan-console/client.js（破甲工作台）',
    tags: ['仪表盘', '高密度', '日志感'],
    layout: 'dashboard',
    colors: { bg: '#ffffff', surface: 'rgba(0,0,0,0.02)', text: '#1b1b1b', muted: '#8a8a8a', border: 'rgba(0,0,0,0.12)', accent: '#4d6bfe', accentSoft: 'rgba(77,107,254,0.10)', ok: '#22c55e', warn: '#f59e0b', danger: '#ef4444' },
    shape: { radius: '8px', radiusSm: '6px', shadow: 'none', font: 'inherit', mono: 'ui-monospace, Consolas, monospace', density: 6 },
    craft: ['卡片 8px、按钮 6px、标签 999px 三档圆角', '数字与 id 一律等宽 11.5–12px', '行分隔用 dashed 1px，不用整块阴影'],
    when: '状态面板、日志流、规则列表、任何「一眼看全」的运维界面',
    avoid: '营销页、需要呼吸感的阅读界面',
    tokens: ['--r-card: 8px; --r-btn: 6px; --r-pill: 999px', 'font-size: 13px（正文）/ 15px（标题）/ 11.5–12px（等宽数字）', '数字: font-family: ui-monospace, Consolas, monospace', '行分隔: border-bottom: 1px dashed var(--dsw-alias-border-l2)', '无 box-shadow'],
  },
  {
    id: 'float-panel',
    name: '悬浮面板',
    oneLine: '小圆角 + 双层投影，像浮在内容上面的一块玻璃纸',
    source: 'packages/dsh-deliverables-index/client/client.js（文档总览）',
    tags: ['悬浮', '轻量', '小字'],
    layout: 'panel',
    colors: { bg: '#ffffff', surface: '#ffffff', text: '#1b1b1b', muted: '#8a8a8a', border: 'rgba(0,0,0,0.08)', accent: '#4d6bfe', accentSoft: 'rgba(77,107,254,0.10)', ok: '#22c55e', warn: '#f59e0b', danger: '#b4342f' },
    shape: { radius: '7px', radiusSm: '6px', shadow: '0 2px 10px rgba(0,0,0,.12), 0 12px 40px rgba(0,0,0,.16)', font: 'inherit', mono: 'ui-monospace, Consolas, monospace', density: 7 },
    craft: ['近景 + 远景两层阴影，别只写一个', '正文 10–12px，克制到近于元信息', '只在标题上用品牌色'],
    when: '悬浮卡、右下角小面板、抽屉旁边的浮动层',
    avoid: '深色底（双层黑影会糊成一片）',
    tokens: ['box-shadow: 0 2px 10px rgba(0,0,0,.12), 0 12px 40px rgba(0,0,0,.16)', 'border-radius: 7px（小元素 6px）', 'font-size: 12px / 辅助 10–11px', '强调: #4d6bfe'],
  },
  {
    id: 'drawer',
    name: '侧滑抽屉',
    oneLine: '8px 圆角 + 朝左的大投影，滑出来时不盖住主内容的重心',
    source: 'packages/dsh-novel-pane/client/client.js（读书窗格）',
    tags: ['抽屉', '大留白', '阅读'],
    layout: 'drawer',
    colors: { bg: '#fbfbfc', surface: '#ffffff', text: '#1b1b1b', muted: '#8a8a8a', border: 'rgba(0,0,0,0.08)', accent: '#4d6bfe', accentSoft: 'rgba(77,107,254,0.10)', ok: '#22c55e', warn: '#f59e0b', danger: '#d97070' },
    shape: { radius: '8px', radiusSm: '7px', shadow: '-14px 0 36px rgba(0,0,0,.07), -1px 0 0 rgba(0,0,0,.02)', font: 'inherit', mono: 'ui-monospace, Consolas, monospace', density: 10 },
    craft: ['投影只朝一个方向（负 x），另一侧用 1px 细线压边', '行高与段落间距放大，密度别学仪表盘', '标题 13–14px，正文 12–13px'],
    when: '阅读、长文、需要和主对话并排看的侧栏',
    avoid: '信息密度优先的后台面板',
    tokens: ['box-shadow: -14px 0 36px rgba(0,0,0,.07), -1px 0 0 rgba(0,0,0,.02)', 'border-radius: 8px（内侧元素 7px）', '留白: 上下 10px 起，别压到 6px'],
  },
  {
    id: 'glass-dark',
    name: '暗色玻璃卡',
    oneLine: '黑底 + 1px 内高光 + 大投影，小面积用在对话里最抓眼',
    source: 'packages/dsh-agent-supervisor/client/client.js（主管面板）',
    tags: ['暗色', '玻璃', '卡片'],
    layout: 'glass',
    colors: { bg: '#141416', surface: 'rgba(255,255,255,0.04)', text: '#f2f2f2', muted: 'rgba(255,255,255,0.55)', border: 'rgba(255,255,255,0.16)', accent: '#4d6bfe', accentSoft: 'rgba(77,107,254,0.20)', ok: '#22c55e', warn: '#f59e0b', danger: '#c0504d' },
    shape: { radius: '12px', radiusSm: '10px', shadow: 'inset 0 0 0 1px rgba(255,255,255,.16), 0 8px 22px rgba(0,0,0,.32)', font: 'inherit', mono: 'ui-monospace, Consolas, monospace', density: 9 },
    craft: ['用 inset 1px 高光替代描边，边缘才「立」得起来', '投影要到 22–26px 才够沉', '头像/状态点用 50% 圆'],
    when: '对话里的单张卡片、状态卡、需要跳出来的小面板',
    avoid: '整页铺开（大面积暗色在浅色主题里会显得突兀）',
    tokens: ['box-shadow: inset 0 0 0 1px rgba(255,255,255,.16), 0 8px 22px rgba(0,0,0,.32)', 'background: #141416（或 rgba(20,20,22,.92) + backdrop-filter: blur(12px)）', 'border-radius: 12px（内层 10px）', '正文 #f2f2f2，次要 rgba(255,255,255,.55)'],
  },
  {
    id: 'kaguya-sky',
    name: '冷蓝绘本',
    oneLine: '近白蓝底 + 深海蓝强调色，安静、干净、不抢话',
    source: 'packages/dsh-theme-kaguya-hime/client.js（超时空辉夜姬主题的 token 表）',
    tags: ['浅色', '冷调', '主题级'],
    layout: 'panel',
    colors: { bg: '#f5f8fe', surface: '#ffffff', text: '#14243f', muted: '#68799a', border: 'rgba(43,95,168,0.14)', accent: '#2b5fa8', accentSoft: 'rgba(43,95,168,0.12)', ok: '#22c55e', warn: '#f59e0b', danger: '#b4342f' },
    shape: { radius: '8px', radiusSm: '6px', shadow: '0 1px 2px rgba(20,36,63,.18)', font: 'inherit', mono: 'ui-monospace, Consolas, monospace', density: 8 },
    craft: ['底色 #F5F8FE 不要用纯白，纯白会显得刺', '描边用品牌色的低透明度 rgba(43,95,168,.14)', '三档文字色 #14243F / #42546F / #68799A'],
    when: '整站/整主题换肤，或想让面板安静下来的时候',
    avoid: '需要高对比警示的运维面板（它的语义色偏淡）',
    tokens: ['--bg-base: #F5F8FE; --bg-layer-1: #FFFFFF; --bg-layer-2: #F2F6FD', '--label-primary: #14243F; --label-secondary: #42546F; --label-tertiary: #68799A', '--brand-primary: #2B5FA8', '--border-l2: rgba(43,95,168,0.14)', '--shadow-1: 0 1px 2px rgba(20,36,63,.18)'],
  },
  {
    id: 'mono-timeline',
    name: '等宽时间线',
    oneLine: '全等宽字 + 语义色圆点 + 虚线行，像 tail -f 但看得懂',
    source: 'dsh/home/plugins/dsh-qq-panel/client.js（QQ 纪实）',
    tags: ['时间线', '等宽', '审计'],
    layout: 'timeline',
    colors: { bg: '#ffffff', surface: 'rgba(0,0,0,0.02)', text: '#1b1b1b', muted: '#8a8a8a', border: 'rgba(0,0,0,0.12)', accent: '#4d6bfe', accentSoft: 'rgba(77,107,254,0.10)', ok: '#22c55e', warn: '#f59e0b', danger: '#ef4444' },
    shape: { radius: '7px', radiusSm: '6px', shadow: 'none', font: 'ui-monospace, Menlo, Consolas, monospace', mono: 'ui-monospace, Menlo, Consolas, monospace', density: 6 },
    craft: ['全等宽，但标题允许 15px 破一下', '语义色只染文字与圆点，不染整行背景', '长文本必须 ellipsis，不许换行撑高'],
    when: '聊天记录、审计日志、事件流水、任何按时间读的东西',
    avoid: '表单与设置页（等宽字读中文正文很累）',
    tokens: ['font-family: ui-monospace, Menlo, Consolas, monospace', 'font-size: 12px（正文）/ 11px（时间戳）/ 15px（标题例外）', '语义色: 成功 #22c55e / 警示 #f59e0b / 错误 #ef4444', '行: 6px 上下内边距 + 1px dashed 分隔'],
  },
  {
    id: 'mini-row',
    name: '极简单行',
    oneLine: '一行、无圆角、无边框，只有 tertiary 文字和一个 pill',
    source: 'packages/dsh-moon-band/client/client.js + packages/dsh-balance/client/client.js',
    tags: ['极简', '常驻', '零打扰'],
    layout: 'row',
    colors: { bg: 'transparent', surface: 'transparent', text: '#8a8a8a', muted: '#9a9a9a', border: 'rgba(0,0,0,0.08)', accent: '#4d6bfe', accentSoft: 'rgba(77,107,254,0.10)', ok: '#22c55e', warn: '#f59e0b', danger: '#d97070' },
    shape: { radius: '0', radiusSm: '999px', shadow: 'none', font: 'inherit', mono: 'ui-monospace, Consolas, monospace', density: 2 },
    craft: ['整行只用 tertiary 文字色，hover 才提亮', '唯一允许的圆角是 999px 的小 pill', '低于 12px 的字别用，会糊'],
    when: '输入框上方/下方常驻的一行信息（余额、月相、状态）',
    avoid: '任何需要点击多处的场景',
    tokens: ['color: var(--dsw-alias-label-tertiary)（实测 #8a8a8a）', 'font-size: 12px；唯一圆角 999px（小 pill）', '无 border / 无 shadow / 背景透明'],
  },
]

/** 前端层里那 8 条由 style 派生，避免两处写两遍。 */
function styleEntries() {
  return STYLES.map((s) => ({
    id: s.id,
    layer: 'frontend',
    name: s.name,
    oneLine: s.oneLine,
    source: s.source,
    tags: s.tags,
    kind: 'tokens',
    style: s,
    bullets: s.craft,
    howto: `做前端/面板时按这套 token 来（圆角 ${s.shape.radius}、密度 ${s.shape.density}px、投影 ${s.shape.shadow}）。`,
  }))
}

const APP_ENTRIES = [
  {
    id: 'app-huasu-paradigms',
    name: 'huashu-design 3.4 · 八条 App 界面范式',
    oneLine: '先定「这个 App 管的事在现实里长什么样」，再画屏——八条界面范式各带样张',
    source: 'https://github.com/alchaincyf/huashu-design（3.4 新增 App 原型范式，走查两届 App Store Awards 的 90 个入围作品提炼）',
    tags: ['方法层', 'App 原型', '范式'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/sheet-paradigm.jpg',
    bullets: [
      '界面即世界：主屏就是这件事发生的地方，不是一张带卡片的白底',
      '签名物件：给这个 App 造一个只有它有的可视物（仪表/册页/容器），而不是通用图标',
      '时间有形状：把进度、等待、推移画成看得见的形状',
      '先量数字再动手：看原图、量间距与字号，只借机制不借外衣',
      '该是图的地方放真图（截图/实物/生成图），不拿 emoji 和灰块顶替',
    ],
    howto: '要做 App 原型/移动端界面时，先按这八条各写一句「这个 App 的现实对应物是什么」，再挑一条当主范式，别四条都用。',
  },
  {
    id: 'app-mapmate',
    name: 'MapMate · 会说话的手机地图',
    oneLine: '高德地图 + 语音 Agent 的导航 App：说一句「导航到广州塔」就规划路线、沿途播报',
    source: 'D:/Android/MapMate/MapMate（README 里有主界面与导航模式截图）',
    tags: ['Android', '地图', '语音'],
    kind: 'image',
    cover: 'D:/Android/MapMate/MapMate/docs/screenshot-main.png',
    bullets: [
      '主界面重心是定位箭头，地图铺满、控件浮在角落',
      '导航态换成「路线 + 转向提示」的信息层级，不堆按钮',
      '语音交互做成一问一答的底部抽屉，不打断地图',
    ],
    howto: '要做地图/位置类 App 时借它的「地图铺底 + 角落浮控件」结构；配色与字体按新题材重来。',
  },
  {
    id: 'app-videoquiz',
    name: 'VideoQuiz · 视频成卷',
    oneLine: '把一段拍试卷的视频，变成可作答的题目与答案——Android 端 + 本机 OCR 桥',
    source: 'D:/Android/MapMate/VideoQuiz · /d/github_project/ZhaoWen_GitHub维护/AndroidApps-apk/VideoQuiz-1.4-debug.apk',
    tags: ['Android', '工具型', '拍摄流'],
    kind: 'text',
    bullets: [
      '拍摄 → 抽帧 → 透视校正 → OCR → 结构化，每步都要给可见进度',
      '结果页优先「题目清单 + 逐题展开」，不是一张大图',
      '失败态要能只重拍某一页，不回退整卷',
    ],
    howto: '做「拍摄 → 识别 → 结构化结果」这类工具 App 时借它的进度与失败态设计。',
  },
  {
    id: 'app-huajing',
    name: 'Q 版桌宠（HuaJing）',
    oneLine: 'PyQt5 桌宠：序列帧长图驱动，压扁/拉伸都按 Sprite Sheet 走',
    source: 'D:/github_project/ZhaoWen_GitHub维护/HuaJing/pet-app',
    tags: ['桌面', '像素/卡通', '动效'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/HuaJing/pet-app/assets/happy.png',
    bullets: [
      '角色只用几个状态帧（idle/happy/wave），靠切换节奏出「活」的感觉',
      '窗口透明 + 置顶，交互区只留角色本身',
    ],
    howto: '做小工具/桌宠的可爱向界面时借它的「状态帧 + 少控件」思路。',
  },
  {
    id: 'app-ember',
    name: '余烬 Ember · 人生纪念碑',
    oneLine: '从一个人的聊天记录里，AI 生成一座属于他的人生纪念碑',
    source: 'D:/github_project/ZhaoWen_GitHub维护/Ember',
    tags: ['概念 App', '叙事', '情感'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/Ember/assets/logo.png',
    bullets: ['一个页面只讲一件事，长滚动叙事', '深色底 + 单一暖色点缀（余烬感）'],
    howto: '做叙事型/纪念型页面时借它的「深底 + 单色点缀 + 一屏一事」节奏。',
  },
  {
    id: 'app-aurowendao',
    name: 'AuroWendao · 长篇小说写作系统',
    oneLine: '融合六个开源项目的写作引擎：记忆与一致性做骨架，叙事结构做灵魂',
    source: 'D:/github_project/ZhaoWen_GitHub维护/AuroWendao/aurowendao-design.md',
    tags: ['产品设计', '文档', '架构'],
    kind: 'text',
    bullets: [
      '设计文档先讲「为什么是这六个东西」，再讲功能',
      '把「记忆 / 一致性 / 多粒度生成 / 质量闭环」拆成四条并列的骨架',
    ],
    howto: '写产品设计文档时借它的结构：先竞品态势，再四大能力骨架，最后才到功能清单。',
  },
  {
    id: 'app-desktopjelly',
    name: 'DesktopJelly · 桌面图标弹弹弹',
    oneLine: '让 Windows 桌面图标像软糖一样循环伸缩：底部固定，压扁变宽、拉高变窄',
    source: 'D:/github_project/ZhaoWen_GitHub维护/DesktopJelly（C# + WinForms + 原生窗口接口）',
    tags: ['桌面', '交互点子', '动效'],
    kind: 'text',
    bullets: ['一句话就能说清的物理隐喻（软糖），全部交互围绕它', '托盘常驻，参数只暴露速度/幅度/帧率三个'],
    howto: '做「一个物理隐喻撑起整个交互」的小工具时，借它只暴露三个参数的克制。',
  },
]

const FRONTEND_EXTRA = [
  {
    id: 'fe-kaguya-theme',
    name: '超时空辉夜姬皮肤（完整主题）',
    oneLine: '蜡笔绘本背景 + Q 版八千代头像 + TSUKUYOMI STAGE 字标，只换颜色 token 不动布局',
    source: 'packages/dsh-theme-kaguya-hime（assets/backdrop-crayon-v8.png 等）',
    tags: ['主题', '浅色', '二次元'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/zhaowen-dsh/packages/dsh-theme-kaguya-hime/assets/backdrop-crayon-v8.png',
    bullets: ['皮肤只动 token，布局一行不改 —— 换肤才不会牵连结构', '背景用低对比手绘纹理，正文仍然要 ≥4.5:1'],
    howto: '做主题/换肤时借它的「只换 token」边界；背景图永远压到不抢正文。',
  },
  {
    id: 'fe-whalegirl',
    name: '鲸鱼娘主题（第三方皮肤）',
    oneLine: '蓝白水感的整套皮肤，含背景图与预览图',
    source: 'dsh/home/profiles/web/node_modules/dsh-theme-whalegirl（assets/background.jpg、assets/previews）',
    tags: ['主题', '第三方', '蓝白'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/dsh/home/profiles/web/node_modules/dsh-theme-whalegirl/assets/background.jpg',
    bullets: ['大面积浅蓝渐变 + 白卡，靠水的质感而不是装饰贴图', '强调色只用一个深蓝'],
    howto: '做蓝白/水感界面时借它的底色层次；不要叠太多装饰元素。',
  },
  {
    id: 'fe-wesight-qa',
    name: 'WeSight 主题与皮肤设计 QA',
    oneLine: '拿设计源图和实现截图逐项对照的 QA 文档：间距、字号、色值、圆角一条条核',
    source: 'D:/github_project/ZhaoWen_GitHub维护/wesight/design-qa.md · dmg-design-qa.md',
    tags: ['设计 QA', '对照', '方法'],
    kind: 'text',
    bullets: ['先把「对照基准」写成两张图（源图 / 实现截图），再逐项列差异', '差异要写成可执行的修正值，不写「看起来不太对」'],
    howto: '交付前做设计走查时按这个格式写：基准图 + 逐项差异 + 修正值。',
  },
]

const VIDEO_ENTRIES = [
  {
    id: 'vid-sweety-handdraw',
    name: '手绘口播（sweety-handdraw-video）',
    oneLine: '给一个主题或一篇文章，做成「边画边讲」的有声视频：先出线稿、按模块描线、马克笔上色、配音逐句对齐',
    source: 'https://github.com/threerocks/sweety-handdraw-video',
    tags: ['视频风格', '手绘', '口播', 'skill'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/vid-sweety-handdraw.jpg',
    bullets: [
      '先线稿后上色：笔先起形 → 按模块描线 → 橡皮擦掉起形 → 再由浅到深马克笔上色，墨线有压感',
      '旁白先行：先写完整口播稿 → 按段落生成配音 → 画面按**真实时间戳**对齐，不手写时间轴',
      '有门禁：按实际配音算时长预算，笔忙占比 ≤70%，单幅停留 ≥1 秒；出图前先过「可画性」检查',
      '默认竖屏 1280×1920 / 30fps；六款声音、六种手臂（含仅笔不露手），水印自动避开画面',
    ],
    howto: '做知识科普、故事讲述、文章转视频；它是 Skill 形态（不是库），需要 Claude Code / Codex 宿主，官方只承诺 macOS / Linux。',
    sources: [
      { label: '云端仓库（★ 1.3k）', url: 'https://github.com/threerocks/sweety-handdraw-video' },
      { label: '本地副本', path: 'D:/github_project/ZhaoWen_GitHub维护/code-to-film/sweety-handdraw-video' },
      { label: '封面（README 样片）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/vid-sweety-handdraw.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'vid-bv-ref',
    name: 'BV1KHaG6bEb9 复刻 · 洗衣机鲸鱼娘',
    oneLine: '10.07 秒竖屏 AI 短片：同一角色、固定机位、单镜到底——先有角色参考再生成',
    source: 'D:/github_project/ZhaoWen_GitHub维护/_videos/BV1KHaG6bEb9.mp4 · _tools/doubao-video/（参考图 + 首帧 + 成片）',
    tags: ['AI 短片', '竖屏', '角色一致性'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_tools/doubao-video/01-first-frame.png',
    bullets: [
      '复刻角色的前提是拿到**角色参考图**，纯文字提示词守不住脸和服装',
      '10 秒只讲一个动作（随滚筒旋转 → 贴近玻璃 → 眨眼歪头）',
      '镜头固定，靠主体运动制造时间感',
    ],
    howto: '要做角色向短片时：先定参考图，再写「镜头固定 + 一个连续动作 + 结尾停在哪一帧」。',
  },
  {
    id: 'vid-rea-video',
    name: 'rea-video · 视频逆向拆解',
    oneLine: '逐镜头判断实拍/AI/3D/代码渲染，产出带证据的 report.html 与复刻方案',
    source: 'D:/github_project/ZhaoWen_GitHub维护/rea-video（skill + CLI，插件为 packages/dsh-rea-video）',
    tags: ['方法', '拆解', '复刻'],
    kind: 'text',
    bullets: ['先拆镜头再谈风格：每个镜头标素材类型 + 运镜 + 转场', '证据落在帧号/时间码上，不写「看起来像 AI」'],
    howto: '给我一条参考视频时，先跑 rea-video 拆解，再按它的分镜表挑一条风格往下做。',
  },
  {
    id: 'vid-carl-flat',
    name: '扁平矢量（flat-vector）',
    oneLine: '纯色块 + 粗描边 + 无渐变，动效靠位移与缩放，不靠光影',
    source: 'D:/github_project/ZhaoWen_GitHub维护/agent-skills/carl-motion/scenes/flat-vector',
    tags: ['动效风格', '矢量', '通用'],
    kind: 'demo',
    bullets: ['颜色 ≤ 5 个纯色，线条统一粗细', '镜头只做 pan/zoom，元素分批入场'],
    howto: '要做概念讲解/流程演示动画时用这套：纯色块 + 分批入场，别加投影和渐变。',
  },
  {
    id: 'vid-carl-ink',
    name: '中国水墨（chinese-ink-wash）',
    oneLine: '墨色浓淡 + 晕染扩散，转场用「一笔扫过」而不是切',
    source: 'D:/github_project/ZhaoWen_GitHub维护/agent-skills/carl-motion/scenes/chinese-ink-wash',
    tags: ['动效风格', '国风', '晕染'],
    kind: 'demo',
    bullets: ['只在黑白灰里做层次，最多一点赭石', '入场用墨迹扩散，出场用飞白'],
    howto: '做国风/文化类片头时用；别把水墨和发光特效混用。',
  },
  {
    id: 'vid-carl-clay',
    name: '黏土定格（claymation）',
    oneLine: '哑光材质 + 指纹瑕疵 + 12fps 顿挫，暖光从侧上方来',
    source: 'D:/github_project/ZhaoWen_GitHub维护/agent-skills/carl-motion/scenes/claymation',
    tags: ['动效风格', '定格', '材质'],
    kind: 'demo',
    bullets: ['帧率故意压到 12–15，抖动是特征不是缺陷', '材质要哑光，高光点很小'],
    howto: '做手作/童趣题材时用；真实感来自瑕疵，不要磨平。',
  },
  {
    id: 'vid-carl-blueprint',
    name: '技术蓝图（blueprint）',
    oneLine: '深蓝底 + 白色细线 + 网格与标注，像工程图在动',
    source: 'D:/github_project/ZhaoWen_GitHub维护/agent-skills/carl-motion/scenes/blueprint',
    tags: ['动效风格', '技术感', '线稿'],
    kind: 'demo',
    bullets: ['线宽 ≤ 2px，标注带引线', '动效是「逐段绘制」而不是整块淡入'],
    howto: '讲原理/结构时用：先画骨架再逐段描出来。',
  },
  {
    id: 'vid-carl-exploded',
    name: '爆炸视图（exploded-view）',
    oneLine: '部件沿轴分离再合拢，交代「里面有什么」',
    source: 'D:/github_project/ZhaoWen_GitHub维护/agent-skills/carl-motion/scenes/exploded-view',
    tags: ['动效风格', '产品演示', '结构'],
    kind: 'demo',
    bullets: ['分离距离按部件重要性分级，不要等距', '合拢前留 0.3s 静止让人看清'],
    howto: '做产品结构/拆解演示时用；分离和合拢各留一次静止。',
  },
  {
    id: 'vid-carl-brick',
    name: '积木玩具（brick-toy）',
    oneLine: '塑料反光 + 凸点细节 + 一块块拼起来，量大但节奏清楚',
    source: 'D:/github_project/ZhaoWen_GitHub维护/agent-skills/carl-motion/scenes/brick-toy',
    tags: ['动效风格', '玩具', '拼装'],
    kind: 'demo',
    bullets: ['拼装顺序要有逻辑（先底再上），不能随机落块', '每块落位给一个小回弹'],
    howto: '做「从零搭起来」的叙事时用；落块顺序要能讲通。',
  },
  {
    id: 'vid-carl-glass',
    name: '玻璃拟态 UI 动效（glassmorphism-ui）',
    oneLine: '毛玻璃卡片在渐变背景上漂浮，焦点靠模糊与高光转移',
    source: 'D:/github_project/ZhaoWen_GitHub维护/agent-skills/carl-motion/scenes/glassmorphism-ui',
    tags: ['动效风格', 'UI 演示', '玻璃'],
    kind: 'demo',
    bullets: ['背景必须有内容，否则模糊没意义', '同一屏最多两层玻璃，再多就糊'],
    howto: '做产品 UI 演示动效时用；背景要真有点东西在动。',
  },
  {
    id: 'vid-carl-huashu',
    name: '花叔风人像（huashu-portraits）',
    oneLine: '半调网点 + 双色套印的人像处理，静态图也能当封面',
    source: 'D:/github_project/ZhaoWen_GitHub维护/agent-skills/carl-motion/scenes/huashu-portraits',
    tags: ['动效风格', '人像', '印刷感'],
    kind: 'demo',
    bullets: ['两色套印（深色 + 一个亮色），网点大小随明暗变化', '人像只保留轮廓与关键阴影'],
    howto: '做人物封面/访谈片头时用；网点密度是调性开关。',
  },
]


/**
 * ── huashu-design（花叔）风格库 ─────────────────────────────────────
 * 92 种风格：网页 20 / PPT 20 / 信息图 20 / App 12 / 中文与东亚 12 / 小红书 8。
 * 这里收 6 条分区总览 + 一批有代表性的单条；样张直接引 GitHub 上的 jpg（远程，不落盘）。
 * 源：https://github.com/alchaincyf/huashu-design · references/design-styles.md
 */
const HD = 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens'
const HD_REF = 'huashu-design · references/design-styles.md'

const HUASHU_APP = [
  {
    id: 'app-huasu-app-zone',
    layer: 'app',
    name: 'huashu · App 风格库 12 种',
    oneLine: '按「这个 App 管的事在现实里长什么样」建屏：硬件面板 / 液态玻璃 / 玩味 3D / 友好金融 / 专业相机 / 地形工具 / 瀑布流 / 命令面板 / 健康色码 / 原生精修 / 柔和鼓励 / 编辑阅读',
    source: 'huashu-design · assets/style-specimens/app（12 张样张）',
    tags: ['方法层', 'App 风格库', '12 种'],
    kind: 'image',
    coverUrl: HD + '/app/01-hardware-panel.jpg',
    bullets: ['每条都带样张，先看图再读文字', '样张是「展示板」：2–3 块手机屏，构图本身也是示范', '挑一条当主范式，别把四条缝在一起'],
    howto: '做 App 原型时先在这一区挑一个风格，再去看对应细节；库里每条都写了纯 HTML 的还原度。',
    origin: 'referenced',
  },
  {
    id: 'app-huasu-hardware-panel',
    layer: 'app',
    name: '硬件面板（Teenage Engineering 式）',
    oneLine: '近黑屏 + 信号橙 + 米灰按键，点阵读数、方格按键阵列、丝印标签',
    source: 'huashu · style-specimens/app/01-hardware-panel.jpg（参考 OP-1 / EP-133）',
    tags: ['App 风格', '工具类', '点阵'],
    kind: 'image',
    coverUrl: HD + '/app/01-hardware-panel.jpg',
    bullets: ['橙色只给「当前激活」，别满屏刷', '按键用 inset 底边阴影表达「压下去的厚度」', '点阵字做读数，标签全大写 + 宽字距'],
    howto: '音频/创作/极客小工具类 App 用这套；纯 CSS 可还原 85%。',
    origin: 'referenced',
  },
  {
    id: 'app-huasu-liquid-glass',
    layer: 'app',
    name: '液态玻璃（iOS 26 语言）',
    oneLine: '内容铺满全屏，控件是半透明白玻璃胶囊，浮在内容上',
    source: 'huashu · style-specimens/app/02-liquid-glass.jpg（参考 Apple Liquid Glass）',
    tags: ['App 风格', '玻璃', '原生感'],
    kind: 'image',
    coverUrl: HD + '/app/02-liquid-glass.jpg',
    bullets: ['背景必须有色彩层次，玻璃才看得出来；纯色底上等于灰块', 'backdrop-filter: blur(22px) saturate(180%) 是核心', '标签栏做成悬浮胶囊，不是贴底整条'],
    howto: '天气/运动/媒体类要「内容为主、控件悬浮」时用；折射光效 CSS 做不到，降级为高光描边并在产出里说明。',
    origin: 'referenced',
  },
  {
    id: 'app-huasu-friendly-fintech',
    layer: 'app',
    name: '友好金融（Monzo 式）',
    oneLine: '珊瑚红满铺顶部 + 白色大圆角面板抬起，余额大字 + 胶囊按钮 + 彩色「罐子」',
    source: 'huashu · style-specimens/app/04-friendly-fintech.jpg（参考 Monzo）',
    tags: ['App 风格', '金融', '大圆角'],
    kind: 'image',
    coverUrl: HD + '/app/04-friendly-fintech.jpg',
    bullets: ['圆角 28–34px，两列罐子方块', '余额 58px 以上粗体，口语化小标题', '图标不用画：单字 + 同色系深浅底'],
    howto: '把「严肃的钱」说得亲切时用；纯 CSS 可 1:1 还原。',
    origin: 'referenced',
  },
  {
    id: 'app-huasu-native-polish',
    layer: 'app',
    name: '原生精修（Things 3 式）',
    oneLine: '纯白 + 近黑 + 一个蓝，勾选框、缩进发丝线、浮起任务卡',
    source: 'huashu · style-specimens/app/10-native-polish.jpg（参考 Things 3）',
    tags: ['App 风格', '效率', '安静'],
    kind: 'image',
    coverUrl: HD + '/app/10-native-polish.jpg',
    bullets: ['行分隔线从复选框右侧起（缩进发丝线）', '任务展开成带大阴影的浮起卡片', '蓝色只给勾选、链接、加号'],
    howto: '任务/笔记/日程这类「用久了不累」的工具；纯 CSS 可还原 95%。',
    origin: 'referenced',
  },
]

const HUASHU_FRONTEND = [
  {
    id: 'fe-huasu-web-zone',
    layer: 'frontend',
    name: 'huashu · 网页风格库 20 种',
    oneLine: '从媒体级粗野主义到瑞士黑白、日式白盒：每条都带样张与「纯 HTML 还原度」',
    source: HD_REF + '（网页分区 20 条）',
    tags: ['方法层', '网页风格库', '20 种'],
    kind: 'image',
    coverUrl: HD + '/web/01-editorial-brutalism.jpg',
    bullets: ['每条标了 大胆/中性/安静 与还原度（≥90% 闭眼做）', '先看样张再读文字：只读名字做出来是「平均印象」', '三个方向别都落在同一种气质'],
    howto: '做网页/落地页/官网时先在这一区挑一条，再按它的「HTML 实现」写。',
    origin: 'referenced',
  },
  {
    id: 'fe-huasu-ppt-zone',
    layer: 'frontend',
    name: 'huashu · PPT 风格库 20 种',
    oneLine: '新瑞士大字报 / 黑底巨型数字 / 单色撞色海报 / Bento 格 / Tufte 证据页……',
    source: HD_REF + '（PPT 分区 20 条）',
    tags: ['方法层', 'PPT 风格库', '20 种'],
    kind: 'image',
    coverUrl: HD + '/ppt/01-neo-swiss-billboard.jpg',
    bullets: ['母版都是「一页一句 + 一个图」', '数字用 tabular-nums 等宽收紧字距', '章节页用大色块一个词'],
    howto: '做 deck/汇报/路演时来这一区挑；纯 HTML/CSS 就能到 90% 以上。',
    origin: 'referenced',
  },
  {
    id: 'fe-huasu-info-zone',
    layer: 'frontend',
    name: 'huashu · 信息图库 20 种',
    oneLine: 'McCandless 美丽信息 / Tufte 小倍数 / 地铁拓扑图 / 科学期刊图版 / 瑞士网格年报',
    source: HD_REF + '（信息图分区 20 条）',
    tags: ['方法层', '信息图', '20 种'],
    kind: 'image',
    coverUrl: HD + '/info/11-beautiful-information.jpg',
    bullets: ['「一张以数据为主角、能脱离交互独立阅读的图」走这一区', '小倍数必须共用坐标轴范围，否则失去可比性', '地铁图牺牲地理准确性换可读性'],
    howto: '做数据图/长图/年报时用；全部可用纯 SVG + CSS 画，不需要素材。',
    origin: 'referenced',
  },
  {
    id: 'fe-huasu-east-zone',
    layer: 'frontend',
    name: 'huashu · 中文与东亚 12 种',
    oneLine: '吕敬人书籍设计 / 宋刻本版式 / 民国书衣 / 上海摩登 / 香港街招 / 田中一光 / 佐藤可士和',
    source: HD_REF + '（中文与东亚分区 12 条）',
    tags: ['方法层', '中文版式', '12 种'],
    kind: 'image',
    coverUrl: HD + '/east/01-lu-jingren-bookcraft.jpg',
    bullets: ['中文版面有自己的语法：竖排、版心、界栏、题签', '不是「西方风格 + 换中文字体」', '手写题签/做旧纸张做不到，按条目里的「降级」处理'],
    howto: '中文内容尤其值得来这一区翻：跨媒介，网页/deck/海报/信息图都能用。',
    origin: 'referenced',
  },
  {
    id: 'fe-huasu-xhs-zone',
    layer: 'frontend',
    name: 'huashu · 小红书图文 8 种',
    oneLine: '标本志 / 贴纸本 / 索引 / 长卷 / 日报 / 集换卡 / 留白 / 面积信息图',
    source: HD_REF + '（小红书分区 8 条，每张样张同时是模板）',
    tags: ['方法层', '小红书', '8 种'],
    kind: 'image',
    coverUrl: HD + '/xhs/01-specimen-journal.jpg',
    bullets: ['3:4 竖图 1242×1660，第一张是封面', '正文 ≥42px、标签 ≥32px，换内容别往下缩', '一组里穿插一两张「留白」换气'],
    howto: '做图文/封面/轮播时用；样张按 1200×750 打开是样张，按真实尺寸打开交给切图脚本。',
    origin: 'referenced',
  },
  {
    id: 'fe-huasu-editorial-brutalism',
    layer: 'frontend',
    name: '媒体级粗野主义',
    oneLine: '纯黑白 + 超链接蓝 + 信号橙红，120px 巨号标题直接压 14px 小正文',
    source: 'huashu · style-specimens/web/01-editorial-brutalism.jpg（参考 Bloomberg Businessweek）',
    tags: ['网页风格', '大胆', '高密度'],
    kind: 'image',
    coverUrl: HD + '/web/01-editorial-brutalism.jpg',
    bullets: ['极端字号反差是主手法，别把标题缩小', '用 1px 规则线分栏切割，不留白', '零素材依赖，纯 CSS 可 98% 还原'],
    howto: '媒体/内容出版、观点型长文、发布 hero；要「信息密度 + 态度」时首选。',
    origin: 'referenced',
  },
  {
    id: 'fe-huasu-neo-brutalism',
    layer: 'frontend',
    name: '新粗野主义撞色',
    oneLine: '电光紫/品红 + 亮黄，3px 粗黑描边 + 4px 硬投影，几乎无圆角',
    source: 'huashu · style-specimens/web/02-neo-brutalism.jpg（参考 The Verge 2022）',
    tags: ['网页风格', '大胆', '撞色'],
    kind: 'image',
    coverUrl: HD + '/web/02-neo-brutalism.jpg',
    bullets: ['border: 3px solid #000 + box-shadow: 4px 4px 0 #000', 'hover 撞色翻转（不是变浅）', '卡片化 feed 流、硬色块分区'],
    howto: '内容站/活动 landing/榜单页；想要「未完成的界面气质」时用。',
    origin: 'referenced',
  },
  {
    id: 'fe-huasu-warm-editorial',
    layer: 'frontend',
    name: '暖色出版物（Anthropic 式）',
    oneLine: '奶油纸底 #F5F0E8 + 赤陶橙点缀 + 衬线标题×无衬线正文，书籍式单栏',
    source: 'huashu · style-specimens/web/12-warm-editorial.jpg（参考 Anthropic / Penguin）',
    tags: ['网页风格', '中性', '长文'],
    kind: 'image',
    coverUrl: HD + '/web/12-warm-editorial.jpg',
    bullets: ['max-width 控阅读宽度，line-height 1.7', '衬线标题 + 无衬线正文混排', '注意：这也是 AI 最容易滑进去的默认外观，别三个方向都挤这里'],
    howto: 'AI 产品站/长文/白皮书；要「出版物感」又要克制时用。',
    origin: 'referenced',
  },
  {
    id: 'fe-huasu-linear-bento',
    layer: 'frontend',
    name: 'Linear 暗色发光 + Bento',
    oneLine: '近黑底 + 去饱和蓝紫品牌色 + 发丝分割线的便当盒网格',
    source: 'huashu · style-specimens/web/13-glassmorphism-bento.jpg（参考 Linear / Cursor）',
    tags: ['网页风格', '中性', '暗色'],
    kind: 'image',
    coverUrl: HD + '/web/13-glassmorphism-bento.jpg',
    bullets: ['bento 分块 + 1px 发丝线，靠层次不靠阴影', '发光用 radial-gradient 晕，不做霓虹描边', '产品截图位用简化假 UI，别用灰块'],
    howto: 'SaaS/开发者工具 hero、功能展示；「The Linear Look」已经成流派，配方成熟。',
    origin: 'referenced',
  },
  {
    id: 'fe-huasu-swiss-mono',
    layer: 'frontend',
    name: 'Swiss 极致黑白',
    oneLine: '纯黑白 + Geist + 直角锐边 + 精密栅格，零彩色或仅一抹蓝链接',
    source: 'huashu · style-specimens/web/19-swiss-monochrome.jpg（参考 Vercel）',
    tags: ['网页风格', '安静', '极简'],
    kind: 'image',
    coverUrl: HD + '/web/19-swiss-monochrome.jpg',
    bullets: ['border-radius: 0，发丝边框', 'Geist 已开源，可直接引', '100% 纯 CSS 还原'],
    howto: '开发者文档/技术官网；最安全也最容易做成「没有主张」——用它就要靠版式取胜。',
    origin: 'referenced',
  },
  {
    id: 'fe-huasu-song-block',
    layer: 'frontend',
    name: '宋刻本版式',
    oneLine: '一整叶居中：版框外粗内细、竖排界栏、版心鱼尾、朱批点圈',
    source: 'huashu · style-specimens/east/02-song-block-print.jpg',
    tags: ['中文版式', '古籍', '竖排'],
    kind: 'image',
    coverUrl: HD + '/east/02-song-block-print.jpg',
    bullets: ['writing-mode: vertical-rl 每列一个 div，从右往左读', '鱼尾用 clip-path 三角，界栏用 border-left', '朱圈用 text-emphasis'],
    howto: '文献/档案/文化类内容页、deck 引文页；墨色浓淡与纸张破损做不到，降级为均匀墨色。',
    origin: 'referenced',
  },
  {
    id: 'fe-huasu-tanaka',
    layer: 'frontend',
    name: '田中一光几何构成',
    oneLine: '网格上的方/圆/四分之一圆拼成抽象主图：红、黑、芥黄、一点钢蓝',
    source: 'huashu · style-specimens/east/09-tanaka-geometric-poster.jpg',
    tags: ['中文版式', '海报', '几何'],
    kind: 'image',
    coverUrl: HD + '/east/09-tanaka-geometric-poster.jpg',
    bullets: ['70px 为单位在 560 方阵里排', 'border-radius 做四分之一圆，repeating-linear-gradient 做条纹', '竖排粗宋体大标题 + 小红标签信息块'],
    howto: '展览/演出海报、文化机构首屏；丝网套色质感做不到，降级纯色平涂。',
    origin: 'referenced',
  },
  {
    id: 'fe-huasu-hk-signs',
    layer: 'frontend',
    name: '香港街招与招牌',
    oneLine: '层层叠放的竖招横招、高饱和底色 + 奶白边框 + 外发光，电线横穿',
    source: 'huashu · style-specimens/east/06-hk-street-signs.jpg',
    tags: ['中文版式', '大胆', '霓虹'],
    kind: 'image',
    coverUrl: HD + '/east/06-hk-street-signs.jpg',
    bullets: ['绝对定位逐块摆放，招牌之间要遮挡', 'box-shadow 做灯箱外发光，text-shadow 做硬投影', '竖招用 writing-mode: vertical-rl'],
    howto: '餐饮/零售/夜市类品牌页、活动海报；北魏体手写笔画做不到，降级 Noto 粗黑。',
    origin: 'referenced',
  },
]

const CODEVIDEO = [
  {
    id: 'cv-openmotion',
    layer: 'codevideo',
    name: 'OpenMotion · HTML 即视频的全栈工作室',
    oneLine: '把参考片拆成镜头，用 HTML/CSS/JS 重建，Studio 里调时间线，最后渲 MP4——同一份工程',
    source: 'https://github.com/nexu-io/openmotion（Apache-2.0）',
    tags: ['视频方法', 'HTML 即视频', '开源'],
    kind: 'image',
    coverUrl: 'https://raw.githubusercontent.com/nexu-io/openmotion/main/docs/readme/live-product/editor.en.jpg',
    bullets: ['视频不是剪出来的，是「用代码写出来」的：场景、字、转场、时间都在 HTML 里', 'Motion.md：镜头顺序/时长/转场的可分享格式', 'BYOA（带自己的 Agent）+ BYOK（带自己的 key）'],
    howto: '要做产品片/品牌短片/口播剪辑时，按它的路子：先拆参考，再写 HTML 场景，最后渲 MP4。',
    origin: 'referenced',
  },
  {
    id: 'cv-recreate',
    layer: 'codevideo',
    name: 'OpenMotion · 参考片重构流程',
    oneLine: '拆钩子与叙事、拆镜头结构、拆动效节奏、拆字体与色彩、拆声音——再换成你的素材重建',
    source: 'https://github.com/nexu-io/openmotion/blob/main/skills/openmotion-recreate/SKILL.md',
    tags: ['视频方法', '复刻', '拆解'],
    kind: 'text',
    swatch: { a: '#1f2430', b: '#2f3a4d', fg: '#e8eef7', accent: '#7aa2f7', pattern: 'stripes' },
    bullets: ['五个维度逐条拆：钩子 / 镜头 / 动效 / 字体色彩 / 声音', '保留「动效意图」，替换成你的品牌与文案', '做完和参考并排对一遍，说明还差什么'],
    howto: '复刻一条参考片时按这五维写拆解表，再决定哪些保留、哪些替换。',
    origin: 'referenced',
  },
  {
    id: 'cv-templates',
    layer: 'codevideo',
    name: 'OpenMotion · 模板库与 Motion.md',
    oneLine: '一批可编辑的动效模板（OpenAI/Anthropic/Notion/Slack/Stripe/Kimi…），每个带 Motion.md',
    source: 'https://open-design.ai/templates/ · https://github.com/nexu-io/openmotion/blob/main/docs/motion-md.md',
    tags: ['视频方法', '模板', 'Motion.md'],
    kind: 'image',
    coverUrl: 'https://raw.githubusercontent.com/nexu-io/openmotion/main/docs/readme/live-product/remix.en.jpg',
    bullets: ['模板不是视频文件，是可编辑的 HTML 工程', 'Motion.md 写清镜头顺序、时长、转场与 Brand Kit', '下载 motion.md 就能照着重做'],
    howto: '想快速出一个片子时，挑一个同题材模板，改文案/配色/产品截图，再渲。',
    origin: 'referenced',
  },
  {
    id: 'cv-stack',
    layer: 'codevideo',
    name: 'OpenMotion · 渲染栈（HTML → MP4）',
    oneLine: 'Chromium + Puppeteer 渲帧、FFmpeg 编码、GSAP 驱动时间线，导出前做规格校验',
    source: 'https://github.com/nexu-io/openmotion（hyperframes 引擎 + scripts/verify-export.ts）',
    tags: ['视频方法', '渲染', '工程'],
    kind: 'text',
    swatch: { a: '#151a21', b: '#243040', fg: '#dfe9f5', accent: '#4ec9b0', pattern: 'grid' },
    bullets: ['时间线用 GSAP，帧由无头 Chromium 抓', '导出走 FFmpeg/FFprobe，并校验分辨率/时长/音轨', '同一工程既能预览也能出片，避免「设计稿和成片两张皮」'],
    howto: '想知道「HTML 怎么变成片子」时看这条：这就是本机 generate_video 之外的另一条路。',
    origin: 'referenced',
  },
  {
    id: 'cv-when',
    layer: 'codevideo',
    name: '什么时候用代码生视频（而不是 AI 生成）',
    oneLine: '要精确的排版/时间/文案就写代码；要真实质感与角色就生成——两条路经常混着用',
    source: '综合 OpenMotion 与豆包生视频两条链路（本机 generate_video 插件）',
    tags: ['方法', '选型', '对比'],
    kind: 'text',
    swatch: { a: '#101820', b: '#1d2b3a', fg: '#e6f0fa', accent: '#66d9a8', pattern: 'grid' },
    bullets: [
      '代码生视频擅长的：排版精确、文案随时改、图表/信息图动起来、多语言版本、可复现可版本管理',
      'AI 生成擅长的：真人/角色一致性、真实材质与光影、手部与表情、镜头语言（推拉摇移）',
      '混着来的常见做法：AI 出关键画面当素材，代码负责排字、转场、字幕与节奏',
      '判断一句话：这次错一个字会不会毁掉整条？会 → 写代码；不会、但要「像真的」→ 去生成',
    ],
    howto: '接到片子先问这三句：素材是不是真拍的/要生成？字与版式重要不重要？要不要多版本？然后决定写代码还是去生成。',
    origin: 'mine',
  },
]


/**
 * 远程样张的本地副本（下载自 coverUrl）。面板优先用本地图：
 * 工作台不该因为没网就白屏，也不该每次打开都去抓 GitHub。
 */
/**
 * 原生材料：每条指向**原始文档/样张/代码**，不是我的转述。
 * 面板里列出来、复制引用时也带上——AI 要读就去读原文。
 */
const HD_REPO = 'https://github.com/alchaincyf/huashu-design'
const HD_STYLES = HD_REPO + '/blob/master/references/design-styles.md'
const HD_SPEC = 'https://raw.githubusercontent.com/alchaincyf/huashu-design/master/assets/style-specimens'
const OM_REPO = 'https://github.com/nexu-io/openmotion'

const SOURCES = {
  'app-huasu-paradigms': [{ label: 'huashu · App 原型手册', url: HD_REPO + '/blob/master/references/app-prototype.md' }, { label: 'App 界面范式', url: HD_REPO + '/blob/master/references/app-paradigms.md' }],
  'app-huasu-app-zone': [{ label: '风格库总表（App 分区 12 条）', url: HD_STYLES }, { label: 'App 样张目录', url: HD_REPO + '/tree/master/assets/style-specimens/app' }],
  'app-huasu-hardware-panel': [{ label: '样张（jpg）', url: HD_SPEC + '/app/01-hardware-panel.jpg' }, { label: '样张源码（html）', url: HD_SPEC + '/app/01-hardware-panel.html' }, { label: '风格库总表', url: HD_STYLES }],
  'app-huasu-liquid-glass': [{ label: '样张（jpg）', url: HD_SPEC + '/app/02-liquid-glass.jpg' }, { label: '样张源码（html）', url: HD_SPEC + '/app/02-liquid-glass.html' }, { label: '风格库总表', url: HD_STYLES }],
  'app-huasu-friendly-fintech': [{ label: '样张（jpg）', url: HD_SPEC + '/app/04-friendly-fintech.jpg' }, { label: '风格库总表', url: HD_STYLES }],
  'app-huasu-native-polish': [{ label: '样张（jpg）', url: HD_SPEC + '/app/10-native-polish.jpg' }, { label: '风格库总表', url: HD_STYLES }],
  'fe-huasu-web-zone': [{ label: '风格库总表（网页分区 20 条）', url: HD_STYLES }, { label: '网页样张目录', url: HD_REPO + '/tree/master/assets/style-specimens/web' }],
  'fe-huasu-ppt-zone': [{ label: '风格库总表（PPT 分区 20 条）', url: HD_STYLES }, { label: 'PPT 样张目录', url: HD_REPO + '/tree/master/assets/style-specimens/ppt' }],
  'fe-huasu-info-zone': [{ label: '风格库总表（信息图 20 条）', url: HD_STYLES }, { label: '信息图样张目录', url: HD_REPO + '/tree/master/assets/style-specimens/info' }],
  'fe-huasu-east-zone': [{ label: '风格库总表（中文与东亚 12 条）', url: HD_STYLES }, { label: '东亚样张目录', url: HD_REPO + '/tree/master/assets/style-specimens/east' }],
  'fe-huasu-xhs-zone': [{ label: '风格库总表（小红书 8 条）', url: HD_STYLES }, { label: '小红书样张目录', url: HD_REPO + '/tree/master/assets/style-specimens/xhs' }],
  'fe-huasu-editorial-brutalism': [{ label: '样张（jpg）', url: HD_SPEC + '/web/01-editorial-brutalism.jpg' }, { label: '样张源码（html）', url: HD_SPEC + '/web/01-editorial-brutalism.html' }, { label: '风格库总表', url: HD_STYLES }],
  'fe-huasu-neo-brutalism': [{ label: '样张（jpg）', url: HD_SPEC + '/web/02-neo-brutalism.jpg' }, { label: '风格库总表', url: HD_STYLES }],
  'fe-huasu-warm-editorial': [{ label: '样张（jpg）', url: HD_SPEC + '/web/12-warm-editorial.jpg' }, { label: '风格库总表', url: HD_STYLES }],
  'fe-huasu-linear-bento': [{ label: '样张（jpg）', url: HD_SPEC + '/web/13-glassmorphism-bento.jpg' }, { label: '风格库总表', url: HD_STYLES }],
  'fe-huasu-swiss-mono': [{ label: '样张（jpg）', url: HD_SPEC + '/web/19-swiss-monochrome.jpg' }, { label: '风格库总表', url: HD_STYLES }],
  'fe-huasu-song-block': [{ label: '样张（jpg）', url: HD_SPEC + '/east/02-song-block-print.jpg' }, { label: '风格库总表', url: HD_STYLES }],
  'fe-huasu-tanaka': [{ label: '样张（jpg）', url: HD_SPEC + '/east/09-tanaka-geometric-poster.jpg' }, { label: '风格库总表', url: HD_STYLES }],
  'fe-huasu-hk-signs': [{ label: '样张（jpg）', url: HD_SPEC + '/east/06-hk-street-signs.jpg' }, { label: '风格库总表', url: HD_STYLES }],
  'cv-openmotion': [{ label: 'OpenMotion README', url: OM_REPO + '/blob/main/README.md' }, { label: 'Motion.md 规范', url: OM_REPO + '/blob/main/docs/motion-md.md' }],
  'cv-recreate': [{ label: '参考片重构 SKILL', url: OM_REPO + '/blob/main/skills/openmotion-recreate/SKILL.md' }],
  'cv-templates': [{ label: '模板站', url: 'https://open-design.ai/templates/' }, { label: 'Motion.md 规范', url: OM_REPO + '/blob/main/docs/motion-md.md' }],
  'cv-stack': [{ label: '渲染/导出校验脚本', url: OM_REPO + '/blob/main/scripts/verify-export.ts' }, { label: 'README（架构）', url: OM_REPO + '/blob/main/README.md' }],
  'app-mapmate': [{ label: 'README（含截图）', path: 'D:/Android/MapMate/MapMate/README.md' }, { label: '主界面截图', path: 'D:/Android/MapMate/MapMate/docs/screenshot-main.png' }],
  'app-videoquiz': [{ label: '工程目录', path: 'D:/Android/MapMate/VideoQuiz' }],
  'app-huajing': [{ label: 'README', path: 'D:/github_project/ZhaoWen_GitHub维护/HuaJing/pet-app/README.md' }, { label: '角色帧', path: 'D:/github_project/ZhaoWen_GitHub维护/HuaJing/pet-app/assets/happy.png' }],
  'app-ember': [{ label: 'README', path: 'D:/github_project/ZhaoWen_GitHub维护/Ember/README.md' }],
  'app-aurowendao': [{ label: '设计文档', path: 'D:/github_project/ZhaoWen_GitHub维护/AuroWendao/aurowendao-design.md' }],
  'app-desktopjelly': [{ label: 'README', path: 'D:/github_project/ZhaoWen_GitHub维护/DesktopJelly/README.md' }],
  'fe-kaguya-theme': [{ label: '主题 client.js（token 表）', path: 'D:/github_project/ZhaoWen_GitHub维护/zhaowen-dsh/packages/dsh-theme-kaguya-hime/client.js' }],
  'fe-whalegirl': [{ label: '主题包目录', path: 'D:/github_project/ZhaoWen_GitHub维护/dsh/home/profiles/web/node_modules/dsh-theme-whalegirl' }],
  'fe-wesight-qa': [{ label: '主题与皮肤 QA', path: 'D:/github_project/ZhaoWen_GitHub维护/wesight/design-qa.md' }, { label: 'dmg 设计 QA', path: 'D:/github_project/ZhaoWen_GitHub维护/wesight/dmg-design-qa.md' }],
  'vid-bv-ref': [{ label: '参考原片', path: 'D:/github_project/ZhaoWen_GitHub维护/_videos/BV1KHaG6bEb9.mp4' }, { label: '复刻素材（角色参考/首帧）', path: 'D:/github_project/ZhaoWen_GitHub维护/_tools/doubao-video' }],
  'vid-rea-video': [{ label: 'rea-video 仓库', path: 'D:/github_project/ZhaoWen_GitHub维护/rea-video' }, { label: '判定标准（skill）', path: 'D:/github_project/ZhaoWen_GitHub维护/rea-video/SKILL.md' }],
  'vid-carl-flat': [{ label: '场景源码（scene.py / engine.json）', path: 'D:/github_project/ZhaoWen_GitHub维护/agent-skills/carl-motion/scenes/flat-vector' }],
  'vid-carl-ink': [{ label: '场景源码', path: 'D:/github_project/ZhaoWen_GitHub维护/agent-skills/carl-motion/scenes/chinese-ink-wash' }],
  'vid-carl-clay': [{ label: '场景源码', path: 'D:/github_project/ZhaoWen_GitHub维护/agent-skills/carl-motion/scenes/claymation' }],
  'vid-carl-blueprint': [{ label: '场景源码', path: 'D:/github_project/ZhaoWen_GitHub维护/agent-skills/carl-motion/scenes/blueprint' }],
  'vid-carl-exploded': [{ label: '场景源码', path: 'D:/github_project/ZhaoWen_GitHub维护/agent-skills/carl-motion/scenes/exploded-view' }],
  'vid-carl-brick': [{ label: '场景源码', path: 'D:/github_project/ZhaoWen_GitHub维护/agent-skills/carl-motion/scenes/brick-toy' }],
  'vid-carl-glass': [{ label: '场景源码（index.html）', path: 'D:/github_project/ZhaoWen_GitHub维护/agent-skills/carl-motion/scenes/glassmorphism-ui/index.html' }],
  'vid-carl-huashu': [{ label: '场景源码', path: 'D:/github_project/ZhaoWen_GitHub维护/agent-skills/carl-motion/scenes/huashu-portraits' }],
}


const LOCAL_COVERS = {
  'app-huasu-app-zone': 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/app-huasu-app-zone.jpg',
  'app-huasu-hardware-panel': 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/app-huasu-hardware-panel.jpg',
  'app-huasu-liquid-glass': 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/app-huasu-liquid-glass.jpg',
  'app-huasu-friendly-fintech': 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/app-huasu-friendly-fintech.jpg',
  'app-huasu-native-polish': 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/app-huasu-native-polish.jpg',
  'fe-huasu-web-zone': 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-huasu-web-zone.jpg',
  'fe-huasu-ppt-zone': 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-huasu-ppt-zone.jpg',
  'fe-huasu-info-zone': 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-huasu-info-zone.jpg',
  'fe-huasu-east-zone': 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-huasu-east-zone.jpg',
  'fe-huasu-xhs-zone': 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-huasu-xhs-zone.jpg',
  'fe-huasu-editorial-brutalism': 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-huasu-editorial-brutalism.jpg',
  'fe-huasu-neo-brutalism': 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-huasu-neo-brutalism.jpg',
  'fe-huasu-warm-editorial': 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-huasu-warm-editorial.jpg',
  'fe-huasu-linear-bento': 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-huasu-linear-bento.jpg',
  'fe-huasu-swiss-mono': 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-huasu-swiss-mono.jpg',
  'fe-huasu-song-block': 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-huasu-song-block.jpg',
  'fe-huasu-tanaka': 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-huasu-tanaka.jpg',
  'fe-huasu-hk-signs': 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-huasu-hk-signs.jpg',
  'cv-openmotion': 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/cv-openmotion.jpg',
  'cv-templates': 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/cv-templates.jpg',
  // 漫画层：直接用风格库自带的样片海报
  'cm-cel-anime-80s': LEMO + '/cel-anime-80s/poster.jpg',
  'cm-ukiyoe': LEMO + '/ukiyoe/poster.jpg',
  'cm-rubber-hose': LEMO + '/rubber-hose/poster.jpg',
  'cm-midcentury-toon': LEMO + '/midcentury-toon/poster.jpg',
  'cm-scifi-toon': LEMO + '/scifi-toon/poster.jpg',
  'cm-halftone-dossier': LEMO + '/halftone-dossier/poster.jpg',
  'cm-pixel-rpg': LEMO + '/pixel-rpg/poster.jpg',
  'cm-hd-2d': LEMO + '/hd-2d/poster.jpg',
  'cm-cel-boil': MG15 + '/docs/readme/films/05-cel-boil.webp',
  'cm-pixel-art': MG15 + '/docs/readme/films/20-pixel.webp',
  'cm-crayon-book': LEMO + '/crayon-book/poster.jpg',
  'cm-isometric-picture-book': LEMO + '/isometric-picture-book/poster.jpg',
  'cm-paper-popup': LEMO + '/paper-popup/poster.jpg',
  'cm-shadow-puppet': LEMO + '/shadow-puppet/poster.jpg',
  'cm-papercut-red': LEMO + '/papercut-red/poster.jpg',
  'cm-risograph': LEMO + '/risograph/poster.jpg',
  'cm-one-line': LEMO + '/one-line/poster.jpg',
  'cm-microgame': LEMO + '/microgame/poster.jpg',
  'cm-game-show': LEMO + '/game-show/poster.jpg',
  'cm-variety-hanazi': MG15 + '/docs/readme/films/18-hanazi.webp',
  'cm-sticker-explainer': MG15 + '/docs/readme/films/19-paperclip.webp',
  'cm-synthwave-80s': MG15 + '/docs/readme/films/10-synthwave.webp',
  'cm-collage-cutout': MG15 + '/docs/readme/films/06-collage.webp',
}


/**
 * 「代码生视频」这一层的**风格**分支。
 * OpenMotion 那几条讲的是工程与方法；这里补的是「用代码能做出哪几种视觉风格」——
 * 每条都是纯 HTML/CSS/JS（或 SVG/Canvas）能落地的，不依赖生成模型。
 */
const CODEVIDEO_STYLES = [
  {
    id: 'cv-style-kinetic-type',
    layer: 'codevideo',
    name: '动力排版（kinetic typography）',
    oneLine: '大字在时间轴上撞、擦、逐字弹出，靠字号与节奏说话，几乎没有画面素材',
    source: '代码生视频通用手法（OpenMotion 模板里大量使用）',
    tags: ['风格', '排版驱动', '零素材'],
    kind: 'demo',
    swatch: { a: '#111111', b: '#242424', fg: '#ffffff', accent: '#ff4d4d', pattern: 'stripes' },
    bullets: ['一句一个镜头，字比画面重要：字重 800+、字号占屏 60% 以上', '每个 cut 都给一个字级动效（scale / clip-path / 逐字 stagger），别用淡入', '配一两个撞色块做「节拍标记」'],
    howto: '做观点片/金句片/产品卖点片时首选；没有素材也能出片。',
    origin: 'mine',
  },
  {
    id: 'cv-style-dataviz',
    layer: 'codevideo',
    name: '数据动起来（dataviz motion）',
    oneLine: '柱状/折线/地图随时间生长，数字滚动到位，标注卡跟着数据出现',
    source: '代码生视频通用手法（SVG + 时间轴）',
    tags: ['风格', '数据', '信息图'],
    kind: 'demo',
    swatch: { a: '#0f172a', b: '#1e293b', fg: '#e2e8f0', accent: '#38bdf8', pattern: 'grid' },
    bullets: ['先定格最终画面，再反推每个元素的入场顺序', '数字用 tabular-nums，滚动到位时停 0.3s', '坐标轴与网格低对比，数据高对比'],
    howto: '年报/复盘/发布会数据页用这套；HTML 的 SVG 比 AE 改起来快。',
    origin: 'mine',
  },
  {
    id: 'cv-style-terminal',
    layer: 'codevideo',
    name: '终端与代码（terminal / IDE）',
    oneLine: '黑底等宽字逐行敲出，光标闪烁，diff 绿红块，窗口边框带红黄绿点',
    source: '代码生视频通用手法（开发者向片头/演示）',
    tags: ['风格', '等宽', '开发者'],
    kind: 'demo',
    swatch: { a: '#0b0f14', b: '#121a22', fg: '#c9d4e3', accent: '#22c55e', pattern: 'grid' },
    bullets: ['打字机效果按字符 stagger，速率不均匀才像人', '只高亮关键 token，别整行染色', '窗口 chrome 用 3 个 8px 圆点'],
    howto: '讲工具/CLI/开源项目的片子用；观众一眼知道「这是给工程师的」。',
    origin: 'mine',
  },
  {
    id: 'cv-style-whiteboard',
    layer: 'codevideo',
    name: '白板手绘（whiteboard sketch）',
    oneLine: '线条像被手画出来，箭头随手标注，元素带轻微抖动',
    source: '代码生视频通用手法（rough.js / SVG stroke-dashoffset）',
    tags: ['风格', '解释性', '手绘'],
    kind: 'demo',
    swatch: { a: '#f7f5f0', b: '#ece7dc', fg: '#2b2b2b', accent: '#d97706', pattern: 'blot' },
    bullets: ['stroke-dasharray + dashoffset 做「被画出来」，线宽 2.5px', '线条端点用 round cap，路径加 1–2px 抖动', '同一画面最多 4 个元素，讲完一个擦一个'],
    howto: '讲原理/流程/架构时用；比 PPT 有生气，比 3D 便宜。',
    origin: 'mine',
  },
  {
    id: 'cv-style-product-ui',
    layer: 'codevideo',
    name: '产品 UI 演示（product walkthrough）',
    oneLine: '真界面在设备框里滚动、点按出光标、状态切换，镜头沿界面推近',
    source: '代码生视频通用手法（HTML 重绘或真实截图 + 变换）',
    tags: ['风格', '产品', '演示'],
    kind: 'demo',
    swatch: { a: '#1b1f2a', b: '#2a3242', fg: '#eef2f8', accent: '#6ea8fe', pattern: 'dots' },
    bullets: ['界面要重绘成 HTML，才能精确控制滚动与点击', '光标移动带缓动与回弹，点击时给一次 scale', '镜头推近用 transform: scale + transform-origin，别换分辨率'],
    howto: '产品发布/功能介绍片；比录屏稳，改文案不用重录。',
    origin: 'mine',
  },
  {
    id: 'cv-style-parallax-cards',
    layer: 'codevideo',
    name: '视差卡片与深度（parallax depth）',
    oneLine: '多层元素以不同速度移动/缩放，做出「空间在动」的错觉，不需要 3D',
    source: '代码生视频通用手法（CSS transform + perspective）',
    tags: ['风格', '空间感', '零素材'],
    kind: 'demo',
    swatch: { a: '#171327', b: '#2b2148', fg: '#f0eaff', accent: '#a78bfa', pattern: 'rays' },
    bullets: ['3–4 层足够：底层 bg、中景卡、前景标签、浮尘', '速度比 1 : 0.6 : 1.4 这样错开，不要等速', '加一点 blur 做景深，前景最清晰'],
    howto: '产品 hero/开场/转场用；纯 CSS 就能做出「像 3D」的效果。',
    origin: 'mine',
  },
  {
    id: 'cv-style-logo-reveal',
    layer: 'codevideo',
    name: '品牌片头（logo reveal）',
    oneLine: '遮罩擦开、笔画描绘、粒子聚拢，最后字标落位 + 一次光扫',
    source: '代码生视频通用手法（SVG mask / clip-path / canvas）',
    tags: ['风格', '片头', '品牌'],
    kind: 'demo',
    swatch: { a: '#0d0d0f', b: '#1c1c22', fg: '#f5f5f5', accent: '#d4af37', pattern: 'rays' },
    bullets: ['2.5–4 秒就够，超过 4 秒观众开始等', '结尾定格留 0.5s，别切太快', '光扫只做一次，宁少不多'],
    howto: '每条片子的头/尾；同一套动效复用到所有片子，形成识别度。',
    origin: 'mine',
  },
  {
    id: 'cv-style-sprite-2d',
    layer: 'codevideo',
    name: '2D 角色与逐帧（sprite / frame-by-frame）',
    oneLine: '序列帧或骨骼动画的角色在场景里走位，配对话气泡与拟声字',
    source: '代码生视频通用手法（sprite sheet / Canvas / Spine）',
    tags: ['风格', '角色', '动画'],
    kind: 'demo',
    swatch: { a: '#f3e9d2', b: '#e2d3b3', fg: '#3a2f22', accent: '#e07a5f', pattern: 'dots' },
    bullets: ['帧率压到 12–15 才像手绘动画，60fps 反而假', '角色只做 3–5 个动作（idle / 走 / 说 / 惊讶 / 笑）', '气泡与拟声字单独一层，别和角色一起动'],
    howto: '做角色向短视频/讲解片；素材可以自己画序列帧，也可以用生成图切帧。',
    origin: 'mine',
  },
]


/**
 * 本机「拉来的别人的」仓（third-party / _pull_check / github-repositories），
 * 以及自己几个有设计含量的站。全部指本地文件，不依赖网络。
 */
const LOCAL_PULLED_FRONTEND = [
  {
    id: 'fe-hd-open-city',
    layer: 'frontend',
    name: '百年京张 · 城市设计征集站',
    oneLine: '铁路叙事 + 大图 + 时间轴的城市设计征集页：把「一条铁路的百年」讲成可滚动的版式',
    source: '/d/github_project/third-party/haidian（assets/open-city-film-poster.jpg 等）',
    tags: ['拉来的', '网页', '叙事长页'],
    kind: 'image',
    cover: 'D:/github_project/third-party/haidian/assets/open-city-film-poster.jpg',
    bullets: [
      '大图压满屏 + 细字标注，靠图像承担情绪、文字承担信息',
      '历史照片与现代渲染图交替，用色调区分「过去/方案」',
      '章节标题做在图片边缘，不居中、不加大字重',
    ],
    howto: '做城市/建筑/征集类长页时借它的「大图 + 边缘标题 + 时间轴」结构。',
    sources: [
      { label: '海报', path: 'D:/github_project/third-party/haidian/assets/open-city-film-poster.jpg' },
      { label: 'README', path: 'D:/github_project/third-party/haidian/README.md' },
      { label: '目录', path: 'D:/github_project/third-party/haidian' },
    ],
    origin: 'referenced',
  },
  {
    id: 'fe-archify',
    layer: 'frontend',
    name: 'Archify · 深色技术仪器风',
    oneLine: '近黑底 #020617 + 精确细线 + 高亮单色，像一台可交互的测量仪器',
    source: '/d/github_project/_pull_check/archify/DESIGN.md（带 colors 令牌清单）',
    tags: ['拉来的', '网页', '深色'],
    kind: 'image',
    cover: 'D:/github_project/_pull_check/archify/docs/article-cover.jpg',
    bullets: [
      'DESIGN.md 第一屏就是 colors 令牌表（canvas/surface/…），先定色再写组件',
      '线宽 1px、间距按 4 的倍数，视觉重量全靠「精确」',
      '交互态只提亮 8–12%，不做跳色',
    ],
    howto: '做开发者工具/架构图/数据面板时借它的深色令牌结构与克制交互。',
    sources: [
      { label: 'DESIGN.md（含令牌）', path: 'D:/github_project/_pull_check/archify/DESIGN.md' },
      { label: '封面图', path: 'D:/github_project/_pull_check/archify/docs/article-cover.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'fe-precision-data',
    layer: 'frontend',
    name: 'Precision Data · 把文档当空间来排',
    oneLine: '瑞士国际主义网格 + 实验室的温度：每个标题是地标、每张表是网格画',
    source: '/d/github_project/ZhaoWen_GitHub维护/github-repositories/PM25-Fusion-AutoResearch/design-philosophy.md',
    tags: ['拉来的', '排版哲学', '技术文档'],
    kind: 'text',
    swatch: { a: '#f4f1ea', b: '#e4dfd2', fg: '#1b1b1b', accent: '#0f766e', pattern: 'grid' },
    bullets: [
      '把「技术文档」当空间构图：层级即导航，留白即段落',
      '表格用网格画的方式排，不做斑马纹',
      '克制的暖中性色，避免纯白纯黑的「屏幕感」',
    ],
    howto: '写技术文档/白皮书/说明页时，按它的三条原则排：网格、层级、留白。',
    sources: [{ label: 'design-philosophy.md', path: 'D:/github_project/ZhaoWen_GitHub维护/github-repositories/PM25-Fusion-AutoResearch/design-philosophy.md' }],
    origin: 'referenced',
  },
  {
    id: 'fe-nature-figure',
    layer: 'frontend',
    name: 'Nature 论文图表设计理论',
    oneLine: '从 figures4papers 反推：一张能进 Nature 的图，信息密度与留白怎么平衡',
    source: '/d/github_project/ZhaoWen_GitHub维护/zhaowen-skill/nature-figure/references/design-theory.md',
    tags: ['拉来的', '图表', '学术'],
    kind: 'text',
    swatch: { a: '#f8f8f6', b: '#ecebe6', fg: '#222222', accent: '#b91c1c', pattern: 'dots' },
    bullets: [
      '一张图只讲一个结论；子图是论据不是装饰',
      '字号按最终印刷尺寸定（≥7pt），别按屏幕放大再缩',
      '配色优先「同色系深浅」，红绿只留给关键对比',
    ],
    howto: '做科研配图/数据图时先读这条，再动手改 matplotlib 样式。',
    sources: [{ label: 'design-theory.md', path: 'D:/github_project/ZhaoWen_GitHub维护/zhaowen-skill/nature-figure/references/design-theory.md' }],
    origin: 'referenced',
  },
  {
    id: 'fe-academic-plotting',
    layer: 'frontend',
    name: 'ML 会议论文图表规范',
    oneLine: 'NeurIPS/ICML/CVPR 的图表样式差异：字号、线宽、色板、图例位置',
    source: '/d/github_project/ZhaoWen_GitHub维护/zhaowen-skill/academic-plotting/references/style-guide.md',
    tags: ['拉来的', '图表', '规范'],
    kind: 'text',
    swatch: { a: '#eef2f7', b: '#dfe6ef', fg: '#1f2937', accent: '#2563eb', pattern: 'stripes' },
    bullets: ['统一字号与线宽（各会议模板不同，按目标会议选）', '色板要过灰度可辨：彩印/黑白都要能读', '图例放图内空白，不放图外挤压正文'],
    howto: '投论文前照它过一遍图：字号、线宽、色板、图例四项。',
    sources: [{ label: 'style-guide.md', path: 'D:/github_project/ZhaoWen_GitHub维护/zhaowen-skill/academic-plotting/references/style-guide.md' }],
    origin: 'referenced',
  },
  {
    id: 'fe-real-api-pricing',
    layer: 'frontend',
    name: '真实模型价格对比站',
    oneLine: '一张表讲清几十家模型的单价与额度：可筛选、可对比、双语',
    source: '/d/github_project/third-party/real-api-pricing（web/design-qa.md 是它的设计走查）',
    tags: ['拉来的', '数据表', '对比'],
    kind: 'text',
    swatch: { a: '#ffffff', b: '#eef1f5', fg: '#111827', accent: '#0ea5e9', pattern: 'grid' },
    bullets: ['表格是主角：列少、行密、数字右对齐+等宽', '筛选器贴表头，不另开面板', '双语切换只换文案，不动版式'],
    howto: '做对比/选型类页面时借它的「表格即产品」思路。',
    sources: [
      { label: 'design-qa.md', path: 'D:/github_project/third-party/real-api-pricing/web/design-qa.md' },
      { label: '仓库', path: 'D:/github_project/third-party/real-api-pricing' },
    ],
    origin: 'referenced',
  },
  {
    id: 'fe-personal-page',
    layer: 'frontend',
    name: '我的个人主页',
    oneLine: '把构成主义/波普的参考图直接放进站里：作品即装饰',
    source: '/d/github_project/personal-page/site（assets/art-*.jpg 是选取的参考画作）',
    tags: ['自制', '个人站', '拼贴'],
    kind: 'image',
    cover: 'D:/github_project/personal-page/site/assets/art-rodchenko.jpg',
    bullets: ['每个板块配一张参考画作，用作品本身当视觉锚点', '文字极少，靠作品与留白说话'],
    howto: '做作品集/个人站时借它「作品即装饰、文字退后」的做法。',
    sources: [
      { label: '站点目录', path: 'D:/github_project/personal-page/site' },
      { label: '参考画作示例', path: 'D:/github_project/personal-page/site/assets/art-rodchenko.jpg' },
    ],
    origin: 'mine',
  },
  {
    id: 'fe-sand3d-tokens',
    layer: 'frontend',
    name: 'sand3d · 把数据家族做成展示条',
    oneLine: '用 families 结构把「谁写的、多少条、中位数」排成一条条可扫的家族带',
    source: '/d/github_project/ZhaoWen_GitHub维护/_tools/sand3d/site/assets/tokens.json（数据形状）',
    tags: ['自制', '数据展示', '信息设计'],
    kind: 'text',
    swatch: { a: '#141b22', b: '#22303c', fg: '#e6eef5', accent: '#f2b84b', pattern: 'dots' },
    bullets: ['一条 = 一个家族：key/label 左对齐、n 与 median 右对齐', 'note 用一句话说结论，不做解释型长句', '颜色只区分家族，不表达大小'],
    howto: '把一堆同类数据（模型/工具/样本）排成可扫的家族带时借这个形状。',
    sources: [{ label: 'tokens.json（数据结构）', path: 'D:/github_project/ZhaoWen_GitHub维护/_tools/sand3d/site/assets/tokens.json' }],
    origin: 'mine',
  },
]

const LOCAL_PULLED_APP = [
  {
    id: 'app-jev-jarvis',
    layer: 'app',
    name: 'Jev 聊天助手（桌面浮层）',
    oneLine: '全局快捷键唤起的透明浮层：一问一答，不抢焦点、不挡内容',
    source: '/d/github_project/third-party/jev-chat-jarvis（docs/images/overlay.png、settings.png）',
    tags: ['拉来的', '桌面', '浮层'],
    kind: 'image',
    cover: 'D:/github_project/third-party/jev-chat-jarvis/docs/images/overlay.png',
    bullets: ['浮层是「毛玻璃 + 单输入框」，默认只占屏幕一角', '设置页与主界面共用一套卡片间距', '键盘优先：Esc 收起、Enter 发送'],
    howto: '做桌面快捷浮层（翻译/问答/取词）时借它的「最小打扰」布局。',
    sources: [
      { label: '浮层截图', path: 'D:/github_project/third-party/jev-chat-jarvis/docs/images/overlay.png' },
      { label: '设置页截图', path: 'D:/github_project/third-party/jev-chat-jarvis/docs/images/settings.png' },
      { label: 'README', path: 'D:/github_project/third-party/jev-chat-jarvis/README.md' },
    ],
    origin: 'referenced',
  },
  {
    id: 'app-pinky-design',
    layer: 'app',
    name: 'Pinky · 产品与技术设计文档',
    oneLine: '「让人看着 agent 操作手机」这件事怎么被设计出来：权限、审批、接管、留痕',
    source: '/d/github_project/ZhaoWen_GitHub维护/_tools/pinky/docs/DESIGN.md（DIYgod，2026-11 草稿）',
    tags: ['拉来的', '产品设计', 'Agent'],
    kind: 'text',
    swatch: { a: '#1b1b2f', b: '#2b2b47', fg: '#eaeaf5', accent: '#f472b6', pattern: 'rays' },
    bullets: ['把「人机共驾」拆成四个状态：观察 / 审批 / 接管 / 结束', '每个危险动作都要有可见的等待与拒绝路径', '界面语言不用「AI 在帮你」，用「它现在要做什么」'],
    howto: '设计「Agent 操作真实设备」类产品时，先读它怎么处理审批与接管。',
    sources: [{ label: 'DESIGN.md', path: 'D:/github_project/ZhaoWen_GitHub维护/_tools/pinky/docs/DESIGN.md' }],
    origin: 'referenced',
  },
  {
    id: 'app-she-love-me',
    layer: 'app',
    name: '她不一样 · Skill 展示页',
    oneLine: '把「一个 Skill 能干什么」讲成三张预览图：图表 / 成分表 / 对话',
    source: '/d/github_project/third-party/she-love-me（assets/preview-*.png、banner.svg）',
    tags: ['拉来的', 'Skill', '展示页'],
    kind: 'image',
    cover: 'D:/github_project/third-party/she-love-me/assets/preview-charts.png',
    bullets: ['每种能力配一张「真的输出」截图，不画示意图', 'banner 用 SVG 保证任何分辨率都锐利', '正文短句 + 图，读起来像产品说明而不是 README'],
    howto: '给自己的 skill/插件做介绍页时，用「真实输出截图 + 短句」的组合。',
    sources: [
      { label: '预览图', path: 'D:/github_project/third-party/she-love-me/assets/preview-charts.png' },
      { label: 'README', path: 'D:/github_project/third-party/she-love-me/README.md' },
    ],
    origin: 'referenced',
  },
]

const LOCAL_PULLED_VIDEO = [
  {
    id: 'vid-open-city-film',
    layer: 'video',
    name: '城市设计征集片 · 影像海报',
    oneLine: '一张海报就是一条片子的分镜总纲：铁路、山、机车、方案效果图各占一格',
    source: '/d/github_project/third-party/haidian/assets/open-city-film-poster.jpg',
    tags: ['参考片', '海报', '叙事'],
    kind: 'image',
    cover: 'D:/github_project/third-party/haidian/assets/open-city-film-poster.jpg',
    bullets: ['海报用「历史—现在—方案」三段并置，等于给片子定了三幕', '每格只放一个主体，靠色调区分年代', '标题压在图上而不是图下'],
    howto: '要做城市/品牌叙事片时，先照这个思路画一张「三幕海报」，再按它排分镜。',
    sources: [{ label: '海报', path: 'D:/github_project/third-party/haidian/assets/open-city-film-poster.jpg' }],
    origin: 'referenced',
  },
]


/**
 * 代码生视频：第三方的「引擎」级条目。
 * 用户提到「还有一个专门的关于代码生视频的远程库」——扫本机 git remote + 知识库笔记后确认是
 * HeyGen 的 HyperFrames（wiki 里有 [[Hyperframes]] 笔记，OpenMotion 的渲染引擎也是它那一路）。
 * 顺带把两条同赛道的引擎也收进来做对照：Remotion（React）与 Manim（Python 数学动画）。
 */
const CODEVIDEO_ENGINES = [
  {
    id: 'cv-hyperframes',
    layer: 'codevideo',
    name: 'HyperFrames（HeyGen）· 写 HTML 出 MP4',
    oneLine: 'HTML 里用 data 属性标时间轴与轨道，无头 Chrome 抓帧、FFmpeg 封装，Apache-2.0，专为 agent 设计',
    source: 'https://github.com/heygen-com/hyperframes（Apache-2.0；npm 包 hyperframes；文档 hyperframes.heygen.com）',
    tags: ['引擎', 'HTML 即视频', '开源', 'agent'],
    kind: 'text',
    swatch: { a: '#0b1020', b: '#16233d', fg: '#e6efff', accent: '#5eead4', pattern: 'grid' },
    bullets: [
      '组合脚本就是普通 HTML/CSS/JS：不需要构建步骤，index.html 直接能播',
      '时间轴靠 data 属性（进入点/时长/轨道），动画用 GSAP，做出来是确定性的（同输入同输出）',
      '自带 agent skills：npx skills add heygen-com/hyperframes，Claude Code 里能用 /hyperframes 命令',
      '与 Remotion 的差别：HTML 原生 vs React 组件；Apache-2.0 vs 商业授权；无 build vs 要打包',
    ],
    howto: '要做「代码写视频」的产品片/解释片时，先用它跑通最小闭环：一个 index.html + 时间轴属性 + 本地渲染 MP4。',
    sources: [
      { label: '仓库（★ 91k）', url: 'https://github.com/heygen-com/hyperframes' },
      { label: '文档（llms.txt 入口）', url: 'https://hyperframes.heygen.com/llms.txt' },
      { label: '本机笔记', path: 'D:/github_project/ZhaoWen_GitHub维护/weflow-cli/output/_wiki-backup-20261109-202714/Hyperframes.md' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cv-remotion',
    layer: 'codevideo',
    name: 'Remotion · 用 React 写视频',
    oneLine: '组件即帧：<Sequence> 排时间、useCurrentFrame 驱动动画，生态与模板最多',
    source: 'https://github.com/remotion-dev/remotion（注意：商业授权有规模门槛，不是 OSI 开源）',
    tags: ['引擎', 'React', '生态'],
    kind: 'text',
    swatch: { a: '#0f0f14', b: '#1e1b2e', fg: '#f2f2f7', accent: '#8b5cf6', pattern: 'dots' },
    bullets: [
      '一切都是 React 组件，能复用前端生态（图表、字体、动画库）',
      '需要打包（webpack/vite）才能渲染；渲染器为无头 Chrome',
      '授权：公司规模超阈值要付费——自用没问题，商用前先看许可',
    ],
    howto: '团队已经在写 React、又要长期维护视频工程时选它；纯 HTML 场景 HyperFrames 更轻。',
    sources: [{ label: '仓库（★ 76k）', url: 'https://github.com/remotion-dev/remotion' }, { label: '许可说明', url: 'https://www.remotion.dev/license' }],
    origin: 'referenced',
  },
  {
    id: 'cv-manim',
    layer: 'codevideo',
    name: 'Manim · 用 Python 画数学动画',
    oneLine: '公式、坐标系、几何变换的动画引擎（3Blue1Brown 那套），解释硬概念最快',
    source: 'https://github.com/ManimCommunity/manim（社区版，MIT）',
    tags: ['引擎', '数学', '解释性'],
    kind: 'text',
    swatch: { a: '#0a0f1a', b: '#132238', fg: '#dbeafe', accent: '#fbbf24', pattern: 'stripes' },
    bullets: [
      'Scene + 动画对象（MathTex/Axes/Graph），天生为「讲清楚」服务',
      '公式用 LaTeX 直接写，不用截图贴图',
      '渲染慢、样式老派——适合概念演示，不适合品牌片',
    ],
    howto: '要讲算法/数学/物理时用它；品牌向的片子别用，画面语言不对路。',
    sources: [{ label: '仓库（★ 43.0k）', url: 'https://github.com/ManimCommunity/manim' }, { label: '本机笔记', path: 'D:/github_project/ZhaoWen_GitHub维护/weflow-cli/output/_wiki-backup-20261109-202714/Manim.md' }],
    origin: 'referenced',
  },
  {
    id: 'vid-minimax-mcp',
    layer: 'video',
    name: 'minimax-video-mcp · AI 生视频链路（本机）',
    oneLine: '把 MiniMax H3 的文生视频/图生视频封成 MCP：提交任务、轮询、拿下载链接',
    source: 'D:/github_project/ZhaoWen_GitHub维护/_audit/minimax-video-mcp（我写的 MCP server）',
    tags: ['AI 生视频', 'MCP', '本机'],
    kind: 'text',
    swatch: { a: '#1a1024', b: '#2d1b3f', fg: '#f3e8ff', accent: '#c084fc', pattern: 'blot' },
    bullets: [
      '三个工具覆盖异步全流程：submit_video / query_video / 下载',
      '与「代码生视频」正好互补：这条是生成素材，那条是排版与时间轴',
      '短视频里常见组合：AI 出 2–3 个关键画面，代码负责排字、转场、字幕',
    ],
    howto: '要「真实质感」的画面时用它生成，再用代码生视频那层把整条片子排出来。',
    sources: [{ label: 'README', path: 'D:/github_project/ZhaoWen_GitHub维护/_audit/minimax-video-mcp/README.md' }],
    origin: 'mine',
  },
]


/**
 * 架构设计图：八种视觉语言。
 * 不是「工具清单」，是「图长什么样」——每条都配一段能动的 HTML/SVG（kind: demo），
 * 面板里直接看，挑中了再决定用哪个工具画（D2 / Excalidraw / Structurizr / diagrams）。
 */
const ARCH_ENTRIES = [
  {
    id: 'arch-ai-dark',
    layer: 'frontend',
    name: 'AI 生图 · 深色玻璃等距',
    oneLine: '深蓝渐变 + 半透明玻璃层 + 悬浮立方体 + 霓虹流线——发布会主视觉那种（示意，非精确拓扑）',
    source: 'AI 生成 · 本机 MiniMax image-01',
    tags: ['架构图', '架构图风格', 'AI 生图', '深色'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/arch-ai-dark.jpg',
    bullets: [
      '**示意，不是拓扑**：层与层之间没有真实连线，流线是装饰，别拿去当技术文档',
      '三要素：深蓝渐变底、半透明玻璃（1px 亮边）、顶部三个发光立方体',
      '生成的图里文字必然是乱码——真要用必须后期叠字与连线',
      '复现提示词：Isometric 3D technical architecture diagram, deep navy gradient background, floating translucent glass panels and rounded cubes arranged in layers, thin glowing cyan and violet connection lines, soft volumetric light, subtle bloom, cinematic depth of field, premium tech keynote aesthetic, no text, 16:9',
    ],
    howto: '发布会开场、方案汇报封面、落地页 hero 图。当「氛围图」用，别当架构图用。',
    sources: [
      { label: '生成方式', url: 'MiniMax image-01 · 本机 mcp__minimax-image__generate_image' },
      { label: '封面', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/arch-ai-dark.jpg' },
    ],
    origin: 'mine',
  },
  {
    id: 'arch-ai-warm',
    layer: 'frontend',
    name: 'AI 生图 · 暖色扁平静物',
    oneLine: '米色纸底 + 马卡龙色块 + 一条细线穿过——像拍出来的静物，不像画出来的图（示意，非精确拓扑）',
    source: 'AI 生成 · 本机 MiniMax image-01',
    tags: ['架构图', '架构图风格', 'AI 生图', '浅色'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/arch-ai-warm.jpg',
    bullets: [
      '**示意，不是拓扑**：色块之间只有一条装饰性的线，没有真实依赖关系',
      '它的强项是「质感」：纸纹、投影、圆角厚度——适合当版式的一部分而不是正文图',
      '色块数量控制在 6–8 个，多了就变成抽象画',
      '复现提示词：Flat vector technical architecture illustration, warm cream paper background, soft pastel colored rounded blocks connected by hand-drawn arrows, Notion and Linear documentation style, gentle long shadows, generous whitespace, friendly and clean, minimal editorial poster, no text, 16:9',
    ],
    howto: '产品文档头图、公众号配图、需要「不那么工程」的场合；技术评审别用。',
    sources: [
      { label: '生成方式', url: 'MiniMax image-01 · 本机 mcp__minimax-image__generate_image' },
      { label: '封面', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/arch-ai-warm.jpg' },
    ],
    origin: 'mine',
  },
  {
    id: 'arch-ai-cyber',
    layer: 'frontend',
    name: 'AI 生图 · 赛博 HUD',
    oneLine: '黑底 + 霓虹绿/品红线框立方体 + 光轨——像从监控界面里截出来的一帧（示意，非精确拓扑）',
    source: 'AI 生成 · 本机 MiniMax image-01',
    tags: ['架构图', '架构图风格', 'AI 生图', '深色'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/arch-ai-cyber.jpg',
    bullets: [
      '**示意，不是拓扑**：立方体是随机摆的，连线是光轨不是调用关系',
      '配色锁死：黑底 + 霓虹绿 + 品红，一条暖色都不用加',
      '景深很浅、颗粒感重——它是「氛围镜头」，不是信息载体',
      '复现提示词：Cyberpunk holographic system architecture visualization, black background, glowing wireframe boxes in neon green and magenta, thin luminous data streams connecting nodes, subtle scanlines and grain, futuristic HUD interface, high contrast, cinematic, no text, 16:9',
    ],
    howto: '技术发布会片头、黑客/安全主题的封面；日常文档用会显得用力过猛。',
    sources: [
      { label: '生成方式', url: 'MiniMax image-01 · 本机 mcp__minimax-image__generate_image' },
      { label: '封面', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/arch-ai-cyber.jpg' },
    ],
    origin: 'mine',
  },
  {
    id: 'arch-dark-ui',
    layer: 'frontend',
    name: '暗色系统架构图（Cocoon）',
    oneLine: '近黑底 + 点阵网格 + 彩色描边卡片 + 正交连线——**好看且拓扑准确**，GitHub 上这类里最火的一个（7.6k）',
    source: 'https://github.com/Cocoon-AI/architecture-diagram-generator',
    tags: ['架构图', '架构图风格', '暗色', 'skill'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/arch-dark-microservices.png',
    bullets: [
      '和上面三条 AI 生图最大的区别：**它由代码生成，连线和分组是真的**（虚线框 = Kubernetes Cluster，图例区分 Service/Database/Gateway/Message Bus）',
      '每个卡片带技术栈与端口（Go :8081 / Java :8082），信息密度高但不糊',
      '输出是单个 HTML 文件，自带 Copy / PNG / PDF 导出',
      '实现形态是 Claude Skill（和 sweety-handdraw-video 一样），需要装进宿主',
    ],
    howto: '要「能贴进技术文档、又比 Mermaid 好看」的架构图时用；追求纯视觉冲击再考虑上面三条生图风格。',
    sources: [
      { label: '云端仓库（★ 7.7k）', url: 'https://github.com/Cocoon-AI/architecture-diagram-generator' },
      { label: '封面（README 示例）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/arch-dark-microservices.png' },
    ],
    origin: 'referenced',
  },
  {
    id: 'arch-mermaid',
    layer: 'frontend',
    name: 'Mermaid（代码即图）',
    oneLine: '几行文本写出架构图，GitHub / Notion / 几乎所有文档工具直接渲染——零设计成本',
    source: 'https://github.com/mermaid-js/mermaid',
    tags: ['架构图', '架构图风格', '代码即图'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/arch-mermaid.png',
    bullets: [
      '语法极简：`A --> B` 就是一条边；写错渲染器直接报错，逼着图是对的',
      '布局自动（dagre 算法），你只管拓扑不管位置——适合结构清晰的系统',
      'GitHub README / Issue、Notion、Obsidian、语雀都原生支持，改一行图就变',
    ],
    howto: '文档里嵌图、PR 说明、设计评审初稿；要精细排版就换 D2 或手绘。',
    sources: [
      { label: '官方文档', url: 'https://mermaid.js.org/' },
      { label: '封面（mermaid.ink 渲染）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/arch-mermaid.png' },
    ],
    origin: 'referenced',
  },
  {
    id: 'arch-sequence',
    layer: 'frontend',
    name: '时序图（sequence diagram）',
    oneLine: '按时间顺序摊开一次调用：谁在什么时候向谁发了什么、等了多久',
    source: 'https://mermaid.js.org/syntax/sequenceDiagram.html',
    tags: ['架构图', '架构图风格', '时序图'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/arch-sequence.png',
    bullets: [
      '参与者横排、时间向下；**实线是调用、虚线是返回**，一眼看出同步还是异步',
      '必须画失败/超时分支，否则图看起来像「一切顺利」，等于没画',
      '一次只讲一条主链路；参与者超过 8 个就该拆成两张',
    ],
    howto: '讲清楚「一次请求走了哪几步」、排查超时、写 RFC 和事故复盘。',
    sources: [
      { label: '官方语法', url: 'https://mermaid.js.org/syntax/sequenceDiagram.html' },
      { label: '封面（本机渲染）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/arch-sequence.png' },
    ],
    origin: 'referenced',
  },
  {
    id: 'arch-wardley',
    layer: 'frontend',
    name: 'Wardley 地图（战略 / 演化）',
    oneLine: '纵轴是价值链（谁依赖谁），横轴是演化（从全新到商品化）——看技术要往哪走',
    source: 'https://onlinewardleymaps.com/',
    tags: ['架构图', '架构图风格', '战略图'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/arch-wardley.png',
    bullets: [
      '纵轴：用户可见的在上、底层组件在下；连线表示依赖，越靠上越「值钱」',
      '横轴四段：Genesis（全新）/ Custom（自建）/ Product（产品）/ Commodity（商品化）',
      '同一个组件会随时间向右移动——自建变采购、采购变云服务，这张图能预测下一步',
    ],
    howto: '做技术选型、平台演进规划、解释「为什么现在要重构」；比架构图更偏决策。',
    sources: [
      { label: '在线工具', url: 'https://onlinewardleymaps.com/' },
      { label: '封面（Tea Shop 示例）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/arch-wardley.png' },
    ],
    origin: 'referenced',
  },
  {
    id: 'arch-whiteboard',
    layer: 'frontend',
    name: '手绘白板架构图（Excalidraw 风）',
    oneLine: '米白纸底 + 抖动手绘线条 + 手写体，一看就是「还在讨论」的草图',
    source: 'Excalidraw（MIT）· rough.js 抖动手法',
    tags: ['架构图', '风格', '手绘', '草稿'],
    kind: 'demo',
    bullets: [
      '线用 rough.js 抖 1–2.5px，字体走手写体，底色 #F7F5F0',
      '块内只写名词（用户/网关/服务/库），不写技术栈',
      '箭头手画感：末端画成两笔折线，不用标准箭头',
    ],
    howto: '方案预审、架构脑暴、给非技术同事讲结构时用；要正式交付就别用这套。',
    sources: [
      { label: 'Excalidraw（★ 136k）', url: 'https://github.com/excalidraw/excalidraw' },
      { label: 'rough.js', url: 'https://roughjs.com/' },
    ],
    origin: 'referenced',
  },
  {
    id: 'arch-d2-light',
    layer: 'frontend',
    name: '现代 DSL 浅色（D2 默认）',
    oneLine: '白底圆角卡片 + 柔和投影 + 单色描边强调关键节点，最「技术文档」的一版',
    source: 'D2（Terrastruct，MPL-2.0）· 默认主题',
    tags: ['架构图', '风格', '浅色', 'DSL'],
    kind: 'demo',
    bullets: [
      '卡片圆角 6–8px、1px 描边走浅灰，关键节点换品牌色 1.6px',
      '布局交给引擎（ELK/Dagre），人不手动摆位置',
      '每张图只讲一层：Container 就别塞 Component 细节',
    ],
    howto: '写进 README/设计文档的正式架构图，首选用 D2 生成这套。',
    sources: [
      { label: 'D2 官网与主题', url: 'https://d2lang.com/' },
      { label: '仓库（★ 26k）', url: 'https://github.com/terrastruct/d2' },
    ],
    origin: 'referenced',
  },
  {
    id: 'arch-d2-dark',
    layer: 'frontend',
    name: '深色终端架构图（D2 dark）',
    oneLine: '近黑底 + 霓虹描边 + 等宽标签，像从监控面板里截出来的',
    source: 'D2 深色主题（dark-mauve / terminal 系）',
    tags: ['架构图', '风格', '深色', '终端'],
    kind: 'demo',
    bullets: [
      '底 #14141F，卡片 #1E1E2E，描边用紫/青/绿区分角色',
      '标签等宽小写（client / gateway / orders）更像系统内部视角',
      '连线灰度压低，信息靠描边色，不靠箭头粗细',
    ],
    howto: '内部分享、事故复盘、技术博客配图；投屏到暗环境下特别清楚。',
    sources: [{ label: 'D2 主题文档', url: 'https://d2lang.com/tour/themes' }],
    origin: 'referenced',
  },
  {
    id: 'arch-c4',
    layer: 'frontend',
    name: 'C4 分层图（Structurizr 风）',
    oneLine: '深蓝系统块 + 人形 + 灰色外部系统，四级粒度（Context/Container/Component/Code）',
    source: 'C4 model（Simon Brown）· Structurizr / IcePanel 的官方配色',
    tags: ['架构图', '风格', 'C4', '分层'],
    kind: 'demo',
    bullets: [
      '人 #08427B、系统 #1168BD、容器 #438DD5、组件 #85BBF0、外部系统 #999999',
      '每张图左上角标粒度（Level 1/2/3），别混层',
      '箭头写动词（使用/调用/读取），不写「依赖」这种空话',
    ],
    howto: '需要给不同受众讲同一套系统（老板看 L1、开发看 L2/L3）时，用 C4 这套。',
    sources: [
      { label: 'C4 model', url: 'https://c4model.com/' },
      { label: 'Structurizr', url: 'https://structurizr.com/' },
    ],
    origin: 'referenced',
  },
  {
    id: 'arch-cloud',
    layer: 'frontend',
    name: '云资源图标图（AWS/GCP 风）',
    oneLine: '虚线 VPC 边界 + 官方图标方块 + 正交连线，一图说清部署拓扑',
    source: 'Python diagrams / Go-Diagrams（官方云图标集）',
    tags: ['架构图', '风格', '云', '部署'],
    kind: 'demo',
    bullets: [
      '先画边界（VPC/Region/Subnet），再往里放资源',
      '图标用官方 SVG，别自己画形状代替',
      '连线走正交折线，跨边界的线要标出协议或端口',
    ],
    howto: '画部署拓扑、给运维/客户讲环境时用；比手绘图更可信。',
    sources: [
      { label: 'diagrams（Python）（★ 43k）', url: 'https://github.com/mingrammer/diagrams' },
      { label: 'AWS 架构图标', url: 'https://aws.amazon.com/architecture/icons/' },
    ],
    origin: 'referenced',
  },
  {
    id: 'arch-iso',
    layer: 'frontend',
    name: '等距立体架构图（isometric）',
    oneLine: '斜 45°/58° 投影的立体块，把「层」做成真的高度差，适合汇报与发布会',
    source: '等距插画风（Figma/Spline 常见做法）',
    tags: ['架构图', '风格', '立体', '汇报'],
    kind: 'demo',
    bullets: [
      '统一两个角度（rotateX 58° / rotateZ -45°），所有块共用同一套变换',
      '用高度表达层级：数据层在下、服务层居中、接入层在上',
      '配色只做「同一材质的深浅」，别每块一个色',
    ],
    howto: '对外汇报、发布会、投资人材料；内部评审别用，信息密度低。',
    sources: [{ label: 'Spline（等距 3D）', url: 'https://spline.design/' }],
    origin: 'referenced',
  },
  {
    id: 'arch-blueprint',
    layer: 'frontend',
    name: '工程蓝图（blueprint）',
    oneLine: '深蓝底 + 白色细线 + 网格 + 图号/比例标注，把架构当工程图来画',
    source: '蓝图制图语言（工程图纸转译）',
    tags: ['架构图', '风格', '蓝图', '怀旧'],
    kind: 'demo',
    bullets: [
      '底 #0B2545、线 #7FD1FF，线宽 1–1.1px，全部细线',
      '四角带图号/比例/修订号（DWG-01 · REV B）',
      '文字用等宽大写，字号极小，像图纸标注',
    ],
    howto: '给硬件/嵌入式/工业背景的受众，或想要「工程感」的封面页。',
    sources: [{ label: '参考：C4 与工程制图的结合', url: 'https://c4model.com/' }],
    origin: 'referenced',
  },
  {
    id: 'arch-mono',
    layer: 'frontend',
    name: '极简线框（无填充黑白）',
    oneLine: '只留方框、细线与名字，没有任何颜色与阴影——信息密度最高的一版',
    source: 'Mermaid 默认 / Tufte 式极简',
    tags: ['架构图', '风格', '极简', '黑白'],
    kind: 'demo',
    bullets: [
      '全部 1px 黑线、无填充、无圆角（圆角会让它显得随便）',
      '标签全大写、8–9px，放框内居中',
      '一张图里节点 ≤ 9 个，超了就拆图',
    ],
    howto: '文档里嵌的图、代码评审附图、打印用；花哨的场合别用。',
    sources: [
      { label: 'Mermaid', url: 'https://mermaid.js.org/' },
      { label: 'likec4（C4 as code）', url: 'https://likec4.dev/' },
    ],
    origin: 'referenced',
  },
]

/**
 * ── 漫画（comic）─────────────────────────────────────────────────────
 * 动漫 / 漫画 / 动画的视觉语言。来源是本地参考仓库 code-to-film 下的两套风格库：
 *   lemo-opuscar  —— 66 种影片风格，每种一份 STYLE.md（材质/色彩/运镜/音色/坑）+ 一张样片海报
 *   mg-styles-15  —— 15 种 MG 风格，每种一支 10 秒成片 + 完整提示词与源码
 * 每条都指到原始的 STYLE.md / 提示词，本层只做索引。
 */
const COMIC_ENTRIES = [
  {
    id: 'cm-cel-anime-80s',
    layer: 'comic',
    name: '80 年代赛璐璐动画',
    oneLine: '日本 OVA 黄金时代：手绘赛璐璐叠在喷绘背景上、背光霓虹、有限动画的节奏，整片录进一盘 CRT 磁带',
    source: LEMO + '/cel-anime-80s/STYLE.md',
    tags: ['日系', '赛璐璐', '复古', '动画风格'],
    kind: 'image',
    bullets: [
      '平涂色块叠在喷绘背景上——两者的质感差本身就是年代感，别把背景也画平',
      '背光：光源永远在角色背后或窗外，脸是暗的，只有轮廓有一道亮边',
      '有限动画：关键动作只画 2–3 张，靠速度线与抖动补足，不要补成流畅的 24 帧',
      '最后过一遍 CRT：扫描线、色渗、轻微几何形变，声音也要跟着变糊',
    ],
    howto: '做 80 年代怀旧、city pop、机甲/青春题材时用。规范在 STYLE.md（含镜头表与音色表），样片 City Lights, 1987。',
    sources: [
      { label: '风格规范 STYLE.md', path: LEMO + '/cel-anime-80s/STYLE.md' },
      { label: '海报', path: LEMO + '/cel-anime-80s/poster.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-ukiyoe',
    layer: 'comic',
    name: '浮世绘',
    oneLine: '江户木版画活过来：平涂色块、刻出来的墨线、晕染天空，镜头像展开手卷一样在画面上移动',
    source: LEMO + '/ukiyoe/STYLE.md',
    tags: ['日系', '版画', '东方', '动画风格'],
    kind: 'image',
    bullets: [
      '每一镜都是一整张版画：和纸、细双线边框、竖排题签、朱印',
      '世界是平的——纵深靠横带堆叠与雾带，不靠透视与光影',
      '主版墨线压在色块之上，色块之间允许留一线纸白（这就是「印」出来的感觉）',
      '镜头横移像展开手卷，不推不拉',
    ],
    howto: '做日式风物、四季、旅途题材；也可作为日本漫画视觉的源头来引用。样片 Toward the Mountain · 山へ五景。',
    sources: [
      { label: '风格规范 STYLE.md', path: LEMO + '/ukiyoe/STYLE.md' },
      { label: '海报', path: LEMO + '/ukiyoe/poster.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-rubber-hose',
    layer: 'comic',
    name: '1930s 橡皮管卡通',
    oneLine: '黑白手绘，所有东西都是活的，跟着热爵士乐队摇摆——弗莱舍工作室那一路',
    source: LEMO + '/rubber-hose/STYLE.md',
    tags: ['美式', '复古', '手绘', '动画风格'],
    kind: 'image',
    bullets: [
      '万物有生命：家具、杯子、云都会随手势扭动，肢体是橡皮管没有关节',
      '黑白墨线 + 手绘毛边，高光靠留白不靠灰度',
      '动作必须落在爵士乐的拍子上，每个动作一记音效',
      '允许不可能的变形（身体拉长成桥、头转 360°），这是这一派的语言',
    ],
    howto: '做复古、嬉闹、音乐驱动的短片；样片 Coffee Cup Chase。',
    sources: [
      { label: '风格规范 STYLE.md', path: LEMO + '/rubber-hose/STYLE.md' },
      { label: '海报', path: LEMO + '/rubber-hose/poster.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-midcentury-toon',
    layer: 'comic',
    name: '50s 扁平卡通（UPA）',
    oneLine: '色与线分在两张片上、刻意印偏几像素；身体不动，只有手在干活；冷静课堂旁白配酷爵士',
    source: LEMO + '/midcentury-toon/STYLE.md',
    tags: ['美式', '扁平', '复古', '动画风格'],
    kind: 'image',
    bullets: [
      '颜色故意错开线几像素——这是印刷套版不准，不是失误，别对齐',
      '几何化的人：圆柱、圆、三角，不要细节',
      '有限动画：主体静止，只有手/眼在动，靠构图与色彩块推进',
      '一句话一张图，编号卡片，旁白是课堂式的第二人称',
    ],
    howto: '做解释性、教学式、克制的复古动画；样片 Meet Pip。',
    sources: [
      { label: '风格规范 STYLE.md', path: LEMO + '/midcentury-toon/STYLE.md' },
      { label: '海报', path: LEMO + '/midcentury-toon/poster.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-scifi-toon',
    layer: 'comic',
    name: '成人动画情景喜剧',
    oneLine: '粗描边线条持续「沸腾」、平涂色、一对反应永远对不上的搭档、每个世界一套配色',
    source: LEMO + '/scifi-toon/STYLE.md',
    tags: ['美式', '成人动画', '线条沸腾', '动画风格'],
    kind: 'image',
    bullets: [
      '线条每帧重画，边缘持续抖动（boiling line）——用固定的种子抖动，别让它真的乱跳',
      '两人对话：一个在认真讲，另一个的反应完全不在频道上，笑点全在反应特写',
      '科幻硬件当成家用电器画：传送门像微波炉，飞船像吸尘器',
      '每个世界一套配色，换场景就换色板',
    ],
    howto: '做对白驱动的喜剧短片；样片 Coffee Run。',
    sources: [
      { label: '风格规范 STYLE.md', path: LEMO + '/scifi-toon/STYLE.md' },
      { label: '海报', path: LEMO + '/scifi-toon/poster.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-halftone-dossier',
    layer: 'comic',
    name: '复古半调案卷（漫画网点）',
    oneLine: '奶油档案纸、几种平涂油墨叠印的网点、大标题带错位的投影、会砸下来的橡皮章',
    source: LEMO + '/halftone-dossier/STYLE.md',
    tags: ['漫画', '网点', '印刷风格', '复古'],
    kind: 'image',
    bullets: [
      '网点（halftone）是漫画的印刷语言，不是滤镜：密度决定明暗，角度决定质感',
      '三种色版叠印，套不准的偏移要保留',
      '大标题带一层错位重影，字重压到最粗',
      '橡皮章是节奏工具：一记「砸」下来就是一次分镜切换',
    ],
    howto: '做漫画感、档案感、复古印刷感的片子或封面；样片 胖橘案卷 Case File: Chubby。',
    sources: [
      { label: '风格规范 STYLE.md', path: LEMO + '/halftone-dossier/STYLE.md' },
      { label: '海报', path: LEMO + '/halftone-dossier/poster.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-pixel-rpg',
    layer: 'comic',
    name: '16-bit 像素 RPG',
    oneLine: '320×180 像素、索引色板、逐字打出的对话框、菜单、存档点、带回声的芯片音乐',
    source: LEMO + '/pixel-rpg/STYLE.md',
    tags: ['像素', '游戏', '复古', '动画风格'],
    kind: 'image',
    bullets: [
      '分辨率锁死 320×180，所有元素按整数像素对齐，禁止亚像素移动',
      '索引色板：调色板换色就是「换场景」，用阶跃淡出不用连续渐变',
      'UI 是内容的一部分：对话框、菜单、存档点都是叙事工具',
      '音乐是芯片音源，带一点回声；音效短、干、脆',
    ],
    howto: '做游戏怀旧、像素叙事、轻喜剧；样片 The Last Save Point。',
    sources: [
      { label: '风格规范 STYLE.md', path: LEMO + '/pixel-rpg/STYLE.md' },
      { label: '海报', path: LEMO + '/pixel-rpg/poster.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-hd-2d',
    layer: 'comic',
    name: 'HD-2D',
    oneLine: '像素小人像纸片一样立在有雾有光的 3D 微缩场景里，俯角四分之三、移轴镜头',
    source: LEMO + '/hd-2d/STYLE.md',
    tags: ['像素', '3D', '游戏', '动画风格'],
    kind: 'image',
    bullets: [
      '像素精灵站在真 3D 场景里——材质冲突才是这个风格的核心，别把场景也做成像素',
      '固定俯角四分之三，移轴景深把上下压虚',
      '每盏灯都要投出真的影子，雾与泛光要重',
      '对话用带边框的对话框，是游戏界面语言',
    ],
    howto: '做游戏化叙事、微缩世界；样片 The Lampbearer。注意「HD-2D」是 Square Enix 的商标术语，不能用作片名或品牌。',
    sources: [
      { label: '风格规范 STYLE.md', path: LEMO + '/hd-2d/STYLE.md' },
      { label: '海报', path: LEMO + '/hd-2d/poster.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-cel-boil',
    layer: 'comic',
    name: '逐帧手绘 / 线条沸腾',
    oneLine: '逐帧重画带来的线条抖动（line boil），手作感最强的赛璐璐动画',
    source: MG15 + '/prompts/05-cel-boil.md',
    tags: ['手绘', '逐帧', '线条沸腾', '动画风格'],
    kind: 'image',
    bullets: [
      '线条每帧重画，抖动是特征不是瑕疵——但抖动要受控，不能变成噪点',
      '先出线稿再上色，笔先起形、按模块描线、擦掉起形、再由浅到深上色',
      '墨线有压感，完成色要平涂干净（别把马克笔笔道留在色块里）',
      '这一条已经能在本机跑通：mg-styles-15 + Edge 渲染',
    ],
    howto: '想要「手作动画」质感又不想真的手绘时用；样片 手作 HAND MADE。',
    sources: [
      { label: '完整提示词', path: MG15 + '/prompts/05-cel-boil.md' },
      { label: '源码', path: MG15 + '/demos/05-cel-boil' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-pixel-art',
    layer: 'comic',
    name: '像素风（8-bit）',
    oneLine: '8-bit 像素美术，色板克制，每一格像素都算数',
    source: MG15 + '/prompts/20-pixel.md',
    tags: ['像素', '8-bit', '游戏', '动画风格'],
    kind: 'image',
    bullets: [
      '色板先定死（8–16 色），之后所有画面只能从这里面取',
      '像素画不缩放：要么整数倍放大，要么按目标分辨率重画',
      '动画靠 2–4 帧循环，不是平滑补间',
      '这一条已经能在本机跑通：mg-styles-15 + Edge 渲染',
    ],
    howto: '做怀旧游戏感、轻快叙事；样片 PIXEL QUEST 像素冒险。',
    sources: [
      { label: '完整提示词', path: MG15 + '/prompts/20-pixel.md' },
      { label: '源码', path: MG15 + '/demos/20-pixel' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-crayon-book',
    layer: 'comic',
    name: '蜡笔儿童绘本',
    oneLine: '一页绘本被当场画出来：蜡笔在粗糙纸上、每一帧都微微抖动，水彩晕开把蜡笔藏起来的部分露出来',
    source: LEMO + '/crayon-book/STYLE.md',
    tags: ['绘本', '手绘', '蜡笔', '动画风格'],
    kind: 'image',
    bullets: [
      '蜡只沾在纸纹的凸起上——压力决定覆盖多少，这是材质不是滤镜',
      '每帧重画，线条持续抖动，画面在呼吸',
      '水彩是客人、蜡笔是主人：晕染只用来揭示，不主导',
      '画完一页就是一页，不留半成品；叙事靠「这一页被画完」推动',
    ],
    howto: '做童年、亲情、睡前故事、无言的温柔；样片 The Moon Can\'t Sleep。参考《雪人》那种无台词抒情。',
    sources: [
      { label: '风格规范 STYLE.md', path: LEMO + '/crayon-book/STYLE.md' },
      { label: '海报', path: LEMO + '/crayon-book/poster.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-isometric-picture-book',
    layer: 'comic',
    name: '等距绘本',
    oneLine: '一个日常规则讲成真等距绘本：小人物背对镜头按顺序做事，衬线字一个一个落在地上，像画在地面',
    source: LEMO + '/isometric-picture-book/STYLE.md',
    tags: ['绘本', '等距', '信息图', '动画风格'],
    kind: 'image',
    bullets: [
      '真等距、平涂色，人没有脸、一律背对镜头——人是图的一部分，不是角色',
      '字落在地面上（贴地透视），不是浮在画面前',
      '节奏很慢：一件事做完再做下一件，不要并置',
      '遮挡动作的东西要像掀开屋顶一样移走，而不是淡出',
    ],
    howto: '讲一条日常规则、公共礼仪、流程「应该是怎样」；样片 Seventy-Two Seats。',
    sources: [
      { label: '风格规范 STYLE.md', path: LEMO + '/isometric-picture-book/STYLE.md' },
      { label: '海报', path: LEMO + '/isometric-picture-book/poster.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-paper-popup',
    layer: 'comic',
    name: '纸片立体书',
    oneLine: '桌上翻开一本立体书，纸片角色带白边在弹起的纸景前表演，真台灯、真微距镜头',
    source: LEMO + '/paper-popup/STYLE.md',
    tags: ['绘本', '纸艺', '3D', '动画风格'],
    kind: 'image',
    bullets: [
      '两个世界同框：写实的桌面（HDRI 光）＋ 扁平的纸片（厚白边、灰卡纸边）',
      '靠尺度与材质冲突取胜——让真光和真景深把纸片「做实」',
      '景片沿底边弹起（V 折），不是淡入',
      '角色也是纸片，几厘米高，投出剪纸形状的阴影',
    ],
    howto: '做手工感、童心、礼物/贺卡式的叙事；样片 The Little Sprite\'s Adventure。',
    sources: [
      { label: '风格规范 STYLE.md', path: LEMO + '/paper-popup/STYLE.md' },
      { label: '海报', path: LEMO + '/paper-popup/poster.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-shadow-puppet',
    layer: 'comic',
    name: '皮影戏',
    oneLine: '半透明的染色皮偶贴着棉布幕，油灯在后面打光——镂空得像蕾丝，动作是侧身表演',
    source: LEMO + '/shadow-puppet/STYLE.md',
    tags: ['东方', '皮影', '剪影', '动画风格'],
    kind: 'image',
    bullets: [
      '一切都在侧影里发生：角色只有轮廓与镂空，不画正脸',
      '光从左后方来，皮偶是暗的、镂空是亮的——明暗关系不能反',
      '关节分段摆动，动作是「操纵」出来的，不是流畅补间',
      '锣鼓点决定节奏，一个亮相就是一记锣',
    ],
    howto: '中国传统故事、神话、民间叙事；样片 Hou Yi Shoots the Suns。也适合做剪影式的抽象叙事。',
    sources: [
      { label: '风格规范 STYLE.md', path: LEMO + '/shadow-puppet/STYLE.md' },
      { label: '海报', path: LEMO + '/shadow-puppet/poster.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-papercut-red',
    layer: 'comic',
    name: '红色窗花剪纸',
    oneLine: '中国窗花活起来：关节可动的红色剪纸上场，镂空就是画面，光从洞里进来',
    source: LEMO + '/papercut-red/STYLE.md',
    tags: ['东方', '剪纸', '节庆', '动画风格'],
    kind: 'image',
    bullets: [
      '剪就是画：轮廓由剪刀决定，洞的形状就是形体的负形',
      '阴阳剪法（留红/留白）两套逻辑不能混用',
      '关节用铆钉式连接，动作幅度大、干脆',
      '配色克制：正红 + 纸白，最多加一点金',
    ],
    howto: '春节、年味、民俗、喜庆题材；样片 Nian Comes to Town。',
    sources: [
      { label: '风格规范 STYLE.md', path: LEMO + '/papercut-red/STYLE.md' },
      { label: '海报', path: LEMO + '/papercut-red/poster.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-risograph',
    layer: 'comic',
    name: '孔版印刷（Riso）',
    oneLine: '像在油印机上逐帧印出来的：两三种半透明专色叠印在暖纸上，网点、墨粒、永远对不准的版',
    source: LEMO + '/risograph/STYLE.md',
    tags: ['印刷风格', 'zine', '漫画', '复古'],
    kind: 'image',
    bullets: [
      '2–3 种半透明专色，叠印处产生第三色——这是 riso 的核心，别直接画第三种颜色',
      '错版是签名：色块与线故意错开 1–2mm',
      '网点、针孔、走纸痕都要留，太干净就不像印的',
      '人物小、场面大：一个小人在大片色块里',
    ],
    howto: '独立漫画、zine、海报、文艺短片——当下最被认可的印刷质感；样片 Sunday Ride。',
    sources: [
      { label: '风格规范 STYLE.md', path: LEMO + '/risograph/STYLE.md' },
      { label: '海报', path: LEMO + '/risograph/poster.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-one-line',
    layer: 'comic',
    name: '一笔画',
    oneLine: '一条墨线，从不离开纸面。画面里所有东西都是这条线在画，转场不切、是变形',
    source: LEMO + '/one-line/STYLE.md',
    tags: ['线条', '极简', '动画风格', '手绘'],
    kind: 'image',
    bullets: [
      '全片可以真的只是一个点数组：从落笔到最后一帧不断线',
      '没有填充、没有明暗、没有第二种线宽',
      '角色、场景、甚至时间都是这条线——变形即转场',
      '镜头跟着笔尖跑，带一点滞后与预判',
    ],
    howto: '做极简、俏皮、音乐驱动的小品；样片 The Line That Never Lifted。参考《La Linea》。',
    sources: [
      { label: '风格规范 STYLE.md', path: LEMO + '/one-line/STYLE.md' },
      { label: '海报', path: LEMO + '/one-line/poster.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-microgame',
    layer: 'comic',
    name: '微游戏快闪',
    oneLine: '一个词、几秒钟、一个动作：每个微游戏都是完全不同的画风，片子越来越快',
    source: LEMO + '/microgame/STYLE.md',
    tags: ['游戏', '快节奏', '动画风格', '亚文化'],
    kind: 'image',
    bullets: [
      '一条指令字 + 一个动作 = 一个微游戏，2–5 秒结束',
      '每个微游戏换一套画风（像素/剪纸/涂鸦/3D），风格切换本身就是节奏',
      '结果用大字判词（成功/失败）一刀切，不留过渡',
      '全片速度递增，最后一个最荒诞',
    ],
    howto: '做快节奏、鬼畜、梗密集的短片；样片 Five-Second Astronaut。参考 WarioWare。',
    sources: [
      { label: '风格规范 STYLE.md', path: LEMO + '/microgame/STYLE.md' },
      { label: '海报', path: LEMO + '/microgame/poster.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-game-show',
    layer: 'comic',
    name: '综艺节奏扁平',
    oneLine: '扁平矢量的节奏游戏综艺：厚描边玩偶吉祥物、糖果色条纹与放射线、每一击都落在固定节拍上',
    source: LEMO + '/game-show/STYLE.md',
    tags: ['综艺', '扁平', '游戏', '动画风格'],
    kind: 'image',
    bullets: [
      '厚墨线 + 糖果色条纹 + 放射线，是日本综艺 telop 那套视觉',
      '所有动作对齐固定节拍网格，不自由发挥',
      '呼麦式来回：cue → answer，一问一答',
      '每回合结束给一个「判词」大字',
    ],
    howto: '做热闹、竞技、综艺感的短片；样片 AI进化节拍 Rhythm of AI 1997 → 2026。',
    sources: [
      { label: '风格规范 STYLE.md', path: LEMO + '/game-show/STYLE.md' },
      { label: '海报', path: LEMO + '/game-show/poster.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-variety-hanazi',
    layer: 'comic',
    name: '综艺花字（Hanazi）',
    oneLine: '日韩综艺式的动态花字：大字带描边与投影砸进画面，跟着语速逐字蹦出，情绪靠字的大小与歪斜',
    source: MG15 + '/prompts/18-hanazi.md',
    tags: ['综艺', '花字', '日韩', '动画风格'],
    kind: 'image',
    bullets: [
      '花字是表演：字要有弹入、抖动、歪斜，不能只是淡入',
      '厚描边 + 硬投影 + 高饱和，保证小屏上也能读',
      '竖屏 9:16 是原生画幅，字占屏比例比横屏大得多',
      '每个字跟着语音节奏逐字出现，重音字单独放大',
    ],
    howto: '做综艺感、vlog、科普花字、竖屏短视频；原片 喵呜日记 EP.07，AI 评审 7.64/10。',
    sources: [
      { label: '完整提示词', path: MG15 + '/prompts/18-hanazi.md' },
      { label: '源码', path: MG15 + '/demos/18-hanazi' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-sticker-explainer',
    layer: 'comic',
    name: '粗描边贴纸人科普',
    oneLine: '回形针/林超那种贴纸人 MG：粗黑描边的人物贴进真实物件里，靠贴纸的「贴」来讲解',
    source: MG15 + '/prompts/19-paperclip.md',
    tags: ['漫画', '贴纸', '科普', '动画风格'],
    kind: 'image',
    bullets: [
      '粗描边 + 纯色填充 + 白边，贴着真实照片或物体走',
      '人物是「讲解员」不是主角：它的作用是当指针',
      '信息靠移动贴纸来推进，不靠字幕堆叠',
      '一个镜头只讲一件事，讲完立刻换贴纸',
    ],
    howto: '做科普、拆解、知识类 MG，视觉记忆点强；原片「一部手机里，藏着多少种元素？」AI 评审 7.71/10。',
    sources: [
      { label: '完整提示词', path: MG15 + '/prompts/19-paperclip.md' },
      { label: '源码', path: MG15 + '/demos/19-paperclip' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-synthwave-80s',
    layer: 'comic',
    name: '复古 80s Synthwave / VHS',
    oneLine: '霓虹网格、落日、磁带噪点：80 年代合成器美学，和赛璐璐动画共用同一个年代底色',
    source: MG15 + '/prompts/10-synthwave.md',
    tags: ['复古', '80s', '赛博', '动画风格'],
    kind: 'image',
    bullets: [
      '配色锁死：品红 / 青 / 深紫，加一点橙当落日',
      '透视网格地平线是标志性构图，镜头常做向前推进',
      'VHS 质感要真：扫描线、色差、噪点、偶尔的磁迹跳动',
      '字用霓虹描边或铬金属反射，不要现代无衬线',
    ],
    howto: '做 80 年代怀旧、合成器音乐、赛博题材；原片 NEON DRIVE 霓虹夜驰 1986，AI 评审 8.21/10（本库最高分之一）。',
    sources: [
      { label: '完整提示词', path: MG15 + '/prompts/10-synthwave.md' },
      { label: '源码', path: MG15 + '/demos/10-synthwave' },
    ],
    origin: 'referenced',
  },
  {
    id: 'cm-collage-cutout',
    layer: 'comic',
    name: '拼贴剪贴',
    oneLine: '旧杂志剪下来拼在一起：剪口毛边、纸质纹理、每块素材都在轻微地独立抖动',
    source: MG15 + '/prompts/06-collage.md',
    tags: ['拼贴', '拼贴风格', '手工', '动画风格'],
    kind: 'image',
    bullets: [
      '每一块都要有剪口毛边与纸张厚度，别做成矢量色块',
      '拼贴的幽默在「错位」：比例、年代、风格越不搭越好',
      '各元素轻微独立抖动，像手在一点点挪',
      '留白用纸底，不要用纯色背景',
    ],
    howto: '做脑洞、杂志感、独立风格短片；原片 NOGGIN 脑洞季刊，AI 评审 8.14/10。',
    sources: [
      { label: '完整提示词', path: MG15 + '/prompts/06-collage.md' },
      { label: '源码', path: MG15 + '/demos/06-collage' },
    ],
    origin: 'referenced',
  },
]

/**
 * 漫画层的「云端 → 本地」对应。
 *
 * 条目上的 source 写的是本地副本路径，但**最初的来源在 GitHub**——不能只标下载之后的位置。
 * 这里统一补两件事：
 *   ① source 改写成云端仓库里的位置（面板「出处」、specOf 的「出处」都读它）；
 *   ② sources 最前面插入云端原文 URL，本地副本降级为「本地 · xxx」排在后面。
 * refOf 的「复制引用」取 sources[0]，所以粘给 AI 的是云端地址，不是我这台机器的 D 盘路径。
 */
const CLOUD = {
  lemo: 'https://github.com/lemomo-ai/lemo-opuscar',
  mg: 'https://github.com/Vincentwei1021/mg-styles-15',
}
for (const e of COMIC_ENTRIES) {
  const local = String(e.source)
  const isMg = local.startsWith(MG15)
  const repo = isMg ? CLOUD.mg : CLOUD.lemo
  const rel = (isMg ? '' : 'styles/') + local.slice((isMg ? MG15 : LEMO).length + 1)
  const cloud = repo + '/blob/main/' + rel
  e.cloud = cloud
  e.source = repo.replace('https://', '') + ' · ' + rel.replace(/(\/STYLE\.md|\.md)$/, '')
  e.sources = [
    { label: '云端原文', url: cloud },
    ...(Array.isArray(e.sources) ? e.sources : []).map((s) => ({ ...s, label: '本地 · ' + s.label })),
  ]
}

/**
 * 每层的筛选芯片。
 *
 * 条目的 tags 是「写给自己的注释」（200 个里有 143 个只出现一次），不适合直接当筛选维度。
 * 这里给每层单独定一组**可用作筛选**的标签：语义不重叠、每个至少命中 2 条、覆盖本层主要群体。
 * 面板只渲染这一组；条目的 tags 仍原样保留，搜索与 nature 判定照旧。
 */
/**
 * ── 个人主页 / 作品集（GitHub 上的参考做法）──────────────────────────
 * 12 种常见做法的代表仓库，按 star 数从 GitHub 搜出来挑的。
 * 封面取自各自 README 的截图（已下载到 _design/covers/）；README 没截图的给色卡。
 * 这些是**别人的仓库**，只作参照，别把整套布局照搬。
 */
/**
 * ──  WEB_UI_STYLES ───────────────────────────────────────────────────
 * 通用网页 UI 风格范式：新拟态、玻璃拟态、液态玻璃、拟物、Y2K 铬金属等。
 * 和「个人主页」的区别：那些是完整站点，这些是可复用到任何页面的视觉语言。
 */
const WEB_UI_STYLES = [
  {
    id: 'ui-neumorphism',
    name: '新拟态（Neumorphism / Soft UI）',
    oneLine: '同一底色上「凸起一块、凹进一块」——只靠高光与阴影的明暗差塑形，几乎没有边框',
    source: 'https://github.com/adamgiebl/neumorphism',
    tags: ['网页风格', '新拟态', '浅色'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ui-neumorphism.png',
    bullets: [
      '双阴影定生死：亮阴影在左上、暗阴影在右下；反过来就是凹（inset）',
      '底色和控件色必须是同一个（比如都是 #e0e0e0），换了色就破功',
      '**可访问性是硬伤**：灰底 + 灰字的对比度通常不到 3:1，必须补深色文字/图标',
      '别做大面积：整套页面都新拟态会「软」到看不清层级，只用在控件上',
    ],
    howto: '设置面板、开关、滑块这类小控件；做整站风格要非常克制。',
    sources: [
      { label: '云端仓库（★ 6.2k）', url: 'https://github.com/adamgiebl/neumorphism' },
      { label: '在线生成器', url: 'https://neumorphism.io/' },
      { label: '封面（生成器截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ui-neumorphism.png' },
    ],
    origin: 'referenced',
  },
  {
    id: 'ui-glass',
    name: '玻璃拟态（Glassmorphism）',
    oneLine: '半透明磨砂卡片浮在彩色背景上，边缘一道亮线、背后隐约透出内容',
    source: 'https://github.com/miketromba/css.glass',
    tags: ['网页风格', '玻璃拟态', '浅色'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ui-glass.png',
    bullets: [
      '四件套，缺一不可：`backdrop-filter: blur()` + 半透明背景 + 1px 亮边 + 彩色/有图案的底',
      '背景必须「有东西」：纯色底下毛玻璃等于没有，渐变或图片才看得出',
      '模糊值常用 8–20px；低于 6px 看不出，高于 30px 卡片会像没对焦',
      '性能坑：多个 backdrop-filter 叠加在低端机上会掉帧，控制在 3 层以内',
    ],
    howto: '悬浮导航、卡片、侧栏；背景平淡时先给它加一层渐变或图片。',
    sources: [
      { label: '云端仓库（★ 459）', url: 'https://github.com/miketromba/css.glass' },
      { label: '在线生成器', url: 'https://css.glass/' },
      { label: '封面（生成器截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ui-glass.png' },
    ],
    origin: 'referenced',
  },
  {
    id: 'ui-liquid-glass',
    name: '液态玻璃（Liquid Glass · iOS 26）',
    oneLine: '玻璃拟态的进化版：不是「磨砂」而是「折射」——边缘像透镜一样把背后画面放大、扭曲',
    source: 'https://github.com/VII-Cae/hyalite--liquid-glass',
    tags: ['网页风格', '玻璃拟态', '深色'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ui-liquid-glass.jpg',
    bullets: [
      '和玻璃拟态的分界：磨砂 blur 是**扩散**，液态玻璃是**折射**（Snell 定律 → feDisplacementMap）',
      '关键在边缘：圆角矩形做 SDF 距离场，靠近边界处折射最强，中间几乎透明',
      '必须有高光描边（specular line），否则看起来只是块扭曲的塑料',
      '实现重（SVG filter / WebGL），移动端先测性能；纯 CSS 版只能近似',
    ],
    howto: '想跟iOS 26 视觉语言同步时用；普通后台系统没必要上这个。',
    sources: [
      { label: '云端仓库（★ 278）', url: 'https://github.com/VII-Cae/hyalite--liquid-glass' },
      { label: '纯 CSS 复刻（★ 119）', url: 'https://github.com/nikdelvin/liquid-glass' },
      { label: '封面（hyalite README）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ui-liquid-glass.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'ui-skeuo',
    name: '拟物 / 软 UI（Skeuomorphism）',
    oneLine: '从「这是屏幕上的控件」退回「这是个真实物件」——皮革、木纹、缝线、凸起按钮',
    source: 'https://github.com/daniruiz/skeuos-css',
    tags: ['网页风格', '拟物', '浅色'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ui-skeuo.png',
    bullets: [
      '新拟态是「单色阴影」，拟物是「材质」：有纹理、有厚度、有接缝',
      '阴影层更多（内阴影 + 外阴影 + 高光），比新拟态重，但也更好认',
      '现在多在怀旧/游戏化场景用；企业后台用会被觉得过时',
      '关键是光影方向要一致——全站统一一个光源，否则像拼贴',
    ],
    howto: '复古风产品、游戏化界面、需要「真实感」的展示页。',
    sources: [
      { label: '云端仓库（★ 76）', url: 'https://github.com/daniruiz/skeuos-css' },
      { label: '封面（README Demo）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ui-skeuo.png' },
    ],
    origin: 'referenced',
  },
  {
    id: 'ui-y2k',
    name: 'Y2K 铬金属（Chrome / Future Retro）',
    oneLine: '液态金属大字 + 星芒 + 深蓝黑底 + 网格——千禧年对未来的想象，现在又回来了',
    source: 'https://github.com/bryan-1981/bryan-1981.github.io',
    tags: ['网页风格', 'Y2K', '暗色'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ui-y2k.png',
    bullets: [
      '主角是字：超大号无衬线 + 铬金属渐变（银→蓝→白）+ 外发光，字就是海报',
      '配角是星芒和光环：四角星、同心圆轨迹，数量要少，一两个足够',
      '底色深蓝近黑 + 细网格，导航做成胶囊形玻璃条',
      '适合「酷」不适合「可信」：银行、医疗别用',
    ],
    howto: '个人品牌、音乐/潮牌、创意作品集；要有「未来复古」情绪时用。',
    sources: [
      { label: '云端仓库（★ repo not found）', url: 'https://github.com/bryan-1981/bryan-1981.github.io' },
      { label: '在线站点', url: 'https://bryan-1981.github.io/' },
      { label: '封面（站点截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ui-y2k.png' },
    ],
    origin: 'referenced',
  },
  {
    id: 'ui-style-lab',
    name: 'Style Lab（同一内容 84 种皮肤）',
    oneLine: '把「风格」本身做成可切换的变量：文字不动，只换字体、配色、表面和动效',
    source: 'https://github.com/TamiloreO/style-labs',
    tags: ['网页风格', '主题系统', '风格实验'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ui-style-labs.jpg',
    bullets: [
      '核心洞察：内容不变，风格是可替换的一层——把 type/color/surface/motion 抽成变量',
      '84 种 skin 同页切换，能直接对比「同一段话在不同风格下读起来多不一样」',
      '做主题系统前先拿它当标尺：你的变量拆得够不够，切换时会不会露出没覆盖的硬编码',
      '它本身不是一种风格，是**风格的实验台**',
    ],
    howto: '做多主题产品、设计系统重构、或者单纯想快速试风格时用。',
    sources: [
      { label: '云端仓库（★ 1）', url: 'https://github.com/TamiloreO/style-labs' },
      { label: '封面（站点截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ui-style-labs.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'ui-glasswork',
    name: 'Glasswork（可拆解的玻璃材质）',
    oneLine: '把玻璃效果拆成可调参数——不是给你一段 CSS，而是让你理解每一层在干什么',
    source: 'https://github.com/kubai087/glasswork',
    tags: ['网页风格', '玻璃拟态', '深色'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ui-glasswork.jpg',
    bullets: [
      '把玻璃拆成：底色、模糊、饱和度、边框、内阴影——每层单独开关看差异',
      '适合「抄了一段 CSS 但不知道为什么好看」的人，边调边看懂',
      '产出是可复制的 CSS 变量，改主题时只动变量',
    ],
    howto: '要真正掌握玻璃拟态、或需要把效果做成主题变量时用。',
    sources: [
      { label: '云端仓库（★ 112）', url: 'https://github.com/kubai087/glasswork' },
      { label: '封面（README 截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ui-glasswork.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'ui-liquid-ios',
    name: 'iOS 液态玻璃复刻（纯 CSS）',
    oneLine: '不用 SVG filter/WebGL，纯 CSS 复刻 iOS 26 的 Liquid Glass——性能更好的近似版',
    source: 'https://github.com/nikdelvin/liquid-glass',
    tags: ['网页风格', '玻璃拟态', '浅色'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ui-liquid-ios.jpg',
    bullets: [
      '纯 CSS 方案（backdrop-filter + 多层渐变 + 内阴影），移动端掉帧风险小',
      '是**近似**：折射没有真的按 Snell 定律算，靠渐变模拟边缘扭曲',
      '和 ui-liquid-glass 的取舍：这个性能高、上手快；那个更真实、实现重',
    ],
    howto: '要在实际产品里上液态玻璃、又不想背 WebGL 的包袱时用。',
    sources: [
      { label: '云端仓库（★ 119）', url: 'https://github.com/nikdelvin/liquid-glass' },
      { label: '封面（README 截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/ui-liquid-ios.jpg' },
    ],
    origin: 'referenced',
  },
  {
    id: 'fe-stepfun-pinboard',
    name: '滚动炸开的拼贴（stepfun 首屏）',
    oneLine: '13 张手稿纸片先收拢成一摞、像被设计软件选中，滚动时按 z 分层炸开散落，鼠标移动还有按远近分层的视差',
    source: 'https://www.stepfun.com/',
    tags: ['网页风格', '交互方案', '滚动动画', '拼贴', '逆向产物'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-stepfun-pinboard.png',
    bullets: [
      'sticky 容器撑出 2326px 滚动行程；页面滚动时内容不动，只推进度 0→1',
      '13 张纸片各有一组 from/to 四元组 [left, top, w, h]，按 z 分层错开时间飞出去',
      '视差系数按 z 分档 **8 / 4.5 / 1.8 / -3**——远层反向动才有纵深，全同向就只是贴纸在飘',
      '黑色选中框 789×193 长到 1151×601，在进度 15%~55% 淡出；蓝锚点四组各两层交叉（旧淡出、新放大）',
      '鼠标用 **τ=145ms 的指数平滑**写进 CSS 变量，13 层共读一份；差值 <0.001 立刻停 rAF',
      '收拢态与展开态是**两张不同的图**交叉淡入（endSrc），不是一张图硬缩放——构图不同，缩放会糊',
    ],
    howto: '做产品首屏、发布会主视觉、作品集开场：想用「一叠素材被选中后炸开」讲从混沌到展开的叙事时用。依赖鼠标坐标与 hover，移动端要降级成静态或纯滚动版。',
    sources: [
      { label: '在线站点', url: 'https://www.stepfun.com/' },
      { label: '实现文档（含 13 组坐标与代码骨架）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/docs/stepfun-pinboard-hero.md' },
      { label: '封面（展开态截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-stepfun-pinboard.png' },
    ],
    origin: 'referenced',
  },
  {
    id: 'fe-stepfun-scroll-narrative',
    name: '整页滚动叙事（stepfun）',
    oneLine: '首屏用连续滚动驱动、后面每段用「进视口触发一次」——两套机制拼出从上到下的渐进感，不是一套动画',
    source: 'https://www.stepfun.com/',
    tags: ['网页风格', '交互方案', '滚动动画', '逆向产物'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-stepfun-scroll.png',
    bullets: [
      '**两套机制**：首屏 sticky + 连续进度（每滚 25px 都在变）；后面每段进入视口触发一次 CSS animation，之后恒定',
      '状态机只有三步：`data-home-reveal` 标元素 → `data-home-motion="pending"` 藏起来 → 进视口改 `"entering"` 播动画',
      '**这是 animation 不是 transition**：实测 `transitionDuration` 恒为 `0s`，看到 0s 别以为没动画',
      '四种变体靠 CSS 变量分档：默认 +22px/.72s、frame +38px/.9s、detail +26px/1s、**art 从 1.045 缩回**/1.2s',
      '错峰只用 `--home-enter-delay` 每层 +0.1s，不进 JS；触发阈值是 `视口高 - 60`（60 = 固定 header）',
      '首屏纸片的旋转是 `sin²(πp)` 钟形曲线——转过去再转回来、末尾必归零，奇数层反向',
      '移动端把进度二值化（`p >= .5 ? 1 : 0`），13 层 will-change 在手机上硬跑必掉帧',
    ],
    howto: '做长页产品站 / 发布会页面：首屏要「全程参与」时用连续进度，后面信息段只需要入场提示就用 reveal。别整页都上连续驱动，性能和可读性都会崩。',
    sources: [
      { label: '在线站点', url: 'https://www.stepfun.com/' },
      { label: '实现文档（reveal 系统 + 参数速查 + 踩坑）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/docs/stepfun-scroll-narrative.md' },
      { label: '首屏细节文档', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/docs/stepfun-pinboard-hero.md' },
      { label: '封面（四段拼接截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-stepfun-scroll.png' },
    ],
    origin: 'referenced',
  },
]

const PERSONAL_HOME = [
  {
    id: 'fe-ph-simplefolio',
    name: '极简单页（simplefolio）',
    oneLine: '一行自我介绍 + 三张项目卡 + 技能条，几乎没有装饰——干净到能直接改',
    source: 'https://github.com/cobiwave/simplefolio',
    tags: ['网页风格', '个人主页', '极简'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-ph-simplefolio.png',
    bullets: [
      '首屏只有三样：名字、一句话定位、两个按钮',
      '项目卡固定三段：标题 / 一行结果 / 技术栈标签',
      '圆角 8px、几乎无阴影，靠 80px 的段落间距撑开呼吸',
    ],
    howto: '要一个一天能改完、又不显廉价的个人站时首选；14.2k star，改法最多。',
    sources: [{ label: '仓库（★ 14k）', url: 'https://github.com/cobiwave/simplefolio' }],
  },
  {
    id: 'fe-ph-devportfolio',
    name: '极简 Astro 作品集（devportfolio）',
    oneLine: 'Astro + Tailwind 的极简作品集，首屏大字 + 横向项目带，构建产物极小',
    source: 'https://github.com/RyanFitzgerald/devportfolio',
    tags: ['网页风格', '个人主页', '极简'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-ph-devportfolio.png',
    bullets: [
      '标题字号 64–80px，正文 16px——用字号差制造层级，而不是靠颜色',
      '项目用横向卡片带，一屏能看到 2–3 个，不做瀑布流',
      '整站零图片也能成立（纯排版驱动）',
    ],
    howto: '想用 Astro、要极快首屏、内容以文字与项目链接为主时用它。',
    sources: [{ label: '仓库（★ 5.0k）', url: 'https://github.com/RyanFitzgerald/devportfolio' }],
  },
  {
    id: 'fe-ph-academicpages',
    name: '学术简历风（academicpages）',
    oneLine: '侧栏放身份与链接、正文放论文与时间线——科研人员的事实标准，17.8k star',
    source: 'https://github.com/academicpages/academicpages.github.io',
    tags: ['网页风格', '个人主页', '学术'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-ph-academicpages.png',
    bullets: [
      '两栏固定结构：左 30% 头像+身份+社交，右 70% 论文/项目列表',
      '每条成果一行：标题 + 作者 + 会议 + 徽章（PDF/Code/Slide）',
      '配色克制到只有黑灰加一个链接蓝，图表与公式才是主角',
    ],
    howto: '做科研/学术个人主页的首选骨架；换成你的论文即可，别改两栏结构。',
    sources: [
      { label: '仓库（★ repo not found）', url: 'https://github.com/academicpages/academicpages.github.io' },
      { label: '封面（README 截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-ph-academicpages.png' },
    ],
  },
  {
    id: 'fe-ph-3d-portfolio',
    name: '3D 交互作品集',
    oneLine: 'Three.js 做的可探索场景：不是滚动看页面，而是「走进」你的作品',
    source: 'https://github.com/adrianhajdin/project_3D_developer_portfolio',
    tags: ['网页风格', '个人主页', '3D'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-ph-3d-portfolio.png',
    bullets: [
      '模型本身要有意义（飞船/房间/工位），别为 3D 而 3D',
      '必须有降级路径：低端设备退回静态首图 + 普通列表',
      '加载期用进度条承接，超过 3 秒不给反馈就会掉人',
    ],
    howto: '前端/3D 方向、想用作品集本身证明技术能力时用；代价是首屏重、要兜底。',
    sources: [
      { label: '仓库（★ 7.1k）', url: 'https://github.com/adrianhajdin/project_3D_developer_portfolio' },
      { label: '封面（README 截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-ph-3d-portfolio.png' },
    ],
  },
  {
    id: 'fe-ph-terminal',
    name: '终端风（terminal portfolio）',
    oneLine: '整站是个终端窗口：敲 help 看命令、敲 about 看简介，开发者一看就懂',
    source: 'https://github.com/satnaing/terminal-portfolio',
    tags: ['网页风格', '个人主页', '终端'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-ph-terminal.png',
    bullets: [
      '保留常见命令（help/about/projects/contact），别发明新语法',
      '必须有 Tab 补全与 ↑ 历史，否则键盘用户立刻出戏',
      '字号 14–15px 等宽、行高 1.6，深色底对比 ≥7:1',
    ],
    howto: '开发者/运维方向、想显得极客时用；非技术访客会懵，记得留一个「普通模式」入口。',
    sources: [
      { label: '仓库（★ 831）', url: 'https://github.com/satnaing/terminal-portfolio' },
      { label: '封面（README 截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-ph-terminal.png' },
    ],
  },
  {
    id: 'fe-ph-bento',
    name: 'Bento 便当盒网格',
    oneLine: '大小不一的卡片各装一块内容——自我介绍、时钟、作品、留言板，扫一眼全在',
    source: 'https://github.com/Ladvace/astro-bento-portfolio',
    tags: ['网页风格', '个人主页', 'Bento'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-ph-bento.webp',
    bullets: [
      '网格用 CSS Grid + Subgrid，卡片跨 1/2/4 列，但永远对齐同一套轨道',
      '每张卡自洽：一个数字、一张图、一段话，不跨卡引用',
      '深色底 + 单一强调色（这里红），花哨只花在图案上',
    ],
    howto: '内容杂（作品+技能+生活+链接）又想一屏讲完时最合适；2026 年最主流的作品集版式。',
    sources: [
      { label: '仓库（★ 400）', url: 'https://github.com/Ladvace/astro-bento-portfolio' },
      { label: '封面（README 截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-ph-bento.webp' },
    ],
  },
  {
    id: 'fe-ph-vcard',
    name: 'vCard 名片式',
    oneLine: '整站就是一张翻开的名片：左头像右简介，点「More」滑出详情',
    source: 'https://github.com/codewithsadee/vcard-personal-portfolio',
    tags: ['网页风格', '个人主页', '名片'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-ph-vcard.png',
    bullets: [
      '主卡宽度锁 1000–1100px，两侧留白，像桌上一张实体卡',
      '分栏：左 40% 头像与联系方式，右 60% 简介与标签页',
      '阴影要重（0 20px 60px），才「浮」得起来',
    ],
    howto: '内容少、想快速有个像样门面时用；也适合当简历的可视化载体。',
    sources: [
      { label: '仓库（★ 8.2k）', url: 'https://github.com/codewithsadee/vcard-personal-portfolio' },
      { label: '封面（README 截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-ph-vcard.png' },
    ],
  },
  {
    id: 'fe-ph-developerfolio',
    name: '开发者作品集全家桶（developerFolio）',
    oneLine: '深色主题 + 动画 + 博客 + 多语言，开箱即用的重装模板',
    source: 'https://github.com/saadpasta/developerFolio',
    tags: ['网页风格', '个人主页', '模板'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-ph-developerfolio.png',
    bullets: [
      '首屏是插画+大字，滚动触发动画（每个区块进入时上浮 24px）',
      '技能按「熟练度条」展示——这个做法已经过时，建议换成项目里的实际使用',
      '所有文案集中在一个配置文件，改内容不用碰组件',
    ],
    howto: '想快速上线、能接受模板感时用；6.6k star，配套教程最多。',
    sources: [{ label: '仓库（★ 6.7k）', url: 'https://github.com/saadpasta/developerFolio' }],
  },
  {
    id: 'fe-ph-gitprofile',
    name: 'GitHub 同步生成（gitprofile）',
    oneLine: '只填 GitHub 用户名，作品与技能自动从仓库长出来',
    source: 'https://github.com/arifszn/gitprofile',
    tags: ['网页风格', '个人主页', '自动化'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-ph-gitprofile.png',
    bullets: [
      '内容源是 GitHub API：仓库、语言占比、star——写一次不用维护',
      '要处理「空账号」：没有星标仓库时页面不能塌成空白',
      '适合作为长期不更新的兜底站，不适合当主打作品集',
    ],
    howto: '不想维护内容、主要靠 GitHub 说话时用；想讲故事的场合别用。',
    sources: [
      { label: '仓库（★ 2.3k）', url: 'https://github.com/arifszn/gitprofile' },
      { label: '封面（README 截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-ph-gitprofile.png' },
    ],
  },
  {
    id: 'fe-ph-web-desktops',
    name: '桌面 OS 模拟',
    oneLine: '整站伪装成一个操作系统桌面：图标可双击、窗口可拖动，合集收录几十个',
    source: 'https://github.com/syxanash/awesome-web-desktops',
    tags: ['网页风格', '个人主页', '拟物'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-ph-web-desktops.png',
    bullets: [
      '封面截的是合集里最有名的 daedalOS（dustinbrett.com），不是某个模板',
      '交互必须真：窗口能拖动、能最小化，否则比普通页面更假',
      '图标网格 32px 间距、窗口圆角 12px、投影 0 24px 60px——这些尺寸决定它像不像真的',
      '移动端几乎无法成立——要么做触屏适配，要么直接退回列表页',
      '适合「作品多、需要分类」的人：文件夹即分类',
    ],
    howto: '想让人记住、且愿意为交互买单时用；做之前先想清楚移动端怎么办。',
    sources: [{ label: '合集仓库（★ 2.2k）', url: 'https://github.com/syxanash/awesome-web-desktops' }],
  },
  {
    id: 'fe-ph-portfolio-list',
    name: '开发者作品集合集（27.8k）',
    oneLine: '一份按字母排的开发者作品集清单——想看真实的人怎么做，从这里挑',
    source: 'https://github.com/emmabostian/developer-portfolios',
    tags: ['网页风格', '个人主页', '合集'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-ph-portfolio-list.png',
    bullets: [
      '收录的是真人站点，不是模板——适合判断「哪种风格真的有人用」',
      '按字母排，找参考时先按行业筛（设计/前端/数据）',
      '点进去看三件事：首屏一句话、项目怎么讲、联系方式在哪',
    ],
    howto: '动手前先在这里翻 10 个同类站，比看 100 条设计原则有用。',
    sources: [
      { label: '合集仓库（★ 28k）', url: 'https://github.com/emmabostian/developer-portfolios' },
      { label: '封面（README 截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-ph-portfolio-list.png' },
    ],
  },
  {
    id: 'fe-ph-portfolio-ideas',
    name: '作品集创意合集（portfolio-ideas）',
    oneLine: '带截图的创意库：同一个身份能长成什么样，一次看十几版',
    source: 'https://github.com/Evavic44/portfolio-ideas',
    tags: ['网页风格', '个人主页', '合集'],
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-ph-portfolio-ideas.png',
    bullets: [
      '每条带截图 + 技术栈 + 仓库链接，能直接看源码',
      '按角色分区（设计/开发/数据），先按角色筛再谈风格',
      '注意：里面的排版很多过时了，看结构别看细节',
    ],
    howto: '找版式灵感时用；但别抄具体配色与字体，那是别人的身份。',
    sources: [
      { label: '合集仓库（★ 6.4k）', url: 'https://github.com/Evavic44/portfolio-ideas' },
      { label: '封面（README 截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/fe-ph-portfolio-ideas.png' },
    ],
  },
  // ── 个人主页范式（方法论）──
  {
    id: 'fe-ph-paradigm-5section', layer: 'frontend',
    name: '个人主页五段式骨架（开发者向）',
    oneLine: 'Hero → 精选项目 → 关于/经历 → 技能栈 → 联系：identity → proof → action 的信息架构',
    source: 'codebegun / gitskins 实战指南',
    tags: ['个人主页', '范式', '信息架构', '开发者'], kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/homepage-paradigms/ph-5section.jpg',
    swatch: { a: '#0b1220', b: '#172554', fg: '#dbeafe', accent: '#f59e0b', pattern: 'grid' },
    bullets: [
      '五段骨架：Hero(名字+角色+一句话+CTA) → 精选项目(2-4个) → 关于 → 技能栈(关联真实项目) → 联系',
      '黄金法则：30秒内证明"能做事"——项目区是心脏，其余是框架；80%精力花在2-4个项目卡上',
      '项目卡四要素：做什么/为什么存在/你建了什么/结果与证据 + 两个必须能点的链接(Demo+Code)',
      'hero 不要写"software engineer"，写"专攻分布式系统与API性能的后端工程师"——让对的人自我筛选',
      '项目只放3-6个支撑定位的，不要20个；每个要有问题、关键技术决策、可衡量的结果',
      '决策者看的是决策质量与结果，不是技术清单——README 质量就是信任信号',
    ],
    howto: '要从零搭个人主页、决定放什么/怎么排时用。',
    sources: [{ label: '原始材料', url: 'https://www.codebegun.com/career/how-to-build-developer-portfolio-website' }],
    origin: 'referenced',
  },
  // ── 酷炫/抽象个人主页范式 ──
  {
    id: 'fe-ph-cool-webgl-shaders', layer: 'frontend',
    name: 'WebGL Shader 炫光作品集（ awwwards 级）',
    oneLine: 'GLSL 流体扭曲/全息渐变 + GPU 万级粒子 + Bloom/色差后期 + 磁性光标 + 3D hover',
    source: 'MerigoDavi/portfolio（award-winning 风格）',
    tags: ['个人主页', '酷炫', 'WebGL', 'Shader'], kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/homepage-paradigms/ph-webgl-shaders.jpg',
    swatch: { a: '#0b1220', b: '#172554', fg: '#dbeafe', accent: '#a78bfa', pattern: 'rays' },
    bullets: [
      '自定义 GLSL：Fluid Distortion / Holographic / Particles 三种 shader',
      'GPU 粒子系统 10000+ 实时动画；后期 Bloom、Chromatic Aberration',
      '磁性光标 ultra-advanced + lerp 平滑 + 3D hover 响应鼠标 + 手势交互',
      '三层动画栈：Framer Motion(声明式) + GSAP ScrollTrigger(复杂时间线) + React Spring(物理)',
      '性能分级：根据硬件 High/Medium/Low 三档自动降级',
      '组件分层：components/3d(FluidBackground/ParticleField) + effects(MagneticCursor) + sections + ui(LoadingScreen/SmoothScroll)',
    ],
    howto: '要做 award-winning 级炫光作品集、WebGL 特效拉满时用。',
    sources: [{ label: 'GitHub 原文', url: 'https://github.com/MerigoDavi/portfolio' }],
    origin: 'referenced',
  },
  {
    id: 'fe-ph-cool-dither', layer: 'frontend',
    name: 'WebGL Dither 动态背景 + 滚动揭示（抽象）',
    oneLine: 'Three.js 渲染可交互 dither shader 背景 + 可拖拽标题滑块 + 逐词点亮 + 粘性叙事',
    source: 'cpt-kenvie/keai.cool',
    tags: ['个人主页', '酷炫', '抽象', 'Dither'], kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/homepage-paradigms/ph-dither.jpg',
    swatch: { a: '#0b1220', b: '#172554', fg: '#dbeafe', accent: '#a78bfa', pattern: 'rays' },
    bullets: [
      '首屏 WebGL Dither 背景：Three.js 渲染可交互动态着色器',
      '动态标题：围绕身份文案的可拖拽视觉滑块效果',
      '滚动揭示：通过滚动进度逐词点亮品牌陈述',
      '媒体瀑布流 + 粘性滚动区块做分步骤视觉叙事',
      '技术栈：React19 + Vite7 + Tailwind + Three.js/R3F；注意 Vite 要求 Node ≥20.19',
    ],
    howto: '要抽象、有质感的 dither/故障美学背景 + 滚动叙事时用。',
    sources: [{ label: 'GitHub 原文', url: 'https://github.com/cpt-kenvie/keai.cool' }],
    origin: 'referenced',
  },
  {
    id: 'fe-ph-cool-ascii', layer: 'frontend',
    name: 'ASCII 后期 + 生成艺术 + 16k 粒子（极客抽象）',
    oneLine: '一个 WebGL context 贯穿全站：场景变 ASCII 字符画 + 手写折射 shader + 8 种生成艺术算法',
    source: 'Enzodiazzingaretti/portfolio（creative-coding/generative-art）',
    tags: ['个人主页', '抽象', '生成艺术', 'ASCII'], kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/homepage-paradigms/cool-ascii-generative.webp',
    swatch: { a: '#0b1220', b: '#172554', fg: '#dbeafe', accent: '#a78bfa', pattern: 'rays' },
    bullets: [
      'HeroGlass：全站一个 WebGL context，Three.js 场景用两遍 ASCII 滤镜变成字符画（逐格平均→字形映射，按场景测黑白点）',
      '文字后方有可读性遮罩变暗；名字上有手写折射 shader 的玻璃雕塑',
      '16000 粒子 swarm 完全在 vertex shader 里运动',
      '生成艺术 lab：8 个 canvas 作品各用不同算法族（Gray-Scott 反应扩散 / De Jong 吸引子 / Chladni 图形 / Verlet 布料 / 谐波仪…），带实时参数和种子随机（同种子同作品）',
      '性能纪律：WebGL 背景非 hero 区 30fps、遮罩后和隐藏标签页停止；预加载每会话一次；封面 8秒~600KB 短片而非完整视频',
    ],
    howto: '要极客抽象风：ASCII 字符画 + 生成艺术 + 粒子 shader 时用。',
    sources: [{ label: 'GitHub 原文', url: 'https://github.com/Enzodiazzingaretti/portfolio' }],
    origin: 'referenced',
  },
  {
    id: 'fe-ph-cool-particle-narrative', layer: 'frontend',
    name: '百万粒子叙事型作品集（WebGPU）',
    oneLine: '100万+ GPGPU 粒子随叙事变化 + AI 生成日记/语音，每次访问都不同',
    source: 'momentchan/drift（WebGPU showcase）',
    tags: ['个人主页', '酷炫', '粒子', 'WebGPU', '叙事'], kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/homepage-paradigms/cool-particle-narrative.png',
    swatch: { a: '#0b1220', b: '#172554', fg: '#dbeafe', accent: '#a78bfa', pattern: 'rays' },
    bullets: [
      'GPGPU 粒子模拟即叙事机器：粒子不是装饰，代表角色的精神状态',
      '点击/拖拽粒子向外绽放再重组，像在呼吸；100万+ 粒子实时',
      '每次访问 AI 生成新日记文本与语音，角色内心世界不重复',
      'React + Three.js + 自定义 shader 处理氛围，OpenAI 生成日记（prompt 精心调过保持主题连贯又允许随机）',
      '核心洞察：让粒子承载意义而非纯视觉炫技，技术+叙事结合才打动人',
    ],
    howto: '要把炫酷粒子和叙事结合、做出"活着"感觉的作品集时用。',
    sources: [{ label: 'GitHub 原文(★ 14）', url: 'https://github.com/momentchan/drift' }],
    origin: 'referenced',
  },
  {
    id: 'fe-ph-cool-fiveworlds', layer: 'frontend',
    name: '五世界切换式互动作品集（Astro+Three.js）',
    oneLine: '同一套内容映射成 5 个艺术方向不同的世界（Cosmic/Archipelago/Jianghu/Linework/Room）',
    source: 'qiuner/qiuner.github.io（191 stars）',
    tags: ['个人主页', '抽象', '多世界', 'Astro'], kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/homepage-paradigms/ph-fiveworlds.jpg',
    swatch: { a: '#0b1220', b: '#172554', fg: '#dbeafe', accent: '#a78bfa', pattern: 'rays' },
    bullets: [
      '内容集中在单一核：项目/奖项/技能/时间线/链接都引用稳定作品集ID',
      '五种世界：Cosmic / Archipelago / Jianghu / Linework / Qiuner\'s Room，各有艺术方向、镜头语言、交互模型',
      '共享 Runtime 统一渲染器/帧调度/输入路由/质量预算/世界会话/资源清理',
      '门户式场景跳转：目标世界先准备，失败/取消回退来源世界',
      '静态优先：Astro 先输出可阅读静态作品集，再逐步挂载 WebGL——JS/WebGL 不可用时降级静态内容',
    ],
    howto: '要做多主题/多世界切换、且兼顾静态降级的抽象作品集时用。',
    sources: [{ label: 'GitHub 原文(★ 192）', url: 'https://github.com/qiuner/qiuner.github.io' }],
    origin: 'referenced',
  },
  {
    id: 'fe-ph-cool-glass-cosmic', layer: 'frontend',
    name: '3D WebGL + 玻璃拟态宇宙风作品集',
    oneLine: '全息 deck + Bento 传记 + RGB 悬浮 dock + 2K NASA 星球 3D + 磁性光标星空',
    source: 'chiranjibsahoo/chiranjib-portfolio',
    tags: ['个人主页', '酷炫', '3D', '玻璃拟态'], kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/homepage-paradigms/cool-glass-cosmic.jpg',
    swatch: { a: '#0b1220', b: '#172554', fg: '#dbeafe', accent: '#a78bfa', pattern: 'rays' },
    bullets: [
      'Hero 三态切换：Cosmos / Interactive Piano / Mindset',
      '背景 3D 多面体 + 星空 WebGL；真实 2K NASA 星球贴图 + Solar Smash 物理 lab',
      '玻璃拟态设计系统 + RGB 悬浮 dock + 滚动响应 + 3D 卡片透视倾斜与高光',
      '程序化 Web Audio 环境音/SFX；磁性光标 + 火花反馈；canvas-confetti 庆祝粒子',
      'GitHub REST API 实时同步 + 离线回退；Lenis 平滑滚动与遮罩协调；Vercel 1年不可变缓存',
    ],
    howto: '要宇宙/科幻感 + 玻璃拟态 + 大量交互彩蛋的炫酷作品集时用。',
    sources: [{ label: 'GitHub 原文', url: 'https://github.com/chiranjibsahoo/chiranjib-portfolio' }],
    origin: 'referenced',
  },

  {
    id: 'fe-ph-paradigm-editorial', layer: 'frontend',
    name: '编辑式作品集范式（设计师向）',
    oneLine: '作品本身是产品：编辑式排版 + 衬线大标题 + 大量留白 + 项目为中心 + 手工感',
    source: 'Creative/Developer Page Templates · Portfolio Landing',
    tags: ['个人主页', '范式', '编辑式', '设计师'], kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/homepage-paradigms/ph-editorial.jpg',
    swatch: { a: '#0b1220', b: '#172554', fg: '#dbeafe', accent: '#f59e0b', pattern: 'grid' },
    bullets: [
      '五条原则：视觉叙事(作品集本身就是产品) / 编辑式排版(衬线大字+留白) / 项目为中心 / 手工感 / 性能',
      '区块顺序：Hero(名字+头衔+标语+滚动提示) → 精选作品(3-6个hover网格) → 简介(照片+2-3句) → 客户/认可条 → 联系CTA → 极简页脚',
      '排版地图：Hero名字72px衬线/80行高，标语20px/32行高，项目标题28px衬线，正文16px/28行高',
      '配色：暖白底 #FAFAF8、主文字 #1A1A1A、次级 #666、卡片 #F0F0EE，hover放大1.02+阴影',
      '间距：Hero满屏100vh、区块padding 120px桌面/80px移动、项目网格gap 24px、容器1200px',
    ],
    howto: '要做设计师/创意类作品集、走编辑式排版路线时用。',
    sources: [{ label: '原始材料', url: 'https://github.com/balavenkatesh3322/awesome-developer-porfolio' }],
    origin: 'referenced',
  },
  {
    id: 'fe-ph-paradigm-style-spec', layer: 'frontend',
    name: '个人主页书面设计规范（Style Spec）',
    oneLine: '锁定风格后先写一页规范：Token表/版式范式/交互规范/警戒线/Checklist——偏离先改规范再改代码',
    source: 'IcarusYe12138/Portfolio-site-by-IcarusYe · references/01-design-and-style.md',
    tags: ['个人主页', '范式', '设计规范', '方法论'], kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/homepage-paradigms/ph-style-spec.jpg',
    swatch: { a: '#0b1220', b: '#172554', fg: '#dbeafe', accent: '#f59e0b', pattern: 'grid' },
    bullets: [
      '方法论四步：找风格参考 → 锁定风格Demo → 写书面Style Spec → 按规范实现',
      'Style Spec 必含五节：Token表(色彩含场景与占比上限/字体三角色/间距圆角层级) + 版式范式 + 交互规范(时长上限/曲线/触发/hover) + 警戒线(禁止事项) + Checklist',
      '规范一经定稿，任何偏离都要先改规范再改代码——否则风格在迭代中漂移',
      '装饰母题数据驱动不用照片：点阵场/磁贴场/等值线/三角点阵，单一母题贯穿全站，零图片请求自适应',
      '编号文化：卡片/章节/案例全带mono编号(01/02)形成档案感；4档断点；超宽屏砍装饰不放大布局',
      '文案纪律：统一英语变体(英式/美式只选一种)、分隔符只用一种(推荐·)、正文禁em-dash、编号体系统一',
    ],
    howto: '要把个人主页做得风格统一、不随迭代漂移时先写这份规范。',
    sources: [{ label: '原始材料', url: 'https://github.com/IcarusYe12138/Portfolio-site-by-IcarusYe/blob/master/references/01-design-and-style.md' }],
    origin: 'referenced',
  },
  {
    id: 'fe-ph-paradigm-layered', layer: 'frontend',
    name: '分层深度范式（给不同访客看不同层）',
    oneLine: '快速摘要给所有人扫读 + 技术读者可深入的路径——工程师看决策/创始人看结果/招聘看信号',
    source: 'DEV.to · Your GitHub Personal Page Is Losing You Opportunities',
    tags: ['个人主页', '范式', '分层深度', 'GitHub'], kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/homepage-paradigms/ph-layered.jpg',
    swatch: { a: '#0b1220', b: '#172554', fg: '#dbeafe', accent: '#f59e0b', pattern: 'grid' },
    bullets: [
      '三类访客：资深工程师看架构思考、非技术创始人看成果、招聘90秒扫读——仓库列表服务不了任何一方',
      '分层深度：一屏可扫的摘要给所有人 + 想深入的技术读者有路径可走',
      '先定目标(找特定岗位/接自由职业/开源圈信誉/技术权威)——"全部都要"的页面通常一个都转化不了',
      '结构：Hero(具体定位非职位) → 精选项目(3-6非20) → 技术可信层(开源贡献/演讲/架构文章) → 写作/架构笔记 → 意图化联系CTA',
      '项目摘要四段式：问题背景 → 关键技术决策 → 实现亮点 → 可衡量影响/教训',
      '一篇400字"为什么选这个数据库"的技术决策文，比任何技术栈列表都更能显示工程成熟度',
    ],
    howto: '要让个人主页同时打动工程师/创始人/招聘方时用。',
    sources: [{ label: '原始材料', url: 'https://dev.to/maya_bayers/your-github-personal-page-is-losing-you-opportunities-heres-how-to-fix-it-342i' }],
    origin: 'referenced',
  },

]

// 这 12 条全是别人的仓库，明确标成引用（origin 字段默认是 'mine'，漏写就会被当成自制）
for (const e of PERSONAL_HOME) e.origin = 'referenced'

/**
 * ── 动效设计（motion）────────────────────────────────────────────────
 * 时间、缓动、编排、转场——界面「高级感」的那一半，和视觉风格是两件事。
 * 分四组：原则 / 缓动与转场 / 微交互 / 引擎。全部是别人的开源项目，只作参照。
 */
const MOTION_ENTRIES = [
  {
    id: 'mo-motion-skill',
    name: '通用动效原则（Lottie）',
    oneLine: 'timing / easing / choreography 三件套——专为 AI agent 写的动效规范，不是给人看的教程',
    source: 'https://github.com/LottieFiles/motion-design-skill',
    tags: ['动效风格', '原则', 'AI skill'],
    kind: 'demo',
    swatch: { a: '#141225', b: '#2a2450', fg: '#e8e6ff', accent: '#8b7cf6', pattern: 'grid' },
    bullets: [
      'timing 分三档：微反馈 100–150ms、状态切换 200–300ms、页面转场 300–500ms',
      'easing：进场用 ease-out（快进慢出），出场用 ease-in；位移超过 400px 才考虑 spring',
      'choreography：同组元素错峰 30–50ms，超过 6 个元素就分组，别一起动',
    ],
    howto: '写任何交互动效前先对一遍这三条；它是 skill 形式，可以直接丢给 agent 读。',
    sources: [{ label: '仓库（★ 3.8k）', url: 'https://github.com/LottieFiles/motion-design-skill' }],
  },
  {
    id: 'mo-principles',
    name: '动效设计原则（判定标准）',
    oneLine: '一套可执行的判断标准：什么时候该动、动多少、什么时候该干脆不动',
    source: 'https://github.com/kylezantos/design-motion-principles',
    tags: ['动效风格', '原则'],
    kind: 'demo',
    swatch: { a: '#1a1410', b: '#332620', fg: '#f5ece4', accent: '#e08a4a', pattern: 'stripes' },
    bullets: [
      '动效只服务三件事：引导注意力、表达状态变化、维持空间连续',
      '没有状态变化的动画就是装饰，删掉',
      '每个动画问一句「去掉它，用户会困惑吗」——不会就删',
      '同屏同时动的不超过 3 组；组间位移差 40px 以上才看得出层次，否则挤成一团',
    ],
    howto: '做交互评审时当 checklist 用；也能挡住「这个能不能加个动效」这类需求。',
    sources: [{ label: '仓库（★ 1.7k）', url: 'https://github.com/kylezantos/design-motion-principles' }],
  },
  {
    id: 'mo-easing',
    name: '缓动曲线速查（easings.net）',
    oneLine: '所有标准缓动曲线的可视对照：从 easeInSine 到 easeInOutBack，一眼挑对',
    source: 'https://github.com/ai/easings.net',
    tags: ['动效风格', '缓动与转场'],
    kind: 'demo',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/mo-easing.png',
    bullets: [
      '默认组合：进场 easeOutCubic、出场 easeInCubic、双向过渡 easeInOutCubic',
      '弹跳感用 easeOutBack（过冲约 10%），别自己手调 cubic-bezier',
      '同一页面里缓动曲线不超过 3 种，多了就没有「节奏」可言',
    ],
    howto: '写 CSS transition 前先在这里挑一条；它是动效里最容易做对、也最容易做砸的一项。',
    sources: [
      { label: '仓库（★ 8.7k）', url: 'https://github.com/ai/easings.net' },
      { label: '封面（官网截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/mo-easing.png' },
    ],
  },
  {
    id: 'mo-barba',
    name: '页面转场（barba.js）',
    oneLine: '让多页站像单页一样无缝切换：旧页先退场、新页再进场，中间不留白',
    source: 'https://github.com/barbajs/barba',
    tags: ['动效风格', '缓动与转场'],
    kind: 'demo',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/mo-barba.png',
    bullets: [
      '转场总时长 400–600ms；超过 800ms 用户会以为卡住',
      '必须有「旧页退场」阶段，直接换页会闪白',
      '共享元素（同一张图/标题）跨页延续，是最省力的高级感',
    ],
    howto: '多页站（文档、作品集）想做出 App 手感时用；单页站不需要。',
    sources: [
      { label: '仓库（★ 13k）', url: 'https://github.com/barbajs/barba' },
      { label: '封面（官网截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/mo-barba.png' },
    ],
  },
  {
    id: 'mo-vivus',
    name: 'SVG 描线动画（vivus）',
    oneLine: '让线条像被笔一点点画出来——logo、插画、流程图的入场最常用手法',
    source: 'https://github.com/maxwellito/vivus',
    tags: ['动效风格', '缓动与转场'],
    kind: 'demo',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/mo-vivus.png',
    bullets: [
      '基于 stroke-dasharray / stroke-dashoffset，不需要 canvas',
      '描线速度按路径长度分配：长线快、短线慢，匀速会像机器',
      '描完再填充（fill 延迟 100–200ms），比同时出现自然',
    ],
    howto: 'logo 入场、手绘感插画、流程逐段出现；和「一笔画」那类视觉风格很搭。',
    sources: [
      { label: '仓库（★ 15k）', url: 'https://github.com/maxwellito/vivus' },
      { label: '封面（demo 截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/mo-vivus.png' },
    ],
  },
  {
    id: 'mo-interior',
    name: '点击后的半秒（微交互）',
    oneLine: '专做「点下去之后那 500ms」的反馈：按压、涟漪、状态确认',
    source: 'https://github.com/ddoemonn/interior',
    tags: ['动效风格', '微交互'],
    kind: 'demo',
    swatch: { a: '#101d1f', b: '#1d3438', fg: '#e4f4f5', accent: '#38d9c4', pattern: 'dots' },
    bullets: [
      '按压反馈 80–120ms、下沉 2px 必须有，否则用户会重复点',
      '成功/失败用颜色 + 形变双重编码，只变色不够',
      '微交互不该阻塞主流程，动画期间仍可继续操作',
    ],
    howto: '按钮、开关、表单提交这些高频操作；这是用户感知「流畅」最直接的地方。',
    sources: [{ label: '仓库（★ 1.3k）', url: 'https://github.com/ddoemonn/interior' }],
  },
  {
    id: 'mo-rewards',
    name: '奖励型微交互（react-rewards）',
    oneLine: '彩带、粒子、数字跳动——把「你做对了」这件事做成看得见的奖励',
    source: 'https://github.com/thedevelobear/react-rewards',
    tags: ['动效风格', '微交互'],
    kind: 'demo',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/mo-rewards.png',
    bullets: [
      '只在真正的里程碑用（首次完成、连续打卡），天天放就没感觉了',
      '粒子 20–40 个足够，超过 100 会掉帧',
      '提供关闭开关：重复用户和晕动症人群需要它',
    ],
    howto: '游戏化、打卡、成就系统；和「微游戏快闪」那类视觉风格可以叠加。',
    sources: [
      { label: '仓库', url: 'https://github.com/thedevelobear/react-rewards' },
      { label: '封面（README 截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/mo-rewards.png' },
    ],
  },
  {
    id: 'mo-animejs',
    name: 'anime.js（通用动画引擎）',
    oneLine: '一个 API 覆盖 CSS 属性、SVG、DOM 变换——写复杂时间线最省事',
    source: 'https://github.com/juliangarnier/anime',
    tags: ['动效风格', '动画引擎'],
    kind: 'demo',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/mo-animejs.png',
    bullets: [
      '时间线（timeline）比一堆 setTimeout 可靠，能统一控制播放/暂停/倍速',
      'stagger 参数直接做错峰，不用手写 delay',
      '体积约 17KB gzip，比 GSAP 轻；功能够用，生态小一些',
    ],
    howto: '需要编排多个元素、或做可暂停的演示时用；简单 hover 用 CSS 就够。',
    sources: [
      { label: '仓库（★ 75k）', url: 'https://github.com/juliangarnier/anime' },
      { label: '封面（官网截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/mo-animejs.png' },
    ],
  },
  {
    id: 'mo-mojs',
    name: 'mo.js（motion graphics 工具带）',
    oneLine: '为「图形运动」设计的库：形状、爆发、路径，做视觉特效比通用引擎顺',
    source: 'https://github.com/mojs/mojs',
    tags: ['动效风格', '动画引擎'],
    kind: 'demo',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/mo-mojs.png',
    bullets: [
      '内置 burst / swirl / path 这些「图形化」的运动预设',
      '适合封面动画、加载特效，不适合 UI 状态过渡',
      '声明式 API，学习曲线比 anime.js 陡',
    ],
    howto: '做视觉冲击强的开场/过渡，而不是日常交互；和「代码生视频」那层的动效风格互补。',
    sources: [
      { label: '仓库（★ 19k）', url: 'https://github.com/mojs/mojs' },
      { label: '封面（官网截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/mo-mojs.png' },
    ],
  },
  {
    id: 'mo-motionity',
    name: 'Motionity（网页动效编辑器）',
    oneLine: '浏览器里的 After Effects 简化版：拖元素、打关键帧、导出',
    source: 'https://github.com/alyssaxuu/motionity',
    tags: ['动效风格', '动画引擎'],
    kind: 'demo',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/mo-motionity.png',
    bullets: [
      '适合不写代码的人做短动效，也适合快速试版式',
      '关键帧 + 缓动曲线的操作逻辑和 AE 一致，迁移成本低',
      '导出的是视频/GIF，不是可交互代码——别指望直接上生产',
    ],
    howto: '做提案、演示、短视频动效；要落地成代码还得重写一遍。',
    sources: [
      { label: '仓库（★ 4.2k）', url: 'https://github.com/alyssaxuu/motionity' },
      { label: '封面（README 截图）', path: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/mo-motionity.png' },
    ],
  },
]

// 动效层这 10 条也全是别人的开源项目
for (const e of MOTION_ENTRIES) e.origin = 'referenced'


/** Agent 论文图片：GitHub 上真实的架构图，本地副本。 */
const AGENT_PAPER_ENTRIES = [
  {
    id: 'ap-illustration', layer: 'agent-paper',
    name: 'Agent 系统全景循环图',
    oneLine: 'LLM 居中，规划/执行/领域模型/基准评测/人类评估环绕成闭环——论文级全景图',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/illustration.png',
    sources: [{ label: 'GitHub 原图（★ 1.3k）', url: 'https://github.com/Jenqyang/Awesome-AI-Agents/blob/main/images/illustration.png' }],
    source: 'Jenqyang/Awesome-AI-Agents · images/illustration.png',
    tags: ['全景循环', '论文级', '模块框图', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '做 Agent 架构图/论文配图时参考这张，说「按设计工作台里这张图来」即可。',
    prompt: '参考这张 Agent 系统全景图的架构：LLM 为核心，围绕规划、执行、领域专家模型、基准评测、人类评估形成闭环，标注清楚每条实线/虚线的含义。',
  },
  {
    id: 'ap-agent-society', layer: 'agent-paper',
    name: 'Agent 社会模拟图',
    oneLine: '多 Agent 在社会环境中的交互与涌现行为示意',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/agent-society.png',
    sources: [{ label: 'GitHub 原图（★ 1.3k）', url: 'https://github.com/Jenqyang/Awesome-AI-Agents/blob/main/images/agent-society.png' }],
    source: 'Jenqyang/Awesome-AI-Agents · images/agent-society.png',
    tags: ['Agent 社会', '多智能体', '涌现', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '做 Agent 架构图/论文配图时参考这张，说「按设计工作台里这张图来」即可。',
    prompt: '参考这张 Agent 社会模拟图，画出多个 Agent 在社会环境中的交互、角色分工与涌现行为。',
  },
  {
    id: 'ap-openagents', layer: 'agent-paper',
    name: 'OpenAgents 平台总览图',
    oneLine: '平台级架构：各模块、工具链与数据流的完整总览',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/openagents_overview.png',
    sources: [{ label: 'GitHub 原图（★ 1.3k）', url: 'https://github.com/Jenqyang/Awesome-AI-Agents/blob/main/images/openagents_overview.png' }],
    source: 'Jenqyang/Awesome-AI-Agents · images/openagents_overview.png',
    tags: ['平台总览', '架构图', '模块划分', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '做 Agent 架构图/论文配图时参考这张，说「按设计工作台里这张图来」即可。',
    prompt: '参考这张平台总览图，画一个 Agent 平台的整体架构：模块划分、工具链、数据流都标注清楚。',
  },
  {
    id: 'ap-system-design', layer: 'agent-paper',
    name: 'Agent 系统设计图',
    oneLine: '横向展开的系统设计：组件、接口与分层',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/system_design.png',
    sources: [{ label: 'GitHub 原图（★ 1.3k）', url: 'https://github.com/Jenqyang/Awesome-AI-Agents/blob/main/images/system_design.png' }],
    source: 'Jenqyang/Awesome-AI-Agents · images/system_design.png',
    tags: ['系统设计', '横向分层', '接口', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '做 Agent 架构图/论文配图时参考这张，说「按设计工作台里这张图来」即可。',
    prompt: '参考这张系统设计图的画法：横向分层、组件方框、接口箭头，做一张清晰的系统设计图。',
  },
  {
    id: 'ap-autogen-chat', layer: 'agent-paper',
    name: 'AutoGen 多 Agent 对话图',
    oneLine: '多 Agent 通过对话协作的框架示意',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/autogen_agentchat.png',
    sources: [{ label: 'GitHub 原图（★ 1.3k）', url: 'https://github.com/Jenqyang/Awesome-AI-Agents/blob/main/images/autogen_agentchat.png' }],
    source: 'Jenqyang/Awesome-AI-Agents · images/autogen_agentchat.png',
    tags: ['AutoGen', '对话协作', '多Agent', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '做 Agent 架构图/论文配图时参考这张，说「按设计工作台里这张图来」即可。',
    prompt: '参考这张 AutoGen 对话图，画一个多 Agent 通过消息往来协作的序列/架构图。',
  },
  {
    id: 'ap-architecture', layer: 'agent-paper',
    name: 'Agentic AI 架构图',
    oneLine: '从自动化到 Agentic AI 的体系架构（白皮书配图）',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/architecture_diagram.png',
    sources: [{ label: 'GitHub 原图（★ 0）', url: 'https://github.com/himanshuk-dev-code/Automation-to-Agents/blob/main/images/architecture_diagram.png' }],
    source: 'himanshuk-dev-code/Automation-to-Agents · images/architecture_diagram.png',
    tags: ['白皮书配图', '演进', '体系架构', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '做 Agent 架构图/论文配图时参考这张，说「按设计工作台里这张图来」即可。',
    prompt: '参考这张架构图，画从传统自动化演进到 Agentic AI 的体系架构，突出决策闭环与自主性。',
  },
  {
    id: 'ap-workflow', layer: 'agent-paper',
    name: 'Agent 工作流程图',
    oneLine: '自动化到智能体的完整工作流（白皮书视觉版配图）',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/agent_workflow.png',
    sources: [{ label: 'GitHub 原图（★ 0）', url: 'https://github.com/himanshuk-dev-code/Automation-to-Agents/blob/main/images/agent_workflow.png' }],
    source: 'himanshuk-dev-code/Automation-to-Agents · images/agent_workflow.png',
    tags: ['工作流', '白皮书配图', '反馈循环', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '做 Agent 架构图/论文配图时参考这张，说「按设计工作台里这张图来」即可。',
    prompt: '参考这张工作流程图，画出 Agent 任务从输入到执行再到反馈迭代的完整流程。',
  },
  {
    id: 'ap-mem-main', layer: 'agent-paper',
    name: 'Agent 记忆三维分类全景图',
    oneLine: 'forms / functions / dynamics 三视角：Token级/参数级/潜在记忆 × 事实/经验/工作记忆 × 形成/演化/检索',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/mem-main.png',
    sources: [{ label: 'GitHub 原图（★ 0）', url: 'https://github.com/Mor-Li/Agent-Memory-Paper-List/blob/main/assets/main.png' }],
    source: 'Mor-Li/Agent-Memory-Paper-List · assets/main.png（Memory in the Age of AI Agents 综述）',
    tags: ['记忆', '综述配图', '三维分类', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '画 Agent 研究架构图/论文配图时参考这张，说「按设计工作台里这张图来」即可。',
    prompt: '参考这张 Agent 记忆综述全景图：三轴分类（形态 forms / 功能 functions / 动态 dynamics），每个象限放代表系统与图标，配色分区。',
  },
  {
    id: 'ap-mem-concept', layer: 'agent-paper',
    name: 'Agent 记忆 vs RAG vs 上下文工程概念图',
    oneLine: '把 Agent Memory 与 LLM Memory、RAG、Context Engineering 放在一张图里对比',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/mem-concept.png',
    sources: [{ label: 'GitHub 原图（★ 0）', url: 'https://github.com/Mor-Li/Agent-Memory-Paper-List/blob/main/assets/concept.png' }],
    source: 'Mor-Li/Agent-Memory-Paper-List · assets/concept.png',
    tags: ['记忆', '概念对比', 'RAG', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '画 Agent 研究架构图/论文配图时参考这张，说「按设计工作台里这张图来」即可。',
    prompt: '参考这张概念对比图，画出 Agent 记忆与 LLM Memory / RAG / 上下文工程的异同，突出「持久且自我演化的认知状态」。',
  },
  {
    id: 'ap-lh-foundations', layer: 'agent-paper',
    name: '长程 Agent 基础定义图',
    oneLine: 'Agent = 策略 π_θ ⊕ Harness H 的形式化定义与 H1/H2/H3 三层任务',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/lh-sec2_foundations.png',
    sources: [{ label: 'GitHub 原图（★ 880）', url: 'https://github.com/RUC-NLPIR/Awesome-Long-Horizon-Agents/blob/main/assets/sec2_foundations.png' }],
    source: 'RUC-NLPIR/Awesome-Long-Horizon-Agents · assets/sec2_foundations.png（综述第2节）',
    tags: ['长程Agent', '形式化定义', 'H1H2H3', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '画 Agent 研究架构图/论文配图时参考这张，说「按设计工作台里这张图来」即可。',
    prompt: '参考这张基础定义图：把 Agent 表示为策略加 Harness，并画出 H1/H2/H3 三层任务时间跨度与对应能力。',
  },
  {
    id: 'ap-lh-evolution', layer: 'agent-paper',
    name: 'Agent 能力演进时间线图',
    oneLine: '从提示工程（2020-23）到上下文工程（23-25）再到运行时 Harness（25+）',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/lh-sec3_evolution.png',
    sources: [{ label: 'GitHub 原图（★ 880）', url: 'https://github.com/RUC-NLPIR/Awesome-Long-Horizon-Agents/blob/main/assets/sec3_evolution.png' }],
    source: 'RUC-NLPIR/Awesome-Long-Horizon-Agents · assets/sec3_evolution.png（综述第3节）',
    tags: ['长程Agent', '演进时间线', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '画 Agent 研究架构图/论文配图时参考这张，说「按设计工作台里这张图来」即可。',
    prompt: '参考这张演进时间线图，画出 Agent 工程范式的演进：提示工程 → 上下文工程 → 运行时 Harness，标清阶段与代表技术。',
  },
  {
    id: 'ap-lh-harness', layer: 'agent-paper',
    name: 'Harness 外化路线图',
    oneLine: '循环、记忆、工具、编排、验证等外部工程组件的全景',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/lh-sec4_harness.png',
    sources: [{ label: 'GitHub 原图（★ 880）', url: 'https://github.com/RUC-NLPIR/Awesome-Long-Horizon-Agents/blob/main/assets/sec4_harness.png' }],
    source: 'RUC-NLPIR/Awesome-Long-Horizon-Agents · assets/sec4_harness.png（综述第4节）',
    tags: ['长程Agent', 'Harness', '外部工程', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '画 Agent 研究架构图/论文配图时参考这张，说「按设计工作台里这张图来」即可。',
    prompt: '参考这张 Harness 图，画出 Agent 的外部工程 scaffolds：循环、记忆、工具、编排、验证各自的位置与关系。',
  },
  {
    id: 'ap-lh-optimization', layer: 'agent-paper',
    name: '模型内化路线图',
    oneLine: '架构、训练数据、微调、强化学习、自进化等内部优化',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/lh-sec5_optimization.png',
    sources: [{ label: 'GitHub 原图（★ 880）', url: 'https://github.com/RUC-NLPIR/Awesome-Long-Horizon-Agents/blob/main/assets/sec5_optimization.png' }],
    source: 'RUC-NLPIR/Awesome-Long-Horizon-Agents · assets/sec5_optimization.png（综述第5节）',
    tags: ['长程Agent', '内化', '训练优化', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '画 Agent 研究架构图/论文配图时参考这张，说「按设计工作台里这张图来」即可。',
    prompt: '参考这张内化路线图，画出把长程能力压进模型策略的内部优化手段：架构/数据/微调/RL/自进化。',
  },
  {
    id: 'ap-lh-applications', layer: 'agent-paper',
    name: '长程 Agent 应用领域图',
    oneLine: '软件、信息检索、计算机操作等真实长程任务场景',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/lh-sec6_applications.png',
    sources: [{ label: 'GitHub 原图（★ 880）', url: 'https://github.com/RUC-NLPIR/Awesome-Long-Horizon-Agents/blob/main/assets/sec6_applications.png' }],
    source: 'RUC-NLPIR/Awesome-Long-Horizon-Agents · assets/sec6_applications.png（综述第6节）',
    tags: ['长程Agent', '应用', '场景', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '画 Agent 研究架构图/论文配图时参考这张，说「按设计工作台里这张图来」即可。',
    prompt: '参考这张应用图，画出长程 Agent 在软件工程、深度研究、computer use 等领域的应用场景与代表系统。',
  },
  {
    id: 'ap-lh-landscape', layer: 'agent-paper',
    name: '长程 Agent 研究版图',
    oneLine: '整个领域的研究版图：各主题、论文密度与演化关系',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/lh-landscape.png',
    sources: [{ label: 'GitHub 原图（★ 880）', url: 'https://github.com/RUC-NLPIR/Awesome-Long-Horizon-Agents/blob/main/assets/landscape.png' }],
    source: 'RUC-NLPIR/Awesome-Long-Horizon-Agents · assets/landscape.png',
    tags: ['长程Agent', '研究版图', '论文地图', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '画 Agent 研究架构图/论文配图时参考这张，说「按设计工作台里这张图来」即可。',
    prompt: '参考这张研究版图，画一个领域的 landscape：主题分区、代表工作、彼此关系，像地图一样铺开。',
  },
  {
    id: 'ap-lh-horizon', layer: 'agent-paper',
    name: '任务时间视野增长图',
    oneLine: 'Agent 可完成任务时长每隔几个月翻倍的能力标尺',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/lh-horizon.png',
    sources: [{ label: 'GitHub 原图（★ 880）', url: 'https://github.com/RUC-NLPIR/Awesome-Long-Horizon-Agents/blob/main/assets/horizon.png' }],
    source: 'RUC-NLPIR/Awesome-Long-Horizon-Agents · assets/horizon.png',
    tags: ['长程Agent', '时间视野', '能力标尺', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '画 Agent 研究架构图/论文配图时参考这张，说「按设计工作台里这张图来」即可。',
    prompt: '参考这张时间视野图，画出 Agent 能力随时间增长的趋势：横轴时间、纵轴可完成任务时长，标注翻倍节奏。',
  },

  // ── 带 spec 的 Agent 架构图（PPT Master 生成规范）──
  {
    id: 'ap-spec-prompt-chain', layer: 'agent-paper',
    name: '提示词链架构图（带生成规范）',
    oneLine: 'Anthropic 五种工作流之一：任务拆成固定顺序的 LLM 调用，每步输出喂下一步（PPT Master 高清重绘）',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/spec-image_1.png',
    source: 'PPT Master · Building Effective Agents（带生成规范）',
    sources: [{ label: '提示词/规范文档（★ 0）', url: 'https://github.com/setrakian362/ppt-master/blob/main/examples/ppt169_building_effective_agents/design_spec.md' }, { label: '样张参考图', url: 'https://raw.githubusercontent.com/setrakian362/ppt-master/main/examples/ppt169_building_effective_agents/images/image_1.png' }],
    tags: ['提示词链', '工作流', '带spec', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '画 Agent 工作流架构图时参考这张，提示词规范在 design_spec.md；说「按设计工作台里这张来」。',
    prompt: '参考这张提示词链架构图和它的生成规范（design_spec.md）：固定顺序的 LLM 调用链，箭头连接，每步标注输出；配色/布局按规范执行。',
  },
  {
    id: 'ap-spec-parallel', layer: 'agent-paper',
    name: '并行化架构图（带生成规范）',
    oneLine: '并行化工作流：分块并行 + 投票两种变体的图示（PPT Master 高清重绘）',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/spec-image_3.png',
    source: 'PPT Master · Building Effective Agents（带生成规范）',
    sources: [{ label: '提示词/规范文档（★ 0）', url: 'https://github.com/setrakian362/ppt-master/blob/main/examples/ppt169_building_effective_agents/design_spec.md' }, { label: '样张参考图', url: 'https://raw.githubusercontent.com/setrakian362/ppt-master/main/examples/ppt169_building_effective_agents/images/image_3.png' }],
    tags: ['并行化', '工作流', '带spec', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '画 Agent 工作流架构图时参考这张，提示词规范在 design_spec.md；说「按设计工作台里这张来」。',
    prompt: '参考这张并行化架构图和生成规范：画出分块（sectioning）与投票（voting）两种并行模式，箭头与分组清晰。',
  },
  {
    id: 'ap-spec-orchestrator', layer: 'agent-paper',
    name: '编排者-工人架构图（带生成规范）',
    oneLine: '中心 LLM 动态拆任务、分给工人、再汇总——子任务不预定义（PPT Master 高清重绘）',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/spec-image_4.png',
    source: 'PPT Master · Building Effective Agents（带生成规范）',
    sources: [{ label: '提示词/规范文档（★ 0）', url: 'https://github.com/setrakian362/ppt-master/blob/main/examples/ppt169_building_effective_agents/design_spec.md' }, { label: '样张参考图', url: 'https://raw.githubusercontent.com/setrakian362/ppt-master/main/examples/ppt169_building_effective_agents/images/image_4.png' }],
    tags: ['编排者工人', '工作流', '带spec', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '画 Agent 工作流架构图时参考这张，提示词规范在 design_spec.md；说「按设计工作台里这张来」。',
    prompt: '参考这张编排者-工人架构图和生成规范：中心 orchestrator 动态分发到多个 worker，再汇总结果，标注动态性。',
  },
  {
    id: 'ap-spec-augmented-svg', layer: 'agent-paper',
    name: '增强型 LLM 图（SVG 可编辑）',
    oneLine: '基础构建块：LLM 核心 + 检索/工具/记忆三个增强模块（矢量 SVG 可改）',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/spec-04_augmented_llm.svg',
    source: 'PPT Master · Building Effective Agents（带生成规范）',
    sources: [{ label: '提示词/规范文档（★ 0）', url: 'https://github.com/setrakian362/ppt-master/blob/main/examples/ppt169_building_effective_agents/design_spec.md' }, { label: '样张参考图', url: 'https://raw.githubusercontent.com/setrakian362/ppt-master/main/examples/ppt169_building_effective_agents/svg_final/04_augmented_llm.svg' }],
    tags: ['增强LLM', 'SVG', '带spec', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '画 Agent 工作流架构图时参考这张，提示词规范在 design_spec.md；说「按设计工作台里这张来」。',
    prompt: '参考这张增强型 LLM 矢量图和生成规范：LLM 居中，检索/工具/记忆三模块环绕，可直接改 SVG 复用。',
  },
  {
    id: 'ap-spec-chaining-svg', layer: 'agent-paper',
    name: '提示词链图（SVG 可编辑）',
    oneLine: '固定顺序的 LLM 调用链，矢量版（PPT Master svg_final）',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/spec-05_prompt_chaining.svg',
    source: 'PPT Master · Building Effective Agents（带生成规范）',
    sources: [{ label: '提示词/规范文档（★ 0）', url: 'https://github.com/setrakian362/ppt-master/blob/main/examples/ppt169_building_effective_agents/design_spec.md' }, { label: '样张参考图', url: 'https://raw.githubusercontent.com/setrakian362/ppt-master/main/examples/ppt169_building_effective_agents/svg_final/05_prompt_chaining.svg' }],
    tags: ['提示词链', 'SVG', '带spec', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '画 Agent 工作流架构图时参考这张，提示词规范在 design_spec.md；说「按设计工作台里这张来」。',
    prompt: '参考这张提示词链矢量图和生成规范：用 SVG 画顺序调用链，箭头标注每步输出。',
  },
  {
    id: 'ap-spec-parallel-svg', layer: 'agent-paper',
    name: '并行化图（SVG 可编辑）',
    oneLine: '并行化工作流矢量版，可直接在 SVG 上改节点（PPT Master svg_final）',
    kind: 'image',
    cover: 'D:/github_project/ZhaoWen_GitHub维护/_design/covers/agent-paper/spec-07_parallelization.svg',
    source: 'PPT Master · Building Effective Agents（带生成规范）',
    sources: [{ label: '提示词/规范文档（★ 0）', url: 'https://github.com/setrakian362/ppt-master/blob/main/examples/ppt169_building_effective_agents/design_spec.md' }, { label: '样张参考图', url: 'https://raw.githubusercontent.com/setrakian362/ppt-master/main/examples/ppt169_building_effective_agents/svg_final/07_parallelization.svg' }],
    tags: ['并行化', 'SVG', '带spec', 'Agent'],
    origin: 'referenced',
    nature: 'style',
    howto: '画 Agent 工作流架构图时参考这张，提示词规范在 design_spec.md；说「按设计工作台里这张来」。',
    prompt: '参考这张并行化矢量图和生成规范：分块与投票两种并行模式，改 SVG 即可复用。',
  },

]

// ── 代码生动画：纯 CSS / SVG / Canvas / WebGL 能直接跑的动画风格 ──
// 封面对应实现本身就是代码（见 _design/gen-codeanim.mjs），定格在代表帧。
const CODEANIM_ENTRIES = [
  {
    id: 'ca-particle-field',
    layer: 'codeanim',
    name: '粒子场',
    oneLine: '千百个微粒绕着中心聚散，靠密度与光晕说话，零素材',
    source: '纯 CSS / SVG / Canvas 实现（无第三方依赖、无素材）',
    tags: ['零素材', '背景', '循环', '科技'],
    kind: 'image',
    cover: 'covers/codeanim/particle-field.png',
    swatch: { a: '#0b1020', b: '#1b2433', fg: '#e8eefc', accent: '#4f7dff', pattern: 'grid' },
    bullets: [
      '视觉：粒子按极坐标分布在几圈环带里，半径做 sin 起伏（呼吸感），亮度随缩放变化',
      '技法：Canvas 2D + requestAnimationFrame；每个粒子存 {角度, 半径, 速度, 相位, 大小}，逐帧改半径',
      '关键：发光用 createRadialGradient 逐粒子画渐变，不要用 shadowBlur（200+ 粒子会掉到 20fps）',
      '关键：中心再叠一个大径向渐变做「核」，粒子才有被吸引的感觉',
      '参数：200–400 个粒子最稳；半径波动 ±15px；一圈转完 8–12s',
    ],
    howto: '数据/科技/宇宙题材的 hero 背景；静态页要「呼吸感」时。',
    origin: 'mine',
  },
  {
    id: 'ca-gradient-flow',
    layer: 'codeanim',
    name: '流体渐变',
    oneLine: '大色块模糊后缓慢旋转位移，像油彩化在水里，永远不重复',
    source: '纯 CSS / SVG / Canvas 实现（无第三方依赖、无素材）',
    tags: ['零素材', '背景', '循环', '品牌'],
    kind: 'image',
    cover: 'covers/codeanim/gradient-flow.png',
    swatch: { a: '#0b1020', b: '#1b2433', fg: '#e8eefc', accent: '#4f7dff', pattern: 'grid' },
    bullets: [
      '视觉：3–5 个高饱和色在一个大圆里，模糊 60px+ 后融为一体，15s 转一圈',
      '技法：conic-gradient 打底 + filter:blur(70px) + rotate 动画；或两根 radial-gradient 交叉位移',
      '关键：blur 半径要大于色块间距才融得开；外面套一个 radial 暗角把四周压下去',
      '关键：色轮里放回同一个颜色（首尾同色）旋转才无缝',
      '别用 GIF / 视频：CSS 渐变在任何分辨率都清晰，体积只有几 KB',
    ],
    howto: '品牌 hero / 登录页背景 / 发布会主视觉；要「贵」但不抢内容。',
    origin: 'mine',
  },
  {
    id: 'ca-line-draw',
    layer: 'codeanim',
    name: '描线生长',
    oneLine: '路径像笔尖带出来，节点逐个亮起，讲流程与架构最直观',
    source: '纯 CSS / SVG / Canvas 实现（无第三方依赖、无素材）',
    tags: ['入场', '讲解', '零素材', 'SVG'],
    kind: 'image',
    cover: 'covers/codeanim/line-draw.png',
    swatch: { a: '#0b1020', b: '#1b2433', fg: '#e8eefc', accent: '#4f7dff', pattern: 'grid' },
    bullets: [
      '视觉：一条主线从左到右长出来，分支随后跟上，关键节点是实心圆点',
      '技法：SVG path + pathLength="100"，stroke-dasharray:100 + stroke-dashoffset 从 100 到 0',
      '关键：pathLength 归一化后不用手量长度，所有线共用一套进度',
      '关键：节点用 circle + delay 逐个出现；强调线用更粗、更饱和的颜色',
      '节奏：主线 1.2s，分支错开 0.3s；一条线只讲一个方向',
    ],
    howto: '流程图/架构图/原理讲解的入场；PPT 里替代「淡入」。',
    origin: 'mine',
  },
  {
    id: 'ca-glitch-slice',
    layer: 'codeanim',
    name: '故障切片',
    oneLine: 'RGB 三色错位 + 横向切片抖动，像信号坏了',
    source: '纯 CSS / SVG / Canvas 实现（无第三方依赖、无素材）',
    tags: ['零素材', '循环', '赛博', '潮'],
    kind: 'image',
    cover: 'covers/codeanim/glitch-slice.png',
    swatch: { a: '#0b1020', b: '#1b2433', fg: '#e8eefc', accent: '#4f7dff', pattern: 'grid' },
    bullets: [
      '视觉：文字有红/青两重影，画面被几条黑带随机切断',
      '技法：同一元素三层绝对定位，红/青层 mix-blend-mode:screen 反向偏移；clip-path 横条位移',
      '关键：偏移量 3–8px 就够，再大就看不清字',
      '关键：动画用 steps() 不用 linear，跳变才像信号故障',
      '定格态要能读：真正的故障效果是「大部分时间正常、偶尔抖一下」',
    ],
    howto: '赛博/故障/音乐/潮牌题材；活动页、作品集。',
    origin: 'mine',
  },
  {
    id: 'ca-neon-trail',
    layer: 'codeanim',
    name: '霓虹光轨',
    oneLine: '黑底上几条正弦光带互相缠绕，后面拖出残影',
    source: '纯 CSS / SVG / Canvas 实现（无第三方依赖、无素材）',
    tags: ['零素材', '循环', '夜间', '氛围'],
    kind: 'image',
    cover: 'covers/codeanim/neon-trail.png',
    swatch: { a: '#0b1020', b: '#1b2433', fg: '#e8eefc', accent: '#4f7dff', pattern: 'grid' },
    bullets: [
      '视觉：2–4 条不同频率的正弦线在黑底上流动，粗细 2–3px，带辉光',
      '技法：Canvas 每帧用半透明 fillRect 覆盖（不是 clearRect）——残影就是拖尾',
      '关键：拖尾透明度 0.12–0.2；shadowBlur 只在描边时开，画完立刻关',
      '关键：每条线频率与相位都不同（0.012 / 0.031 这种），否则会同步成一坨',
      '配色：青 + 品红 + 柠檬黄三色最像霓虹管',
    ],
    howto: '音乐/科技/夜间氛围的循环背景；直播待机画面。',
    origin: 'mine',
  },
  {
    id: 'ca-isometric',
    layer: 'codeanim',
    name: '等距几何',
    oneLine: '45°/60° 俯视的方块堆叠，没有透视，像建筑轴测图',
    source: '纯 CSS / SVG / Canvas 实现（无第三方依赖、无素材）',
    tags: ['零素材', '结构', '三维错觉', '产品'],
    kind: 'image',
    cover: 'covers/codeanim/isometric.png',
    swatch: { a: '#0b1020', b: '#1b2433', fg: '#e8eefc', accent: '#4f7dff', pattern: 'grid' },
    bullets: [
      '视觉：浅底 + 一块大底板 + 几个彩色方块浮在不同高度',
      '技法：容器 transform: rotateX(58deg) rotateZ(45deg)，子块用 translateZ 分层',
      '关键：58° / 45° 是等距的经典角，改一点就不像了',
      '关键：块之间必须有高度差（translateZ 30/50/80），否则看起来是平面',
      '加一点点落地阴影（同一角度、模糊 2px）就有重量',
    ],
    howto: '产品架构 / 系统分层 / 讲「积木式」能力；比真 3D 便宜得多。',
    origin: 'mine',
  },
  {
    id: 'ca-grid-wave',
    layer: 'codeanim',
    name: '网格波动',
    oneLine: '点阵像水面一样起伏，离波源越近点越大越亮',
    source: '纯 CSS / SVG / Canvas 实现（无第三方依赖、无素材）',
    tags: ['零素材', '背景', '数据感', '纹理'],
    kind: 'image',
    cover: 'covers/codeanim/grid-wave.png',
    swatch: { a: '#0b1020', b: '#1b2433', fg: '#e8eefc', accent: '#4f7dff', pattern: 'grid' },
    bullets: [
      '视觉：40×30 的点阵，中心一圈点放大变亮，向外衰减',
      '技法：SVG circle 数组，按「到波源的距离」算 r 与 opacity；动态时每帧改属性',
      '关键：波源可以给多个，用 min(距离) 取最近的那个',
      '关键：只有一个颜色，靠透明度做深浅，不要上多色',
      '点距 10–14px，半径 1–6px 变化最明显',
    ],
    howto: '数据密度/网络/信号/背景纹理；大屏可视化底图。',
    origin: 'mine',
  },
  {
    id: 'ca-morph-blob',
    layer: 'codeanim',
    name: '形状变形',
    oneLine: '不规则圆在慢慢变形，像活物在呼吸',
    source: '纯 CSS / SVG / Canvas 实现（无第三方依赖、无素材）',
    tags: ['零素材', '循环', '品牌', 'AI'],
    kind: 'image',
    cover: 'covers/codeanim/morph-blob.png',
    swatch: { a: '#0b1020', b: '#1b2433', fg: '#e8eefc', accent: '#4f7dff', pattern: 'grid' },
    bullets: [
      '视觉：一个流动的彩色团块，边缘一直在缓缓变形，外面一圈虚线环',
      '技法：border-radius 八值（四角 × 水平/垂直）动画；conic-gradient 上色 + blur(1px)',
      '关键：八值要成对改（水平四角 + 垂直四角），只改一个会很怪',
      '关键：循环 8–12s，太快像抽搐；配 box-shadow 做外发光',
      '虚线环用 border-radius:50% + dashed，做刻度感',
    ],
    howto: 'AI/生物/创意产品主视觉；比圆角矩形有生命感。',
    origin: 'mine',
  },
  {
    id: 'ca-grain-noise',
    layer: 'codeanim',
    name: '噪点颗粒',
    oneLine: '一层细颗粒盖在画面上，胶片的「厚」，也能救廉价渐变',
    source: '纯 CSS / SVG / Canvas 实现（无第三方依赖、无素材）',
    tags: ['零素材', '质感', '复古', '背景'],
    kind: 'image',
    cover: 'covers/codeanim/grain-noise.png',
    swatch: { a: '#0b1020', b: '#1b2433', fg: '#e8eefc', accent: '#4f7dff', pattern: 'grid' },
    bullets: [
      '视觉：整屏细颗粒，叠在深色画面上像老胶片',
      '技法：SVG feTurbulence baseFrequency 0.8–1 + mix-blend-mode:overlay',
      '关键：opacity 0.3–0.5；再叠一层 radial 暗角，画面立刻「沉」下来',
      '关键：颗粒要动（每帧换 seed）才像胶片；静态噪点看起来像图糊了',
      '不要用 PNG 噪点图：尺寸大、放大有块；feTurbulence 是矢量生成',
    ],
    howto: '任何要「厚」一点的画面；摄影/胶片/复古；给扁平渐变救场。',
    origin: 'mine',
  },
  {
    id: 'ca-sheen-sweep',
    layer: 'codeanim',
    name: '光扫',
    oneLine: '一道斜高光从卡片上掠过，只扫一次，像材质在反光',
    source: '纯 CSS / SVG / Canvas 实现（无第三方依赖、无素材）',
    tags: ['零素材', '微交互', '强调', '卡片'],
    kind: 'image',
    cover: 'covers/codeanim/sheen-sweep.png',
    swatch: { a: '#0b1020', b: '#1b2433', fg: '#e8eefc', accent: '#4f7dff', pattern: 'grid' },
    bullets: [
      '视觉：卡片上一条 10° 斜的白色渐变带从左掠到右',
      '技法：伪元素渐变条 + translateX 动画；rotate(8deg) 让角度自然',
      '关键：ease-in-out 不是 linear；一次 0.6–1s，间隔 3s 以上',
      '关键：渐变两端必须透明（transparent → rgba(255,255,255,.28) → transparent）',
      '只给主卡片扫；全站都扫会变成廉价特效',
    ],
    howto: '按钮/卡片强调；加载态；发布会大屏的重点卡片。',
    origin: 'mine',
  },
  {
    id: 'ca-spring-physics',
    layer: 'codeanim',
    name: '弹簧物理',
    oneLine: '不是匀速到位，而是冲过头再弹回来，落地还压扁',
    source: '纯 CSS / SVG / Canvas 实现（无第三方依赖、无素材）',
    tags: ['零素材', '循环', '活泼', '反馈'],
    kind: 'image',
    cover: 'covers/codeanim/spring-physics.png',
    swatch: { a: '#0b1020', b: '#1b2433', fg: '#e8eefc', accent: '#4f7dff', pattern: 'grid' },
    bullets: [
      '视觉：几个球错落起跳，最高点拉伸、落地压扁，地上有软影',
      '技法：cubic-bezier(.34,1.56,.64,1) 超调缓动 + scaleY/scaleX 挤压 + 多元素错开 delay',
      '关键：超调量 1.2–1.5 倍就够，再大像坏掉了',
      '关键：落地时必须同时压扁（scaleY<1）+ 影子变宽，物理才成立',
      '给每个元素错开 0.2–0.3s，才有「波」而不是齐跳',
    ],
    howto: '游戏/儿童/活泼产品；按钮点击反馈；空状态的入场。',
    origin: 'mine',
  },
  {
    id: 'ca-scroll-narrative',
    layer: 'codeanim',
    name: '滚动叙事',
    oneLine: '滚动量当时间轴，卡片一张张叠上来，不用点翻页',
    source: '纯 CSS / SVG / Canvas 实现（无第三方依赖、无素材）',
    tags: ['零素材', '叙事', '长页', '交互'],
    kind: 'image',
    cover: 'covers/codeanim/scroll-narrative.png',
    swatch: { a: '#0b1020', b: '#1b2433', fg: '#e8eefc', accent: '#4f7dff', pattern: 'grid' },
    bullets: [
      '视觉：卡片在自己位置固定（sticky），后面的卡片从下方盖上来，旧卡缩小变暗',
      '技法：position:sticky 容器 + 每张卡的 translateY/scale；或 animation-timeline: view()',
      '关键：叠 3–5 张就够，多了观众不知道看过没',
      '关键：每张卡都要有一句结论，不能只有标题',
      '加一条进度条或序号（01/03），观众知道还剩多少',
    ],
    howto: '产品介绍长页 / 年度总结 / 故事型落地页；替代一页页翻的 PPT。',
    origin: 'mine',
  },
]

export const LAYERS = [
  { id: 'app', name: 'App 设计', hint: '手机 / 桌面应用的界面与产品设计', filters: ['App 风格', '桌面', 'Android', '动效', '产品设计'], entries: [...APP_ENTRIES, ...HUASHU_APP, ...LOCAL_PULLED_APP] },
  { id: 'frontend', name: '前端设计', hint: '网页、面板、主题皮肤、风格库、个人主页、网页 UI 风格', filters: ['架构图', '逆向产物', '个人主页', '网页风格', '中文版式', '主题', '浅色', '暗色', '极简', '大胆'], entries: [...styleEntries(), ...FRONTEND_EXTRA, ...HUASHU_FRONTEND, ...LOCAL_PULLED_FRONTEND, ...ARCH_ENTRIES, ...PERSONAL_HOME, ...WEB_UI_STYLES] },
  { id: 'video', name: '视频风格', hint: '短片 / 动效 / 片头的视觉风格与复刻方法', filters: ['动效风格'], entries: [...VIDEO_ENTRIES, ...LOCAL_PULLED_VIDEO, ...CODEVIDEO_ENGINES.filter((e) => e.layer === 'video')] },
  { id: 'codevideo', name: '代码生视频', hint: '用 HTML/CSS/JS 写视频：工作室 / 模板 / 渲染栈 + 八种可落地的视觉风格', filters: ['风格', '引擎', '开源', '零素材', '解释性'], entries: [...CODEVIDEO, ...CODEVIDEO_STYLES, ...CODEVIDEO_ENGINES.filter((e) => e.layer === 'codevideo')] },
  { id: 'codeanim', name: '代码生动画', hint: '纯 CSS/SVG/Canvas 能直接跑的动画风格：粒子 / 流体 / 描线 / 故障 / 霓虹 / 等距 / 网格波 / 变形 / 噪点 / 光扫 / 弹簧 / 滚动叙事', filters: ['零素材', '循环', '入场', '背景', '交互', '质感'], entries: CODEANIM_ENTRIES },
  { id: 'comic', name: '漫画', hint: '动漫 / 漫画 / 动画的视觉语言：赛璐璐、木版画、网点、像素', filters: ['日系', '美式', '东方', '绘本', '漫画', '像素', '复古', '游戏'], entries: COMIC_ENTRIES },
  { id: 'agent-paper', name: 'Agent论文图片', hint: 'GitHub 上真实的 Agent 架构图/论文配图：系统全景、多智能体、平台总览、工作流', filters: ['论文级', '架构图', '多智能体', '工作流', 'Agent'], entries: AGENT_PAPER_ENTRIES },
  { id: 'motion', name: '动效设计', hint: '时间 / 缓动 / 编排 / 转场：界面「高级感」的那一半', filters: ['原则', '缓动与转场', '微交互', '动画引擎'], entries: MOTION_ENTRIES },
]

export const ALL_ENTRIES = LAYERS.flatMap((l) => l.entries)

for (const e of ALL_ENTRIES) {
  if (LOCAL_COVERS[e.id] !== undefined) {
    e.cover = LOCAL_COVERS[e.id]
    e.coverUrl = e.coverUrl || ''
  }
}

for (const e of ALL_ENTRIES) {
  if (SOURCES[e.id] !== undefined) e.sources = SOURCES[e.id]
}

// 分区风格库：把 92 条内页成员挂到对应的大条目上
for (const e of ALL_ENTRIES) {
  if (Array.isArray(MEMBERS[e.id]) && MEMBERS[e.id].length > 0) e.members = MEMBERS[e.id]
}

export function findEntry(id) {
  return ALL_ENTRIES.find((e) => e.id === id) || null
}

export function layerOf(id) {
  return LAYERS.find((l) => l.entries.some((e) => e.id === id)) || null
}

/**
 * 按素材类型分组：规范文档（.md / 提示词） vs 样张图（jpg/png/webp）。
 * 关键：风格 ≠ 一张参考图。引用里必须把「提示词规范」和「样张」分开标，
 * 否则 AI 会以为照着那张 jpg 抄就行，漏掉真正的规则。
 */
function sourcesOf(entry) {
  const src = Array.isArray(entry.sources) ? entry.sources : []
  const isImage = (v) => /\.(jpe?g|png|webp|gif|svg)(\?|#|$)/i.test(v)
  const docs = src.filter((s) => {
    const v = String(s.url ?? s.path ?? '')
    return v !== '' && !isImage(v)
  })
  const images = src.filter((s) => {
    const v = String(s.url ?? s.path ?? '')
    return isImage(v)
  })
  return { docs, images }
}

/** 「引用给 AI」的正文。索引式：只给「用哪一条」，细节让 AI 自己 design_style op=get。 */

/** 素材分类：图（jpg/png/webp…）= 样张参考，其余 = 提示词/规范文档。 */
function __sourcesOf(entry) {
  const src = Array.isArray(entry.sources) ? entry.sources : []
  const isImg = (v) => /\.(jpe?g|png|webp|gif|svg)(\?|#|$)/i.test(String(v))
  const docs = src.filter((s) => { const v = String(s.url ?? s.path ?? ''); return v !== '' && !isImg(v) })
  const imgs = src.filter((s) => { const v = String(s.url ?? s.path ?? ''); return isImg(v) })
  return { docs, imgs }
}
/** specOf 的「原始材料」段落：规范在前，样张在后并标注非提示词。 */
function __materialLines(entry) {
  const { docs, imgs } = __sourcesOf(entry)
  const out = []
  for (const d of docs) out.push(`  - ${d.label}（提示词/规范）：${d.url ?? d.path}`)
  for (const im of imgs) out.push(`  - ${im.label}（⚠ 仅为参考图，非提示词规范）：${im.url ?? im.path}`)
  if (imgs.length > 0 && docs.length === 0) {
    out.push('  ⚠ 本条只有参考图、没有文字提示词规范：图只作视觉锚点，别当完整风格照抄；')
    out.push('    完整要点/配色/做法见本规格上文，或让你自己说「按设计工作台里这条来」。')
  }
  return out
}

export function refOf(entry) {
  const layer = layerOf(entry.id)
  const src = Array.isArray(entry.sources) ? entry.sources : []
  const local = src.find((s) => typeof s.path === 'string' && s.path !== '')
  const { docs, images } = sourcesOf(entry)
  const lines = [
    `用设计工作台里的「${entry.name}」（${layer === null ? '' : layer.name} · ${entry.id}），按这个设计来。`,
  ]
  // 先列提示词/规范（灵魂），再列样张（视觉锚点）
  for (const d of docs) {
    const v = d.url ?? d.path
    const label = String(d.label ?? '').match(/规范|提示词|总表|文档|STYLE|md/i) ? '提示词规范' : '原始材料'
    lines.push(`${label}：${v}`)
  }
  for (const im of images) {
    const v = im.url ?? im.path
    const isLocal = typeof im.path === 'string'
    lines.push(`${isLocal ? '本地样张' : '样张参考图'}：${v}`)
  }
  // 兜底：既没文档也没图（只有 source 文本）
  if (docs.length === 0 && images.length === 0 && local !== undefined) {
    lines.push(`原始材料：${local.path}`)
  }
  // 关键提醒：只有图、没规范文档时，明确告诉 AI「这不是完整风格」
  if (images.length > 0 && docs.length === 0) {
    lines.push('注意：这条只有参考图、没有文字提示词规范——图是视觉锚点，不要当成完整风格照抄；完整规则（含要点/配色/做法）见下方 op=get。')
  }
  lines.push(`要看完整规格：design_style op=get ${entry.id}`)
  return lines.join('\n')
}

/**
 * 内页里某一项的索引：和整体索引同一个模板，只是多一层「第 N 种」。
 *
 * 用设计工作台里的「<库名>」第 N 种「<风格名>」（<还原度>），按这个设计来。
 * 原始材料：<原图地址>
 * 要看完整规格：design_style op=get <库 id> member=N
 */
export function memberRef(entry, index) {
  const layer = layerOf(entry.id)
  const mem = Array.isArray(entry.members) ? entry.members[index] : null
  if (mem === null || mem === undefined) return refOf(entry)
  const tier = mem.tier ? `（${mem.tier}）` : ''
  return [
    `用设计工作台里的「${entry.name}」第 ${index + 1} 种「${mem.name}」${tier}，按这个设计来。`,
    `原始材料：${mem.raw || mem.cover || ''}`,
    `要看完整规格：design_style op=get ${entry.id} member=${index + 1}`,
  ]
    .filter((x) => x !== '')
    .join(String.fromCharCode(10))
}

/** 完整规格：工具的 get / current 返回它，AI 按需展开。 */
export function specOf(entry) {
  const layer = layerOf(entry.id)
  const lines = [
    `【设计参考】${entry.name}（${layer === null ? '设计' : layer.name}）`,
    `一句话：${entry.oneLine}`,
    `出处：${entry.source}`,
  ]
  if (entry.style !== undefined) {
    const s = entry.style
    lines.push(
      '',
      '颜色：',
      `  底 ${s.colors.bg}　面 ${s.colors.surface}　字 ${s.colors.text}　次 ${s.colors.muted}`,
      `  描边 ${s.colors.border}　强调 ${s.colors.accent}`,
      '',
      '形状与排版：',
      `  圆角 ${s.shape.radius}（小元素 ${s.shape.radiusSm}）`,
      `  投影 ${s.shape.shadow}`,
      `  字体 ${s.shape.font}；等宽 ${s.shape.mono}`,
      `  密度 上下内边距 ${s.shape.density}px`,
      '',
      '直接可用的 CSS：',
      ...s.tokens.map((t) => `  ${t}`),
    )
  }
  if (Array.isArray(entry.bullets) && entry.bullets.length > 0) {
    lines.push('', '要点：', ...entry.bullets.map((b) => `  - ${b}`))
  }
  if (entry.style !== undefined) lines.push('', `视觉手法：${entry.style.craft.join('；')}`, `适合：${entry.style.when}`, `别用在：${entry.style.avoid}`)
  {
    const mats = __materialLines(entry)
    if (mats.length > 0) lines.push('', '原始材料：', ...mats)
  }
  lines.push('', `怎么用：${entry.howto}`, '', ASK)
  return lines.join('\n')
}

/**
 * 出处归属：mine = 我自己项目里的东西，可以直接复用；
 * referenced = 别人的作品（开源仓库/第三方主题/他人片子），**只作参照，不得声称原创、不得整段照抄**。
 *
 * 这条是用户明确要的：「对于别人的，不能自己自创」——别人的东西必须标清楚是引用。
 */
const ORIGIN = {
  'dsh-native': 'mine',
  'dash-compact': 'mine',
  'float-panel': 'mine',
  'drawer': 'mine',
  'glass-dark': 'mine',
  'kaguya-sky': 'mine',
  'mono-timeline': 'mine',
  'mini-row': 'mine',
  'app-huasu-paradigms': 'referenced',
  'app-mapmate': 'mine',
  'app-videoquiz': 'mine',
  'app-huajing': 'mine',
  'app-ember': 'mine',
  'app-aurowendao': 'mine',
  'app-desktopjelly': 'mine',
  'fe-kaguya-theme': 'mine',
  'fe-whalegirl': 'referenced',
  'fe-wesight-qa': 'referenced',
  'vid-bv-ref': 'referenced',
  'vid-rea-video': 'referenced',
  'vid-carl-flat': 'referenced',
  'vid-carl-ink': 'referenced',
  'vid-carl-clay': 'referenced',
  'vid-carl-blueprint': 'referenced',
  'vid-carl-exploded': 'referenced',
  'vid-carl-brick': 'referenced',
  'vid-carl-glass': 'referenced',
  'vid-carl-huashu': 'referenced',
  // 这八种「代码生视频风格」的手法来自 OpenMotion 的模板，我只是整理成条目 —— 不是我做的风格，算引用
  'cv-style-kinetic-type': 'referenced',
  'cv-style-dataviz': 'referenced',
  'cv-style-terminal': 'referenced',
  'cv-style-whiteboard': 'referenced',
  'cv-style-product-ui': 'referenced',
  'cv-style-parallax-cards': 'referenced',
  'cv-style-logo-reveal': 'referenced',
  'cv-style-sprite-2d': 'referenced',
}

/** 归属的补充说明（IP、许可、哪部分是我做的），会写进 prompt。 */
const ORIGIN_NOTE = {
  'fe-kaguya-theme': '皮肤代码是我写的，但视觉素材是《超时空辉夜姬》的 IP，只在自己机器上用，不要分发。',
  'vid-bv-ref': '原片是 B 站 UP 主做的；复刻版是我用豆包生成的。角色「溟月」为他人原创（CC BY-NC-SA 4.0），只作私人练习。',
  'vid-rea-video': 'rea-video 是开源工具，插件壳是我写的；拆解方法可以借，产物别当原创。',
  'fe-wesight-qa': 'WeSight 是别人的项目，这份 QA 文档是照着它的设计源图与实现截图写的对照记录。',
  'app-huasu-paradigms': '花叔（alchaincyf）的 huashu-design，MIT 协议；这里是方法摘要，不是我的原创。',
  'fe-whalegirl': '第三方主题包（npm 安装），只是我这边在用。',
}

for (const e of ALL_ENTRIES) {
  e.origin = ORIGIN[e.id] ?? e.origin ?? 'mine'
  if (ORIGIN_NOTE[e.id] !== undefined) e.originNote = ORIGIN_NOTE[e.id]
}

/**
 * 纯文字条目的「海报」配色。不是成品帧，是给这张卡一个可辨认的视觉身份
 * （panel 里按 pattern 画一个 CSS 图案），避免文档类条目全挤成白底文字块。
 */
const SWATCH = {
  'app-huasu-paradigms': { a: '#12233b', b: '#1d3a5f', fg: '#e6eefb', accent: '#f0b429', pattern: 'grid' },
  'app-videoquiz': { a: '#20303c', b: '#2f4a5a', fg: '#e7f1f6', accent: '#4dd0e1', pattern: 'stripes' },
  'app-aurowendao': { a: '#2a2118', b: '#4a3626', fg: '#f3e7d6', accent: '#d99b4a', pattern: 'blot' },
  'app-desktopjelly': { a: '#241f3a', b: '#3d2f66', fg: '#efe9ff', accent: '#8ef0c0', pattern: 'dots' },
  'vid-rea-video': { a: '#1a1a1d', b: '#2b2b30', fg: '#f0f0f0', accent: '#ff5a5f', pattern: 'rays' },
  'vid-carl-flat': { a: '#f4f1ea', b: '#e6e0d4', fg: '#232323', accent: '#e4572e', pattern: 'dots' },
  'vid-carl-ink': { a: '#f3efe6', b: '#e4ddcd', fg: '#1a1a1a', accent: '#6b6256', pattern: 'blot' },
  'vid-carl-clay': { a: '#e8d5c0', b: '#d3b79c', fg: '#4a3524', accent: '#b5651d', pattern: 'dots' },
  'vid-carl-blueprint': { a: '#0b2a4a', b: '#123a63', fg: '#cfe4fa', accent: '#9fc7e8', pattern: 'grid' },
  'vid-carl-exploded': { a: '#1c1c22', b: '#2b2b34', fg: '#f2f2f2', accent: '#ffb703', pattern: 'stripes' },
  'vid-carl-brick': { a: '#2b2b2b', b: '#3a3a3a', fg: '#f7f7f7', accent: '#e63946', pattern: 'grid' },
  'vid-carl-glass': { a: '#5b6bd6', b: '#9b6bd6', fg: '#ffffff', accent: 'rgba(255,255,255,.55)', pattern: 'blot' },
  'vid-carl-huashu': { a: '#f2e8d5', b: '#e3d3b8', fg: '#2b2b2b', accent: '#d64545', pattern: 'dots' },
}
for (const e of ALL_ENTRIES) if (SWATCH[e.id] !== undefined) e.swatch = SWATCH[e.id]

for (const e of ALL_ENTRIES) {
  e.prompt = refOf(e) // 面板「复制 引用给 AI」用的就是它：一行索引
  e.spec = specOf(e) // 工具 get / current 展开的完整规格
}

/** 面板顶部的大层切换（三个），二级筛选按 tags。 */
export const TAGS = [...new Set(ALL_ENTRIES.flatMap((e) => e.tags ?? []))]
