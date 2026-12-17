/**
 * dsh-session-merge · Host half
 *
 * Merge two existing DSH sessions into one new session.
 *
 *   tool `session_merge` — dry run by default, apply writes the new artifact
 *
 * The merged session is written as a normal v4 artifact under the FIRST
 * source's project directory with a fresh session id. Both source sessions are
 * left untouched. After a write the plugin verifies the artifact by reading it
 * back with its own frame-aware decoder (same invariants the persistence layer
 * enforces), then best-effort registers the new session in the live store.
 */
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { buildMergedEvents, readSessionArtifact, writeMergedSession } from './merge.js';

export const name = 'session-merge';
export const inject = {
  tools: { required: true },
  sessions: { required: false },
  systemPrompt: { required: false },
};

function sessionsRoot() {
  return join(process.env.DSH_HOME ?? join(homedir(), '.dsh'), 'sessions');
}

/** The project directory DSH derives from a cwd. */
function projectKey(cwd) {
  if (cwd.length === 0) throw new Error('cannot encode an empty project path');
  let readable = '';
  let separatorRun = false;
  for (let i = 0; i < cwd.length; i += 1) {
    const code = cwd.charCodeAt(i);
    const ch = String.fromCharCode(code);
    if (ch === '/' || ch === '\\' || ch === ':') {
      if (!separatorRun) readable += '-';
      separatorRun = true;
    } else if (ch !== '~' && /^[A-Za-z0-9._-]$/.test(ch)) {
      readable += ch;
      separatorRun = false;
    } else {
      readable += '~' + code.toString(16).toUpperCase().padStart(4, '0');
      separatorRun = false;
    }
  }
  return `--${(readable.replace(/^-+/, '') || 'root').slice(0, 251)}--`;
}

/** Locate a session's artifact, or undefined. */
function findArtifact(sessionId) {
  const root = sessionsRoot();
  if (!existsSync(root)) return undefined;
  for (const bucket of readdirSync(root)) {
    const dir = join(root, bucket, sessionId);
    if (!existsSync(dir)) continue;
    for (const compressed of [true, false]) {
      const file = join(dir, compressed ? 'session.v4.jsonl.zstd' : 'session.v4.jsonl');
      if (existsSync(file)) return { dir, file, compressed };
    }
  }
  return undefined;
}

function defaultTitle(leftId, rightId) {
  const left = String(leftId).replace(/^session-/, '').slice(0, 8);
  const right = String(rightId).replace(/^session-/, '').slice(0, 8);
  return `合并 ${left} + ${right}`;
}

