# rea-video 工作台 · 架构文档

> 这份文档描述 **rea-video 工作台** 的现状。各工作台结构不同，不强行统一——以实际代码为准。
> 全局通用契约见 [`../工作台架构规范.md`](../工作台架构规范.md)。

## 身份

| 项 | 值 |
|---|---|
| 包名 | `@zhuobichen/dsh-rea-video` |
| tab id | `@zhuobichen/dsh-rea-video` |
| tab order | 25 |
| exports.name | `无（用 return 形式）` |
| 皮肤 | 浮世绘风格（最终中文 UI） |
| AI 工具 | `rea_video_cli / rea_video_view` |
| 状态接口 | `/rea-video/status` |
| 数据模型 | CLI + view 模式 |

## 分类 / 题材

视频逆向拆解：镜头/素材/后期/音频/复刻方案

条目约 ? 个（catalog.js 里 `id:` 计数）。

## 详情弹层排布

result 面板式；调 rea-video CLI 产出 report.html + breakdown

## 本工作台特有约定

- 两套包三处同步
- client id 用 @local/dsh-rea-video

## 文件清单

- `README.md`
- `client.js`
- `cordis.patch.yml`
- `icon.svg`
- `index.js`
- `package-lock.json`
- `package.json`

## 改动后必跑

```bash
node scripts/check-plugins.mjs
node scripts/check-await-safety.mjs
node scripts/check-workbenches.mjs
```
