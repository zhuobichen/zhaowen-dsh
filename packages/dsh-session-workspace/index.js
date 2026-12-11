/**
 * dsh-session-workspace · Host half
 *
 * One capability DSH does not ship: move an existing session into another
 * workspace.
 *
 * A session's workspace is derived from TWO facts that must agree:
 *   1. the `cwd` in its stored header  → the workspace registry's sessionPaths index
 *   2. the id being listed in that workspace's `sessionIds` record
 *
 * Changing only the header leaves the session orphaned: the old workspace
 * filters it out (its header no longer matches) and the new one never listed
 * it. So a move has to rewrite the header AND reconcile the registry records —
 * that second half is what makes it appear in the destination without waiting
 * for a restart.
 *
 *   tool `session_move_workspace`  — dry run by default, apply with apply:true
 *   tool `session_workspace_list`  — which sessions resolve to one directory
 *
 * A live session is refused: its in-memory store owns the artifact and would
 * overwrite the rewrite on its next append.
 */
import {
  applyMove, canonicalDir, diagnoseLog, findSessionArtifact, listSessionsAt, parseHeader, planMove,
  readArtifactText, repairLog, scanAllLogs,
} from './move.js';
import { applyMembership, listWorkspaces, readWorkspaceState, resolveWorkspace, verifyMembership } from './membership.js';

export const name = 'session-workspace';
export const inject = {
  tools: { required: true },
  sessions: { required: false },
  systemPrompt: { required: false },
};

/**
 * Make the registry records agree with a rewritten header: drop the id from
 * every workspace that lists it, then attach it to the one whose path is now
 * its cwd (creating that workspace when the directory was never registered).
 *
 * `attachSession` re-reads the stored header, so it is the authoritative check
 * that the rewrite landed.
 *
 * @param {object} registry - the host `workspaceRegistry` service.
 * @param {string} sessionId - the moved session.
 * @param {string} targetPath - canonical destination directory.
 * @param {string[]} notes - collector for human-readable outcomes.
 * @returns {Promise<{reconciled:boolean, workspaceId?:string, created?:boolean, detached:number}>}
 */
async function reconcileWorkspace(registry, sessionId, targetPath, notes) {
  if (registry === undefined) {
    return { reconciled: false, detached: 0, error: '宿主没有 workspaceRegistry' };
  }
  let detached = 0;
  let workspaces = [];
  try {
    workspaces = registry.list();
  } catch (error) {
    return { reconciled: false, detached: 0, error: `读取工作区列表失败：${String(error?.message ?? error)}` };
  }
  // Detaching everywhere is a no-op on records that do not list the id, and it
  // also clears a stale entry the filtered getter would otherwise hide.
  for (const workspace of workspaces) {
    try {
      await workspace.detachSession(sessionId);
      detached += 1;
    } catch (error) {
      notes.push(`从工作区 ${workspace.id} 摘除失败：${String(error?.message ?? error)}`);
    }
  }
  try {
    let target = await registry.resolveByPath(targetPath);
    let created = false;
    if (target === undefined) {
      target = await registry.create(targetPath);
      created = true;
      notes.push(`目标目录此前没有登记为工作区，已新建：${targetPath}`);
    }
    await target.attachSession(sessionId);
    return { reconciled: true, workspaceId: target.id, created, detached };
  } catch (error) {
    // Expected: the registry caches headers at startup, so it still validates
    // the pre-rewrite cwd. The caller records the move in workspace.json instead.
    return { reconciled: false, detached, error: String(error?.message ?? error) };
  }
}

