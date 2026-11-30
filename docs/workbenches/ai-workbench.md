# AI 工作台 · 架构文档

> 这份文档描述 **AI 工作台** 的现状。各工作台结构不同，不强行统一——以实际代码为准。
> 全局通用契约见 [`../工作台架构规范.md`](../工作台架构规范.md)。

## 身份

| 项 | 值 |
|---|---|
| 包名 | `@zhuobichen/dsh-ai-workbench` |
| tab id | `@zhuobichen/dsh-ai-workbench` |
| tab order | 22 |
| exports.name | `无（用 return 形式）` |
| 皮肤 | 深色玻璃科技感 |
| AI 工具 | `ai_style` |
| 状态接口 | `/ai-workbench/state` |
| 数据模型 | PAGES→layers 嵌套 |

## 分类 / 题材

Agent 设计工作台：模式/技能/上下文/评测/本地/框架/Pi/智能体

条目约 62 个（catalog.js 里 `id:` 计数）。

## 详情弹层排布

嵌套标签页：顶层子工作台 + 分类 chip；详情弹层单栏 aib-modal

## 本工作台特有约定

- catalog.js 53 条
- writing_style 同构读写覆盖层 extra.json

## 文件清单

- `README.md`
- `catalog.js`
- `client.js`
- `cordis.patch.yml`
- `index.js`
- `package-lock.json`
- `package.json`

## 改动后必跑

```bash
node scripts/check-plugins.mjs
node scripts/check-await-safety.mjs
node scripts/check-workbenches.mjs
```
