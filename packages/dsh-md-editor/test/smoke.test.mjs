/**
 * Smoke tests for dsh-md-editor (no DSH runtime needed).
 *  - host: route admission, suffix/size/binary guards, conflict guard,
 *    line-ending + BOM preservation, sandbox policy pass-through.
 *  - client: module registration shape, address parsing, suffix gate.
 * Run: node --test test/smoke.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const pkgRoot = join(here, '..');

// ---------------------------------------------------------------------------
// Host half under a fake cordis context.
// ---------------------------------------------------------------------------
function fakeReq({ method = 'GET', url = '/', headers = {}, body } = {}) {
  const stream = Readable.from(body === undefined ? [] : [Buffer.from(body)]);
  stream.method = method;
  stream.url = url;
  stream.headers = headers;
  return stream;
}
function fakeRes() {
  return {
    status: null, headers: null, body: '',
    writeHead(status, headers) { this.status = status; this.headers = headers; },
    end(body) { this.body = body ?? ''; },
    json() { return JSON.parse(this.body); },
  };
}

function makeHostCtx(files, { rejection, noFence, policy, dirs = {} } = {}) {
  const routes = new Map();
  const writes = [];
  const observed = [];
  const store = new Map(Object.entries(files)); // path -> { text, version, size, type }
  const ctx = {
    effect(fn) { const dispose = fn(); return dispose; },
    inject(names, cb) { /* optional services absent in the fake host: skip */ },
    emit(name, ...args) { if (name === 'fs/observed') observed.push(args); },
    tools: { register() { return () => {}; }, get() { return undefined; } },
    get(name) {
      if (name === 'agents') return { get: () => ({ session: { header: { cwd: 'D:\\work' } } }) };
      if (name === 'sandboxPolicy') return {
        workspaceRoot: 'D:\\work',
        resolve: () => policy ?? { mode: 'danger-full-access', workspaceRoot: 'D:\\work' },
      };
      return undefined;
    },
    connection: noFence ? {} : { requestRejection: () => rejection },
    webServer: { register(route) { routes.set(route.path, route); return () => routes.delete(route.path); } },
    fs: {
      async resolve(path) { return { targetKey: path, displayPath: path }; },
      async stat(target) {
        const dir = dirs[target.targetKey];
        if (dir !== undefined) return { type: 'directory', version: 'd1' };
        const f = store.get(target.targetKey);
        if (!f) return undefined;
        return { type: f.type ?? 'file', version: f.version, size: Buffer.byteLength(f.text ?? '') };
      },
      async listDir(target) {
        const entries = dirs[target.targetKey] ?? [];
        return entries.map(entry => ({
          name: entry.name,
          type: entry.type,
          target: { targetKey: target.targetKey.replace(/\/?$/, '/') + entry.name, displayPath: entry.name },
          ...(entry.size === undefined ? {} : { size: entry.size }),
        }));
      },
      async readBytes(target) { return Buffer.from(store.get(target.targetKey).text ?? ''); },
      async writeText(target, content, intent, signal, gotPolicy) {
        const f = store.get(target.targetKey);
        if (intent?.kind === 'replaceIfVersion' && f.version !== intent.version) {
          const err = new Error('stale'); err.code = 'FS_STALE_VERSION'; throw err;
        }
        writes.push({ path: target.targetKey, content, intent, policy: gotPolicy });
        f.text = content;
        f.version = 'v' + (writes.length + 1);
        return { operation: 'update', version: f.version };
      },
      processPath(target) { return target.targetKey; },
    },
  };
  return { ctx, routes, writes, observed, store };
}

async function loadHost() {
  const mod = await import(pathToFileURL(join(pkgRoot, 'index.js')).href);
  return mod;
}

