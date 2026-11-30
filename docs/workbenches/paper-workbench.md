# 论文工作台 · 架构文档

> 这份文档描述 **论文工作台** 的现状。各工作台结构不同，不强行统一——以实际代码为准。
> 全局通用契约见 [`../工作台架构规范.md`](../工作台架构规范.md)。

## 身份

| 项 | 值 |
|---|---|
| 包名 | `@zhuobichen/dsh-paper-workbench` |
| tab id | `@zhuobichen/dsh-paper-workbench` |
| tab order | 27 |
| exports.name | `dsh-paper-workbench` |
| 皮肤 | 极简学术风 |
| AI 工具 | `paper_style` |
| 状态接口 | `/paper-workbench/state` |
| 数据模型 | LAYERS（六层） |

## 分类 / 题材

写作与润色 / 选题与方法论 / 文献与检索 / 图表与实验 / 评审与投稿

条目约 25 个（catalog.js 里 `id:` 计数）。

## 详情弹层排布

详情弹层单栏 pw-modal；GitHub 来源标 ★（静态 githubStars 映射）

## 本工作台特有约定

- catalog.js 用 CLOUD_URL/SKILL_DIR 映射动态拼 sources
- githubStars() 纯函数放在文件顶部避免 TDZ

## 文件清单

- `README.md`
- `catalog.js`
- `client.js`
- `cordis.patch.yml`
- `covers.js`
- `envfig.js`
- `index.js`
- `market.js`
- `package-lock.json`
- `package.json`

## 改动后必跑

```bash
node scripts/check-plugins.mjs
node scripts/check-await-safety.mjs
node scripts/check-workbenches.mjs
```
