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
  applyMove, canonicalDir, findSessionArtifact, listSessionsAt, parseHeader, planMove, readArtifactText,
} from './move.js';
import { applyMembership, readWorkspaceState, verifyMembership } from './membership.js';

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
      + '默认只体检：返回当前 cwd、目标目录、能否迁移；确认后传 apply=true 才真正改写。'
      + '改写前自动备份会话文件、清投影缓存、回读校验，并把 id 从所有工作区摘除后登记到目标工作区。'
      + '若会话头已经是目标 cwd 但侧栏看不到（孤立），也可 apply=true 让它重新登记。'
      + '正在运行的会话拒绝迁移。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['sessionId', 'targetDir'],
      properties: {
        sessionId: { type: 'string', description: '要迁移的会话 id（完整 id）。' },
        targetDir: { type: 'string', description: '目标工作区目录的绝对路径；必须已存在。' },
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
      const targetDir = typeof args?.targetDir === 'string' ? args.targetDir : '';
      const apply = args?.apply === true;
      const notes = [];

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
        return {
          ok: true,
          applied: false,
          noop: plan.noop === true,
          sessionId: plan.header.id,
          from: plan.from,
          to: plan.to,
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
      '按工作区目录列出会话：给定一个目录路径，返回所有当前归属该目录的会话 id 与创建时间。'
      + '用于迁移前确认「这个工作区下现在有哪些会话」，或核对迁移结果。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['dir'],
      properties: {
        dir: { type: 'string', description: '工作区目录绝对路径。' },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['ok', 'dir', 'sessions'],
        properties: {
          ok: { type: 'boolean' },
          dir: { type: 'string' },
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
        if (value.ok !== true) return [{ type: 'text', text: `session_workspace_list: ${value.dir} 不是可读目录` }];
        if (value.sessions.length === 0) return [{ type: 'text', text: `${value.dir}: 没有归属这里的会话` }];
        const rows = value.sessions.map(row => `  ${row.id}`);
        return [{ type: 'text', text: `${value.dir} 下 ${value.sessions.length} 个会话:\n${rows.join('\n')}` }];
      },
    },
    isConcurrencySafe: () => true,
    async execute(args) {
      const dir = typeof args?.dir === 'string' ? args.dir : '';
      const target = canonicalDir(dir);
      if (target === undefined) return { ok: false, dir, sessions: [] };
      const sessions = await listSessionsAt(target);
      return { ok: true, dir: target, sessions: sessions.map(row => ({ id: row.id, createdAt: row.createdAt })) };
    },
  });

  if (ctx.get('systemPrompt') !== undefined) {
    ctx.systemPrompt.section({
      name: 'tool:session-workspace',
      order: ctx.systemPrompt.getSectionOrder('TOOL_WRITE') - 10,
      text: ({ scope }) => ctx.tools.get('session_move_workspace', scope) === undefined
        ? ''
        : 'A session belongs to a workspace only when BOTH hold: the cwd in its stored header, and its id in that workspace\'s sessionIds record. '
          + 'Changing one alone orphans the session — it vanishes from the old workspace and never shows in the new one. '
          + 'session_move_workspace rewrites the header AND reconciles the registry (dry run by default, backup kept), so no restart is needed; '
          + 'it also repairs an already-orphaned session when the header is right but the registry is not. '
          + 'It refuses a running session. Check the plan with apply omitted first, and report the backup path when you apply.',
    });
  }
}
