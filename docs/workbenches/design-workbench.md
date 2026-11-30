# 设计工作台 · 架构文档

> 这份文档描述 **设计工作台** 的现状。各工作台结构不同，不强行统一——以实际代码为准。
> 全局通用契约见 [`../工作台架构规范.md`](../工作台架构规范.md)。

## 身份

| 项 | 值 |
|---|---|
| 包名 | `@zhuobichen/dsh-design-workbench` |
| tab id | `@zhuobichen/dsh-design-workbench` |
| tab order | 21 |
| exports.name | `dsh-design-workbench` |
| 皮肤 | 拼贴剪贴（scrapbook / 牛皮纸） |
| AI 工具 | `design_style` |
| 状态接口 | `/design-workbench/state` |
| 数据模型 | LAYERS（7 层） |

## 分类 / 题材

App 设计 / 前端设计 / 视频风格 / 代码生视频 / 漫画 / Agent论文图片 / 动效设计

条目约 183 个（catalog.js 里 `id:` 计数）。

## 详情弹层排布

详情弹层 dw-modal 两栏（左大图 dw-two + 右要点）；分区风格库有内页网格 dw-members + lightbox；huashu 范式 8 条内页从总览图切分

## 本工作台特有约定

- catalog.js + collections.js（MEMBERS 内页）+ classify.js（nature 强制规则）
- 封面本地绝对目录 _design/covers/，/cover/<id> 与 /member/<id>/<i> 路由
- 面板三关卡：hasVisual（cover/swatch/成员前缀）+ classify（style）+ tag/origin/query

## 文件清单

- `README.md`
- `catalog.js`
- `classify.js`
- `client.js`
- `collections.js`
- `cordis.patch.yml`
- `covers.js`
- `index.js`
- `package-lock.json`
- `package.json`
- `scan.js`

## 改动后必跑

```bash
node scripts/check-plugins.mjs
node scripts/check-await-safety.mjs
node scripts/check-workbenches.mjs
```
