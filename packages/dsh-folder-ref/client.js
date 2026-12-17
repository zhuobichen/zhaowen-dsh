/**
 * dsh-folder-ref · Client half
 *
 * 浏览器里无法原生选择文件夹（webkitdirectory 只给文件列表，不给路径）。
 * 这个插件在输入框工具行加一个「📁」按钮：点开后输入绝对路径，
 * 把它作为 @path/ 引用芯片插进当前会话的草稿里——和桌面端拖入文件夹的效果一致。
 *
 * 插入走的是 DSH 公开的 scoped input event：
 *   scope.bail(scope, 'slash/input-insert-reference', { reference, span })
 * span 来自 SessionStandardProps.inputActions.captureInsertion()。
 */
window.__ModuleLoader__.load({
  id: '@zhuobichen/dsh-folder-ref',
  factory(require) {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });

    const React = require('react');
    const h = React.createElement;
    const { useState, useRef, useEffect, useCallback } = React;

    const NS = 'folderRef';
    const TAG_ID = '@zhuobichen/dsh-folder-ref/style';

    const zh = {
      'meta.title': '文件夹引用',
      'meta.description': '在浏览器里给输入框添加文件夹引用：输入绝对路径，插入 @path/ 引用芯片。',
      'button.title': '添加文件夹引用',
      'dialog.title': '添加文件夹引用',
      'dialog.placeholder': '粘贴或输入文件夹的绝对路径，如 D:\\项目\\src',
      'dialog.confirm': '插入',
      'dialog.cancel': '取消',
      'error.empty': '请输入文件夹路径',
      'error.noSession': '当前没有打开的会话',
      'error.insertFailed': '插入失败：输入框可能正在提交',
    };
    const en = {
      'meta.title': 'Folder reference',
      'meta.description': 'Add a folder reference in the browser: type an absolute path to insert an @path/ chip.',
      'button.title': 'Add folder reference',
      'dialog.title': 'Add folder reference',
      'dialog.placeholder': 'Paste or type the absolute folder path, e.g. D:\\project\\src',
      'dialog.confirm': 'Insert',
      'dialog.cancel': 'Cancel',
      'error.empty': 'Enter a folder path',
      'error.noSession': 'No session is open',
      'error.insertFailed': 'Insert failed: the composer may be submitting',
    };

    const CSS = `
.dshfr-btn{width:28px;height:28px;flex:none;display:grid;place-items:center;padding:0;
  cursor:pointer;border:none;border-radius:999px;background:transparent;
  color:var(--dsw-alias-label-primary,#222);font-size:15px;line-height:1}
.dshfr-btn:hover{background:var(--dsw-alias-interactive-bg-hover-solid,rgba(127,127,127,.16))}
.dshfr-overlay{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;
  background:rgba(0,0,0,.35)}
.dshfr-dialog{width:min(480px,90vw);padding:20px;border-radius:12px;
  background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#222);
  box-shadow:0 12px 40px rgba(0,0,0,.2);font-family:var(--dsw-font-family,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif)}
.dshfr-dialog h3{margin:0 0 12px;font-size:15px;font-weight:600}
.dshfr-input{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;
  border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.15));
  background:var(--dsw-alias-bg-layer-2,#f7f7f7);color:inherit;font-size:13px;outline:none}
.dshfr-input:focus{border-color:var(--dsw-alias-brand-primary,#4d6bfe)}
.dshfr-error{margin-top:8px;font-size:12px;color:var(--dsw-alias-state-error-primary,#d4380d)}
.dshfr-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}
.dshfr-actions button{padding:6px 16px;border-radius:8px;border:none;cursor:pointer;font-size:13px}
.dshfr-cancel{background:var(--dsw-alias-bg-layer-3,#eee);color:inherit}
.dshfr-confirm{background:var(--dsw-alias-brand-primary,#4d6bfe);color:#fff}
.dshfr-confirm:disabled{opacity:.5;cursor:default}
`;

    function ensureStyles() {
      if (document.querySelector('style[data-plugin-css="' + TAG_ID + '"]')) return;
      const tag = document.createElement('style');
      tag.dataset.pluginCss = TAG_ID;
      tag.textContent = CSS;
      document.head.appendChild(tag);
    }

    /** Read the current session id from the workspace selection store. */
    function currentSessionId() {
      try {
        const raw = localStorage.getItem('dsh.sessions.current');
        if (!raw) return undefined;
        const parsed = JSON.parse(raw);
        return typeof parsed.sessionId === 'string' ? parsed.sessionId : undefined;
      } catch { return undefined; }
    }

    /** Relativize an absolute path to the session cwd (mirrors dsh-util-workspace-path). */
    function relativizeToCwd(text, cwd) {
      if (cwd === undefined || cwd === '') return text;
      const root = cwd.replace(/[/\\]+$/, '');
      if (text.startsWith(root + '/') || text.startsWith(root + '\\')) return text.slice(root.length + 1);
      return text;
    }

    /** Format a directory path as an @mention (mirrors dsh-file-reference grammar). */
    function formatFolderMention(path) {
      const withSlash = path.endsWith('/') ? path : path + '/';
      if (/[\u0000-\u001f\u007f-\u009f"]/u.test(withSlash)) return undefined;
      if (/\s/u.test(withSlash)) return '@"' + withSlash;
      return '@' + withSlash;
    }

    /** Extract the last path segment as a display label. */
    function folderLabel(path) {
      const trimmed = path.replace(/[/\\]+$/, '');
      const sep = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'));
      return trimmed.slice(sep + 1) || trimmed;
    }

    function FolderRefButton(props) {
      const [open, setOpen] = useState(false);
      const [value, setValue] = useState('');
      const [error, setError] = useState('');
      const inputRef = useRef(null);
      const latest = useRef(props);
      useEffect(() => { latest.current = props; });

      const t = (key) => {
        const dict = props.t ? props.t(NS) : undefined;
        if (dict && typeof dict[key] === 'string') return dict[key];
        return zh[key] || key;
      };

      const doInsert = useCallback(() => {
        const raw = value.trim();
        if (!raw) { setError(t('error.empty')); return; }

        const sessionId = currentSessionId();
        if (!sessionId) { setError(t('error.noSession')); return; }

        const sessions = latest.current.sessions;
        if (!sessions) { setError(t('error.noSession')); return; }

        const cwd = sessions.list.getSnapshot().byId[sessionId]?.cwd;
        const relative = relativizeToCwd(raw, cwd);
        const mention = formatFolderMention(relative);
        if (!mention) { setError(t('error.empty')); return; }

        const actions = latest.current.inputActions;
        if (!actions || typeof actions.captureInsertion !== 'function') {
          setError(t('error.insertFailed')); return;
        }
        const span = actions.captureInsertion();

        const scope = sessions.scope(sessionId);
        if (!scope) { setError(t('error.noSession')); return; }

        const reference = {
          source: 'reference',
          ref: mention,
          label: folderLabel(raw) + '/',
          appearance: 'folder',
          clipboardText: mention,
        };

        const ok = scope.bail(scope, 'slash/input-insert-reference', { reference, span });
        if (ok !== true) { setError(t('error.insertFailed')); return; }

        setOpen(false);
        setValue('');
        setError('');
      }, [value]);

      useEffect(() => {
        if (open && inputRef.current) inputRef.current.focus();
      }, [open]);

      const onKeyDown = (e) => {
        if (e.key === 'Enter') { e.preventDefault(); doInsert(); }
        if (e.key === 'Escape') { setOpen(false); setError(''); }
      };

      return h(React.Fragment, null,
        h('button', {
          className: 'dshfr-btn',
          title: t('button.title'),
          'aria-label': t('button.title'),
          onClick: () => { setOpen(true); setError(''); },
        }, '📁'),
        open ? h('div', { className: 'dshfr-overlay', onClick: (e) => { if (e.target === e.currentTarget) { setOpen(false); setError(''); } } },
          h('div', { className: 'dshfr-dialog', role: 'dialog', 'aria-label': t('dialog.title') },
            h('h3', null, t('dialog.title')),
            h('input', {
              ref: inputRef,
              className: 'dshfr-input',
              type: 'text',
              value: value,
              placeholder: t('dialog.placeholder'),
              onChange: (e) => { setValue(e.target.value); setError(''); },
              onKeyDown: onKeyDown,
            }),
            error ? h('div', { className: 'dshfr-error' }, error) : null,
            h('div', { className: 'dshfr-actions' },
              h('button', { className: 'dshfr-cancel', onClick: () => { setOpen(false); setError(''); } }, t('dialog.cancel')),
              h('button', { className: 'dshfr-confirm', disabled: !value.trim(), onClick: doInsert }, t('dialog.confirm')),
            ),
          ),
        ) : null,
      );
    }

    const inject = ['slots', 'sessions', 'locale'];

    function apply(ctx) {
      ensureStyles();
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'folder-ref: dictionaries');
      ctx.slots.inject('conversation.input.left', () =>
        ctx.slots.register({
          name: 'conversation.input.left',
          id: 'folder-ref',
          order: 60,
          locale: NS,
          inject: (sessionId) => ({
            sessions: ctx.sessions,
          }),
        }, FolderRefButton),
      );
    }

    exports.apply = apply;
    exports.inject = inject;
    exports.FolderRefButton = FolderRefButton;
    exports.relativizeToCwd = relativizeToCwd;
    exports.formatFolderMention = formatFolderMention;
    return module.exports;
  },
});