test('host: registers all four routes and rejects unauthenticated requests without touching fs', async () => {
  const { apply } = await loadHost();
  const { ctx, routes, writes } = makeHostCtx({}, { rejection: 403 });
  apply(ctx);
  assert.ok(routes.has('/dsh-md-editor/api/load'));
  assert.ok(routes.has('/dsh-md-editor/api/save'));
  assert.ok(routes.has('/dsh-md-editor/api/history'));
  assert.ok(routes.has('/dsh-md-editor/api/restore'));
  const res = fakeRes();
  await routes.get('/dsh-md-editor/api/save').handler(fakeReq({ method: 'POST', body: '{}' }), res);
  assert.equal(res.status, 403);
  assert.equal(writes.length, 0);
});

test('host: fails closed without the connection fence', async () => {
  const { apply } = await loadHost();
  const { ctx, routes } = makeHostCtx({}, { noFence: true });
  apply(ctx);
  const res = fakeRes();
  await routes.get('/dsh-md-editor/api/load').handler(fakeReq({ url: '/dsh-md-editor/api/load?sessionId=s&path=a.md' }), res);
  assert.equal(res.status, 401);
});

test('host: load returns LF-normalized text, version, endings and BOM flag', async () => {
  const { apply } = await loadHost();
  const { ctx, routes } = makeHostCtx({ 'a.md': { text: '\uFEFF# t\r\n\r\nx\r\n', version: 'v1' } });
  apply(ctx);
  const res = fakeRes();
  await routes.get('/dsh-md-editor/api/load').handler(fakeReq({ url: '/dsh-md-editor/api/load?sessionId=s&path=a.md' }), res);
  const data = res.json();
  assert.equal(data.ok, true);
  assert.equal(data.text, '# t\n\nx\n');
  assert.equal(data.lineEndings, 'CRLF');
  assert.equal(data.bom, true);
  assert.equal(data.version, 'v1');
});

test('host: refuses non-editable suffixes and binary content', async () => {
  const { apply } = await loadHost();
  const { ctx, routes } = makeHostCtx({
    'a.png': { text: 'x', version: 'v1' },
    'b.md': { text: 'a\0b', version: 'v1' },
  });
  apply(ctx);
  const r1 = fakeRes();
  await routes.get('/dsh-md-editor/api/load').handler(fakeReq({ url: '/dsh-md-editor/api/load?sessionId=s&path=a.png' }), r1);
  assert.equal(r1.json().code, 'not-editable');
  const r2 = fakeRes();
  await routes.get('/dsh-md-editor/api/load').handler(fakeReq({ url: '/dsh-md-editor/api/load?sessionId=s&path=b.md' }), r2);
  assert.equal(r2.json().code, 'binary');
});

test('host: save preserves CRLF + BOM, passes session policy, emits fs/observed', async () => {
  const { apply } = await loadHost();
  const { ctx, routes, writes, observed } = makeHostCtx({ 'a.md': { text: '\uFEFFone\r\ntwo\r\n', version: 'v1' } });
  apply(ctx);
  const res = fakeRes();
  await routes.get('/dsh-md-editor/api/save').handler(fakeReq({
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: 's', path: 'a.md', content: 'one\ntwo\nthree', baseVersion: 'v1' }),
  }), res);
  const data = res.json();
  assert.equal(data.ok, true);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].content, '\uFEFFone\r\ntwo\r\nthree');
  assert.deepEqual(writes[0].intent, { kind: 'replaceIfVersion', version: 'v1' });
  assert.equal(writes[0].policy.mode, 'danger-full-access');
  assert.equal(observed.length, 1);
  assert.equal(observed[0][1].kind, 'present');
});

test('host: stale baseVersion is a conflict, force overwrites', async () => {
  const { apply } = await loadHost();
  const { ctx, routes, writes } = makeHostCtx({ 'a.md': { text: 'x', version: 'v9' } });
  apply(ctx);
  const r1 = fakeRes();
  await routes.get('/dsh-md-editor/api/save').handler(fakeReq({
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: 's', path: 'a.md', content: 'y', baseVersion: 'v1' }),
  }), r1);
  assert.equal(r1.json().code, 'conflict');
  assert.equal(writes.length, 0);
  const r2 = fakeRes();
  await routes.get('/dsh-md-editor/api/save').handler(fakeReq({
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: 's', path: 'a.md', content: 'y', baseVersion: 'v1', force: true }),
  }), r2);
  assert.equal(r2.json().ok, true);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].intent, undefined);
});

