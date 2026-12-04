---
name: project-workbench
description: 外包/交付类项目的 Agent-First 文件化工作台：前期资料接入 → 信息对齐 → 人工确认 → 全周期规划 → 阶段计划 → 阶段执行 → 质量门禁 → 人工评审 → 经验沉淀 → 结题归档；同时支持"历史项目直接出资产包"和"在研项目接入"。自带 20 个脚手架/校验脚本、18 份流程规则、26 个输出模板。当用户说「把某个项目接进工作台」「按工作台流程推进」「出阶段计划 / 阶段评审 / 质量门禁」「把过程资料归档成项目资产包」「新需求要记一条 CR」时使用。
---

# 项目工作台（Project Asset Pack）

**一句话**：它是一套**文件化的项目控制面**。项目推进不靠聊天记忆，靠
`inputs / outputs / workspace` 三个目录里的文件 + 一道质量门禁 + 一道人工评审。

所以在用它的时候，你的角色是**执行流程的人**，不是自由发挥的工程师：
每个动作都有上游写好的规则文件（`docs/agent-workflows/<动作>.md`），
**先去读那一份，再动手**，不要凭这套 SKILL.md 的记忆自由发挥。

---

## 0. 三条必须先知道的

1. **脚本只搭骨架，内容由你填。**
   所有脚本加 `--agent none` 时只创建文件（里面是"待补充/待确认"占位符），
   真正的正文要你按 `docs/agent-workflows/<动作>.md` 的要求写进去。
   `--agent claude|codex` 那两条路要本机装对应 CLI，**在 DSH 里不要用**。
2. **真实项目不放在本 skill 目录里。**
   项目根由环境变量 `WORKBENCH_PROJECTS_ROOT` 决定，默认是 skill 的同级目录（会写进 `skills/` 旁边，不合适）。
   每次执行前先 `export WORKBENCH_PROJECTS_ROOT=<项目根>`。
3. **质量门禁的退出码会骗人。**
   `check_stage_quality.py --validate` 发现问题时输出里会打印
   `Quality gate validation found issues`，但**退出码仍然可能是 0**。
   判据看输出文本和文件内容，不看 exit code。

---

## 1. 环境

```bash
# 工具目录（本 skill）
SK="$DSH_HOME/skills/project-workbench"      # 实际路径见 skill 的 base directory
# 真实项目根：一个目录下按 <project_id>/ 放项目，同级建项目资料
export WORKBENCH_PROJECTS_ROOT="D:/github_project/projects"

python --version      # 3.10+（用了 X | None 语法）；只依赖标准库
```

项目配置照 `configs/projects/sample-project.yaml` 抄一份 `configs/projects/<project_id>.yaml`。
`configs/security-rules/default-outsourcing-project.md` 是默认安全边界，可按项目覆盖。

---

## 2. 目录约定（记错这层，文件会写飞）

```text
$WORKBENCH_PROJECTS_ROOT/
├── project-workbench/                 # 本 skill（工具仓，不放业务）
└── <project_id>/
    ├── <project_id>-docs/             # ← 工作台的全部过程文件都在这
    │   ├── inputs/pre-project/        # 前期资料（客户给的原件，别改）
    │   ├── inputs/project-updates/    # 执行期新资料
    │   ├── outputs/generated/         # AI 初稿（workbench/ 与 asset-pack/）
    │   ├── outputs/reviewed/          # 人工确认与评审结果（**不能删改**）
    │   └── workspace/                 # state.json、经验库、快照
    └── 业务仓库（frontend/ backend/ …）
```

- `configs/projects/<id>.yaml` 里 `repositories[].path` 与 `documents.*` 统一写成 `../<project_id>/...`：
  没设环境变量时基准是工具仓（上游行为），设了 `WORKBENCH_PROJECTS_ROOT` 时基准是它——两种情况都指向同一个项目目录，脚本已按此处理。
