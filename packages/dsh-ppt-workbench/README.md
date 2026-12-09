# PPT 设计工作台（dsh-ppt-workbench）

收录 **33 种 PPT / deck 设计风格**（20 种来自 [huashu-design](https://github.com/alchaincyf/huashu-design)，13 种学术类来自 Metropolis / HSRM / 北大极简 / Tufte / IQSS 等开源主题），**按适用场合分层**——点进「学术会议」看到的就是适合学术会议的那几种风格，每种带真实样张。

## 12 层

| 层 | 内容 |
|---|---|
| **全部风格**（20） | 按大胆 → 中性 → 安静排序 |
| **学术会议**（7） | 11 双字体咨询 / 13 单图母图 / 14 Sparkline / 15 断言-证据 / 16 瑞士机构 / 19 研报密集 / 20 纯文字宣言 |
| **论文答辩**（3） | 11 双字体咨询 / 15 断言-证据 / 16 瑞士机构极简 |
| **公司分享会**（15） | 技术分享 / town hall：10 暗色终端、05 CS50、09 Bento、13 单图母图… |
| **技术汇报（向领导）**（5） | 09 Bento / 10 暗色终端 / 11 双字体咨询（首选）/ 12 图谱箭头 / 16 瑞士机构极简 |
| **技术科普（向外行）**（5） | 05 CS50 糖果舞台（首选）/ 06 玩味手绘 / 12 图谱箭头 / 13 单图母图 / 18 人文圆角 |
| **晋升述职**（4） | 11 / 16 / 14 / 20 |
| **路演融资**（4） | 16 瑞士机构（Sequoia 10 页）/ 01 新瑞士大字报 / 10 暗色终端 / 04 渐变宣言 |
| **产品发布**（6） | 02 黑底数字 / 03 单色撞色 / 08 Y2K / 12 图谱箭头… |
| **教学课件**（3） | 05 CS50 / 18 人文圆角 / 13 单图母图 |
| **研报汇报**（6） | 19 研报密集（Meeker）/ 15 Tufte / 11 双字体 / 17 编辑长文… |
| **怎么选**（5） | 产出形态怎么判 / 学术会议页数 / 答辩 14 段 / **技术汇报四段法+交通灯** / **技术科普 8 段+类比法** |

> 同一风格可能适配多个场合，所以**层之间有重叠**——这是特性不是 bug。每个卡片都是一个具体风格，带真实样张、配色色值、字体、母版结构、标志特征、HTML 实现要点、还原度。

## AI 通道

```
ppt_style op=list                  10 层全列
ppt_style op=layer {id}            看一层：all|academic|defense|company|techreport|techexplain|promotion|pitch|launch|teaching|report|guide
ppt_style op=get {id}              完整规格（配色/字体/母版/标志/实现）
ppt_style op=search {id:关键词}     按名称/标签/适配场景搜
写：add / update / remove / pin / unpin / hide / unhide
运维：stats / export / import
```

用户说「学术会议用什么风格」「答辩怎么排」「公司内部技术分享」「做个路演 deck」时先选对应场合层，再 get 具体风格。

## 数据源

- 风格库：[design-styles.md](https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md) 的 PPT 分区（第 234-402 行，20 种）
- 样张：[assets/style-specimens/ppt/](https://github.com/alchaincyf/huashu-design/tree/master/assets/style-specimens/ppt)，已下载到 `_design/covers/ppt-styles/`
- 场合规范：Beamer Presentation 时间预算、Thesis Defense 14 段顺序、答辩技巧 20 页红线

## 路由

- `/ppt-workbench/state` — 面板与工具共用（total 按 id 去重）
- `/ppt-workbench/cover/<id>` — 风格样张（白名单）