test('host: save without baseVersion is rejected unless forced', async () => {
  const { apply } = await loadHost();
  const { ctx, routes, writes } = makeHostCtx({ 'a.md': { text: 'x', version: 'v1' } });
  apply(ctx);
  const r1 = fakeRes();
  await routes.get('/dsh-md-editor/api/save').handler(fakeReq({
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: 's', path: 'a.md', content: 'y' }),
  }), r1);
  assert.equal(r1.status, 400);
  assert.equal(writes.length, 0);
  const r2 = fakeRes();
  await routes.get('/dsh-md-editor/api/save').handler(fakeReq({
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: 's', path: 'a.md', content: 'y', force: true }),
  }), r2);
  assert.equal(r2.json().ok, true);
  assert.equal(writes.length, 1);
});

test('host: save records a revision and returns its id', async () => {
  const { apply } = await loadHost();
  const unique = 'hist-' + Date.now().toString(36) + '.md';
  const { ctx, routes } = makeHostCtx({ [unique]: { text: 'one\ntwo', version: 'v1' } });
  apply(ctx);
  const res = fakeRes();
  await routes.get('/dsh-md-editor/api/save').handler(fakeReq({
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: 's', path: unique, content: 'one\nTWO', baseVersion: 'v1' }),
  }), res);
  const data = res.json();
  assert.equal(data.ok, true);
  assert.ok(typeof data.revisionId === 'string' && data.revisionId.length > 0);
  // The history route reads the same store back.
  const hist = fakeRes();
  await routes.get('/dsh-md-editor/api/history').handler(fakeReq({ url: '/dsh-md-editor/api/history?sessionId=s&path=' + unique }), hist);
  const hd = hist.json();
  assert.equal(hd.ok, true);
  assert.equal(hd.revisions.length, 1);
  assert.equal(hd.revisions[0].id, data.revisionId);
  assert.match(hd.revisions[0].diff, /^\+TWO$/m);
});

test('host: restore writes the revision after-text and records the reverse change', async () => {
  const { apply } = await loadHost();
  const unique = 'restore-' + Date.now().toString(36) + '.md';
  const { ctx, routes, writes, store } = makeHostCtx({ [unique]: { text: 'v1 text', version: 'v1' } });
  apply(ctx);
  const save = fakeRes();
  await routes.get('/dsh-md-editor/api/save').handler(fakeReq({
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: 's', path: unique, content: 'v2 text', baseVersion: 'v1' }),
  }), save);
  const revisionId = save.json().revisionId;
  // Simulate further external drift, then restore the recorded revision.
  store.get(unique).text = 'v3 drift';
  const restore = fakeRes();
  await routes.get('/dsh-md-editor/api/restore').handler(fakeReq({
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: 's', path: unique, id: revisionId }),
  }), restore);
  const rd = restore.json();
  assert.equal(rd.ok, true);
  assert.equal(rd.restoredFrom, revisionId);
  assert.equal(store.get(unique).text, 'v2 text');
  assert.equal(writes.length, 2);
});

test('host: files route lists every session’s edited files with its session id', async () => {
  const { apply } = await loadHost();
  const unique = 'cross-' + Date.now().toString(36) + '.md';
  const { ctx, routes } = makeHostCtx({ [unique]: { text: 'a', version: 'v1' } });
  apply(ctx);
  await routes.get('/dsh-md-editor/api/save').handler(fakeReq({
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: 'session-A', path: unique, content: 'b', baseVersion: 'v1' }),
  }), fakeRes());
  const res = fakeRes();
  await routes.get('/dsh-md-editor/api/files').handler(fakeReq({ url: '/dsh-md-editor/api/files' }), res);
  const data = res.json();
  assert.equal(data.ok, true);
  const row = data.files.find(file => file.path.endsWith(unique));
  assert.ok(row !== undefined);
  // The dock names this session when it loads the file, so editing needs no switch.
  assert.equal(row.sessionId, 'session-A');
});

