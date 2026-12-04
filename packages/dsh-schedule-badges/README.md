# 自动化任务徽章（dsh-schedule-badges）

DSH 自带的「自动化任务」列表每行只有 **标题 / 频率 / 下次时间**；
想知道这条任务投给哪个会话、落在哪个工作区，得点进详情。任务一多就没法扫读。

本插件在列表每行标题旁补一枚徽章：

```
GitHub 日报   每天 21:00 · 下次 12月4日 21:00   ( github-ops · 会话标题 )
```

- `kind: session`   → 徽章 = 该会话所在目录名 · 会话标题
- `kind: new_once`  → 徽章 = create.cwd 目录名 · 「固定新会话」（reserved 的会话有标题就显示）
- `kind: new`       → 徽章 = create.cwd 目录名 · 「每次新会话」（虚线边，表示不固定）

## 实现要点

- **纯装饰**：不替换、不 shadow 官方 UI 的任何 slot；只在 DOM 里往行内插一个 `<span class="sb-chip">`。
  关掉插件（或禁用 bundle）即恢复原样，不留残余。
- 数据走客户端自己的 remote 通道：`remote.schedule.catalog()` + `remote.session.list({})`，
  不新增主机路由、不读会话日志。
- 行的定位靠 CSS module 哈希类名的**稳定后缀**（`_card` / `_title` / `_metadata`），
  并且只装饰 `[data-global-panel]` 祖先下的行——即只作用于「自动化任务」这个全局面板。
- React 重渲染会重建行：MutationObserver + 10s 定时刷新持续补徽章；
  每行用 `data-sb="<kind|workspace|session>"` 做内容哈希，避免重复插入或插旧内容。
- 标题冲突（两条任务同名）时徽章取第一条——官方列表本身也区分不了同名任务。

## 文件

| 文件 | 作用 |
|---|---|
| `client.js` | 全部逻辑（读 remote → 建 title→徽章 映射 → 装饰 DOM） |
| `index.js` | 空壳主机入口（bundle 要求） |
| `cordis.patch.yml` | 插入 loader 行 |