- `workbench.project_docs_root` / `output.generated` / `output.reviewed` 是相对**项目资料仓根**的路径。
- 换项目根只需改环境变量，**不要改脚本**。

---

## 3. 动作清单：从自然语言到脚本

每个动作都对应一份规则文件（`docs/agent-workflows/`），执行前读它。

| 想做什么 | 脚本（加 `--agent none`） | 先读的规则 |
|---|---|---|
| 新项目开工作台 | `init_project_workbench.py --project X` | `init-project-workbench.md` |
| 在研项目接进工作台 | `start_active_project_workbench.py --project X` | `start-active-project-workbench.md` |
| 对齐完、人工确认上下文 | `confirm_project_context.py --project X --decision confirmed` | `ask-project-info.md` |
| 出/改全周期规划 | `plan_project_lifecycle.py --project X [--revision-reason "…"]` | `plan-project-lifecycle.md` |
| 出阶段计划 | `plan_project_stage.py --project X --stage-id stage-1 --title 第一阶段` | `plan-project-stage.md` |
| 执行阶段 | `run_project_stage.py --project X --stage-id stage-1` | `run-project-stage.md` |
| 质量门禁 | `check_stage_quality.py --project X --stage-id stage-1 --validate` | `check-stage-quality.md` |
| 阶段评审记录 | `review_project_stage.py --project X --stage-id stage-1 --decision approve\|changes-requested` | `review-project-stage.md` |
| 阶段经验沉淀 | `summarize_stage_experience.py --project X --stage-id stage-1` | `summarize-stage-experience.md` |
| 换窗口恢复上下文 | `resume_project_workbench.py --project X` | `resume-project-workbench.md` |
| 新资料接入 | `record_material_intake.py --project X --source <文件> --title "…" --material-type requirement-doc` | `record-material-intake.md` |
| 记一条需求变更 | `record_change_request.py --project X --title "…" --source MI-… --request-type new-requirement` | `record-change-request.md` |
| 结题归档成资产包 | `finalize_workbench_asset_pack.py --project X` | `finalize-workbench-asset-pack.md` |
| 历史项目直接出资产包 | `init_asset_pack.py` / `update_asset_pack.py` / `review_asset_pack.py` | `init-asset-pack.md` 等 |
| 未接入项目的体检 | `check_project_health.py --project X --kind weekly` | `check-project-health.md` |
| 工作台自检 | `check_project_workbench.py --project X` | — |
| 配置自检 | `check_project_config.py --project X` | — |
| 建/补业务仓库 | `init_project_repositories.py --project X [--dry-run\|--confirmed]` | `workbench-overview.md` 第 34-38 行 |
| 记录远端基线 | `save_remote_baseline.py --project X` | — |

主线顺序（新项目）：

```text
init → confirm → plan-lifecycle → plan-stage → run-stage
     → check-stage-quality → review-stage → summarize-experience
     → （必要时改 lifecycle）→ 下一阶段 或 finalize
```

**顺序不能跳**：没有 `confirm` 就不该出规划；门禁没过不该进评审；评审没通过不该进下一阶段。
上一阶段通过后，先回头检查全周期规划是否需要修订，再开下一阶段。

---

## 4. 硬规则（上游定的，不能改）

- `docs/agent-workflows/` 是**唯一**规则源。本 SKILL.md 只是索引，冲突时以它为准。
- **默认不改业务仓库**。改代码必须同时满足三条：项目配置允许（`allow_code_changes: true`）
  + 阶段计划允许 + 人工明确授权。缺一条就停。
- AI 初稿只能进 `outputs/generated/`；**正式材料必须人工评审后**才能进 `outputs/reviewed/`。
- 不删、不覆盖 `outputs/reviewed/` 里的人工结果。
- 用户/资料/评审里出现新功能、范围变化、验收标准变化 → **先记 CR**，
  人工确认目标阶段后才能动规划或阶段计划；没确认的变化不能当本阶段任务做。