test('host: list route returns subdirectories plus editable files only', async () => {
  const { apply } = await loadHost();
  const { ctx, routes } = makeHostCtx({}, {
    dirs: {
      '/work': [
        { name: 'notes', type: 'directory' },
        { name: 'docs', type: 'directory' },
        { name: 'readme.md', type: 'file', size: 10 },
        { name: 'photo.png', type: 'file', size: 99 },
      ],
    },
  });
  ctx.fs.resolve = async (path) => ({ targetKey: '/work', displayPath: path });
  apply(ctx);
  const res = fakeRes();
  await routes.get('/dsh-md-editor/api/list').handler(fakeReq({ url: '/dsh-md-editor/api/list?sessionId=s&path=.' }), res);
  const data = res.json();
  assert.equal(data.ok, true);
  const names = data.entries.map(entry => entry.name);
  assert.deepEqual(names, ['docs', 'notes', 'readme.md']);
  assert.equal(data.entries[2].type, 'file');
});

test('host: a workspace-write policy that contains the file is used as-is', async () => {
  const { apply } = await loadHost();
  const inside = 'D:\\work\\a.md';
  const { ctx, routes, writes } = makeHostCtx({ [inside]: { text: 'x', version: 'v1' } }, {
    policy: { mode: 'workspace-write', workspaceRoot: 'D:\\work' },
  });
  apply(ctx);
  const res = fakeRes();
  await routes.get('/dsh-md-editor/api/save').handler(fakeReq({
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: 's', path: inside, content: 'y', baseVersion: 'v1' }),
  }), res);
  const data = res.json();
  assert.equal(data.ok, true);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].policy.mode, 'workspace-write');
  assert.equal(data.wroteVia, undefined, 'no escalation is reported when the named session fits');
});

test('host: a read-only boundary refuses the save before touching the file', async () => {
  const { apply } = await loadHost();
  const { ctx, routes, writes } = makeHostCtx({ 'a.md': { text: 'x', version: 'v1' } }, {
    policy: { mode: 'workspace-write', workspaceRoot: 'D:\\work' },
  });
  apply(ctx);
  const res = fakeRes();
  await routes.get('/dsh-md-editor/api/save').handler(fakeReq({
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: 's', path: 'a.md', content: 'y', baseVersion: 'v1' }),
  }), res);
  const data = res.json();
  assert.equal(data.ok, false);
  assert.equal(data.code, 'sandbox-denied');
  assert.match(data.error, /workspace-write/);
  assert.equal(writes.length, 0);
});

test('host: a sandbox refusal from the fs layer still surfaces, not swallowed', async () => {
  const { apply } = await loadHost();
  const { ctx, routes, writes } = makeHostCtx({ 'a.md': { text: 'x', version: 'v1' } }, {
    policy: { mode: 'danger-full-access', workspaceRoot: '' },
  });
  ctx.fs.writeText = async () => { const e = new Error('denied'); e.code = 'FS_SANDBOX_DENIED'; throw e; };
  apply(ctx);
  const res = fakeRes();
  await routes.get('/dsh-md-editor/api/save').handler(fakeReq({
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: 's', path: 'a.md', content: 'y', baseVersion: 'v1' }),
  }), res);
  const data = res.json();
  assert.equal(data.ok, false);
  assert.equal(data.code, 'FS_SANDBOX_DENIED');
  assert.equal(writes.length, 0);
});

