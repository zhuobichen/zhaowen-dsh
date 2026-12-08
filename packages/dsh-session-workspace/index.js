/**
 * dsh-session-workspace · Host half
 *
 * One capability DSH does not ship: move an existing session into another
 * workspace. A session's workspace is derived from the `cwd` in its stored
 * header, so this rewrites that header (keeping every other record byte for
 * byte), drops the session's projection cache, and leaves a backup behind.
 *
 *   tool `session_move_workspace`  — dry-run by default, apply with apply:true
 *   tool `session_workspace_list`  — which sessions resolve to one directory
 *
 * A live session is refused: its in-memory store owns the artifact and would
 * overwrite the rewrite on its next append.
 */
import { applyMove, canonicalDir, findSessionArtifact, listSessionsAt, parseHeader, planMove, readArtifactText } from './move.js';

export const name = 'session-workspace';
export const inject = {
  tools: { required: true },
  sessions: { required: false },
  systemPrompt: { required: false },
};

/** The header's cwd, or undefined when the artifact cannot be read. */
async function cwdOf(sessionId) {
  const artifact = findSessionArtifact(sessionId);
  if (artifact === undefined) return undefined;
  try {
    const { text } = await readArtifactText(artifact);
    return parseHeader(text).header.cwd;
  } catch {
    return undefined;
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
      '把一个已有会话迁移到另一个工作区（工作区归属由会话存储头里的 cwd 派生，这里改写它）。'
      + '默认只做体检：返回会话当前 cwd、目标目录、能否迁移；确认后传 apply=true 才真正改写。'
      + '改写前自动备份会话文件，并清掉该会话的投影缓存，改写后回读校验。'
      + '迁移后需要重启 dsh web 才会在侧栏按新工作区分组；正在运行的会话拒绝迁移。',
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
          return [{ type: 'text', text: lines.join('\n') }];
        }
        lines.push(`会话 ${value.sessionId ?? ''}`.trim());
        if (value.noop === true) {
          lines.push(`  已经在 ${value.to}，无需移动`);
          return [{ type: 'text', text: lines.join('\n') }];
        }
        lines.push(`  cwd: ${value.from ?? '(无)'}  →  ${value.to}`);
        lines.push(value.applied === true ? '  已改写会话头' : '  体检通过（未改写，传 apply=true 执行）');
        if (value.backup !== undefined) lines.push(`  备份: ${value.backup}`);
        if (value.cacheDropped === true) lines.push('  已清投影缓存');
        if (value.verifiedCwd !== undefined) lines.push(`  回读校验: ${value.verifiedCwd}`);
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
      if (plan.noop === true) {
        return { ok: true, noop: true, sessionId: plan.header.id, from: plan.from, to: plan.to };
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

      if (!apply) {
        return {
          ok: true,
          applied: false,
          sessionId: plan.header.id,
          from: plan.from,
          to: plan.to,
          restartRequired: false,
          notes,
        };
      }

      const result = await applyMove(plan);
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
      return {
        ok: true,
        applied: true,
        sessionId: result.sessionId,
        from: result.from,
        to: result.to,
        backup: result.backup,
        cacheDropped: result.cacheDropped,
        verifiedCwd: result.verifiedCwd,
        restartRequired: true,
        notes: [
          ...notes,
          '重启 dsh web 后，会话会出现在目标工作区分组下。',
          '迁移只改工作区归属；会话里的历史对话与其写过的文件不受影响。',
        ],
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
        : 'A session belongs to the workspace whose path equals the cwd in its stored header; there is no movable registry entry. '
          + 'session_move_workspace rewrites that header (dry run by default, backup kept) so an existing session can be read and continued under another project. '
          + 'It needs a restart of dsh web before the sidebar regroups, and it refuses a running session. '
          + 'Check the plan with apply omitted first, and report the backup path when you apply.',
    });
  }
}
