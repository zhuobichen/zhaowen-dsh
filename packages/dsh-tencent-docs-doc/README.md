# tencent-docs-doc

只把腾讯文档的 **doc（文字文档）** 这一个模块摘出来，做成一个独立 MCP。

## 为什么做这个

远端 `https://docs.qq.com/openapi/mcp` 一个 endpoint 下发 **251 个工具**、310,826 字符
≈ 114k token，里面是 6 个产品摊平在一张表上：

| 模块 | 工具数 |
|---|---:|
| slide | 76 |
| **doc** | **47** |
| smartsheet | 41 |
| sheet | 25 |
| manage | 18 |
| smartcanvas | 17 |
| 其余（create / flowchart / ocr / …） | 27 |

**不用幻灯片的人，那 76 个 slide 工具全是净浪费。** 所以把最常用的 doc 单独拆出来：
47 个工具、56,015 字符 ≈ **20,021 token**，是整套的 17.5%。

## 和 tencent-docs-index 的分工

| | tencent-docs-index | tencent-docs-doc（本包） |
|---|---|---|
| 覆盖面 | 全部 251 个 | 只有 doc 的 47 个 |
| 常驻成本 | ≈ 460 token | ≈ 20,021 token |
| 调用方式 | 三段式：`tdocs_search` → `tdocs_schema` → `tdocs_call` | **一步直呼**，schema 就在目录里 |
| 适合 | 偶尔用、跨模块 | 天天写文档 |

两个可以同时挂：doc 走直呼，slide / smartsheet / sheet 走索引。

## 跑起来

```bash
npm install
export TENCENT_DOCS_TOKEN=...      # 远端 Authorization 头
node index.mjs                     # stdio MCP
```

挂进 DSH 的 profile patch：

```yaml
- insert:
    - id: tencent-docs-doc-mcp
      name: '@deepseek-ai/dsh-mcp-client'
      config:
        serverName: tencent-docs-doc
        transport: stdio
        command: 'node'
        args: ['<绝对路径>/index.mjs']
        env:
          TENCENT_DOCS_TOKEN: !!js process.env.TENCENT_DOCS_TOKEN
          TDOCS_DOC_CACHE: '<绝对路径>/.cache/tools.json'
          TDOCS_DOC_TTL_MS: '21600000'
        failOnStartupError: false
        reconnect:
          enabled: true
          initialDelayMs: 1000
          maxDelayMs: 30000
          maxAttempts: 1000000
```

| 环境变量 | 说明 |
|---|---|
| `TENCENT_DOCS_TOKEN` | 必填，远端 `Authorization` 头 |
| `TDOCS_DOC_CACHE` | 工具目录缓存文件；默认不落盘 |
| `TDOCS_DOC_TTL_MS` | 缓存有效期，默认 6 小时 |
| `TDOCS_DOC_PREFIX` | 只保留这个前缀的工具，默认 `doc.`（想拆 sheet 就改成 `sheet.`） |
| `TDOCS_ENDPOINT` | 覆盖远端地址（调试用） |

## 实测

```
tools/list  → 47 个，全部 doc.* 前缀，0 个漏网
             56,015 字符 ≈ 20,021 token
调用        → doc.insert_table 等直接带真实 inputSchema，一步到位
```

## 边界

- 只做过滤与转发，不修改远端行为；工具名原样透传（点号会被 DSH 转成下划线 + 短哈希）。
- 远端工具会**真实写你的文档**；`doc.compare_documents` 这类只读，写操作先确认。
- 想把前缀换成别的模块，改 `TDOCS_DOC_PREFIX` 即可，不用改代码。