export function apply(ctx) {
  const isLive = (sessionId) => {
    try {
      return ctx.get('sessions')?.get?.(sessionId) !== undefined;
    } catch {
      return false;
    }
  };

  ctx.tools.register({
    name: 'session_move_workspace',
    description:
      '把一个已有会话迁移到另一个工作区。工作区归属要求两件事一致：会话存储头的 cwd，'
      + '以及该工作区的 sessionIds 登记。本工具同时改这两处——只改前者会让会话从旧工作区消失、'
      + '又不出现在新工作区（孤立状态）。'
      + '目标用 workspace 给（工作区名字/id，支持部分匹配，如「个人管理」），不必手打目录，避免手滑；'
      + '也接受 targetDir 绝对路径。'
      + '默认只体检：返回当前 cwd、目标目录、能否迁移；确认后传 apply=true 才真正改写。'
      + '改写前自动备份会话文件、清投影缓存、回读校验，并把 id 从所有工作区摘除后登记到目标工作区。'
      + '若会话头已经是目标 cwd 但侧栏看不到（孤立），也可 apply=true 让它重新登记。'
      + '正在运行的会话拒绝迁移。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['sessionId'],
      properties: {
        sessionId: { type: 'string', description: '要迁移的会话 id（完整 id）。' },
        workspace: {
          type: 'string',
          description: '目标工作区的名字/id，支持部分匹配（如「个人管理」「个人」）。推荐用它——不用手打目录就不会手滑。',
        },
        targetDir: { type: 'string', description: '目标工作区目录的绝对路径（workspace 的替代写法）；必须已存在。' },
        apply: { type: 'boolean', description: 'true 才真正改写；缺省只体检。' },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['ok'],
        properties: {
          ok: { type: 'boolean' },
          applied: { type: 'boolean' },
          noop: { type: 'boolean' },
          reconciled: { type: 'boolean' },
          membershipUpdated: { type: 'boolean' },
          logReadable: { type: 'boolean' },
          repaired: {
            type: 'object',
            additionalProperties: false,
            required: [],
            properties: {
              framesBefore: { type: 'number' },
              framesAfter: { type: 'number' },
              backup: { type: 'string' },
            },
          },
          workspaceId: { type: 'string' },
          workspaceCreated: { type: 'boolean' },
          sessionId: { type: 'string' },
          from: { type: 'string' },
          to: { type: 'string' },
          backup: { type: 'string' },
          cacheDropped: { type: 'boolean' },
          verifiedCwd: { type: 'string' },
          restartRequired: { type: 'boolean' },
          notes: { type: 'array', items: { type: 'string' } },
          problems: { type: 'array', items: { type: 'string' } },
        },
      },
      render: (_args, value) => {
        const lines = [];
        if (value.ok !== true) {
          lines.push('session_move_workspace: 无法迁移');
          for (const problem of value.problems ?? []) lines.push('  · ' + problem);
          for (const note of value.notes ?? []) lines.push('  · ' + note);
          return [{ type: 'text', text: lines.join('\n') }];
        }
        lines.push(`会话 ${value.sessionId ?? ''}`.trim());
        if (value.applied !== true) {
          lines.push(`  cwd: ${value.from ?? '(无)'}  →  ${value.to}`);
          lines.push(value.noop === true
            ? '  会话头已经是目标 cwd'
            : '  体检通过（未改写，传 apply=true 执行）');
          for (const note of value.notes ?? []) lines.push('  · ' + note);
          return [{ type: 'text', text: lines.join('\n') }];
        }
        lines.push(`  cwd: ${value.from ?? '(无)'}  →  ${value.to}`);
        if (value.backup !== undefined) lines.push(`  备份: ${value.backup}`);
        if (value.cacheDropped === true) lines.push('  已清投影缓存');
        if (value.verifiedCwd !== undefined) lines.push(`  回读校验: ${value.verifiedCwd}`);
        lines.push(value.reconciled === true
          ? `  已登记到目标工作区${value.workspaceCreated === true ? '（新建）' : ''}${value.workspaceId === undefined ? '' : ' ' + value.workspaceId}`
          : value.membershipUpdated === true
            ? '  已在 workspace.json 登记到目标工作区（重启后生效）'
            : '  未能登记到目标工作区');
        for (const note of value.notes ?? []) lines.push('  · ' + note);
        return [{ type: 'text', text: lines.join('\n') }];
      },
    },
    isConcurrencySafe: () => false,
    async execute(args) {
      const sessionId = typeof args?.sessionId === 'string' ? args.sessionId : '';
      const apply = args?.apply === true;
      const notes = [];

      // Resolve the destination first: a workspace NAME is the spelling that
      // cannot be mistyped, so it is preferred over a raw path.
      let targetDir = typeof args?.targetDir === 'string' ? args.targetDir : '';
      const workspaceQuery = typeof args?.workspace === 'string' ? args.workspace.trim() : '';
      if (targetDir.length === 0 && workspaceQuery.length > 0) {
        let state;
        try {
          state = readWorkspaceState().state;
        } catch (error) {
          return { ok: false, sessionId, problems: [`读不到 workspace.json：${String(error?.message ?? error)}`] };
        }
        const resolved = resolveWorkspace(state, workspaceQuery);
        if (resolved.ok !== true) {
          const available = (resolved.candidates ?? []).map(row => `${row.title || '(无标题)'} → ${row.path}`);
          return {
            ok: false,
            sessionId,
            problems: [
              ...resolved.problems ?? [],
              ...(resolved.ambiguous === true ? [] : ['可选的工作区：', ...available]),
            ],
          };
        }
        targetDir = resolved.workspace.path;
        notes.push(`「${workspaceQuery}」识别为「${resolved.workspace.title || resolved.workspace.id}」→ ${targetDir}`);
      }
      if (targetDir.length === 0) {
        return { ok: false, sessionId, problems: ['需要 workspace（工作区名字/id）或 targetDir（目录）'] };
      }

      if (isLive(sessionId)) {
        return {
          ok: false,
          sessionId,
          problems: ['该会话正在运行，内存态会覆盖对文件的改写：先关掉它（或重启后不要打开它），再迁移。'],
        };
      }

      const plan = await planMove({ sessionId, targetDir });
      if (plan.ok !== true) {
        return { ok: false, sessionId, from: plan.header?.cwd, to: targetDir, problems: plan.problems ?? ['unknown failure'] };
      }

      if (plan.tornStart !== undefined) {
        notes.push(`原文件尾部有一帧未写完（偏移 ${plan.tornStart}），改写时会被丢弃——这正是持久层的崩溃恢复行为。`);
      }
      if (plan.targetOccupied === true) {
        notes.push('目标工作区下已存在同名会话目录；DSH 以会话 id 去重，通常无碍，但可留意。');
      }
      if (ctx.get('sessions') === undefined) {
        notes.push('宿主未提供 sessions 服务，无法确认该会话是否在运行；请自行确保它已关闭。');
      }

      // Dry run: report the header situation and stop. Registry reconciliation
      // is part of the move, so it only happens on apply.
      if (!apply) {
        if (plan.logHealth?.readable !== true) {
          notes.push(`该会话日志当前不可读：${plan.logHealth.problem}。应用时会先自动修复（拆帧，内容不变）。`);
        }
        return {
          ok: true,
          applied: false,
          noop: plan.noop === true,
          sessionId: plan.header.id,
          from: plan.from,
          to: plan.to,
          logReadable: plan.logHealth?.readable,
          notes,
        };
      }

      let result;
      if (plan.noop === true) {
        result = { sessionId: plan.header.id, from: plan.from, to: plan.to, ok: true, noop: true };
      } else {
        result = await applyMove(plan);
        if (result.ok !== true) {
          return {
            ok: false,
            applied: true,
            sessionId: plan.header.id,
            from: plan.from,
            to: plan.to,
            backup: result.backup,
            verifiedCwd: result.verifiedCwd,
            problems: [`改写后回读的 cwd 是 "${result.verifiedCwd}"，与目标不一致；备份在 ${result.backup}`],
          };
        }
      }

      const registry = ctx.get('workspaceRegistry');
      const reconciled = await reconcileWorkspace(registry, plan.header.id, plan.to, notes);

      // The registry caches every header at startup, so after a rewrite its
      // `attachSession` still validates the OLD cwd and fails. Record the move
      // durably in workspace.json instead; the next start rebuilds both halves
      // from disk and they agree. Backed up and round-trip checked.
      let membership = undefined;
      if (reconciled.reconciled !== true) {
        try {
          const { file, state } = readWorkspaceState();
          membership = applyMembership(state, file, plan.header.id, plan.to);
          if (membership.ok === true) {
            const verifiedMembership = verifyMembership(file, plan.header.id, plan.to);
            notes.push(`已在 workspace.json 登记到目标工作区（备份 ${membership.backup ?? '(无)'}）。`);
            if (verifiedMembership.ok !== true) {
              notes.push(`workspace.json 回读异常：该会话当前归属 ${JSON.stringify(verifiedMembership.homes)}`);
            }
            if (reconciled.error !== undefined) {
              notes.push(`线上注册表仍按启动时缓存的旧 cwd 校验（${reconciled.error}）——重启后由文件重建。`);
            }
          } else {
            notes.push(`workspace.json 登记失败：${(membership.problems ?? []).join('; ')}`);
            if (reconciled.error !== undefined) notes.push(`线上注册表也拒绝：${reconciled.error}`);
          }
        } catch (error) {
          notes.push(`workspace.json 登记失败：${String(error?.message ?? error)}`);
        }
      }

      const done = reconciled.reconciled === true || membership?.ok === true;
      return {
        ok: done,
        applied: true,
        noop: plan.noop === true,
        sessionId: plan.header.id,
        from: result.from,
        to: result.to,
        ...result.backup === undefined ? {} : { backup: result.backup },
        ...result.cacheDropped === undefined ? {} : { cacheDropped: result.cacheDropped },
        ...result.repaired === undefined ? {} : { repaired: result.repaired },
        verifiedCwd: result.verifiedCwd ?? plan.to,
        reconciled: reconciled.reconciled,
        membershipUpdated: membership?.ok === true,
        ...reconciled.workspaceId === undefined ? {} : { workspaceId: reconciled.workspaceId },
        ...reconciled.created === undefined ? {} : { workspaceCreated: reconciled.created },
        restartRequired: reconciled.reconciled !== true,
        notes: reconciled.reconciled === true
          ? [...notes, '侧栏应立即更新；若没有，切一下会话即可触发刷新。']
          : [...notes, '现在重启 dsh web：启动时按新 header 重建索引并读回登记，会话会出现在目标工作区。重启前请先不要归档/置顶/新建工作区，否则内存态会覆盖这次登记。'],
        ...done ? {} : { problems: ['会话头已改写，但登记到目标工作区失败，见 notes。'] },
      };
    },
  });

  ctx.tools.register({
    name: 'session_workspace_list',
    description:
      '列出工作区；也可按目录反查会话。'
      + '不给 dir 时返回所有已登记的工作区（名字 / 目录 / 会话数）——迁移前用它确认目标该叫什么，不用手打路径。'
      + '给 dir 时返回所有归属该目录的会话 id 与创建时间。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        dir: { type: 'string', description: '工作区目录绝对路径；省略则列出所有工作区。' },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['ok', 'workspaces', 'sessions'],
        properties: {
          ok: { type: 'boolean' },
          dir: { type: 'string' },
          workspaces: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['id', 'title', 'path'],
              properties: {
                id: { type: 'string' },
                title: { type: 'string' },
                path: { type: 'string' },
                count: { type: 'number' },
              },
            },
          },
          sessions: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['id'],
              properties: {
                id: { type: 'string' },
                createdAt: { type: 'number' },
              },
            },
          },
        },
      },
      render: (_args, value) => {
        if (value.ok !== true) return [{ type: 'text', text: 'session_workspace_list: 读取失败' }];
        if (value.workspaces.length > 0) {
          const rows = value.workspaces.map(row => `  ${(row.title || row.id).padEnd(0)}  →  ${row.path}  (${row.count ?? 0})`);
          return [{ type: 'text', text: `工作区 ${value.workspaces.length} 个:\n${rows.join('\n')}` }];
        }
        if (value.sessions.length === 0) return [{ type: 'text', text: `${value.dir}: 没有归属这里的会话` }];
        const rows = value.sessions.map(row => `  ${row.id}`);
        return [{ type: 'text', text: `${value.dir} 下 ${value.sessions.length} 个会话:\n${rows.join('\n')}` }];
      },
    },
    isConcurrencySafe: () => true,
    async execute(args) {
      const dir = typeof args?.dir === 'string' ? args.dir : '';
      if (dir.length === 0) {
        try {
          const workspaces = listWorkspaces(readWorkspaceState().state);
          return { ok: true, dir: '', workspaces, sessions: [] };
        } catch (error) {
          return { ok: false, dir, workspaces: [], sessions: [], problems: [String(error?.message ?? error)] };
        }
      }
      const target = canonicalDir(dir);
      if (target === undefined) return { ok: false, dir, workspaces: [], sessions: [] };
      const sessions = await listSessionsAt(target);
      return {
        ok: true,
        dir: target,
        workspaces: [],
        sessions: sessions.map(row => ({ id: row.id, createdAt: row.createdAt })),
      };
    },
  });

  ctx.tools.register({
    name: 'session_repair_log',
    description:
      '体检并修复一个会话日志的帧结构。DSH 要求日志首帧恰好只有 header 一行；'
      + '若整份日志被压成单帧（首帧解压远超 1KB），读取会抛 corruption、侧栏静默跳过该会话——'
      + '表现为「会话莫名消失」。本工具把首行拆出来单独压一帧、事件按记录边界另压，'
      + '内容逐字节不变，改前自动备份。默认只体检，apply=true 才写。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['sessionId'],
      properties: {
        sessionId: { type: 'string', description: '会话 id（完整 id）。' },
        apply: { type: 'boolean', description: 'true 才真正修复；缺省只体检。' },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['ok'],
        properties: {
          ok: { type: 'boolean' },
          applied: { type: 'boolean' },
          sessionId: { type: 'string' },
          readable: { type: 'boolean' },
          frameCount: { type: 'number' },
          firstFrameBytes: { type: 'number' },
          problem: { type: 'string' },
          backup: { type: 'string' },
          framesBefore: { type: 'number' },
          framesAfter: { type: 'number' },
          contentUnchanged: { type: 'boolean' },
          problems: { type: 'array', items: { type: 'string' } },
        },
      },
      render: (_args, value) => {
        if (value.ok !== true) {
          const lines = ['session_repair_log: 失败'];
          for (const problem of value.problems ?? []) lines.push('  · ' + problem);
          return [{ type: 'text', text: lines.join('\n') }];
        }
        const lines = [`会话 ${value.sessionId}`, `  首帧: ${value.firstFrameBytes} 字节 · ${value.frameCount} 帧`];
        if (value.readable === true && value.applied !== true) {
          lines.push('  结构正常，无需修复');
        } else {
          lines.push(`  问题: ${value.problem}`);
          if (value.applied === true) {
            lines.push(`  已拆帧: ${value.framesBefore} → ${value.framesAfter} 帧，内容${value.contentUnchanged === true ? '逐字节不变' : '有变化（请核对备份）'}`);
            if (value.backup !== undefined) lines.push(`  备份: ${value.backup}`);
          } else {
            lines.push('  体检到此为止（传 apply=true 执行修复）');
          }
        }
        return [{ type: 'text', text: lines.join('\n') }];
      },
    },
    isConcurrencySafe: () => false,
    async execute(args) {
      const sessionId = typeof args?.sessionId === 'string' ? args.sessionId : '';
      const artifact = findSessionArtifact(sessionId);
      if (artifact === undefined) {
        return { ok: false, sessionId, problems: [`找不到会话产物：${sessionId}`] };
      }
      const health = diagnoseLog(artifact);
      const base = {
        ok: true,
        sessionId,
        readable: health.readable,
        frameCount: health.frameCount,
        firstFrameBytes: health.firstFrameBytes,
        problem: health.problem,
      };
      if (health.readable === true) return { ...base, applied: false };
      if (args?.apply !== true) return { ...base, applied: false };
      try {
        const result = await repairLog(artifact);
        if (result.ok !== true) {
          return { ok: false, sessionId, applied: true, problems: [`修复后自检未通过：${result.problem ?? 'unknown'}`] };
        }
        return {
          ...base,
          applied: true,
          backup: result.backup,
          framesBefore: result.framesBefore,
          framesAfter: result.framesAfter,
          contentUnchanged: result.contentUnchanged,
        };
      } catch (error) {
        return { ok: false, sessionId, applied: true, problems: [String(error?.message ?? error)] };
      }
    },
  });

  ctx.tools.register({
    name: 'session_scan_logs',
    description:
      '扫描本机全部会话日志的帧结构（只读、廉价：只走帧结构 + 解首帧），'
      + '列出「首帧不是恰好一行 header」即会被 DSH 静默跳过的会话——也就是侧栏里莫名消失的那些。'
      + '传 repair=true 顺手修复所有损坏日志（逐个备份，内容不变）。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        repair: { type: 'boolean', description: '顺手修复发现的损坏日志；缺省只报告。' },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['ok', 'scanned', 'damaged'],
        properties: {
          ok: { type: 'boolean' },
          scanned: { type: 'number' },
          damaged: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['id', 'problem'],
              properties: {
                id: { type: 'string' },
                problem: { type: 'string' },
                bytes: { type: 'number' },
                repaired: { type: 'boolean' },
                backup: { type: 'string' },
              },
            },
          },
        },
      },
      render: (_args, value) => {
        const lines = [`扫描 ${value.scanned} 个会话日志，损坏 ${value.damaged.length} 个`];
        for (const row of value.damaged) {
          lines.push(`  ${row.id} — ${row.problem}`);
          if (row.repaired === true) lines.push(`    已修复${row.backup === undefined ? '' : '，备份 ' + row.backup}`);
        }
        if (value.damaged.length === 0) lines.push('  （没有需要修复的）');
        return [{ type: 'text', text: lines.join('\n') }];
      },
    },
    isConcurrencySafe: () => false,
    async execute(args) {
      const scan = scanAllLogs();
      const damaged = [];
      for (const row of scan.damaged) {
        if (args?.repair !== true) {
          damaged.push({ id: row.id, problem: row.problem, bytes: row.bytes });
          continue;
        }
        const artifact = findSessionArtifact(row.id);
        if (artifact === undefined) {
          damaged.push({ id: row.id, problem: row.problem, bytes: row.bytes, repaired: false });
          continue;
        }
        try {
          const result = await repairLog(artifact);
          damaged.push({
            id: row.id,
            problem: row.problem,
            bytes: row.bytes,
            repaired: result.ok === true,
            ...result.backup === undefined ? {} : { backup: result.backup },
          });
        } catch {
          damaged.push({ id: row.id, problem: row.problem, bytes: row.bytes, repaired: false });
        }
      }
      return { ok: true, scanned: scan.scanned, damaged };
    },
  });
  if (ctx.get('systemPrompt') !== undefined) {
    ctx.systemPrompt.section({
      name: 'tool:session-workspace',
      order: ctx.systemPrompt.getSectionOrder('TOOL_WRITE') - 10,
      text: ({ scope }) => ctx.tools.get('session_move_workspace', scope) === undefined
        ? ''
        : 'A session is visible only when THREE things agree: the cwd in its stored header, the session directory filed under that cwd\'s project directory, '
          + 'and its id listed in the workspace record. Any one alone fails SILENTLY — the session just disappears. '
          + 'The log is also a concatenated zstd frame stream whose FIRST frame must be exactly one header line; collapse it into one frame and DSH calls the log corrupt. '
          + 'session_move_workspace does the whole move (dry run by default, backups kept, repairs a collapsed log first); '
          + 'session_repair_log fixes a collapsed log; session_scan_logs lists every session in that state. '
          + 'When a user says a session vanished from the sidebar, run session_scan_logs before anything else.',
    });
  }
}
