# DSH 升级与插件更新流程（Windows 实测）

适用场景：把全局 `@deepseek-ai/dsh` 升到新版本，并同步本仓库（zhaowen-dsh）的插件依赖。
2026-12-30 按此流程从 `0.2.2-rc.5` 升到 `0.4.0-rc.2` 实测通过。

## 0. 先确认要不要升

```powershell
npm view @deepseek-ai/dsh dist-tags --json
# latest / next / alpha 三个 tag，一般跟 latest
& "$env:APPDATA\npm\dsh.cmd" --version
```

`latest` 与本机一致就不用升；只有 alpha 更新时先问清楚要不要吃预发布版。

## 1. 拉取 zhaowen-dsh 最新代码

```powershell
cd E:\CodeProject\zhaowen-dsh
git status --short
git fetch origin
git pull --ff-only origin main
```

- 有未提交改动先 `git stash push -u`，pull 完 `git stash pop`
- **常见冲突**：本地 `package.json` 里补过 `dependencies`（如 `@deepseek-ai/dsh-tools`），远程又新增了 `engines`——两个字段都保留，依赖版本对齐远程其他包即可
- 冲突解完后 `git add` 并提交/保留（不要丢远程的 `engines`）

## 2. 升级全局 DSH

先停掉所有 DSH 进程（Windows 会锁文件，不先停容易装一半）：

```powershell
Get-CimInstance Win32_Process -Filter "name='node.exe'" |
  Where-Object { $_.CommandLine -match 'dsh' } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
```

再安装：

```powershell
npm install -g @deepseek-ai/dsh@<目标版本>
```

**必须等它完整跑完**（约 5 分钟，看到 `added/changed ... packages` 和退出码 0）。
中途关窗口会造成半截安装，已知症状：

| 症状 | 处理 |
|---|---|
| `dsh` 命令找不到，npm 目录只剩 `.dsh-tbgVEvdo` / `.dsh.cmd-xxx` / `.dsh.ps1-xxx` 临时文件 | 把临时文件改回 `dsh` / `dsh.cmd` / `dsh.ps1`（内容就是正确 shim），或直接重装 |
| `Cannot find module '...openai/index.mjs'` 之类的缺文件 | `npm install -g @deepseek-ai/dsh@<版本> --force` 全量重装 |

验证：

```powershell
& "$env:APPDATA\npm\dsh.cmd" --version
ls "$env:APPDATA\npm\dsh*"
```

> Node 版本警告：0.4.0-rc.2 要求 `node ^24.22.3 || >=26.13.1`，本机 v25.2.0 会报
> `EBADENGINE` 警告，目前运行正常。要消除警告就升级/降级 Node。

## 3. 更新插件依赖

找出声明了 `dsh-tools` 的包并逐个安装：

```powershell
cd E:\CodeProject\zhaowen-dsh
$pkgs = Select-String -Path packages\*\package.json -Pattern '@deepseek-ai/dsh-tools' |
        ForEach-Object { Split-Path (Split-Path $_.Path) -Leaf } | Sort-Object -Unique
foreach ($p in $pkgs) {
  Write-Host "=== $p"
  Push-Location "packages\$p"
  npm install --no-audit --no-fund
  Pop-Location
}
```

如果报 `ERESOLVE`（旧 `node_modules` 里还是 0.2.x 的 dsh-tools/cordis）：

1. 把旧 `node_modules` 和 `package-lock.json` **移到备份目录**（不要直接删）
2. 重新 `npm install`（干净安装）

## 4. 第三方插件不兼容

DSH 升级后可能提示某个插件 requirements 不匹配被 skip，例如：

```
dsh: skipping profile bundle "dsh-netassist": Error: Plugin dsh-netassist@0.4.0
is incompatible with dsh 0.4.0-rc.2: requirements {"@deepseek-ai/dsh-tools":"^0.1.0-rc.6"}
```

先看上游是否已适配：

```powershell
git ls-remote https://github.com/<owner>/<repo>.git HEAD
# 或临时 clone 看 package.json 的 peerDependencies
```

上游没更新就加精确版本豁免（会冒崩/丢数据的风险，需确认）：

```powershell
& "$env:APPDATA\npm\dsh.cmd" plugin --profile web allow-version <pkg>@<ver> --dsh-version <exact> --accept-risk
```

## 5. 启动验证

```powershell
cd E:\CodeProject\其余工程
& "$env:APPDATA\npm\dsh.cmd" web
```

启动输出里不应出现 `skipping profile bundle` / `did not activate` / `failed to import`。
然后检查：

- `curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:3080/` → 401（认证门，服务正常）
- 浏览器打开启动输出打印的带 token URL → 页面正常渲染、侧栏会话列表在、没有 `Failed to load plugins` 面板

## 常见坑

- **EADDRINUSE 3080**：旧实例没退。用 `Get-NetTCPConnection -LocalPort 3080 | Select-Object OwningProcess` 找 PID（`netstat` 在 Windows 上对这个监听项不可靠），停掉再启动。
- **升级后旧 URL/token 失效**：用启动输出里新打印的 token。
- **后台启动的实例可能被回收**：长期使用桌面「DeepSeek Harness」快捷方式（前台窗口）。桌面上两个旧快捷方式（启动/重启）已合并为一个，`-Restart` 参数仍在脚本里（`C:\Users\chenlizhuo\AppData\Local\DSH\dsh-launcher.ps1`），需要重启可先关窗口再点，或直接命令行带 `-Restart`。
- **插件依赖改版**：0.4 起 `engines.dsh` 要求 `>=0.4.0-rc.1 <0.5.0-0`，`peerDependencies.commonjs` 也从 cordis ~4.0.5 升到 ~4.3.0，旧 `node_modules` 必清。
- **git 里会有 package-lock.json 变化**：`npm install` 更新 lock 是正常产物，按需提交。