export function apply(ctx) {
  ctx.tools.register({
    name: 'session_merge',
    description:
      '把两个已有会话合并成一个新会话。产物是全新的 v4 会话日志：A 的事件在前、B 的事件在后，'
      + '序列号从 0 重排、turn/step 编号接续、剔除 seed 标记，补一条标题事件。'
      + '两个源会话原样保留。目标工作区取第一个会话（A）的。默认空跑只返回计划，apply=true 才写。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['a', 'b'],
      properties: {
        a: { type: 'string', description: '第一个会话 id（合并后它在文本最前面）。' },
        b: { type: 'string', description: '第二个会话 id。' },
        title: { type: 'string', description: '合并会话的标题；缺省「合并 <A前8位> + <B前8位>」。' },
        apply: { type: 'boolean', description: 'true 才真正写文件；缺省只空跑。' },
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
          mergedId: { type: 'string' },
          title: { type: 'string' },
          cwd: { type: 'string' },
          fromA: { type: 'number' },
          fromB: { type: 'number' },
          events: { type: 'number' },
          bytes: { type: 'number' },
          file: { type: 'string' },
          problems: { type: 'array', items: { type: 'string' } },
          notes: { type: 'array', items: { type: 'string' } },
        },
      },
      render: (_args, value) => {
        if (value.ok !== true) {
          const lines = ['session_merge: 无法合并'];
          for (const problem of value.problems ?? []) lines.push('  · ' + problem);
          return [{ type: 'text', text: lines.join('\n') }];
        }
        const lines = [
          value.applied === true ? '已创建合并会话' : '体检通过（未写盘，传 apply=true 执行）',
          `  新会话: ${value.mergedId ?? '(新 id)'}`,
          `  标题: ${value.title}`,
          `  工作区: ${value.cwd}`,
          `  事件: ${value.fromA} + ${value.fromB} = ${value.events}`,
        ];
        if (value.file !== undefined) lines.push(`  文件: ${value.file}`);
        for (const note of value.notes ?? []) lines.push('  · ' + note);
        return [{ type: 'text', text: lines.join('\n') }];
      },
    },
    isConcurrencySafe: () => false,
    async execute(args) {
      const leftId = typeof args?.a === 'string' ? args.a.trim() : '';
      const rightId = typeof args?.b === 'string' ? args.b.trim() : '';
      const apply = args?.apply === true;
      const problems = [];
      const notes = [];

      if (leftId.length === 0 || rightId.length === 0) {
        return { ok: false, problems: ['需要 a 和 b 两个会话 id'] };
      }
      if (leftId === rightId) {
        return { ok: false, problems: ['a 与 b 是同一个会话，不需要合并'] };
      }
      const store = ctx.get('sessions');
      if (store?.get?.(leftId) !== undefined || store?.get?.(rightId) !== undefined) {
        return { ok: false, problems: ['有源会话正在运行：先在界面关掉它再合并，否则内存态会覆盖写盘结果'] };
      }

      const leftArtifact = findArtifact(leftId);
      const rightArtifact = findArtifact(rightId);
      if (leftArtifact === undefined) problems.push(`找不到会话 ${leftId}`);
      if (rightArtifact === undefined) problems.push(`找不到会话 ${rightId}`);
      if (problems.length > 0) return { ok: false, problems };

      let left;
      let right;
      try {
        left = await readSessionArtifact(leftArtifact);
        right = await readSessionArtifact(rightArtifact);
      } catch (error) {
        return { ok: false, problems: ['读取会话失败：' + String(error?.message ?? error)] };
      }

      const cwd = left.header.cwd ?? right.header.cwd;
      if (cwd === undefined) {
        return { ok: false, problems: ['两个会话都没有记录 cwd，无法决定合并后归属哪个工作区'] };
      }
      if (left.header.cwd !== undefined && right.header.cwd !== undefined && left.header.cwd !== right.header.cwd) {
        notes.push(`两个源会话的工作区不同（${left.header.cwd} ↔ ${right.header.cwd}）；合并结果放在第一个会话的工作区。`);
      }

      const title = typeof args?.title === 'string' && args.title.trim().length > 0
        ? args.title.trim()
        : defaultTitle(leftId, rightId);
      const mergedId = `session-${randomUUID()}`;
      const events = buildMergedEvents(left, right, { title, time: Date.now() });
      const header = {
        type: 'session',
        version: 4,
        id: mergedId,
        createdAt: Date.now(),
        cwd,
        ...(left.header.agentPreset === undefined ? {} : { agentPreset: left.header.agentPreset }),
        isSeeded: false,
      };

      const base = {
        ok: true,
        title,
        cwd,
        mergedId,
        fromA: left.events.length,
        fromB: right.events.length,
        events: events.length,
      };
      if (!apply) return { ...base, applied: false, notes };

      const targetBucket = join(sessionsRoot(), projectKey(cwd));
      mkdirSync(targetBucket, { recursive: true });
      const written = writeMergedSession({ id: mergedId, header, events, artifactDir: targetBucket });

      // Verify by reading back through the same frame-aware decoder.
      try {
        const reread = await readSessionArtifact({ dir: written.dir, file: written.file, compressed: true });
        if (reread.header.id !== mergedId || reread.header.cwd !== cwd) {
          throw new Error('header mismatch after write');
        }
        if (reread.events.length !== events.length) {
          throw new Error(`event count mismatch: wrote ${events.length}, read ${reread.events.length}`);
        }
      } catch (error) {
        rmSync(written.dir, { recursive: true, force: true });
        return { ok: false, applied: false, problems: ['写出的会话日志校验失败，已回滚：' + String(error?.message ?? error)] };
      }

      writeFileSync(join(written.dir, 'merge.json'), JSON.stringify({
        mergedFrom: [leftId, rightId],
        mergedAt: new Date().toISOString(),
        title,
        events: events.length,
      }, null, 2), 'utf8');

      // Best effort: register the new session so the sidebar can see it.
      let registered = false;
      try {
        const registry = ctx.get('workspaceRegistry');
        if (store !== undefined && typeof store.create === 'function' && store.get(mergedId) === undefined) {
          store.create(mergedId, { meta: { cwd }, seed: [] });
          const liveSession = store.get(mergedId);
          if (liveSession !== undefined && typeof store.flush === 'function') await store.flush(liveSession);
          registered = true;
        }
        if (registry !== undefined && typeof registry.resolveByPath === 'function') {
          const target = (await registry.resolveByPath(cwd)) ?? (await registry.create(cwd));
          if (target !== undefined && typeof target.attachSession === 'function') {
            await target.attachSession(mergedId);
            notes.push(`已登记到工作区「${target.title ?? target.path}」`);
          }
        }
      } catch (error) {
        notes.push(`登记到会话目录失败（文件已写好）：${String(error?.message ?? error)}`);
      }
      if (!registered) notes.push('未能在运行中的会话目录里登记；重启 dsh web 后按文件重建索引即可看到。');

      return { ...base, applied: true, file: written.file, bytes: written.bytes, notes };
    },
  });

  if (ctx.get('systemPrompt') !== undefined) {
    ctx.systemPrompt.section({
      name: 'tool:session-merge',
      order: ctx.systemPrompt.getSectionOrder('TOOL_WRITE') - 10,
      text: ({ scope }) => ctx.tools.get('session_merge', scope) === undefined
        ? ''
        : 'session_merge concatenates two existing sessions into one new session (A then B, re-sequenced). '
          + 'It is dry-run by default; apply=true writes the new artifact. Source sessions stay untouched, and a source that is still live is refused. '
          + 'The merged session belongs to the first source\'s workspace.',
    });
  }
}