- 不跳人工评审进下一阶段。
- 安全边界：不读生产数据库备份；不输出账号/密码/Token/密钥/证书/生产连接串；
  不输出客户真实业务数据、合同金额、报价；不把未脱敏材料复制进输出目录。
- 缺口、风险、不确定的东西**显式标"待人工确认"**，不许把推断写成事实。

---

## 5. 质量门禁怎么算通过

`check_stage_quality.py --validate` 检查这些，任一不过就不该进评审：

| 检查 | 通过标准 |
|---|---|
| 阶段报告 / 资产包更新 / 门禁文件 | 存在、非空 |
| 占位符 | 不含 `待补充` `待确认` `待检查` `待 Agent 填写` |
| `quality-gate.md` 结论 | 必须写 `门禁结论：pass` 或 `门禁结论：warning` |
| 门禁放行句 | 必须写 `是否允许进入人工评审：是` |
| 质量检查结果 | 不能有 `- 状态：failed`，不能有 `Traceback` |

门禁还有 `quality.commands` / `runtime` / `smoke` 三段配置（跑测试命令、起服务探活、
探 URL），在项目 yaml 的 `quality:` 段里写；不配就只做文档级检查。

---

## 6. 和 DSH 其它东西的分工

| 场景 | 用谁 |
|---|---|
| 项目流程、留痕、阶段推进、评审、归档 | **本 skill** |
| 代码检索/风格/工具链选型 | 代码工作台（`code_style`），本 skill 已挂一条入口 |
| 写 Word/Excel/PPT 等交付文档 | `office-docx` / `office-xlsx` / `ppt-deck` |
| 把活派给别的会话、盯完成情况 | 「一号」（`one_wiki` / `one_dispatch`） |

推荐组合：一号派活 → 项目会话加载本 skill → 按 §3 推进 → 交付文档交给 `ppt-deck` / `office-*`。

---

## 7. 来源与迁移改动（删原仓库前请看这节）

- 上游：`zhuobichen/Workbench`（GitHub 已归档，最后提交 2026-05-12）。
  LICENSE 为 **MIT © 2026 hyy1987**，已随包保留在 `LICENSE`。
- 内容：21 个脚本（含 `_common.py`）、18 份流程规则、26 个模板、样例项目、配置样例。
- 本包相对上游的**改动**（只有这三处）：

| 改动 | 原因 |
|---|---|
| `scripts/_common.py`：`PROJECTS_ROOT` 支持 `WORKBENCH_PROJECTS_ROOT` | 搬进 `skills/` 后，上游"同级目录"的约定会把项目写进 skills 旁边 |
| `scripts/_common.py`：`resolve_tool_path()` 按同一个变量解析 `../<id>/...` | 原来它固定相对工具仓；不跟着改，配置里那批相对路径会落到 `skills/<id>/...`（看着像、其实全错） |
| `scripts/finalize_workbench_asset_pack.py`：**整篇重写** | 上游那份被存成 GBK 双重编码（`阶段 ID：{stage_id}` → `闃舵 ID锛歿stage_id}`），f-string 花括号被吃，`SyntaxError` 无法运行；逻辑照原样重写 |
| 删掉 `.claude/settings*.json`、`_check_proc.ps1`、`_kill_retest.ps1` | 前两个是编辑器权限配置，后两个是作者本机调试脚本 |

- 已知小瑕疵：5 个脚本带 UTF-8 BOM（`check_project_workbench` / `init_project_workbench` /
  `plan_project_lifecycle` / `resume_project_workbench` / `start_active_project_workbench`）。
  `python x.py` 能正常跑，但**别用 `./x.py` 直接执行**（BOM 会让 shebang 失效）。
- 上游的 17 个 Claude slash-command 入口保留在 `.claude/skills/`，只作**动作速查**；
  规则仍以 `docs/agent-workflows/` 为准。
