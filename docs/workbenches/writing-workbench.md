# 写作工作台 · 架构文档

> 这份文档描述 **写作工作台** 的现状。各工作台结构不同，不强行统一——以实际代码为准。
> 全局通用契约见 [`../工作台架构规范.md`](../工作台架构规范.md)。

## 身份

| 项 | 值 |
|---|---|
| 包名 | `@zhuobichen/dsh-writing-workbench` |
| tab id | `@zhuobichen/dsh-writing-workbench` |
| tab order | 26 |
| exports.name | `dsh-writing-workbench` |
| 皮肤 | 1930s 橡皮管卡通（黑白/4:3 胶片门/爵士呼吸） |
| AI 工具 | `writing_style` |
| 状态接口 | `/writing-workbench/state` |
| 数据模型 | PAGES（6 题材页） |

## 分类 / 题材

小说 / 新闻 / 公众号 / 古诗 / 技术博客 / 通用技法

条目约 31 个（catalog.js 里 `id:` 计数）。

## 详情弹层排布

题材标签页 wr-tabs；详情弹层单栏 wr-modal；星标默认隐藏

## 本工作台特有约定

- catalog.js 25 条
- client.js 用 exports 短名（dsh-writing-workbench），React 别名 h
- 技术博客页 10 条（4 新范式 + 6 迁入）

## 文件清单

- `README.md`
- `catalog.js`
- `client.js`
- `cordis.patch.yml`
- `index.js`
- `package.json`

## 改动后必跑

```bash
node scripts/check-plugins.mjs
node scripts/check-await-safety.mjs
node scripts/check-workbenches.mjs
```
