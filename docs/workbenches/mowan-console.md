# 破甲工作台 · 架构文档

> 这份文档描述 **破甲工作台** 的现状。各工作台结构不同，不强行统一——以实际代码为准。
> 全局通用契约见 [`../工作台架构规范.md`](../工作台架构规范.md)。

## 身份

| 项 | 值 |
|---|---|
| 包名 | `@zhuobichen/dsh-mowan-console` |
| tab id | `@zhuobichen/dsh-mowan-console` |
| tab order | 29 |
| exports.name | `dsh-mowan-console` |
| 皮肤 | 轻量规则卡 |
| AI 工具 | `mowan / mowan_view` |
| 状态接口 | `/mowan-state` |
| 数据模型 | op 模式 |

## 分类 / 题材

会话提示词注入 / 模型替换 / 审计日志

条目约 ? 个（catalog.js 里 `id:` 计数）。

## 详情弹层排布

规则卡 + 统计 + 审计日志面板

## 本工作台特有约定

- snapshot() 必须在 apply 顶层（历史 bug：定义在回调里导致 tool 报 not defined）

## 文件清单

- `README.md`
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