test('host: git-last returns the file as of HEAD, not the working copy', async () => {
  const { execFileSync } = await import('node:child_process');
  const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');

  const dir = mkdtempSync(join(tmpdir(), 'mdedit-git-'));
  const file = join(dir, 'doc.md');
  try {
    const git = (...args) => execFileSync('git', ['-C', dir, '-c', 'user.email=t@example.com', '-c', 'user.name=t', ...args], { stdio: 'pipe' });
    git('init', '-q');
    writeFileSync(file, 'committed version\n', 'utf8');
    git('add', 'doc.md');
    git('commit', '-q', '-m', 'first');
    // The working copy diverges; the route must still report HEAD.
    writeFileSync(file, 'working copy\n', 'utf8');

    const { apply } = await loadHost();
    const { ctx, routes } = makeHostCtx({ [file]: { text: 'working copy\n', version: 'v1' } });
    apply(ctx);
    const res = fakeRes();
    const url = `/dsh-md-editor/api/git-last?sessionId=s&path=${encodeURIComponent(file)}`;
    await routes.get('/dsh-md-editor/api/git-last').handler(fakeReq({ url }), res);
    const data = res.json();
    assert.equal(data.ok, true);
    assert.equal(data.text, 'committed version\n');
    assert.match(data.commit, /^[0-9a-f]{4,}$/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('host: git-last explains an uncommitted file instead of returning junk', async () => {
  const { execFileSync } = await import('node:child_process');
  const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');

  const dir = mkdtempSync(join(tmpdir(), 'mdedit-git2-'));
  const file = join(dir, 'fresh.md');
  try {
    execFileSync('git', ['-C', dir, 'init', '-q'], { stdio: 'pipe' });
    writeFileSync(join(dir, 'other.md'), 'x\n', 'utf8');
    writeFileSync(file, 'untracked\n', 'utf8');

    const { apply } = await loadHost();
    const { ctx, routes } = makeHostCtx({ [file]: { text: 'untracked\n', version: 'v1' } });
    apply(ctx);
    const res = fakeRes();
    const url = `/dsh-md-editor/api/git-last?sessionId=s&path=${encodeURIComponent(file)}`;
    await routes.get('/dsh-md-editor/api/git-last').handler(fakeReq({ url }), res);
    const data = res.json();
    assert.equal(data.ok, false);
    assert.ok(['not-committed', 'empty-repository'].includes(data.code), `unexpected code ${data.code}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('host: git-last is view-only — a write attempt is refused outright', async () => {
  const { apply } = await loadHost();
  const { ctx, routes, writes } = makeHostCtx({ 'a.md': { text: 'x', version: 'v1' } });
  apply(ctx);
  const res = fakeRes();
  await routes.get('/dsh-md-editor/api/git-last').handler(fakeReq({
    method: 'POST',
    url: '/dsh-md-editor/api/git-last?sessionId=s&path=a.md',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId: 's', path: 'a.md' }),
  }), res);
  assert.equal(res.status, 405);
  assert.equal(writes.length, 0, 'looking at history must never write');
});

test('client: the last-commit button talks to the git route', async () => {
  const source = await readFile(join(pkgRoot, 'client.js'), 'utf8');
  assert.match(source, /const API_GIT = '\/dsh-md-editor\/api\/git-last'/, 'the route constant must exist');
  assert.match(source, /const openGitLast = useCallback/, 'the header button must fetch the committed text');
  assert.match(source, /labels\.gitBanner \+ ' · '/, 'the header must say which version is on screen');
});

// ---------------------------------------------------------------------------
// Client half under a fake module loader.
// ---------------------------------------------------------------------------
async function loadClient() {
  const source = await readFile(join(pkgRoot, 'client.js'), 'utf8');
  let registration;
  const fakeReact = {
    createElement: (...args) => ({ args }),
    useState: (init) => [init, () => {}],
    useEffect: () => {},
    useRef: (init) => ({ current: init }),
    useCallback: (fn) => fn,
  };
  const window = { __ModuleLoader__: { load: (r) => { registration = r; } } };
  const fn = new Function('window', 'require', source + '\nreturn window.__ModuleLoader__;');
  fn(window, (spec) => {
    if (spec === 'react') return fakeReact;
    throw new Error('unexpected require: ' + spec);
  });
  const exports = registration.factory((spec) => {
    if (spec === 'react') return fakeReact;
    throw new Error('unexpected require: ' + spec);
  });
  return { registration, exports };
}

test('client: module id equals package name and declares slots/locale inject', async () => {
  const { registration, exports } = await loadClient();
  const manifest = JSON.parse(await readFile(join(pkgRoot, 'package.json'), 'utf8'));
  assert.equal(registration.id, manifest.name);
  assert.deepEqual(exports.inject, ['slots', 'locale']);
  assert.equal(typeof exports.apply, 'function');
});

test('client: apply registers the preview actions seat and the frame-wide dock', async () => {
  const { exports } = await loadClient();
  const registered = [];
  const seats = [];
  const ctx = {
    effect: (fn) => fn(),
    locale: { register: () => () => {} },
    slots: {
      inject: (seat, cb) => { seats.push(seat); cb(); },
      register: (options, component) => { registered.push({ options, component }); return () => {}; },
    },
  };
  exports.apply(ctx);
  assert.deepEqual(seats, ['sidebar.right.tab.document.actions', 'sidebar.footer.action', 'shell.overlay']);
  const byId = Object.fromEntries(registered.map(row => [row.options.id, row]));
  assert.equal(byId['md-editor'].options.locale, 'mdEditor');
  assert.equal(typeof byId['md-editor'].component, 'function');
  // Toggle in the root-scope foot, window in the frame-wide overlay: both
  // outlive any one session, which is the point of the cross-session dock.
  assert.equal(typeof byId['md-editor-dock'].component, 'function');
  assert.equal(registered.filter(row => row.options.id === 'md-editor-dock').length, 2);
});

test('client: the dock opens files read-only, editing is an explicit step', async () => {
  // Several agents may be rewriting the same document; landing in a textarea
  // means you cannot follow along. Guard the default so it cannot regress.
  const source = await readFile(join(pkgRoot, 'client.js'), 'utf8');
  assert.match(source, /startInView:\s*true/, 'the dock must mount the editor in view mode');
  assert.match(source, /startInView === true/, 'the editor must honour startInView');
  assert.match(source, /className: 'mdedit-view'/, 'the read-only body must exist');
  assert.match(source, /setInterval\(tick, 2000\)/, 'the view must follow the file on disk');
  assert.match(source, /if \(phase !== 'ready' \|\| dirty \|\| status\.kind === 'saving'\) return undefined/,
    'following must stop exactly when the buffer goes dirty');
});

test('client: the editor textarea is uncontrolled so a stale render cannot move the caret', async () => {
  // Regression guard: a controlled <textarea value> lets the dock's frequent
  // re-renders (one per session event) write stale text back into the DOM
  // mid-keystroke — the caret jumps and backspace eats the wrong character.
  const source = await readFile(join(pkgRoot, 'client.js'), 'utf8');
  assert.match(source, /defaultValue: text/, 'the textarea must mount uncontrolled');
  assert.doesNotMatch(source, /className: 'mdedit-text',\s*value: text/, 'no controlled value may be bound to the draft');
  assert.match(source, /area\.value = text/, 'external updates must be written into the DOM explicitly');
  assert.match(source, /onCompositionStart/, 'IME composition must be tracked');
});

test('client: a followed disk update must not reset the editor scroll', async () => {
  // Assigning textarea.value throws the scroll position away. With agents
  // rewriting the file every few seconds, that yanked the reader to the top
  // (and out of the highlighted hit) on every poll.
  const source = await readFile(join(pkgRoot, 'client.js'), 'utf8');
  assert.match(source, /const scrollTop = area\.scrollTop/, 'the position must be captured before the write');
  assert.match(source, /area\.scrollTop = scrollTop/, 'and restored right after it');
});

test('client: edit mode shows find highlights through a mirror layer', async () => {
  // A textarea cannot render <mark>; the backdrop carries them with identical
  // type metrics and transparent glyphs, and its scrollbar gutter is measured
  // at runtime so the wrap points stay aligned.
  const source = await readFile(join(pkgRoot, 'client.js'), 'utf8');
  assert.match(source, /className: 'mdedit-backdrop'/, 'the mirror layer must exist');
  assert.match(source, /offsetWidth - area\.clientWidth/, 'the scrollbar gutter must be measured, not guessed');
  assert.match(source, /highlightNodes\(false\)/, 'the mirror must reuse the hit nodes');
  assert.match(source, /backdrop\.scrollTop = area\.scrollTop/, 'the mirror must follow the scroll');
});

test('client: rendering a paragraph must not throw (the crash that blanked the panel)', async () => {
  const { exports } = await loadClient();
  const h = (type, props, ...children) => ({ type, props, children: children.flat(Infinity) });
  const text = '# 标题\n正文第一行\n正文第二行\n\n第二段\n';

  const nodes = exports.buildRenderedBlocks(text, { h, matches: [], activeMatch: 0, flashOffset: null });
  assert.deepEqual(nodes.map(node => node.type), ['h1', 'p', 'p']);
  // Paragraph parts must carry their own text: a missing one throws in the
  // renderer and takes the whole editor panel down with it.
  assert.deepEqual(nodes[1].children, ['正文第一行', '\n', '正文第二行']);
  assert.deepEqual(nodes[2].children, ['第二段']);
});

test('client: rendered output keeps source offsets so find still lands', async () => {
  const { exports } = await loadClient();
  const h = (type, props, ...children) => ({ type, props, children: children.flat(Infinity) });
  const text = '前文 **粗体** 后文';
  const hit = { start: text.indexOf('粗体'), end: text.indexOf('粗体') + 2 };
  const nodes = exports.buildRenderedBlocks(text, {
    h, matches: [hit], activeMatch: 0, flashOffset: null,
  });
  const paragraph = nodes[0];
  const strong = paragraph.children.find(child => child?.type === 'strong');
  const mark = strong.children.find(child => child?.type === 'mark');
  assert.equal(mark.children.join(''), '粗体');
});

test('client: markdown blocks are parsed with offsets that point into the source', async () => {
  const { exports } = await loadClient();
  const text = [
    '# 标题',
    '正文一行',
    '正文二行',
    '- 条目一',
    '- 条目二',
    '> 引用',
    '```',
    'code()',
    '```',
    '---',
  ].join('\n');

  const blocks = exports.parseMarkdownBlocks(text);
  assert.deepEqual(blocks.map(b => b.kind), ['heading', 'paragraph', 'list', 'quote', 'code', 'hr']);
  const heading = blocks[0];
  assert.equal(text.slice(heading.offset, heading.offset + heading.text.length), '标题');
  const list = blocks[2];
  assert.deepEqual(list.items.map(item => item.text), ['条目一', '条目二']);
  for (const item of list.items) {
    assert.equal(text.slice(item.offset, item.offset + item.text.length), item.text);
  }
  assert.equal(blocks[4].text, 'code()');
});

test('client: the reading view renders markdown and offers a source toggle', async () => {
  const source = await readFile(join(pkgRoot, 'client.js'), 'utf8');
  assert.match(source, /className: 'mdedit-prose'/, 'rendered container must exist');
  assert.match(source, /setRendered\(\(on\) => !on\)/, 'the mode must be switchable');
  assert.match(source, /const emitText = \(raw, start\)/, 'rendering must keep source offsets for find');
});

test('client: outline parses headings, ignores code fences, and gives real offsets', async () => {
  const { exports } = await loadClient();
  const text = [
    '# 一级标题',
    '',
    '## 二级标题',
    '正文',
    '```',
    '## 代码块里的伪标题',
    '```',
    '### 三级 A',
    '## 二级 B',
  ].join('\n');

  const headings = exports.parseHeadings(text);
  assert.deepEqual(headings.map(row => [row.level, row.title]), [
    [1, '一级标题'],
    [2, '二级标题'],
    [3, '三级 A'],
    [2, '二级 B'],
  ]);
  // Every offset must point at the start of its own line.
  for (const heading of headings) {
    assert.equal(text.slice(heading.offset, heading.offset + heading.title.length + heading.level + 1),
      '#'.repeat(heading.level) + ' ' + heading.title);
  }
  assert.deepEqual(exports.parseHeadings('没有标题的正文'), []);
});

test('client: the outline panel jumps through the same parser it renders', async () => {
  const source = await readFile(join(pkgRoot, 'client.js'), 'utf8');
  assert.match(source, /useMemo\(\(\) => parseHeadings\(text\)/, 'the panel must use the pinned parser');
  assert.match(source, /const jumpToHeading = useCallback/, 'clicking an item must jump');
  assert.match(source, /setFlashOffset\(heading\.offset\)/, 'the read view jumps to an exact anchor');
  assert.match(source, /scrollToOffset\(area, stateRef\.current\.text, heading\.offset\)/, 'the editor moves the caret');
});

test('client: switching view→edit keeps the reading position', async () => {
  // The read view is a <pre>, the editor a <textarea>; a fresh element starts at
  // scrollTop 0, so clicking 编辑 used to throw the reader to the top of the file.
  const source = await readFile(join(pkgRoot, 'client.js'), 'utf8');
  assert.match(source, /applyScrollRatio\(area, scrollRatioRef\.current\)/, 'the editor must restore the position');
  assert.match(source, /scrollToOffset\(area, stateRef\.current\.text, hit\.start\)/, 'an active find hit must win over a fraction');
  assert.match(source, /onScroll: \(event\) => rememberScroll\(event\.currentTarget\)/, 'both surfaces must remember their own scroll');
});

test('client: find is wired to Ctrl+F and highlights hits in the read-only view', async () => {
  const source = await readFile(join(pkgRoot, 'client.js'), 'utf8');
  assert.match(source, /event\.key\.toLowerCase\(\) === 'f'/, 'Ctrl+F must open the find bar');
  assert.match(source, /className: 'mdedit-hit'/, 'hits must render as highlight nodes');
  assert.match(source, /'data-active': index === activeMatch/, 'the active hit must be distinguishable');
  assert.match(source, /setSelectionRange\(hit\.start, hit\.end\)/, 'editing mode must select the hit');
  // Regression guard: focusing the textarea from the find effect yanked the
  // caret into the document while the user was typing in the find box.
  assert.doesNotMatch(source, /area\.focus\(\)/, 'the find effect must never steal focus');
  assert.match(source, /matchesRef\.current\[activeMatch\]/, 'find must not re-run on every recompute');
});

test('client: every React hook it calls is destructured from the module table', async () => {
  // Regression guard: `useMemo` once reached the dock without being taken off
  // `React`, which threw at first render and looked like a dead button.
  const source = await readFile(join(pkgRoot, 'client.js'), 'utf8');
  const declared = /const \{([^}]*)\} = React/.exec(source)?.[1] ?? '';
  const available = new Set(declared.split(',').map(name => name.trim()).filter(Boolean));
  const REACT_HOOKS = ['useState', 'useEffect', 'useMemo', 'useRef', 'useCallback',
    'useReducer', 'useContext', 'useLayoutEffect', 'useId', 'useSyncExternalStore', 'useTransition'];
  const missing = REACT_HOOKS.filter(name => new RegExp(`\\b${name}\\s*\\(`).test(source) && !available.has(name));
  assert.deepEqual(missing, [], `hooks used but not destructured: ${missing.join(', ')}`);
});

test('client: address parsing round-trips encoded segments and rejects foreign scopes', async () => {
  const { exports } = await loadClient();
  const parsed = exports.parseFileAddress('dsh-resource://file/session/sess-1/D:/%E6%80%BB%E7%AE%A1/a%20b.md');
  assert.deepEqual(parsed, { sessionId: 'sess-1', path: 'D:/总管/a b.md' });
  assert.equal(exports.parseFileAddress('dsh-resource://file/absolute/C:/x.md'), undefined);
  assert.equal(exports.parseFileAddress('sidebar://guide'), undefined);
});

test('client: suffix gate matches the host list', async () => {
  const { exports } = await loadClient();
  for (const p of ['a.md', 'a.MARKDOWN', 'dir/b.mdx', 'c.txt', 'D:\\x\\y.md']) {
    assert.equal(exports.isEditablePath(p), true, p);
  }
  for (const p of ['a.png', 'a.pdf', 'noext', '.md', 'a.md.exe']) {
    assert.equal(exports.isEditablePath(p), false, p);
  }
});