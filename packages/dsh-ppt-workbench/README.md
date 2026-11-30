# PPT 设计工作台（dsh-ppt-workbench）

把本机 `PPT_Control` 项目做成工作台：面板给人看，`ppt_style` 工具给 AI 读同一份。
皮肤照 `PPT制作规范.md` 的视觉规范——**Swiss Style**：无圆角/无阴影/无渐变、单一强调色 `#2E86AB`、左对齐、网格与留白说话。

## 六层

| 层 | 内容 |
|---|---|
| 制作规范 | 基本原则 / 目录结构 / 命名 / 制作指南格式 / 讲稿格式 / 生图提示词规范 / PPTX组装 / 流程 / 叙事 / 检查清单 |
| 页面库 | 京津冀平台 4 个专题页（指南 + 讲稿 + prompts + 组件图 + pptx） |
| 生图提示词 | 5 条可直接复用的英文信息图提示词（含完整正文） |
| 视觉规范 | Swiss Style 配色 / 字体层级 / 标题 / 图片规则 |
| 工具链 | `assemble.py`（指南→LLM→pptx）/ `generate.py`（提示词→生图） |
| 成品 | `output/` 已产出的 PPTX |

## AI 通道

```
ppt_style op=list                  六层全列
ppt_style op=layer {id}            看一层：spec|pages|prompts|visual|tools|output
ppt_style op=get {id}              完整规格（生图提示词会带完整英文正文）
ppt_style op=search {id:关键词}     按名称/标签/出处搜
写：add / update / remove / pin / unpin / hide / unhide
运维：stats / export / import
```

用户说「按 PPT 规范做一页」「用那个漏斗图提示词」「这页该放几张图」时先 list/search 找 id 再 get。

## 数据源

全部来自**你自己的 GitHub 仓库** [`zhuobichen/PPT_Control`](https://github.com/zhuobichen/PPT_Control)（main 分支），
本地路径 `D:/github_project/ZhaoWen_GitHub维护/PPT_Control`。

- `PPT制作规范.md` v2.0（263 行）
- `京津冀平台ppt/` 4 个专题页
- `PPT组装工作台/assemble.py`、`生图工作台/generate.py`
- `output/` 成品 PPTX

30 条条目全部同时带 **GitHub 原文链接 + 本地文件路径**——引用给 AI 时给 GitHub URL，自己看时能点开本地。
面板页头也直接链到仓库。

## 路由

- `/ppt-workbench/state` — 面板与工具共用的状态
- `/ppt-workbench/cover/<id>` — 封面图（白名单，只认 catalog 里写的路径）
