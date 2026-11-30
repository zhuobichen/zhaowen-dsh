# Craft Anything 工作台 · 架构文档

> 这份文档描述 **Craft Anything 工作台** 的现状。各工作台结构不同，不强行统一——以实际代码为准。
> 全局通用契约见 [`../工作台架构规范.md`](../工作台架构规范.md)。

## 身份

| 项 | 值 |
|---|---|
| 包名 | `@zhuobichen/dsh-craft-anything` |
| tab id | `@zhuobichen/dsh-craft-anything` |
| tab order | 23 |
| exports.name | `无（用 return 形式）` |
| 皮肤 | IG5 式证据看板/浅色仪表盘 |
| AI 工具 | `craft_workbench` |
| 状态接口 | `/craft-anything/status` |
| 数据模型 | toolsets/engines/case 模式 |

## 分类 / 题材

17 个工具集 / 引擎 / 4399 逆向案例 / 工作流

条目约 ? 个（catalog.js 里 `id:` 计数）。

## 详情弹层排布

看板式卡片；4399 案例从 /craft-anything/cases 读

## 本工作台特有约定

- 两套包：仓库源 + 顶层源 + node_modules 三处必须同步
- client id 用 @local/dsh-craft-anything

## 文件清单

- `.gitignore`
- `README.md`
- `case-4399.json`
- `client.js`
- `cordis.patch.yml`
- `icon.svg`
- `index.js`
- `package.json`

## 改动后必跑

```bash
node scripts/check-plugins.mjs
node scripts/check-await-safety.mjs
node scripts/check-workbenches.mjs
```
