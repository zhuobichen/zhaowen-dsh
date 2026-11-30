# PPT 设计工作台（dsh-ppt-workbench）

收录 **20 种 PPT / deck 设计风格**，按气质分三派。跟设计工作台同构：面板给人看样张配色，`ppt_style` 工具给 AI 读同一份。

## 三派 20 种

| 派别 | 适合 | 风格 |
|---|---|---|
| **大胆派**（8） | 路演 / 发布 / 品牌：大字、撞色、满版、情绪冲击 | 新瑞士大字报、黑底巨型数字剧场、单色品牌撞色、全幅渐变宣言、CS50 糖果舞台、玩味手绘极简、不羁玩梗、Y2K 膨胀大字 |
| **中性派**（6） | 产品 / 咨询 / 技术：网格、卡片、图表、克制专业 | Bento 便当格、暗色终端美学、双字体咨询版、图谱箭头企业版、单图母图概念图、Sparkline 叙事波形 |
| **安静派**（6） | 学术 / 研报 / 文化：阅读级排印、数据墨水比 | 断言-证据(Tufte)、瑞士机构极简、杂志编辑长文、人文圆角卡片、研报密集图表、纯文字宣言 |
| **怎么选**（1） | — | 按产出形态与场合选风格 |

每种风格都带：**真实样张**（1200px 级）+ 配色色值 + 字体 + 母版结构 + 标志特征 + HTML 实现要点 + 还原度。

## AI 通道

```
ppt_style op=list                  全部 21 条
ppt_style op=layer {id}            看一派：bold|neutral|quiet|guide
ppt_style op=get {id}              完整规格（配色/字体/母版/标志/实现）
ppt_style op=search {id:关键词}     按名称/标签/适配场景搜
写：add / update / remove / pin / unpin / hide / unhide
运维：stats / export / import
```

用户说「做个路演 deck 用什么风格」「按 Bento 那种排」「要安静一点的研报风」时先 list/search 找 id 再 get。

## 数据源

- 风格库：[huashu-design · references/design-styles.md](https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md) 的 PPT 分区（第 234-402 行，20 种）
- 样张：[assets/style-specimens/ppt/](https://github.com/alchaincyf/huashu-design/tree/master/assets/style-specimens/ppt)，已下载到 `_design/covers/ppt-styles/`
- 判据是**产出形态不是题材**：要翻页的 deck 走这里；可点击的站点走设计工作台；一张（组）以数据为主角能独立阅读的图走信息图

## 路由

- `/ppt-workbench/state` — 面板与工具共用的状态
- `/ppt-workbench/cover/<id>` — 风格样张（白名单，只认 catalog 里写的路径）
