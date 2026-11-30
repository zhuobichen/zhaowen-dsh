# QQ 纪实工作台 · 架构文档

> 这份文档描述 **QQ 纪实工作台** 的现状。各工作台结构不同，不强行统一——以实际代码为准。
> 全局通用契约见 [`../工作台架构规范.md`](../工作台架构规范.md)。

## 身份

| 项 | 值 |
|---|---|
| 包名 | `dsh-qq-panel` |
| tab id | `dsh-qq-panel` |
| tab order | 28 |
| exports.name | `dsh-qq-panel` |
| 皮肤 | paper-popup 纸片弹出 |
| AI 工具 | `qq_view` |
| 状态接口 | `/qq-panel-data` |
| 数据模型 | state/wiki/diary/media 模式 |

## 分类 / 题材

OneBot / 表情 / 梗图 / 亲和力 / 任务 / 刷新日志 / 词库 / 媒体 / 日记

条目约 ? 个（catalog.js 里 `id:` 计数）。

## 详情弹层排布

无需可见开关；数据看板式

## 本工作台特有约定

- 两套包三处同步
- client id 是 dsh-qq-panel（无 scope）

## 文件清单

- `README.md`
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
