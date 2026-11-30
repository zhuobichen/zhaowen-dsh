# 代码工作台 · 架构文档

> 这份文档描述 **代码工作台** 的现状。各工作台结构不同，不强行统一——以实际代码为准。
> 全局通用契约见 [`../工作台架构规范.md`](../工作台架构规范.md)。

## 身份

| 项 | 值 |
|---|---|
| 包名 | `@zhuobichen/dsh-code-workbench` |
| tab id | `@zhuobichen/dsh-code-workbench` |
| tab order | 20 |
| exports.name | `dsh-code-workbench` |
| 皮肤 | developerFolio 浅色 |
| AI 工具 | `code_style` |
| 状态接口 | `/code-workbench/state` |
| 数据模型 | LAYERS（5 层） |

## 分类 / 题材

软件开发 / 网页开发 / 数据分析 / CLI / 工程结构

条目约 70 个（catalog.js 里 `id:` 计数）。

## 详情弹层排布

详情弹层单栏（无 cover，卡片顶部强调色条 dw-stripe）；星标默认隐藏

## 本工作台特有约定

- catalog.js 56+ 条，GitHub 来源标 ★（shields.io/API 实测）
- refOf/specOf 用统一素材分类（规范/样张）

## 文件清单

- `README.md`
- `catalog.js`
- `classify.js`
- `client.js`
- `collections.js`
- `cordis.patch.yml`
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
