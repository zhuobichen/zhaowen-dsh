/**
 * dsh-md-editor · Client half
 *
 * One job: an「编辑」button in the right-sidebar document preview's header
 * (the official `sidebar.right.tab.document.actions` seat), and a full-text
 * editor that overlays the preview body in place. The built-in renderers are
 * untouched — the editor is a layer above them, so switching viewers, wrap,
 * reload and the file navigator keep working exactly as shipped.
 *
 * Flow: click 编辑 → GET /api/load (full text + version) → the preview body is
 * covered by a textarea editor → Ctrl+S / 保存 posts /api/save with the loaded
 * version → on success the layer closes and the preview's own auto-refresh
 * picks up the new file version. External changes surface as a conflict bar
 * (reload disk / overwrite), never a silent clobber. Esc or 关闭 leaves; unsaved
 * changes ask first.
 *
 * Module id must equal the package name (boot-graph contract).
 */
window.__ModuleLoader__.load({
  id: '@zhuobichen/dsh-md-editor',
  factory(require) {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });

    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } = React;

    const NS = 'mdEditor';
    const API_LOAD = '/dsh-md-editor/api/load';
    const API_SAVE = '/dsh-md-editor/api/save';
    const API_HISTORY = '/dsh-md-editor/api/history';
    const API_RESTORE = '/dsh-md-editor/api/restore';
    const API_FILES = '/dsh-md-editor/api/files';
    const API_LIST = '/dsh-md-editor/api/list';
    const API_GIT = '/dsh-md-editor/api/git-last';
    const FILE_PREFIX = 'dsh-resource://file/';
    const EDITABLE_SUFFIXES = ['.md', '.markdown', '.mdx', '.txt'];

    // ------------------------------------------------------------------
    // Copy. Resolved per render against the registered dictionary so a live
    // locale switch follows; `tr` falls back when a slot omits locale props.
    // ------------------------------------------------------------------
    const zh = {
      'meta.title': 'Markdown 编辑器',
      'meta.description': '在右侧文档预览头部加「编辑」按钮：整篇就地编辑 Markdown/文本文件，Ctrl+S 保存写回磁盘；带版本冲突保护，保留原文件换行符与 BOM。只读会话会被沙箱拒绝。',
      'button.edit': '编辑',
      'button.editTitle': '编辑此文件（整篇源码）',
      'editor.title': '编辑',
      'editor.view': '查看',
      'editor.enterEdit': '编辑',
      'editor.done': '完成',
      'editor.doneTitle': '没有改动 · 返回只读',
      'editor.find': '查找',
      'editor.findPlaceholder': '查找…',
      'editor.findNext': '下一个（Enter）',
      'editor.findPrev': '上一个（Shift+Enter）',
      'editor.findNone': '没有匹配',
      'editor.findClose': '关闭查找',
      'editor.toc': '目录',
      'editor.tocTitle': '按标题跳转',
      'editor.tocEmpty': '这篇文章没有标题',
      'editor.tocClose': '关闭目录',
      'editor.rendered': '渲染',
      'editor.source': '源码',
      'editor.renderHint': '渲染视图 · 点「源码」看原始 Markdown',
      'editor.gitLast': '上次提交',
      'editor.gitLastTitle': '查看上一次 git 提交时的完整文档',
      'editor.gitBack': '返回当前版本',
      'editor.gitBanner': '上次提交',
      'editor.viewHint': '只读 · 每 2 秒同步磁盘最新内容',
      'editor.followHint': '跟随磁盘中 · 开始输入即暂停同步',
      'editor.following': '跟随中',
      'editor.remoteChanged': '磁盘上已有新版本，你的草稿还在',
      'editor.loadDisk': '载入磁盘版本',
      'editor.keepMine': '保留我的草稿',
      'editor.viewDirty': '只读 · 点「编辑」修改',
      'editor.save': '保存',
      'editor.saving': '保存中…',
      'editor.saved': '已保存',
      'editor.close': '关闭',
      'editor.cancel': '取消',
      'editor.loading': '正在读取文件…',
      'editor.hint': 'Ctrl+S 保存 · Esc 关闭',
      'editor.dirty': '有未保存修改',
      'editor.lines': '行',
      'editor.chars': '字符',
      'conflict.text': '文件在别处被修改过',
      'conflict.reload': '载入磁盘版本',
      'conflict.overwrite': '仍然覆盖保存',
      'confirm.discard': '有未保存的修改，确定关闭吗？',
      'error.load': '读取失败',
      'error.save': '保存失败',
      'error.retry': '重试',
      'error.notEditable': '此文件类型不支持编辑',
      'error.readonly': '当前会话为只读模式，保存被沙箱拒绝',
      'history.button': '历史',
      'history.title': '编辑历史',
      'history.empty': '还没有保存记录',
      'history.loading': '正在读取历史…',
      'history.back': '返回列表',
      'history.restore': '回滚到此版本',
      'history.restoreConfirm': '把文件回滚到这个版本？当前内容会先记入历史。',
      'history.restored': '已回滚',
      'history.close': '关闭历史',
      'history.aiHint': 'AI 可用 md_edit_history 工具直接读这些 diff',
      'dock.button': '文件坞',
      'dock.title': '跨会话文件坞',
      'dock.recent': '最近编辑',
      'dock.browse': '浏览会话',
      'dock.empty': '还没有编辑过的文件',
      'dock.loading': '加载中…',
      'dock.close': '关闭文件坞',
      'dock.pickSession': '选一个会话，浏览它的工作区',
      'dock.up': '上一级',
      'dock.noFiles': '这个目录没有可编辑的文件',
      'dock.refresh': '刷新',
      'dock.origin': '来自',
      'dock.open': '在此编辑',
      'dock.maximize': '放大到全屏',
      'dock.restore': '还原窗口',
    };
    const en = {
      'meta.title': 'Markdown editor',
      'meta.description': 'Adds an Edit button to the right-sidebar document preview header: edit the whole Markdown/text file in place, Ctrl+S writes it back to disk with version-conflict protection, preserving line endings and BOM. Read-only sessions are refused by the sandbox.',
      'button.edit': 'Edit',
      'button.editTitle': 'Edit this file (full source)',
      'editor.title': 'Editing',
      'editor.view': 'Viewing',
      'editor.enterEdit': 'Edit',
      'editor.done': 'Done',
      'editor.doneTitle': 'No changes · back to read-only',
      'editor.find': 'Find',
      'editor.findPlaceholder': 'Find…',
      'editor.findNext': 'Next (Enter)',
      'editor.findPrev': 'Previous (Shift+Enter)',
      'editor.findNone': 'No match',
      'editor.findClose': 'Close find',
      'editor.toc': 'Outline',
      'editor.tocTitle': 'Jump by heading',
      'editor.tocEmpty': 'No headings in this document',
      'editor.tocClose': 'Close outline',
      'editor.rendered': 'Rendered',
      'editor.source': 'Source',
      'editor.renderHint': 'Rendered view · switch to Source for raw Markdown',
      'editor.gitLast': 'Last commit',
      'editor.gitLastTitle': 'View the document as of the last git commit',
      'editor.gitBack': 'Back to current',
      'editor.gitBanner': 'Last commit',
      'editor.viewHint': 'Read-only · follows the file on disk every 2s',
      'editor.followHint': 'Following disk · typing pauses the sync',
      'editor.following': 'Following',
      'editor.remoteChanged': 'A newer version landed on disk; your draft is intact',
      'editor.loadDisk': 'Load disk version',
      'editor.keepMine': 'Keep my draft',
      'editor.viewDirty': 'Read-only · press Edit to change',
      'editor.save': 'Save',
      'editor.saving': 'Saving…',
      'editor.saved': 'Saved',
      'editor.close': 'Close',
      'editor.cancel': 'Cancel',
      'editor.loading': 'Loading file…',
      'editor.hint': 'Ctrl+S save · Esc close',
      'editor.dirty': 'Unsaved changes',
      'editor.lines': 'lines',
      'editor.chars': 'chars',
      'conflict.text': 'The file was changed elsewhere',
      'conflict.reload': 'Load disk version',
      'conflict.overwrite': 'Overwrite anyway',
      'confirm.discard': 'There are unsaved changes. Close anyway?',
      'error.load': 'Load failed',
      'error.save': 'Save failed',
      'error.retry': 'Retry',
      'error.notEditable': 'This file type is not editable',
      'error.readonly': 'This session is read-only; the sandbox refused the save',
      'history.button': 'History',
      'history.title': 'Edit history',
      'history.empty': 'No saves recorded yet',
      'history.loading': 'Loading history…',
      'history.back': 'Back to list',
      'history.restore': 'Restore this version',
      'history.restoreConfirm': 'Restore the file to this version? The current content is recorded first.',
      'history.restored': 'Restored',
      'history.close': 'Close history',
      'history.aiHint': 'The AI can read these diffs via the md_edit_history tool',
      'dock.button': 'File dock',
      'dock.title': 'Cross-session file dock',
      'dock.recent': 'Recent edits',
      'dock.browse': 'Browse sessions',
      'dock.empty': 'No edited files yet',
      'dock.loading': 'Loading…',
      'dock.close': 'Close the file dock',
      'dock.pickSession': 'Pick a session to browse its workspace',
      'dock.up': 'Up one level',
      'dock.noFiles': 'No editable files in this directory',
      'dock.refresh': 'Refresh',
      'dock.origin': 'from',
      'dock.open': 'Edit here',
      'dock.maximize': 'Maximize',
      'dock.restore': 'Restore',
    };

    // ------------------------------------------------------------------
    // File address grammar (mirrors dsh-util-workspace-path): the preview
    // root carries the tab's full resource address in data-textpreview-url.
    // ------------------------------------------------------------------
    function parseFileAddress(address) {
      try {
        if (typeof address !== 'string' || !address.startsWith(FILE_PREFIX)) return undefined;
        const end = address.search(/[?#]/);
        const rest = address.slice(FILE_PREFIX.length, end === -1 ? undefined : end);
        const slash = rest.indexOf('/');
        if (slash === -1 || rest.slice(0, slash) !== 'session') return undefined;
        const body = rest.slice(slash + 1);
        const first = body.indexOf('/');
        if (first === -1) return undefined;
        const sessionId = body.slice(0, first);
        const path = body.slice(first + 1);
        if (!sessionId || !path) return undefined;
        return {
          sessionId: decodeURIComponent(sessionId),
          path: path.split('/').map(decodeURIComponent).join('/'),
        };
      } catch { return undefined; }
    }

    function suffixOf(path) {
      const name = String(path).replaceAll('\\', '/').split('/').pop() || '';
      const dot = name.lastIndexOf('.');
      return dot <= 0 ? '' : name.slice(dot).toLowerCase();
    }
    const isEditablePath = (path) => EDITABLE_SUFFIXES.includes(suffixOf(path));

    // ------------------------------------------------------------------
    // Styles: theme tokens only, injected once under our own prefix.
    // ------------------------------------------------------------------
    const CSS = `
.mdedit-btn{display:inline-flex;align-items:center;gap:4px;flex:none;height:28px;padding:0 9px;
  appearance:none;border:0.5px solid var(--dsw-alias-border-l4,rgba(128,128,128,.35));border-radius:var(--dsw-radius-sm,6px);
  background:transparent;color:var(--dsw-alias-label-primary,inherit);cursor:pointer;
  font:11px/16px var(--dsw-font-family,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif);white-space:nowrap}
.mdedit-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05))}
.mdedit-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:1px}
.mdedit-btn svg{flex:none;opacity:.75}
.mdedit-btn-icon{width:28px;padding:0;justify-content:center}
.mdedit-layer{position:absolute;inset:0;z-index:30;display:flex;flex-direction:column;min-height:0;
  background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#222);
  font-family:var(--dsw-font-family,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif)}
.mdedit-head{display:flex;align-items:center;gap:8px;flex:none;height:36px;padding:0 10px;
  border-bottom:0.5px solid var(--dsw-alias-border-l1,rgba(0,0,0,.08));font-size:12px}
.mdedit-head-title{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:40%}
.mdedit-head-meta{color:var(--dsw-alias-label-tertiary,#999);font-size:11px;font-variant-numeric:tabular-nums;white-space:nowrap}
.mdedit-head-grow{flex:1;min-width:0}
.mdedit-status{font-size:11px;color:var(--dsw-alias-label-secondary,#666);white-space:nowrap}
.mdedit-status[data-kind="error"]{color:var(--dsw-alias-danger,#d4380d)}
.mdedit-status[data-kind="saved"]{color:var(--dsw-alias-success,#389e0d)}
.mdedit-status[data-kind="following"]{color:var(--dsw-alias-brand-primary,#4d6bfe)}
.mdedit-ib{display:inline-flex;align-items:center;justify-content:center;gap:4px;height:26px;padding:0 10px;
  appearance:none;border:0.5px solid var(--dsw-alias-border-l2,rgba(0,0,0,.14));border-radius:var(--dsw-radius-sm,6px);
  background:var(--dsw-alias-bg-layer-2,#f5f5f5);color:var(--dsw-alias-label-primary,#222);cursor:pointer;font-size:12px;white-space:nowrap}
/* Hover must not repaint a primary button: the plain-hover rule is MORE
   specific than the primary background rule, so without the exclusion the
   button keeps its white label while its blue background turns light grey —
   i.e. the label vanishes exactly when the pointer arrives. */
.mdedit-ib:hover:not(:disabled):not([data-primary="true"]){background:var(--dsw-alias-bg-layer-3,#ececec)}
.mdedit-ib:disabled{opacity:.55;cursor:default}
.mdedit-ib[data-primary="true"]{background:var(--dsw-alias-brand-primary,#4d6bfe);border-color:transparent;color:#fff}
.mdedit-ib[data-primary="true"]:hover:not(:disabled){filter:brightness(1.08)}
.mdedit-bar{display:flex;align-items:center;gap:8px;flex:none;padding:6px 10px;font-size:12px;
  background:var(--dsw-alias-bg-layer-2,#f7f7f7);border-bottom:0.5px solid var(--dsw-alias-border-l1,rgba(0,0,0,.08))}
.mdedit-bar[data-kind="conflict"]{background:var(--dsw-alias-warning-bg,#fff7e6);color:var(--dsw-alias-label-primary,#222)}
.mdedit-bar[data-kind="error"]{background:var(--dsw-alias-danger-bg,#fff1f0);color:var(--dsw-alias-danger,#d4380d)}
.mdedit-bar[data-kind="info"]{background:var(--dsw-alias-info-bg,#eef3ff);color:var(--dsw-alias-label-primary,#222)}
.mdedit-bar-grow{flex:1;min-width:0}
.mdedit-text{flex:1 1 auto;min-height:0;width:100%;box-sizing:border-box;resize:none;border:0;outline:none;
  padding:12px 14px;background:transparent;color:var(--dsw-alias-label-primary,#222);
  font:13px/1.7 var(--dsw-font-mono,ui-monospace,Consolas,"Courier New",monospace);
  white-space:pre-wrap;overflow-wrap:anywhere;tab-size:2}
/* The editor sits on a mirror that draws the find highlights: identical type
   metrics, transparent glyphs, pointer-transparent. */
.mdedit-edit-wrap{position:relative;flex:1 1 auto;min-height:0;display:flex;flex-direction:column}
.mdedit-backdrop{position:absolute;inset:0;box-sizing:border-box;overflow:hidden;pointer-events:none;
  padding:12px 14px;color:transparent;background:transparent;
  font:13px/1.7 var(--dsw-font-mono,ui-monospace,Consolas,"Courier New",monospace);
  white-space:pre-wrap;overflow-wrap:anywhere;tab-size:2}
.mdedit-edit-wrap>.mdedit-text{position:relative;z-index:1}
.mdedit-text::placeholder{color:var(--dsw-alias-label-tertiary,#999)}
/* Read-only view: same typography as the editor so switching modes does not
   shift the text, but plain prose instead of a monospace editing surface. */
.mdedit-view{flex:1 1 auto;min-height:0;margin:0;overflow:auto;padding:14px 16px;
  font:13.5px/1.75 var(--dsw-font-family,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif);
  color:var(--dsw-alias-label-primary,#222);white-space:pre-wrap;overflow-wrap:anywhere;tab-size:2}
.mdedit-view[data-empty="true"]{color:var(--dsw-alias-label-tertiary,#999)}
/* Rendered reading view: prose typography, same scroll contract as the <pre>. */
.mdedit-prose{flex:1 1 auto;min-height:0;overflow:auto;padding:14px 16px;
  font:13.5px/1.75 var(--dsw-font-family,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif);
  color:var(--dsw-alias-label-primary,#222);overflow-wrap:anywhere}
.mdedit-prose-p{margin:0 0 .72em;white-space:pre-wrap}
.mdedit-prose-h{margin:1.1em 0 .45em;line-height:1.4;font-weight:650}
.mdedit-prose-h:first-child{margin-top:0}
.mdedit-prose-h1{font-size:1.5em}
.mdedit-prose-h2{font-size:1.28em}
.mdedit-prose-h3{font-size:1.12em}
.mdedit-prose-h4,.mdedit-prose-h5,.mdedit-prose-h6{font-size:1em;color:var(--dsw-alias-label-secondary,#555)}
.mdedit-prose-quote{margin:0 0 .72em;padding:.15em 0 .15em .8em;
  border-left:3px solid var(--dsw-alias-border-l3,rgba(0,0,0,.18));
  color:var(--dsw-alias-label-secondary,#555)}
.mdedit-prose-quote p{margin:0 0 .3em;white-space:pre-wrap}
.mdedit-prose-list{margin:0 0 .72em;padding-left:1.5em}
.mdedit-prose-list li{margin:.15em 0}
.mdedit-prose-pre{margin:0 0 .72em;padding:10px 12px;overflow:auto;border-radius:6px;
  background:var(--dsw-alias-bg-layer-2,rgba(128,128,128,.10));
  font:12.5px/1.55 var(--dsw-font-mono,ui-monospace,Consolas,"Courier New",monospace);white-space:pre}
.mdedit-prose-code{padding:.1em .32em;border-radius:4px;
  background:var(--dsw-alias-bg-layer-2,rgba(128,128,128,.14));
  font:0.92em/1.4 var(--dsw-font-mono,ui-monospace,Consolas,"Courier New",monospace)}
.mdedit-prose-hr{border:0;border-top:0.5px solid var(--dsw-alias-border-l1,rgba(0,0,0,.12));margin:1em 0}
.mdedit-prose a{color:var(--dsw-alias-brand-primary,#4d6bfe);text-decoration:none}
.mdedit-prose a:hover{text-decoration:underline}
.mdedit-foot{display:flex;align-items:center;gap:10px;flex:none;height:30px;padding:0 12px;
  border-top:0.5px solid var(--dsw-alias-border-l1,rgba(0,0,0,.08));
  color:var(--dsw-alias-label-tertiary,#999);font-size:11px}
.mdedit-anchor{display:inline;width:0;height:0}
.mdedit-foot-grow{flex:1}
/* Outline drawer: floating over the body, so it never reflows the text. */
.mdedit-toc{position:absolute;left:8px;top:44px;bottom:38px;width:230px;max-width:70%;z-index:20;
  display:flex;flex-direction:column;overflow:hidden;border-radius:10px;
  border:0.5px solid var(--dsw-alias-border-l2,rgba(0,0,0,.14));
  background:var(--dsw-alias-bg-layer-1,#fff);box-shadow:0 10px 30px rgba(0,0,0,.14)}
.mdedit-toc-head{display:flex;align-items:center;gap:6px;flex:none;height:30px;padding:0 6px 0 10px;
  border-bottom:0.5px solid var(--dsw-alias-border-l1,rgba(0,0,0,.08));font-size:11px;
  color:var(--dsw-alias-label-secondary,#666)}
.mdedit-toc-title{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mdedit-toc-list{flex:1 1 auto;min-height:0;overflow:auto;padding:4px 0}
.mdedit-toc-empty{flex:1;display:flex;align-items:center;justify-content:center;
  color:var(--dsw-alias-label-tertiary,#999);font-size:12px;padding:10px;text-align:center}
.mdedit-toc-item{display:block;width:100%;box-sizing:border-box;text-align:left;appearance:none;
  border:0;background:transparent;color:var(--dsw-alias-label-primary,#222);cursor:pointer;
  font-size:12px;line-height:1.5;padding:3px 8px 3px 10px;white-space:nowrap;
  overflow:hidden;text-overflow:ellipsis}
.mdedit-toc-item:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.06))}
.mdedit-toc-item[data-level="1"]{font-weight:600}
.mdedit-toc-item[data-level="2"]{padding-left:22px}
.mdedit-toc-item[data-level="3"]{padding-left:34px;font-size:11.5px}
.mdedit-toc-item[data-level="4"]{padding-left:46px;font-size:11.5px;color:var(--dsw-alias-label-secondary,#666)}
.mdedit-toc-item[data-level="5"],
.mdedit-toc-item[data-level="6"]{padding-left:58px;font-size:11.5px;color:var(--dsw-alias-label-tertiary,#999)}
.mdedit-foot-link[data-open="true"]{color:var(--dsw-alias-brand-primary,#4d6bfe)}
.mdedit-build{flex:none;font-size:10px;opacity:.45;font-variant-numeric:tabular-nums;letter-spacing:.02em}
/* Find bar: one row under the header, styled like a browser's find box. */
.mdedit-find{display:flex;align-items:center;gap:6px;flex:none;padding:6px 10px;
  border-bottom:0.5px solid var(--dsw-alias-border-l1,rgba(0,0,0,.08));
  background:var(--dsw-alias-bg-layer-2,rgba(128,128,128,.05))}
.mdedit-find-input{flex:1 1 auto;min-width:0;height:26px;box-sizing:border-box;padding:0 8px;
  appearance:none;border:0.5px solid var(--dsw-alias-border-l2,rgba(0,0,0,.16));border-radius:var(--dsw-radius-sm,6px);
  background:var(--dsw-alias-bg-layer-1,#fff);color:inherit;font-size:12px;outline:none}
.mdedit-find-input:focus{border-color:var(--dsw-alias-brand-primary,#4d6bfe)}
.mdedit-find-count{flex:none;min-width:38px;text-align:right;font-size:11px;font-variant-numeric:tabular-nums;
  color:var(--dsw-alias-label-tertiary,#999)}
.mdedit-ib-mini{height:24px;padding:0 7px;font-size:12px}
.mdedit-foot-link{appearance:none;border:0;background:transparent;padding:0 2px;cursor:pointer;
  color:var(--dsw-alias-label-tertiary,#999);font-size:11px;white-space:nowrap}
.mdedit-foot-link:hover{color:var(--dsw-alias-label-primary,#222)}
/* Hits: every occurrence is tinted, the active one is brand-coloured. No
   padding — the backdrop mirror must keep every glyph on the same column. */
.mdedit-hit{background:rgba(255,208,0,.35);color:inherit;border-radius:2px;padding:0}
.mdedit-hit[data-active="true"]{background:var(--dsw-alias-brand-primary,#4d6bfe);color:#fff}
.mdedit-backdrop .mdedit-hit{color:transparent}
.mdedit-backdrop .mdedit-hit[data-active="true"]{background:rgba(77,107,254,.45)}
.mdedit-center{flex:1;display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-secondary,#666);font-size:13px}
.mdedit-hist-list{flex:1 1 auto;min-height:0;overflow:auto;padding:6px 0}
.mdedit-hist-row{display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;padding:7px 12px;
  appearance:none;border:0;background:transparent;cursor:pointer;text-align:left;
  color:var(--dsw-alias-label-primary,inherit);font:12px/1.5 var(--dsw-font-family,inherit)}
.mdedit-hist-row:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.08))}
.mdedit-hist-time{flex:none;color:var(--dsw-alias-label-secondary,#666);font-variant-numeric:tabular-nums}
.mdedit-hist-stats{flex:none;font-variant-numeric:tabular-nums;font-size:11px}
.mdedit-hist-add{color:var(--dsw-alias-success,#389e0d)}
.mdedit-hist-del{color:var(--dsw-alias-danger,#d4380d)}
.mdedit-hist-src{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  color:var(--dsw-alias-label-tertiary,#999);font-size:11px}
.mdedit-diff{flex:1 1 auto;min-height:0;overflow:auto;margin:0;padding:10px 12px;
  font:12px/1.6 var(--dsw-font-mono,ui-monospace,Consolas,monospace);white-space:pre-wrap;overflow-wrap:anywhere}
.mdedit-diff-line{display:block;padding:0 6px;border-radius:3px}
.mdedit-diff-line[data-kind="add"]{background:var(--dsw-alias-success-bg,rgba(56,158,13,.12));color:var(--dsw-alias-success,#389e0d)}
.mdedit-diff-line[data-kind="del"]{background:var(--dsw-alias-danger-bg,rgba(212,56,13,.10));color:var(--dsw-alias-danger,#d4380d)}
.mdedit-diff-line[data-kind="hunk"]{color:var(--dsw-alias-brand-primary,#4d6bfe);margin-top:6px}
.mdedit-hist-note{flex:none;padding:5px 12px;color:var(--dsw-alias-label-tertiary,#999);font-size:11px;
  border-top:0.5px solid var(--dsw-alias-border-l1,rgba(128,128,128,.15))}

/* ---- Cross-session file dock: a floating window, not a side column ---- */
.mdedit-dock{position:fixed;z-index:70;display:flex;flex-direction:column;box-sizing:border-box;
  min-width:360px;min-height:240px;
  background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,inherit);
  border:0.5px solid var(--dsw-alias-border-l2,rgba(128,128,128,.35));border-radius:12px;
  box-shadow:0 18px 48px rgba(0,0,0,.18),0 2px 8px rgba(0,0,0,.08);
  font-family:var(--dsw-font-family,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif);
  animation:mdedit-dock-in .16s ease-out}
.mdedit-dock[data-maximized="true"]{border-radius:0}
@keyframes mdedit-dock-in{from{opacity:.5;transform:translateY(8px) scale(.99)}to{opacity:1;transform:none}}
/* Resize affordances: the four corners only. Each straddles the frame from
   OUTSIDE so the pointer lands on it before the content does; the frame
   therefore cannot clip its children, and the rounded corners are carried by
   the head and body instead. */
.mdedit-dock-corner{position:absolute;width:20px;height:20px;z-index:9;
  background:transparent;border:0;padding:0;touch-action:none;border-radius:5px}
.mdedit-dock-corner[data-corner="nw"]{left:-5px;top:-5px;cursor:nwse-resize}
.mdedit-dock-corner[data-corner="ne"]{right:-5px;top:-5px;cursor:nesw-resize}
.mdedit-dock-corner[data-corner="sw"]{left:-5px;bottom:-5px;cursor:nesw-resize}
.mdedit-dock-corner[data-corner="se"]{right:-5px;bottom:-5px;cursor:nwse-resize}
.mdedit-dock-corner:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.18))}
/* The south-east corner alone carries a visible grip mark. */
.mdedit-dock-corner[data-corner="se"]::after{content:'';position:absolute;right:8px;bottom:8px;width:9px;height:9px;
  border-right:2px solid var(--dsw-alias-border-l3,rgba(128,128,128,.55));
  border-bottom:2px solid var(--dsw-alias-border-l3,rgba(128,128,128,.55));border-radius:0 0 2px 0}
.mdedit-dock[data-maximized="true"] .mdedit-dock-corner{display:none}
.mdedit-dock-head{display:flex;align-items:center;gap:6px;flex:none;height:38px;padding:0 6px 0 12px;
  border-bottom:0.5px solid var(--dsw-alias-border-l1,rgba(128,128,128,.18));font-size:12px;
  cursor:grab;user-select:none;background:var(--dsw-alias-bg-layer-2,rgba(128,128,128,.06));
  border-radius:12px 12px 0 0}
.mdedit-dock[data-maximized="true"] .mdedit-dock-head{cursor:default;border-radius:0}
.mdedit-dock-title{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mdedit-dock-grow{flex:1;min-width:0}
.mdedit-dock-tabs{display:flex;flex:none;gap:2px;padding:6px 10px 0;
  border-bottom:0.5px solid var(--dsw-alias-border-l1,rgba(128,128,128,.18))}
.mdedit-dock-tab{appearance:none;border:0;background:transparent;cursor:pointer;padding:5px 10px 7px;
  border-radius:6px 6px 0 0;color:var(--dsw-alias-label-secondary,#666);font-size:12px}
.mdedit-dock-tab[aria-selected="true"]{color:var(--dsw-alias-label-primary,inherit);
  background:var(--dsw-alias-bg-layer-2,rgba(128,128,128,.10));font-weight:600}
.mdedit-dock-body{position:relative;flex:1 1 auto;min-height:0;display:flex;flex-direction:column;overflow:hidden;
  border-radius:0 0 12px 12px}
.mdedit-dock[data-maximized="true"] .mdedit-dock-body{border-radius:0}
.mdedit-dock-list{flex:1 1 auto;min-height:0;overflow:auto;padding:4px 0}
.mdedit-dock-row{display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;
  padding:7px 12px;appearance:none;border:0;background:transparent;cursor:pointer;text-align:left;
  color:var(--dsw-alias-label-primary,inherit);font:12px/1.5 inherit}
.mdedit-dock-row:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.10))}
.mdedit-dock-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mdedit-dock-sub{flex:none;color:var(--dsw-alias-label-tertiary,#999);font-size:11px;max-width:42%;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mdedit-dock-pick{flex:none;display:flex;gap:6px;padding:8px 10px;align-items:center;font-size:12px}
.mdedit-dock-select{flex:1;min-width:0;height:26px;box-sizing:border-box;padding:0 6px;font-size:12px;
  color:var(--dsw-alias-label-primary,inherit);background:var(--dsw-alias-bg-layer-2,rgba(128,128,128,.10));
  border:0.5px solid var(--dsw-alias-border-l2,rgba(128,128,128,.35));border-radius:6px}
.mdedit-dock-crumb{flex:none;display:flex;align-items:center;gap:6px;padding:6px 10px;font-size:11px;
  color:var(--dsw-alias-label-secondary,#666);border-bottom:0.5px solid var(--dsw-alias-border-l1,rgba(128,128,128,.12))}
.mdedit-dock-crumb-path{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;direction:rtl;text-align:left}
.mdedit-dock-empty{flex:1;display:flex;align-items:center;justify-content:center;padding:20px;
  color:var(--dsw-alias-label-secondary,#666);font-size:12px;text-align:center}
`;
    const CSS_ID = '@zhuobichen/dsh-md-editor/style';
    function ensureStyles() {
      if (typeof document === 'undefined') return;
      if (document.querySelector('style[data-plugin-css=' + JSON.stringify(CSS_ID) + ']') !== null) return;
      const tag = document.createElement('style');
      tag.dataset.plugin = '@zhuobichen/dsh-md-editor';
      tag.dataset.pluginCss = CSS_ID;
      tag.textContent = CSS;
      document.head.appendChild(tag);
    }

    const tr = (t, key, fallback) => (typeof t === 'function' ? t(key) : fallback);

    // ------------------------------------------------------------------
    // Small inline SVG glyphs (14px, stroke currentColor).
    // ------------------------------------------------------------------
    function glyph(paths, size) {
      return h('svg', {
        viewBox: '0 0 16 16', width: size || 14, height: size || 14,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.4,
        strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: false,
      }, paths.map((d, i) => h('path', { key: i, d })));
    }
    const PENCIL = ['M11.2 1.8l3 3L5.1 13.9 2 14.4l.5-3.1z', 'M9.5 3.5l3 3'];
    const XMARK = ['M4.2 4.2l7.6 7.6', 'M11.8 4.2l-7.6 7.6'];
    const CLOCK = ['M8 1.8a6.2 6.2 0 1 0 0 12.4A6.2 6.2 0 0 0 8 1.8z', 'M8 4.5V8l2.4 1.6'];
    const DOCK_ICON = ['M2 3.5h12v9H2z', 'M9.5 3.5v9', 'M11 6.5h1.5M11 9h1.5'];

    /**
     * Editor copy resolved against the live translator. A getter rather than a
     * snapshot: the editor may live in another React root, and a locale switch
     * must reach it on the next render.
     */
    function editorLabelsOf(t) {
      return {
        title: tr(t, 'editor.title', zh['editor.title']),
        view: tr(t, 'editor.view', zh['editor.view']),
        enterEdit: tr(t, 'editor.enterEdit', zh['editor.enterEdit']),
        done: tr(t, 'editor.done', zh['editor.done']),
        doneTitle: tr(t, 'editor.doneTitle', zh['editor.doneTitle']),
        find: tr(t, 'editor.find', zh['editor.find']),
        findPlaceholder: tr(t, 'editor.findPlaceholder', zh['editor.findPlaceholder']),
        findNext: tr(t, 'editor.findNext', zh['editor.findNext']),
        findPrev: tr(t, 'editor.findPrev', zh['editor.findPrev']),
        findNone: tr(t, 'editor.findNone', zh['editor.findNone']),
        findClose: tr(t, 'editor.findClose', zh['editor.findClose']),
        toc: tr(t, 'editor.toc', zh['editor.toc']),
        tocTitle: tr(t, 'editor.tocTitle', zh['editor.tocTitle']),
        tocEmpty: tr(t, 'editor.tocEmpty', zh['editor.tocEmpty']),
        tocClose: tr(t, 'editor.tocClose', zh['editor.tocClose']),
        rendered: tr(t, 'editor.rendered', zh['editor.rendered']),
        source: tr(t, 'editor.source', zh['editor.source']),
        renderHint: tr(t, 'editor.renderHint', zh['editor.renderHint']),
        gitLast: tr(t, 'editor.gitLast', zh['editor.gitLast']),
        gitLastTitle: tr(t, 'editor.gitLastTitle', zh['editor.gitLastTitle']),
        gitBack: tr(t, 'editor.gitBack', zh['editor.gitBack']),
        gitBanner: tr(t, 'editor.gitBanner', zh['editor.gitBanner']),
        viewHint: tr(t, 'editor.viewHint', zh['editor.viewHint']),
        followHint: tr(t, 'editor.followHint', zh['editor.followHint']),
        following: tr(t, 'editor.following', zh['editor.following']),
        remoteChanged: tr(t, 'editor.remoteChanged', zh['editor.remoteChanged']),
        loadDisk: tr(t, 'editor.loadDisk', zh['editor.loadDisk']),
        keepMine: tr(t, 'editor.keepMine', zh['editor.keepMine']),
        viewDirty: tr(t, 'editor.viewDirty', zh['editor.viewDirty']),
        save: tr(t, 'editor.save', zh['editor.save']),
        saving: tr(t, 'editor.saving', zh['editor.saving']),
        saved: tr(t, 'editor.saved', zh['editor.saved']),
        close: tr(t, 'editor.close', zh['editor.close']),
        loading: tr(t, 'editor.loading', zh['editor.loading']),
        hint: tr(t, 'editor.hint', zh['editor.hint']),
        dirty: tr(t, 'editor.dirty', zh['editor.dirty']),
        lines: tr(t, 'editor.lines', zh['editor.lines']),
        chars: tr(t, 'editor.chars', zh['editor.chars']),
        conflictText: tr(t, 'conflict.text', zh['conflict.text']),
        conflictReload: tr(t, 'conflict.reload', zh['conflict.reload']),
        conflictOverwrite: tr(t, 'conflict.overwrite', zh['conflict.overwrite']),
        confirmDiscard: tr(t, 'confirm.discard', zh['confirm.discard']),
        errorLoad: tr(t, 'error.load', zh['error.load']),
        errorSave: tr(t, 'error.save', zh['error.save']),
        retry: tr(t, 'error.retry', zh['error.retry']),
        histTitle: tr(t, 'history.title', zh['history.title']),
        histEmpty: tr(t, 'history.empty', zh['history.empty']),
        histLoading: tr(t, 'history.loading', zh['history.loading']),
        histBack: tr(t, 'history.back', zh['history.back']),
        histRestore: tr(t, 'history.restore', zh['history.restore']),
        restoreConfirm: tr(t, 'history.restoreConfirm', zh['history.restoreConfirm']),
        histClose: tr(t, 'history.close', zh['history.close']),
        histAiHint: tr(t, 'history.aiHint', zh['history.aiHint']),
      };
    }

    // ------------------------------------------------------------------
    // History panel: revision list → per-revision diff → restore. Reads the
    // same store the agent's md_edit_history tool reads.
    // ------------------------------------------------------------------
    function formatTime(iso) {
      try {
        const d = new Date(iso);
        const pad = (n) => String(n).padStart(2, '0');
        return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
      } catch { return String(iso); }
    }

    function DiffView({ diff }) {
      if (!diff) return h('div', { className: 'mdedit-center' }, '(no textual change)');
      const lines = diff.split('\n');
      return h('pre', { className: 'mdedit-diff' }, lines.map((line, i) => {
        const kind = line.startsWith('@@') ? 'hunk' : line.startsWith('+') ? 'add' : line.startsWith('-') ? 'del' : 'ctx';
        return h('span', { key: i, className: 'mdedit-diff-line', 'data-kind': kind }, line + '\n');
      }));
    }

    function HistoryPanel({ file, labels, onClose, onRestored }) {
      const [phase, setPhase] = useState('loading'); // loading | list | detail | error
      const [revisions, setRevisions] = useState([]);
      const [detail, setDetail] = useState(null);
      const [error, setError] = useState('');
      const [restoring, setRestoring] = useState(false);
      const mountedRef = useRef(true);
      useEffect(() => () => { mountedRef.current = false; }, []);

      const loadList = useCallback(async () => {
        setPhase('loading');
        try {
          const url = API_HISTORY + '?sessionId=' + encodeURIComponent(file.sessionId) + '&path=' + encodeURIComponent(file.path);
          const res = await fetch(url, { cache: 'no-store' });
          const data = await res.json().catch(() => ({}));
          if (!mountedRef.current) return;
          if (!data || data.ok !== true) {
            setError((data && (data.error || data.code)) || ('HTTP ' + res.status));
            setPhase('error');
            return;
          }
          setRevisions(data.revisions || []);
          setDetail(null);
          setPhase('list');
        } catch (err) {
          if (!mountedRef.current) return;
          setError(String((err && err.message) || err));
          setPhase('error');
        }
      }, [file.sessionId, file.path]);

      useEffect(() => { void loadList(); }, [loadList]);

      const openDetail = useCallback(async (id) => {
        setPhase('loading');
        try {
          const url = API_HISTORY + '?sessionId=' + encodeURIComponent(file.sessionId)
            + '&path=' + encodeURIComponent(file.path) + '&id=' + encodeURIComponent(id);
          const res = await fetch(url, { cache: 'no-store' });
          const data = await res.json().catch(() => ({}));
          if (!mountedRef.current) return;
          if (!data || data.ok !== true) {
            setError((data && (data.error || data.code)) || ('HTTP ' + res.status));
            setPhase('error');
            return;
          }
          setDetail(data.revision);
          setPhase('detail');
        } catch (err) {
          if (!mountedRef.current) return;
          setError(String((err && err.message) || err));
          setPhase('error');
        }
      }, [file.sessionId, file.path]);

      const restore = useCallback(async () => {
        if (detail === null || restoring) return;
        if (typeof window !== 'undefined' && !window.confirm(labels.restoreConfirm)) return;
        setRestoring(true);
        try {
          const res = await fetch(API_RESTORE, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ sessionId: file.sessionId, path: file.path, id: detail.id }),
          });
          const data = await res.json().catch(() => ({}));
          if (!mountedRef.current) return;
          if (data && data.ok === true) {
            onRestored();
            onClose();
            return;
          }
          setError((data && (data.error || data.code)) || ('HTTP ' + res.status));
          setPhase('error');
        } catch (err) {
          if (!mountedRef.current) return;
          setError(String((err && err.message) || err));
          setPhase('error');
        } finally {
          if (mountedRef.current) setRestoring(false);
        }
      }, [detail, restoring, labels, file.sessionId, file.path, onRestored, onClose]);

      const head = h('div', { className: 'mdedit-head' }, [
        h('span', { key: 't', className: 'mdedit-head-title' }, labels.histTitle),
        h('span', { key: 'g', className: 'mdedit-head-grow' }),
        phase === 'detail'
          ? h('button', {
            key: 'back', type: 'button', className: 'mdedit-ib',
            onClick: () => { void loadList(); },
          }, labels.histBack)
          : null,
        phase === 'detail' && detail !== null
          ? h('button', {
            key: 'restore', type: 'button', className: 'mdedit-ib', 'data-primary': 'true',
            disabled: restoring,
            onClick: () => { void restore(); },
          }, labels.histRestore)
          : null,
        h('button', {
          key: 'close', type: 'button', className: 'mdedit-ib',
          onClick: onClose, 'aria-label': labels.histClose, title: labels.histClose,
        }, [glyph(XMARK, 12), labels.histClose]),
      ]);

      const body = phase === 'loading'
        ? h('div', { className: 'mdedit-center' }, labels.histLoading)
        : phase === 'error'
          ? h('div', { className: 'mdedit-center' }, [
            h('span', { key: 'm' }, error + ' '),
            h('button', { key: 'r', type: 'button', className: 'mdedit-ib', onClick: () => { void loadList(); } }, labels.retry),
          ])
          : phase === 'detail' && detail !== null
            ? h(DiffView, { diff: detail.diff })
            : revisions.length === 0
              ? h('div', { className: 'mdedit-center' }, labels.histEmpty)
              : h('div', { className: 'mdedit-hist-list', role: 'list' }, revisions.map((rev) => h('button', {
                key: rev.id, type: 'button', className: 'mdedit-hist-row', role: 'listitem',
                onClick: () => { void openDetail(rev.id); },
              }, [
                h('span', { key: 't', className: 'mdedit-hist-time' }, formatTime(rev.at)),
                h('span', { key: 's', className: 'mdedit-hist-stats' }, [
                  h('span', { key: 'a', className: 'mdedit-hist-add' }, '+' + rev.added),
                  ' ',
                  h('span', { key: 'd', className: 'mdedit-hist-del' }, '-' + rev.removed),
                ]),
                h('span', { key: 'src', className: 'mdedit-hist-src' }, rev.source),
              ])));

      const note = h('div', { className: 'mdedit-hist-note' }, labels.histAiHint);

      return h('div', {
        className: 'mdedit-layer',
        'data-mdedit-history': true,
        onKeyDownCapture: (event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            onClose();
          }
        },
      }, [head, body, note]);
    }

    // ------------------------------------------------------------------
    // Editor overlay. Mounted inside the preview's content row (which is
    // position:relative), covering the rendered body while editing.
    // ------------------------------------------------------------------

    /**
     * Split a document into lines, remembering where each one starts. Every
     * offset the renderer hands back is a character position in the ORIGINAL
     * text, so find hits and outline anchors keep working on rendered output.
     * @param {string} text - the document.
     * @returns {{line:string, offset:number}[]}
     */
    function splitLinesWithOffsets(text) {
      const rows = [];
      let offset = 0;
      for (const line of String(text).split('\n')) {
        rows.push({ line, offset });
        offset += line.length + 1;
      }
      return rows;
    }

    const RE_HEADING = /^(#{1,6})[ \t]+(.*)$/;
    const RE_FENCE = /^\s*(```|~~~)/;
    const RE_HR = /^\s*(-{3,}|\*{3,}|_{3,})\s*$/;
    const RE_QUOTE = /^\s*>/;
    const RE_LIST = /^(\s*)([-*+]|\d+[.)])[ \t]+(.*)$/;

    /**
     * Block-level Markdown, enough for prose: headings, paragraphs, lists,
     * quotes, fenced code and rules. Inline syntax is left to the caller.
     * @param {string} text - the document.
     * @returns {object[]} blocks in document order.
     */
    function parseMarkdownBlocks(text) {
      const lines = splitLinesWithOffsets(text);
      const blocks = [];
      let index = 0;
      while (index < lines.length) {
        const { line, offset } = lines[index];
        if (/^\s*$/.test(line)) { index += 1; continue; }

        const fence = RE_FENCE.exec(line);
        if (fence !== null) {
          const marker = fence[1];
          const closer = new RegExp('^\\s*' + marker + '\\s*$');
          const body = [];
          let cursor = index + 1;
          while (cursor < lines.length && !closer.test(lines[cursor].line)) {
            body.push(lines[cursor].line);
            cursor += 1;
          }
          blocks.push({ kind: 'code', text: body.join('\n') });
          index = cursor + 1;
          continue;
        }

        const heading = RE_HEADING.exec(line);
        if (heading !== null) {
          blocks.push({
            kind: 'heading',
            level: heading[1].length,
            text: heading[2],
            offset: offset + heading[1].length + 1,
          });
          index += 1;
          continue;
        }

        if (RE_HR.test(line)) { blocks.push({ kind: 'hr' }); index += 1; continue; }

        if (RE_QUOTE.test(line)) {
          const items = [];
          while (index < lines.length && RE_QUOTE.test(lines[index].line)) {
            const match = /^\s*>[ \t]?(.*)$/.exec(lines[index].line);
            items.push({ text: match[1], offset: lines[index].offset + (lines[index].line.length - match[1].length) });
            index += 1;
          }
          blocks.push({ kind: 'quote', items });
          continue;
        }

        if (RE_LIST.test(line)) {
          const items = [];
          while (index < lines.length && RE_LIST.test(lines[index].line)) {
            const match = RE_LIST.exec(lines[index].line);
            items.push({
              text: match[3],
              offset: lines[index].offset + match[1].length + match[2].length + 1,
              marker: /\d/.test(match[2]) ? 'ol' : 'ul',
            });
            index += 1;
          }
          blocks.push({ kind: 'list', items });
          continue;
        }

        const parts = [];
        while (index < lines.length
          && !/^\s*$/.test(lines[index].line)
          && !RE_HEADING.test(lines[index].line)
          && !RE_FENCE.test(lines[index].line)
          && !RE_QUOTE.test(lines[index].line)
          && !RE_LIST.test(lines[index].line)
          && !RE_HR.test(lines[index].line)) {
          parts.push({ text: lines[index].line, offset: lines[index].offset });
          index += 1;
        }
        blocks.push({ kind: 'paragraph', parts });
      }
      return blocks;
    }

    /** One inline formatting pattern, in priority order (bold before italic). */
    const RE_INLINE = /(\*\*|__)([^\n]+?)\1|(\*|_)([^\n]+?)\3|`([^`\n]+)`|\[([^\]\n]+)\]\(([^)\s]+)\)/g;

    /**
     * Render a document as prose nodes.
     *
     * Every emitted text run carries its offset in the SOURCE, so find hits and
     * the outline anchor land on the right characters even though the syntax
     * marks themselves are gone.
     *
     * @param {string} text - the document.
     * @param {object} options - { h, matches, activeMatch, flashOffset, activeRef, flashRef }.
     * @returns {object[]} React nodes for the reading view.
     */
    function buildRenderedBlocks(text, options) {
      const { h, matches = [], activeMatch = 0, flashOffset = null } = options;
      const useHits = matches.length > 0 && matches.length <= 1200;

      const emitText = (raw, start) => {
        const end = start + raw.length;
        const parts = [];
        let cursor = start;
        for (const [index, hit] of (useHits ? matches : []).entries()) {
          if (hit.end <= start || hit.start >= end) continue;
          const from = Math.max(hit.start, start);
          const to = Math.min(hit.end, end);
          if (from > cursor) parts.push(raw.slice(cursor - start, from - start));
          parts.push(h('mark', {
            key: 'hit-' + from,
            className: 'mdedit-hit',
            'data-active': index === activeMatch ? 'true' : undefined,
            ref: index === activeMatch ? options.activeRef : undefined,
          }, raw.slice(from - start, to - start)));
          cursor = to;
        }
        if (flashOffset !== null && flashOffset >= start && flashOffset <= end) {
          if (flashOffset > cursor) parts.push(raw.slice(cursor - start, flashOffset - start));
          parts.push(h('span', { key: 'flash', ref: options.flashRef, className: 'mdedit-anchor' }, '\u200b'));
          cursor = flashOffset;
        }
        if (cursor < end) parts.push(raw.slice(cursor - start));
        return parts;
      };

      const inlineNodes = (raw, baseOffset) => {
        const out = [];
        let cursor = 0;
        RE_INLINE.lastIndex = 0;
        let match;
        while ((match = RE_INLINE.exec(raw)) !== null) {
          if (match.index > cursor) {
            out.push(...emitText(raw.slice(cursor, match.index), baseOffset + cursor));
          }
          const at = baseOffset + match.index;
          if (match[2] !== undefined) {
            out.push(h('strong', { key: 'b·' + at }, emitText(match[2], at + match[1].length)));
          } else if (match[4] !== undefined) {
            out.push(h('em', { key: 'i·' + at }, emitText(match[4], at + match[3].length)));
          } else if (match[5] !== undefined) {
            out.push(h('code', { key: 'c·' + at, className: 'mdedit-prose-code' }, emitText(match[5], at + 1)));
          } else if (match[6] !== undefined) {
            out.push(h('a', {
              key: 'a·' + at, href: match[7], target: '_blank', rel: 'noreferrer',
            }, emitText(match[6], at + 1)));
          }
          cursor = match.index + match[0].length;
        }
        if (cursor < raw.length) out.push(...emitText(raw.slice(cursor), baseOffset + cursor));
        return out;
      };

      return parseMarkdownBlocks(text).map((block, index) => {
        const key = block.kind + '·' + index;
        if (block.kind === 'code') {
          return h('pre', { key, className: 'mdedit-prose-pre' }, h('code', null, block.text));
        }
        if (block.kind === 'hr') return h('hr', { key, className: 'mdedit-prose-hr' });
        if (block.kind === 'heading') {
          return h('h' + block.level, { key, className: 'mdedit-prose-h' },
            inlineNodes(block.text, block.offset));
        }
        if (block.kind === 'quote') {
          return h('blockquote', { key, className: 'mdedit-prose-quote' },
            block.items.map((item, at) => h('p', { key: 'p' + at }, inlineNodes(item.text, item.offset))));
        }
        if (block.kind === 'list') {
          const ordered = block.items[0]?.marker === 'ol';
          return h(ordered ? 'ol' : 'ul', { key, className: 'mdedit-prose-list' },
            block.items.map((item, at) => h('li', { key: 'li' + at }, inlineNodes(item.text, item.offset))));
        }
        return h('p', { key, className: 'mdedit-prose-p' },
          block.parts.flatMap((part, at) => [
            ...(at === 0 ? [] : ['\n']),
            ...inlineNodes(part.text, part.offset),
          ]));
      });
    }

    /** Line height of `.mdedit-text` (13px font at 1.7). */
    const EDITOR_LINE_HEIGHT = 22;
    /** Horizontal padding shared by `.mdedit-text` and its highlight backdrop. */
    const EDITOR_PAD_X = 14;
    /** Stamped into the footer so a running build can be identified on sight. */
    const BUILD_TAG = 'b17';

    /** Scroll a container so the line holding `offset` sits mid-view. */
    function scrollToOffset(node, text, offset) {
      const lineIndex = text.slice(0, offset).split('\n').length - 1;
      node.scrollTop = Math.max(0, lineIndex * EDITOR_LINE_HEIGHT - node.clientHeight / 2);
    }

    /** Restore a remembered fraction of the scrollable range. */
    function applyScrollRatio(node, ratio) {
      if (node === null) return;
      const span = node.scrollHeight - node.clientHeight;
      if (span > 0) node.scrollTop = ratio * span;
    }

    /**
     * Extract the outline: ATX headings outside fenced code blocks.
     * @param {string} text - the document.
     * @returns {{level:number, title:string, offset:number}[]} headings in order.
     */
    function parseHeadings(text) {
      const rows = [];
      let offset = 0;
      let inFence = false;
      for (const line of String(text).split('\n')) {
        const fence = /^\s*(?:```|~~~)/.test(line);
        if (fence) {
          inFence = !inFence;
        } else if (!inFence) {
          const match = /^(#{1,6})[ \t]+(.*\S)[ \t]*$/.exec(line);
          if (match !== null) rows.push({ level: match[1].length, title: match[2], offset });
        }
        offset += line.length + 1;
      }
      return rows;
    }

    function EditorLayer({ file, getLabels, onClose, startInView }) {
      const labels = getLabels();
      const [phase, setPhase] = useState('loading'); // loading | ready | load-error
      // The dock opens files for READING: several agents may be rewriting the
      // same document, and landing in a textarea means you cannot follow it.
      // Editing is an explicit choice from here on.
      const [viewing, setViewing] = useState(startInView === true);
      // The reading surface renders Markdown by default; source is a toggle away
      // for when the raw text matters (front matter, tables, escaping).
      const [rendered, setRendered] = useState(true);
      // Snapshot of the document as of HEAD, shown in place of the working copy.
      const [gitView, setGitView] = useState(null);
      const [gitPhase, setGitPhase] = useState('idle');
      const [text, setText] = useState('');
      const [baseVersion, setBaseVersion] = useState(null);
      const [savedText, setSavedText] = useState('');
      const [status, setStatus] = useState({ kind: 'idle' }); // idle|saving|saved|error
      const [bar, setBar] = useState(null); // {kind:'conflict'|'error', message}
      const [loadError, setLoadError] = useState('');
      const [findOpen, setFindOpen] = useState(false);
      const [tocOpen, setTocOpen] = useState(false);
      const [flashOffset, setFlashOffset] = useState(null);
      const [query, setQuery] = useState('');
      const [activeMatch, setActiveMatch] = useState(0);
      const [remoteStale, setRemoteStale] = useState(false);
      const areaRef = useRef(null);
      const findInputRef = useRef(null);
      const activeMarkRef = useRef(null);
      const mountedRef = useRef(true);
      const composingRef = useRef(false);
      const viewingRef = useRef(startInView === true);
      viewingRef.current = viewing;
      useEffect(() => () => { mountedRef.current = false; }, []);
      // Copy resolves through the getter on every render; callbacks read the
      // ref so a locale switch never leaves them holding an expired snapshot.
      const labelsRef = useRef(labels);
      labelsRef.current = labels;
      const stateRef = useRef({});
      stateRef.current = { text, savedText, phase, status, baseVersion };

      const dirty = phase === 'ready' && text !== savedText;
      /** Live-following: the buffer is clean, so disk changes may land. */
      const following = phase === 'ready' && !dirty && status.kind !== 'saving';

      // Latest hit list for effects that must not re-run on every recompute.
      const explicitStepRef = useRef(false);

      // Find matches are plain offsets into the current text, recomputed when
      // either changes — so the 2s refresh keeps the hit list honest.
      const matches = useMemo(() => {
        if (query.length === 0) return [];
        const haystack = text.toLowerCase();
        const needle = query.toLowerCase();
        const found = [];
        let at = 0;
        for (;;) {
          const hit = haystack.indexOf(needle, at);
          if (hit < 0) break;
          found.push({ start: hit, end: hit + needle.length });
          at = hit + Math.max(1, needle.length);
        }
        return found;
      }, [text, query]);

      const matchesRef = useRef(matches);
      matchesRef.current = matches;

      // Auto-detected outline: the same parser the tests pin, so the panel and
      // the jump offsets can never disagree.
      const headings = useMemo(() => parseHeadings(text), [text]);

      // Scroll hand-off between the read view and the editor. Both elements are
      // scroll containers with different typography, so a fraction of the
      // scrollable range is the closest thing to "same place".
      const viewRef = useRef(null);
      const backdropRef = useRef(null);
      const flashMarkRef = useRef(null);
      const scrollRatioRef = useRef(0);
      const rememberScroll = useCallback((node) => {
        if (node === null) return;
        const span = node.scrollHeight - node.clientHeight;
        if (span > 0) scrollRatioRef.current = node.scrollTop / span;
      }, []);

      // A textarea cannot render <mark>. The highlight backdrop sits underneath
      // it with identical type metrics and transparent glyphs, so the marks show
      // through as background while the real text (and the caret) stay native.
      // The one thing that must be measured, not styled, is the scrollbar: the
      // textarea's gutter narrows its content box and would shift every wrap
      // point away from the backdrop's.
      const syncBackdrop = useCallback((area) => {
        const backdrop = backdropRef.current;
        if (area === null || backdrop === null) return;
        const gutter = area.offsetWidth - area.clientWidth;
        backdrop.style.paddingRight = (EDITOR_PAD_X + Math.max(0, gutter)) + 'px';
        backdrop.scrollTop = area.scrollTop;
        backdrop.scrollLeft = area.scrollLeft;
      }, []);

      // A shrinking hit list (file reloaded, query edited) must not strand the
      // cursor past the end.
      useEffect(() => {
        if (matches.length === 0) { if (activeMatch !== 0) setActiveMatch(0); return; }
        if (activeMatch >= matches.length) setActiveMatch(matches.length - 1);
      }, [matches, activeMatch]);

      // Reading: scroll the active hit to the middle of the view. Instant, not
      // smooth: this fires on every keystroke in the find box, and a smooth
      // animation there reads as the page drifting.
      useEffect(() => {
        if (!viewing || !findOpen) return;
        const node = activeMarkRef.current;
        if (node !== null && typeof node.scrollIntoView === 'function') {
          node.scrollIntoView({ block: 'center', behavior: 'auto' });
        }
      }, [viewing, findOpen, activeMatch, matches]);

      // Editing: the textarea is layered over a highlight backdrop, so the hit
      // is visible there too. This effect only keeps the CURSOR on the hit —
      // and never scrolls while the caret is the user's own (stealing the
      // document mid-keystroke is the bug this file already fixed twice).
      const revealActiveHit = useCallback(() => {
        const area = areaRef.current;
        const hit = matchesRef.current[activeMatch];
        if (area === null || hit === undefined) return;
        const focused = typeof document !== 'undefined' && document.activeElement === area;
        if (!focused) area.setSelectionRange(hit.start, hit.end);
        scrollToOffset(area, stateRef.current.text, hit.start);
        syncBackdrop(area);
      }, [activeMatch, syncBackdrop]);

      // Layout effect, not a passive one: the textarea is brand new after the
      // view→edit switch, and its content box has to be measurable before the
      // scroll is authoritative.
      useLayoutEffect(() => {
        if (viewing || !findOpen) return;
        const area = areaRef.current;
        if (area === null) return;
        const focused = typeof document !== 'undefined' && document.activeElement === area;
        if (focused && !explicitStepRef.current) return;
        explicitStepRef.current = false;
        revealActiveHit();
      }, [viewing, findOpen, activeMatch, query, revealActiveHit]);

      // Switching between the read view and the editor swaps a <pre> for a
      // <textarea>: a fresh element starts at scrollTop 0, so clicking 编辑 used
      // to throw the reader back to the top. Carry the position across, and when
      // find is showing a hit, land on that hit instead of on a fraction.
      const lastViewingRef = useRef(startInView === true);
      useLayoutEffect(() => {
        const was = lastViewingRef.current;
        lastViewingRef.current = viewing;
        if (was === viewing || phase !== 'ready') return undefined;
        if (!viewing && findOpen && matchesRef.current.length > 0) {
          revealActiveHit();
          return undefined;
        }
        const frame = requestAnimationFrame(() => {
          if (viewing) {
            const pre = viewRef.current;
            const node = activeMarkRef.current;
            if (findOpen && node !== null && typeof node.scrollIntoView === 'function') {
              node.scrollIntoView({ block: 'center', behavior: 'auto' });
            } else {
              applyScrollRatio(pre, scrollRatioRef.current);
            }
            return;
          }
          const area = areaRef.current;
          if (area === null) return;
          applyScrollRatio(area, scrollRatioRef.current);
          syncBackdrop(area);
        });
        return () => cancelAnimationFrame(frame);
      }, [viewing, phase, findOpen, revealActiveHit, syncBackdrop]);

      // Re-align the highlight backdrop after any paint that could move text:
      // new content, new query, or a resize that changes the wrap points.
      useEffect(() => {
        if (viewing) return undefined;
        const align = () => syncBackdrop(areaRef.current);
        align();
        // Layout settles one frame later when a scrollbar first appears.
        const frame = requestAnimationFrame(align);
        if (typeof window === 'undefined') return () => cancelAnimationFrame(frame);
        window.addEventListener('resize', align);
        return () => {
          cancelAnimationFrame(frame);
          window.removeEventListener('resize', align);
        };
      }, [viewing, text, query, activeMatch, matches.length, syncBackdrop]);

      const openGitLast = useCallback(async () => {
        setGitPhase('loading');
        setBar(null);
        try {
          const url = API_GIT + '?sessionId=' + encodeURIComponent(file.sessionId)
            + '&path=' + encodeURIComponent(file.path);
          const res = await fetch(url, { cache: 'no-store' });
          const data = await res.json().catch(() => ({}));
          if (!mountedRef.current) return;
          if (!data || data.ok !== true) {
            setBar({
              kind: 'error',
              message: labelsRef.current.gitLast + ': '
                + ((data && (data.error || data.code)) || ('HTTP ' + res.status)),
            });
            setGitPhase('idle');
            return;
          }
          setGitView({ text: data.text, commit: data.commit, date: data.date });
          setGitPhase('idle');
        } catch (error) {
          if (!mountedRef.current) return;
          setBar({ kind: 'error', message: labelsRef.current.gitLast + ': ' + String((error && error.message) || error) });
          setGitPhase('idle');
        }
      }, [file.sessionId, file.path]);

      const closeGitLast = useCallback(() => setGitView(null), []);

      const stepMatch = useCallback((delta) => {
        explicitStepRef.current = true;
        setActiveMatch((current) => {
          if (matches.length === 0) return 0;
          const next = (current + delta + matches.length) % matches.length;
          return next;
        });
      }, [matches.length]);

      /**
       * Jump to an outline heading. The read view scrolls to a temporary anchor
       * (exact, because wrapping makes line arithmetic imprecise); the editor
       * moves the caret there, which is what a text field can do honestly.
       */
      const jumpToHeading = useCallback((heading) => {
        setTocOpen(false);
        if (viewing) {
          setFlashOffset(heading.offset);
          return;
        }
        const area = areaRef.current;
        if (area === null) return;
        area.setSelectionRange(heading.offset, heading.offset);
        scrollToOffset(area, stateRef.current.text, heading.offset);
        syncBackdrop(area);
      }, [viewing, syncBackdrop]);

      // Scroll the anchor into place, then drop it so it cannot be re-targeted.
      useEffect(() => {
        if (!viewing || flashOffset === null) return undefined;
        const frame = requestAnimationFrame(() => {
          const node = flashMarkRef.current;
          if (node !== null && typeof node.scrollIntoView === 'function') {
            node.scrollIntoView({ block: 'start', behavior: 'auto' });
          }
          setFlashOffset(null);
        });
        return () => cancelAnimationFrame(frame);
      }, [viewing, flashOffset, text]);

      const openFind = useCallback(() => {
        setFindOpen(true);
        requestAnimationFrame(() => {
          if (findInputRef.current !== null) {
            findInputRef.current.focus();
            findInputRef.current.select();
          }
        });
      }, []);

      const closeFind = useCallback(() => {
        setFindOpen(false);
        setQuery('');
        if (!viewingRef.current && areaRef.current !== null) areaRef.current.focus();
      }, []);

      const load = useCallback(async () => {
        setPhase('loading');
        setBar(null);
        setStatus({ kind: 'idle' });
        try {
          const url = API_LOAD + '?sessionId=' + encodeURIComponent(file.sessionId) + '&path=' + encodeURIComponent(file.path);
          const res = await fetch(url, { cache: 'no-store' });
          const data = await res.json().catch(() => ({}));
          if (!data || data.ok !== true) {
            setLoadError((data && (data.error || data.code)) || ('HTTP ' + res.status));
            setPhase('load-error');
            return;
          }
          setText(data.text);
          setSavedText(data.text);
          setBaseVersion(data.version);
          setPhase('ready');
          if (!viewingRef.current) {
            requestAnimationFrame(() => { if (areaRef.current) areaRef.current.focus(); });
          }
        } catch (error) {
          setLoadError(String((error && error.message) || error));
          setPhase('load-error');
        }
      }, [file.sessionId, file.path]);

      useEffect(() => { void load(); }, [load]);

      // Push programmatic text changes (load, retry, a followed disk update)
      // into the uncontrolled textarea. A user keystroke already left the DOM in
      // sync, so this is a no-op then — which is exactly what keeps the caret
      // where it was.
      //
      // Assigning `.value` throws the scroll position away. While the file is
      // being edited by an agent, that means the reader is yanked back to the
      // top every couple of seconds — so put the scroll back where it was.
      useEffect(() => {
        const area = areaRef.current;
        if (area === null || viewing || composingRef.current) return;
        if (area.value === text) return;
        const start = area.selectionStart;
        const end = area.selectionEnd;
        const scrollTop = area.scrollTop;
        const scrollLeft = area.scrollLeft;
        area.value = text;
        const max = text.length;
        area.setSelectionRange(Math.min(start, max), Math.min(end, max));
        area.scrollTop = scrollTop;
        area.scrollLeft = scrollLeft;
        syncBackdrop(area);
      }, [text, viewing, syncBackdrop]);

      // Follow the file on disk whenever the buffer is CLEAN — in both modes.
      // The point is high-speed human/AI collaboration: an agent's rewrite shows
      // up while you are reading, and also while you are parked in the editor
      // with nothing typed yet. The moment you have unsaved changes the poll
      // stops, so a draft is never overwritten under the cursor.
      useEffect(() => {
        if (phase !== 'ready' || dirty || status.kind === 'saving') return undefined;
        let cancelled = false;
        const url = API_LOAD + '?sessionId=' + encodeURIComponent(file.sessionId)
          + '&path=' + encodeURIComponent(file.path);
        const tick = async () => {
          // Snapshot before the request: if anything changed meanwhile (a
          // keystroke, a save), the answer is stale and gets dropped.
          const before = stateRef.current;
          if (before.text !== before.savedText) return;
          const area = areaRef.current;
          const domValue = area === null ? null : area.value;
          try {
            const res = await fetch(url, { cache: 'no-store' });
            const data = await res.json().catch(() => ({}));
            if (cancelled || !mountedRef.current || !data || data.ok !== true) return;
            const now = stateRef.current;
            if (now.text !== now.savedText) return;
            if (area !== null && domValue !== null && area.value !== domValue) return;
            if (composingRef.current) return;
            setText(current => (current === data.text ? current : data.text));
            setSavedText(current => (current === data.text ? current : data.text));
            setBaseVersion(data.version);
          } catch { /* a failed poll keeps the last good view */ }
        };
        const timer = setInterval(tick, 2000);
        return () => { cancelled = true; clearInterval(timer); };
      }, [phase, dirty, status.kind, file.sessionId, file.path]);

      // While a draft exists the follow-poll is off, but the author still needs
      // to know the file moved underneath. Watch quietly and offer the pull;
      // never touch the draft automatically.
      useEffect(() => {
        if (phase !== 'ready' || !dirty) {
          if (remoteStale) setRemoteStale(false);
          return undefined;
        }
        let cancelled = false;
        const url = API_LOAD + '?sessionId=' + encodeURIComponent(file.sessionId)
          + '&path=' + encodeURIComponent(file.path);
        const tick = async () => {
          if (composingRef.current) return;
          try {
            const res = await fetch(url, { cache: 'no-store' });
            const data = await res.json().catch(() => ({}));
            if (cancelled || !mountedRef.current || !data || data.ok !== true) return;
            const now = stateRef.current;
            if (data.version !== now.baseVersion && data.text !== now.text) setRemoteStale(true);
          } catch { /* transient: keep the draft and try again next tick */ }
        };
        const timer = setInterval(tick, 3000);
        return () => { cancelled = true; clearInterval(timer); };
      }, [phase, dirty, remoteStale, file.sessionId, file.path]);

      const save = useCallback(async (force) => {
        const s = stateRef.current;
        if (s.phase !== 'ready' || s.status.kind === 'saving') return;
        setStatus({ kind: 'saving' });
        const sentText = s.text;
        try {
          const res = await fetch(API_SAVE, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              sessionId: file.sessionId,
              path: file.path,
              content: sentText,
              baseVersion,
              force: force === true,
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (!mountedRef.current) return data && data.ok === true;
          if (data && data.ok === true) {
            // Only the exact sent snapshot is durable; typing during the save
            // keeps the layer dirty.
            setSavedText(sentText);
            setBaseVersion(data.version);
            setBar(null);
            setStatus({ kind: 'saved' });
            // Clean again, so hand the surface back to the live read view: the
            // buffer is no longer "being edited", and following resumes.
            setViewing(true);
            return true;
          }
          if (data && data.code === 'conflict') {
            setBar({ kind: 'conflict', message: labelsRef.current.conflictText });
            setStatus({ kind: 'idle' });
            return false;
          }
          const message = (data && (data.error || data.code)) || ('HTTP ' + res.status);
          setBar({ kind: 'error', message: labelsRef.current.errorSave + ': ' + message });
          setStatus({ kind: 'error', message });
          return false;
        } catch (error) {
          if (!mountedRef.current) return false;
          const message = String((error && error.message) || error);
          setBar({ kind: 'error', message: labelsRef.current.errorSave + ': ' + message });
          setStatus({ kind: 'error', message });
          return false;
        }
      }, [file.sessionId, file.path, baseVersion]);

      const requestClose = useCallback(() => {
        const s = stateRef.current;
        // A save in flight owns the layer until it settles: closing now would
        // race the write and strand its result on an unmounted root.
        if (s.status.kind === 'saving') return;
        if (s.phase === 'ready' && s.text !== s.savedText) {
          if (typeof window !== 'undefined' && !window.confirm(labelsRef.current.confirmDiscard)) return;
        }
        onClose();
      }, [onClose]);

      // Ctrl+S saves, Ctrl+F finds; Esc unwinds one layer at a time (find bar,
      // then the editor). Capture on the layer so the host's page shortcuts do
      // not also fire.
      const onKeyDown = useCallback((event) => {
        if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 's') {
          event.preventDefault();
          event.stopPropagation();
          void save(false);
          return;
        }
        if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'f') {
          event.preventDefault();
          event.stopPropagation();
          openFind();
          return;
        }
        if (event.key === 'Escape') {
          if (gitView !== null) {
            event.preventDefault();
            event.stopPropagation();
            closeGitLast();
            return;
          }
          if (tocOpen) {
            event.preventDefault();
            event.stopPropagation();
            setTocOpen(false);
            return;
          }
          if (findOpen) {
            event.preventDefault();
            event.stopPropagation();
            closeFind();
            return;
          }
          // Esc closes only from the text area while editing; on a button it
          // stays native. A read-only view has no draft to lose, so it closes
          // from anywhere.
          if (!viewingRef.current && event.target !== areaRef.current) return;
          event.preventDefault();
          event.stopPropagation();
          requestClose();
        }
      }, [save, requestClose, openFind, closeFind, findOpen, tocOpen, gitView, closeGitLast]);

      // Tab inserts two spaces instead of leaving the editor. The textarea is
      // uncontrolled, so write the DOM first and mirror into state — otherwise
      // the sync effect would rewrite the value and move the caret.
      const onAreaKeyDown = useCallback((event) => {
        if (event.key !== 'Tab' || event.ctrlKey || event.metaKey || event.altKey) return;
        event.preventDefault();
        const area = event.currentTarget;
        const start = area.selectionStart;
        const end = area.selectionEnd;
        const next = area.value.slice(0, start) + '  ' + area.value.slice(end);
        area.value = next;
        area.selectionStart = area.selectionEnd = start + 2;
        setText(next);
      }, []);

      const lineCount = text.split('\n').length;
      const statusNode = status.kind === 'saving'
        ? h('span', { className: 'mdedit-status', 'data-kind': 'saving' }, labels.saving)
        : status.kind === 'saved'
          ? h('span', { className: 'mdedit-status', 'data-kind': 'saved' }, labels.saved)
          : dirty
            ? h('span', { className: 'mdedit-status', 'data-kind': 'dirty' }, labels.dirty)
            : following
              // Parked in the editor with nothing typed: the file is still being
              // followed, which is the normal state in a fast AI loop.
              ? h('span', { className: 'mdedit-status', 'data-kind': 'following' }, labels.following)
              : null;

      const head = h('div', { className: 'mdedit-head' }, gitView !== null
        ? [
          h('span', { key: 't', className: 'mdedit-head-title', title: file.path }, labels.gitBanner + ' · ' + (file.path.split('/').pop() || file.path)),
          h('span', { key: 'g', className: 'mdedit-head-grow' }),
          h('span', { key: 'm', className: 'mdedit-head-meta' },
            [gitView.commit, gitView.date].filter(Boolean).join(' · ') || 'HEAD'),
          h('button', {
            key: 'back', type: 'button', className: 'mdedit-ib', 'data-primary': 'true',
            onClick: closeGitLast,
          }, labels.gitBack),
          h('button', {
            key: 'close', type: 'button', className: 'mdedit-ib',
            onClick: requestClose, 'aria-label': labels.close, title: labels.close,
          }, [glyph(XMARK, 12), labels.close]),
        ].filter(Boolean)
        : viewing
        ? [
          h('span', { key: 't', className: 'mdedit-head-title', title: file.path }, labels.view + ' · ' + (file.path.split('/').pop() || file.path)),
          h('span', { key: 'g', className: 'mdedit-head-grow' }),
          phase === 'ready' ? h('span', { key: 'm', className: 'mdedit-head-meta' }, labels.lines + ' ' + lineCount) : null,
          phase === 'ready'
            ? h('button', {
              key: 'mode', type: 'button', className: 'mdedit-ib',
              title: rendered ? labels.renderHint : labels.view,
              onClick: () => setRendered((on) => !on),
            }, rendered ? labels.source : labels.rendered)
            : null,
          h('button', {
            key: 'git', type: 'button', className: 'mdedit-ib',
            disabled: phase !== 'ready' || gitPhase === 'loading',
            title: labels.gitLastTitle,
            onClick: () => { void openGitLast(); },
          }, gitPhase === 'loading' ? labels.loading : labels.gitLast),
          h('button', {
            key: 'edit', type: 'button', className: 'mdedit-ib', 'data-primary': 'true',
            disabled: phase !== 'ready',
            onClick: () => setViewing(false),
          }, labels.enterEdit),
          h('button', {
            key: 'close', type: 'button', className: 'mdedit-ib',
            onClick: requestClose, 'aria-label': labels.close, title: labels.close,
          }, [glyph(XMARK, 12), labels.close]),
        ].filter(Boolean)
        : [
          h('span', { key: 't', className: 'mdedit-head-title', title: file.path }, labels.title + ' · ' + (file.path.split('/').pop() || file.path)),
          h('span', { key: 'g', className: 'mdedit-head-grow' }),
          statusNode,
          h('button', {
            key: 'save', type: 'button', className: 'mdedit-ib', 'data-primary': 'true',
            disabled: phase !== 'ready' || status.kind === 'saving',
            // Nothing to write means the click is "I'm done here": fall back to
            // the read-only view instead of a no-op save.
            onClick: () => { if (dirty) void save(false); else setViewing(true); },
            title: dirty ? labels.save : labels.doneTitle,
          }, dirty ? labels.save : labels.done),
          h('button', {
            key: 'close', type: 'button', className: 'mdedit-ib',
            disabled: status.kind === 'saving',
            onClick: requestClose, 'aria-label': labels.close, title: labels.close,
          }, [glyph(XMARK, 12), labels.close]),
        ].filter(Boolean));

      const barNode = bar === null ? null : h('div', { className: 'mdedit-bar', 'data-kind': bar.kind }, [
        h('span', { key: 'm', className: 'mdedit-bar-grow' }, bar.message),
        bar.kind === 'conflict'
          ? h('button', {
            key: 'r', type: 'button', className: 'mdedit-ib',
            onClick: () => {
              const s = stateRef.current;
              // Reloading replaces the draft; ask before discarding edits.
              if (s.text !== s.savedText && typeof window !== 'undefined'
                && !window.confirm(labelsRef.current.confirmDiscard)) return;
              void load();
            },
          }, labels.conflictReload)
          : h('button', {
            key: 'r', type: 'button', className: 'mdedit-ib',
            onClick: () => { void load(); },
          }, labels.retry),
        bar.kind === 'conflict'
          ? h('button', {
            key: 'o', type: 'button', className: 'mdedit-ib',
            onClick: () => { void save(true); },
          }, labels.conflictOverwrite)
          : null,
      ]);

      // Highlighting needs real nodes, so both surfaces are composed from the
      // match offsets: the <pre> shows them directly, the editor renders them in
      // a transparent-glyph backdrop underneath the textarea. Only the read view
      // hands the active hit its ref (that is what scrollIntoView uses).
      const highlightNodes = (withActiveMark) => {
        // A one-character query can match thousands of times; wrapping every
        // one of them costs more than it explains, so fall back to plain text
        // (jumping still works — it uses the offsets, not the marks).
        const useHits = matches.length > 0 && matches.length <= 1200;
        if (!useHits && flashOffset === null) return text;
        const nodes = [];
        let cursor = 0;
        const at = useHits ? matches : [];
        for (const [index, hit] of at.entries()) {
          if (hit.start > cursor) nodes.push(text.slice(cursor, hit.start));
          nodes.push(h('mark', {
            key: 'hit-' + index,
            className: 'mdedit-hit',
            'data-active': index === activeMatch ? 'true' : undefined,
            ref: withActiveMark && index === activeMatch ? activeMarkRef : undefined,
          }, text.slice(hit.start, hit.end)));
          cursor = hit.end;
        }
        // Outline jump target: a zero-width anchor the browser can scroll to.
        if (flashOffset !== null && flashOffset >= cursor && flashOffset <= text.length) {
          if (flashOffset > cursor) nodes.push(text.slice(cursor, flashOffset));
          nodes.push(h('span', { key: 'flash', ref: flashMarkRef, className: 'mdedit-anchor' }, '\u200b'));
          cursor = flashOffset;
        }
        if (cursor < text.length) nodes.push(text.slice(cursor));
        return nodes;
      };

      const viewText = () => (text.length === 0 ? labels.viewDirty : highlightNodes(true));

      // Rendered reading view. Recomputed with the text, so an agent's rewrite
      // shows up formatted on the next poll. A parser failure must never blank
      // the panel: fall back to the source view instead.
      const renderedBody = useMemo(() => {
        if (!rendered) return null;
        try {
          return buildRenderedBlocks(text, {
            h,
            matches,
            activeMatch,
            flashOffset,
            activeRef: activeMarkRef,
            flashRef: flashMarkRef,
          });
        } catch (error) {
          console.error('[md-editor] markdown render failed, showing source:', error);
          return null;
        }
      }, [rendered, text, matches, activeMatch, flashOffset]);
      const showRendered = rendered && text.length > 0 && renderedBody !== null;

      // The committed snapshot renders through the same builder, so the reading
      // view looks identical whether you are looking at HEAD or the draft.
      const gitNodes = useMemo(() => {
        if (gitView === null) return null;
        try {
          return buildRenderedBlocks(gitView.text, {
            h, matches: [], activeMatch: 0, flashOffset: null,
          });
        } catch {
          return null;
        }
      }, [gitView]);

      // Non-blocking notice: the disk moved while a draft exists.
      const remoteBar = bar !== null || !remoteStale || !dirty ? null : h('div', {
        className: 'mdedit-bar', 'data-kind': 'info',
      }, [
        h('span', { key: 'm', className: 'mdedit-bar-grow' }, labels.remoteChanged),
        h('button', {
          key: 'load', type: 'button', className: 'mdedit-ib',
          onClick: () => {
            const s = stateRef.current;
            if (s.text !== s.savedText && typeof window !== 'undefined'
              && !window.confirm(labelsRef.current.confirmDiscard)) return;
            void load();
          },
        }, labels.loadDisk),
        h('button', {
          key: 'keep', type: 'button', className: 'mdedit-ib',
          onClick: () => setRemoteStale(false),
        }, labels.keepMine),
      ]);

      const body = gitView !== null
        ? (rendered && gitNodes !== null
          ? h('div', { className: 'mdedit-prose', tabIndex: 0 }, gitNodes)
          : h('pre', { className: 'mdedit-view' }, gitView.text))
        : phase === 'loading'
        ? h('div', { className: 'mdedit-center' }, labels.loading)
        : phase === 'load-error'
          ? h('div', { className: 'mdedit-center' }, [
            h('span', { key: 'm' }, labels.errorLoad + ': ' + loadError + ' '),
            h('button', { key: 'r', type: 'button', className: 'mdedit-ib', onClick: () => { void load(); } }, labels.retry),
          ])
          : viewing
            ? (showRendered
              ? h('div', {
                ref: viewRef,
                className: 'mdedit-prose',
                tabIndex: 0,
                'aria-label': labels.view + ' ' + file.path,
                onDoubleClick: () => setViewing(false),
                onScroll: (event) => rememberScroll(event.currentTarget),
              }, renderedBody)
              : h('pre', {
                ref: viewRef,
                className: 'mdedit-view',
                'data-empty': text.length === 0 ? 'true' : undefined,
                tabIndex: 0,
                'aria-label': labels.view + ' ' + file.path,
                onDoubleClick: () => setViewing(false),
                // Remember where the reader was: switching to the editor should not
                // cost them their place in a long draft.
                onScroll: (event) => rememberScroll(event.currentTarget),
              }, viewText()))
            : h('div', { className: 'mdedit-edit-wrap' }, [
              // Transparent-glyph mirror: only the marks' backgrounds show.
              h('div', {
                key: 'backdrop',
                ref: backdropRef,
                className: 'mdedit-backdrop',
                'aria-hidden': 'true',
              }, highlightNodes(false)),
              h('textarea', {
                key: 'area',
                ref: areaRef,
                onScroll: (event) => {
                  rememberScroll(event.currentTarget);
                  syncBackdrop(event.currentTarget);
                },
                className: 'mdedit-text',
                // UNCONTROLLED on purpose. A controlled value lets a stale render
                // (the dock re-renders whenever any session updates) write the
                // previous text back into the DOM mid-keystroke, which shows up as
                // the caret jumping and a backspace eating the wrong character.
                // The DOM owns the text while editing; the sync effect only writes
                // when the change came from outside (load, view switch).
                defaultValue: text,
                spellCheck: false,
                autoCapitalize: 'off',
                autoCorrect: 'off',
                wrap: 'soft',
                onChange: (event) => {
                  setText(event.target.value);
                  if (status.kind === 'saved') setStatus({ kind: 'idle' });
                  // Typing again clears a stale save-error bar; conflicts stay
                  // until resolved because they concern the disk, not the draft.
                  if (bar !== null && bar.kind === 'error') setBar(null);
                },
                onCompositionStart: () => { composingRef.current = true; },
                onCompositionEnd: (event) => {
                  composingRef.current = false;
                  setText(event.target.value);
                },
                onKeyDown: onAreaKeyDown,
                'aria-label': labels.title,
              }),
            ]);

      // Paste clipboard search onto the caret: openFind focuses and selects the
      // box, so Cmd/Ctrl+V works the way a browser find bar does.
      const findBar = !findOpen ? null : h('div', { className: 'mdedit-find' }, [
        h('input', {
          key: 'q',
          ref: findInputRef,
          className: 'mdedit-find-input',
          type: 'text',
          value: query,
          spellCheck: false,
          placeholder: labels.findPlaceholder,
          'aria-label': labels.find,
          onChange: (event) => { setQuery(event.target.value); setActiveMatch(0); },
          onKeyDown: (event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              stepMatch(event.shiftKey ? -1 : 1);
              return;
            }
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              closeFind();
            }
          },
        }),
        h('span', { key: 'c', className: 'mdedit-find-count' },
          query.length === 0 ? '' : matches.length === 0 ? labels.findNone : (activeMatch + 1) + '/' + matches.length),
        h('button', {
          key: 'prev', type: 'button', className: 'mdedit-ib mdedit-ib-mini',
          disabled: matches.length === 0,
          title: labels.findPrev, 'aria-label': labels.findPrev,
          onClick: () => stepMatch(-1),
        }, '↑'),
        h('button', {
          key: 'next', type: 'button', className: 'mdedit-ib mdedit-ib-mini',
          disabled: matches.length === 0,
          title: labels.findNext, 'aria-label': labels.findNext,
          onClick: () => stepMatch(1),
        }, '↓'),
        h('button', {
          key: 'x', type: 'button', className: 'mdedit-ib mdedit-ib-mini',
          title: labels.findClose, 'aria-label': labels.findClose,
          onClick: closeFind,
        }, '✕'),
      ]);

      // Outline: headings detected from the text itself, so it stays correct
      // while an agent rewrites the document underneath.
      const tocPanel = !tocOpen ? null : h('div', {
        className: 'mdedit-toc',
        role: 'navigation',
        'aria-label': labels.tocTitle,
      }, [
        h('div', { key: 'h', className: 'mdedit-toc-head' }, [
          h('span', { key: 't', className: 'mdedit-toc-title' }, labels.tocTitle),
          h('span', { key: 'g', className: 'mdedit-dock-grow' }),
          h('button', {
            key: 'x', type: 'button', className: 'mdedit-ib mdedit-ib-mini',
            onClick: () => setTocOpen(false),
            'aria-label': labels.tocClose, title: labels.tocClose,
          }, '✕'),
        ]),
        headings.length === 0
          ? h('div', { key: 'e', className: 'mdedit-toc-empty' }, labels.tocEmpty)
          : h('div', { key: 'l', className: 'mdedit-toc-list' }, headings.map((heading, index) => h('button', {
            key: 'toc-' + index,
            type: 'button',
            className: 'mdedit-toc-item',
            'data-level': String(heading.level),
            title: heading.title,
            onClick: () => jumpToHeading(heading),
          }, heading.title))),
      ]);

      const foot = h('div', { className: 'mdedit-foot' }, [
        h('span', { key: 'c' }, gitView !== null
          ? labels.gitBanner + ' · ' + gitView.text.split('\n').length + ' ' + labels.lines
          : lineCount + ' ' + labels.lines + ' · ' + text.length + ' ' + labels.chars),
        h('span', { key: 'g', className: 'mdedit-foot-grow' }),
        phase === 'ready' && gitView === null && headings.length > 0
          ? h('button', {
            key: 'toc', type: 'button', className: 'mdedit-foot-link',
            'data-open': tocOpen ? 'true' : undefined,
            onClick: () => setTocOpen((open) => !open), title: labels.tocTitle,
          }, '📑 ' + labels.toc + ' ' + headings.length)
          : null,
        phase === 'ready' && gitView === null
          ? h('button', {
            key: 'f', type: 'button', className: 'mdedit-foot-link',
            onClick: openFind, title: 'Ctrl+F',
          }, '🔍 ' + labels.find)
          : null,
        h('span', { key: 'h' }, gitView !== null
          ? labels.gitBack
          : viewing
            ? (rendered ? labels.renderHint : labels.viewHint)
            : following ? labels.followHint : labels.hint),
        // Build stamp: tells a stale browser bundle apart from a real bug.
        h('span', { key: 'b', className: 'mdedit-build', title: 'build' }, BUILD_TAG),
      ].filter(Boolean));

      return h('div', {
        className: 'mdedit-layer',
        'data-mdedit-layer': true,
        onKeyDownCapture: onKeyDown,
      }, [head, findBar, tocPanel, remoteBar, barNode, body, foot].filter(Boolean));
    }

    // ------------------------------------------------------------------
    // The header button (official actions seat). On click it finds the
    // preview root through its own DOM ancestry — the seat renders inside
    // the preview header — reads the tab's resource address from the root's
    // data-textpreview-url, and mounts the editor layer into the preview's
    // content row via a React portal-free approach: a sibling component
    // rendered by the same entry is not possible across seats, so the layer
    // is mounted with createRoot into the content row and cleaned up on close.
    // ------------------------------------------------------------------
    function EditButton(props) {
      const t = props.t;
      const absolutePath = props.absolutePath;
      const [editing, setEditing] = useState(false);
      const [historyOpen, setHistoryOpen] = useState(false);
      const mountRef = useRef(null); // { root, container }
      const histMountRef = useRef(null);
      const btnRef = useRef(null);
      const histBtnRef = useRef(null);

      // A getter, not a snapshot: the editor lives in its own React root and
      // resolves copy through this on every render, so a live locale switch
      // reaches it too.
      const labelsRef = useRef(null);
      labelsRef.current = () => editorLabelsOf(t);

      const unmountNow = useCallback((mount) => {
        // Deferred: React forbids synchronous unmount of one root during
        // another root's render/commit (tab switch, viewer change).
        setTimeout(() => {
          try { mount.root.unmount(); } catch { /* already gone */ }
          if (mount.container.parentNode) mount.container.parentNode.removeChild(mount.container);
        }, 0);
      }, []);

      const teardown = useCallback(() => {
        const mount = mountRef.current;
        mountRef.current = null;
        if (mount) unmountNow(mount);
        setEditing(false);
      }, [unmountNow]);

      const histTeardown = useCallback(() => {
        const mount = histMountRef.current;
        histMountRef.current = null;
        if (mount) unmountNow(mount);
        setHistoryOpen(false);
      }, [unmountNow]);

      // Clean up when the button itself unmounts (tab closed / viewer switched).
      useEffect(() => () => {
        const mount = mountRef.current;
        mountRef.current = null;
        if (mount) unmountNow(mount);
        const hist = histMountRef.current;
        histMountRef.current = null;
        if (hist) unmountNow(hist);
      }, [unmountNow]);

      /** Locate the preview root + content row from one of our buttons. */
      const locatePreview = useCallback((button) => {
        if (!button) return undefined;
        const root = button.closest('[data-textpreview-url]');
        if (!root) return undefined;
        const address = root.getAttribute('data-textpreview-url');
        const file = parseFileAddress(address);
        if (!file) return undefined;
        const content = root.querySelector('[data-textpreview-content]');
        if (!content) return undefined;
        return { file, content };
      }, []);

      const mountLayer = useCallback((content, element) => {
        const ReactDOM = require('react-dom/client');
        const container = document.createElement('div');
        container.setAttribute('data-mdedit-mount', '');
        container.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;min-height:0;';
        content.appendChild(container);
        const reactRoot = ReactDOM.createRoot(container);
        reactRoot.render(element);
        return { root: reactRoot, container };
      }, []);

      const open = useCallback(() => {
        if (mountRef.current) return;
        const located = locatePreview(btnRef.current);
        if (!located) return;
        // The editor covers the history panel; close it first.
        histTeardown();
        mountRef.current = mountLayer(located.content, h(EditorLayer, {
          file: located.file,
          getLabels: () => labelsRef.current(),
          onClose: teardown,
        }));
        setEditing(true);
      }, [locatePreview, mountLayer, teardown, histTeardown]);

      const openHistory = useCallback(() => {
        if (histMountRef.current) return;
        const located = locatePreview(histBtnRef.current);
        if (!located) return;
        // History replaces the editor layer; unsaved edits are guarded by the
        // editor's own close path, so only open when no editor is mounted.
        if (mountRef.current) return;
        histMountRef.current = mountLayer(located.content, h(HistoryPanel, {
          file: located.file,
          labels: labelsRef.current(),
          onClose: histTeardown,
          onRestored: () => { /* the preview's auto-refresh picks up the write */ },
        }));
        setHistoryOpen(true);
      }, [locatePreview, mountLayer, histTeardown]);

      if (typeof absolutePath !== 'string' || !isEditablePath(absolutePath)) return null;

      return h(React.Fragment, null, [
        h('button', {
          key: 'edit',
          ref: btnRef,
          type: 'button',
          className: 'mdedit-btn',
          'data-mdedit-edit': true,
          'aria-pressed': editing,
          title: tr(t, 'button.editTitle', zh['button.editTitle']),
          onClick: open,
        }, [glyph(PENCIL, 12), tr(t, 'button.edit', zh['button.edit'])]),
        h('button', {
          key: 'history',
          ref: histBtnRef,
          type: 'button',
          className: 'mdedit-btn',
          'data-mdedit-history-button': true,
          'aria-pressed': historyOpen,
          disabled: editing,
          title: tr(t, 'history.title', zh['history.title']),
          onClick: openHistory,
        }, [glyph(CLOCK, 12), tr(t, 'history.button', zh['history.button'])]),
      ]);
    }

    // ------------------------------------------------------------------
    // Cross-session file dock.
    //
    // Every session's right sidebar is its own world: a file you edited under
    // session A is unreachable while session B is in front. This dock lives in
    // the frame-wide `shell.overlay` seat instead — outside every session's
    // tree — and reads the edit-history index, which is global. Open it once
    // and every session's recently edited markdown is one click away, no
    // session switching.
    // ------------------------------------------------------------------
    const DOCK_STORE_KEY = 'dsh.md-editor.dock.v2';
    const DOCK_DEFAULT = { open: false, x: null, y: null, w: 560, h: 540, maximized: false };

    const dockStore = (() => {
      let state = { ...DOCK_DEFAULT };
      try {
        const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(DOCK_STORE_KEY) : null;
        if (raw) {
          const parsed = JSON.parse(raw);
          if (typeof parsed?.open === 'boolean') state.open = parsed.open;
          if (typeof parsed?.maximized === 'boolean') state.maximized = parsed.maximized;
          if (typeof parsed?.w === 'number' && parsed.w >= 360) state.w = parsed.w;
          if (typeof parsed?.h === 'number' && parsed.h >= 240) state.h = parsed.h;
          if (typeof parsed?.x === 'number') state.x = parsed.x;
          if (typeof parsed?.y === 'number') state.y = parsed.y;
        }
      } catch { /* private mode or corrupt value: keep defaults */ }
      const listeners = new Set();
      return {
        get: () => state,
        set: (patch) => {
          state = { ...state, ...patch };
          try {
            if (typeof localStorage !== 'undefined') localStorage.setItem(DOCK_STORE_KEY, JSON.stringify(state));
          } catch { /* persistence is best-effort */ }
          for (const listener of listeners) listener();
        },
        subscribe: (listener) => {
          listeners.add(listener);
          return () => { listeners.delete(listener); };
        },
      };
    })();

    function useDockStore() {
      const [state, setState] = useState(dockStore.get());
      useEffect(() => dockStore.subscribe(() => setState(dockStore.get())), []);
      return state;
    }

    const basenameOf = (path) => {
      const name = String(path).replaceAll('\\', '/').split('/').pop();
      return name === undefined || name === '' ? String(path) : name;
    };

    /** Last-resort session label when the catalog has no title yet. */
    const shortId = (id) => String(id ?? '—').slice(0, 8);

    /**
     * Cross-session file dock: a floating window belonging to the frame, not to
     * any one session. Mounted in `shell.overlay`; opening it once keeps every
     * session's recently edited markdown one click away, so reading a file from
     * another session no longer means switching conversations.
     */
    function FileDock({ t, useSessions }) {
      const dock = useDockStore();
      const [tab, setTab] = useState('recent');
      const [files, setFiles] = useState([]);
      const [phase, setPhase] = useState('loading');
      const [error, setError] = useState('');
      const [editing, setEditing] = useState(null);
      const [browseSession, setBrowseSession] = useState('');
      const [dirPath, setDirPath] = useState('.');
      const [entries, setEntries] = useState([]);
      const [browsePhase, setBrowsePhase] = useState('idle');
      const [browseError, setBrowseError] = useState('');
      const mountedRef = useRef(true);
      useEffect(() => () => { mountedRef.current = false; }, []);

      const byId = useSessions(state => state.byId);

      // Real conversations only: subagent children and blank drafts would just
      // add noise to a picker the user browses by name.
      const sessionList = useMemo(() => Object.values(byId ?? {})
        .filter(row => row?.origin !== 'subagent' && row?.blank !== true)
        .sort((left, right) => (right.updatedAt ?? 0) - (left.updatedAt ?? 0)), [byId]);

      const titleOfSession = useCallback((sessionId) => {
        const row = sessionId === null || sessionId === undefined ? undefined : byId?.[sessionId];
        return row?.displayTitle ?? shortId(sessionId);
      }, [byId]);

      const labels = useMemo(() => ({
        title: tr(t, 'dock.title', zh['dock.title']),
        recent: tr(t, 'dock.recent', zh['dock.recent']),
        browse: tr(t, 'dock.browse', zh['dock.browse']),
        empty: tr(t, 'dock.empty', zh['dock.empty']),
        loading: tr(t, 'dock.loading', zh['dock.loading']),
        close: tr(t, 'dock.close', zh['dock.close']),
        pickSession: tr(t, 'dock.pickSession', zh['dock.pickSession']),
        up: tr(t, 'dock.up', zh['dock.up']),
        noFiles: tr(t, 'dock.noFiles', zh['dock.noFiles']),
        refresh: tr(t, 'dock.refresh', zh['dock.refresh']),
        origin: tr(t, 'dock.origin', zh['dock.origin']),
        maximize: tr(t, 'dock.maximize', zh['dock.maximize']),
        restore: tr(t, 'dock.restore', zh['dock.restore']),
      }), [t]);

      const editorLabels = useMemo(() => editorLabelsOf(t), [t]);

      // The dock re-renders whenever ANY session updates (this very session
      // emits events constantly). Memoising the editor element makes React bail
      // out of that subtree, so a keystroke is never interleaved with an
      // unrelated session-list render.
      const closeEditor = useCallback(() => setEditing(null), []);
      const getEditorLabels = useCallback(() => editorLabels, [editorLabels]);
      const editorNode = useMemo(() => (editing === null ? null : h(EditorLayer, {
        file: editing,
        getLabels: getEditorLabels,
        // Open for reading: other agents may be rewriting this file right
        // now, so landing in a textarea would fight them.
        startInView: true,
        onClose: closeEditor,
      })), [editing, getEditorLabels, closeEditor]);

      const loadFiles = useCallback(async () => {
        setPhase('loading');
        setError('');
        try {
          const res = await fetch(API_FILES + '?limit=80', { cache: 'no-store' });
          const data = await res.json().catch(() => ({}));
          if (!mountedRef.current) return;
          if (!data || data.ok !== true) {
            setError('files: ' + ((data && (data.error || data.code)) || ('HTTP ' + res.status)));
            setPhase('error');
            return;
          }
          setFiles(Array.isArray(data.files) ? data.files : []);
          setPhase('ready');
        } catch (err) {
          if (!mountedRef.current) return;
          setError('files: ' + String((err && err.message) || err));
          setPhase('error');
        }
      }, []);

      const browse = useCallback(async (sessionId, path) => {
        if (typeof sessionId !== 'string' || sessionId.length === 0) return;
        if (typeof path !== 'string' || path.length === 0) return;
        setBrowsePhase('loading');
        setBrowseError('');
        try {
          const url = API_LIST + '?sessionId=' + encodeURIComponent(sessionId)
            + '&path=' + encodeURIComponent(path);
          const res = await fetch(url, { cache: 'no-store' });
          const data = await res.json().catch(() => ({}));
          if (!mountedRef.current) return;
          if (!data || data.ok !== true) {
            setBrowseError('list: ' + ((data && (data.error || data.code)) || ('HTTP ' + res.status)));
            setBrowsePhase('error');
            return;
          }
          setEntries(Array.isArray(data.entries) ? data.entries : []);
          setDirPath(path);
          setBrowsePhase('ready');
        } catch (err) {
          if (!mountedRef.current) return;
          setBrowseError('list: ' + String((err && err.message) || err));
          setBrowsePhase('error');
        }
      }, []);

      // Refresh what the visible tab shows; nothing loads while the dock is shut.
      useEffect(() => {
        if (!dock.open) return;
        if (tab === 'recent') void loadFiles();
      }, [dock.open, tab, loadFiles]);

      // A session picked for browsing starts at its workspace root.
      useEffect(() => {
        if (!dock.open || tab !== 'browse' || browseSession === '') return;
        void browse(browseSession, '.');
      }, [dock.open, tab, browseSession, browse]);

      // Escape closes, but never out from under an unsaved edit.
      useEffect(() => {
        if (!dock.open) return undefined;
        const onKey = (event) => {
          if (event.key !== 'Escape' || editing !== null) return;
          dockStore.set({ open: false });
        };
        document.addEventListener('keydown', onKey, true);
        return () => document.removeEventListener('keydown', onKey, true);
      }, [dock.open, editing]);

      /** Drag the title bar; the window keeps its size and remembers where it landed. */
      const startDrag = useCallback((event) => {
        if (dock.maximized) return;
        event.preventDefault();
        const startX = event.clientX;
        const startY = event.clientY;
        const originX = dock.x ?? Math.max(8, window.innerWidth - dock.w - 24);
        const originY = dock.y ?? Math.max(8, window.innerHeight - dock.h - 24);
        const move = (moveEvent) => {
          const x = Math.max(-dock.w + 120, Math.min(window.innerWidth - 80, originX + moveEvent.clientX - startX));
          const y = Math.max(0, Math.min(window.innerHeight - 40, originY + moveEvent.clientY - startY));
          dockStore.set({ x, y });
        };
        const up = () => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
      }, [dock.maximized, dock.x, dock.y, dock.w, dock.h]);

      /**
       * Resize from one of the four corners. The corner names both axes: a
       * left corner moves the window origin horizontally, a top corner moves it
       * vertically, so the grabbed corner stays under the pointer.
       */
      const startResize = useCallback((event, corner) => {
        if (dock.maximized) return;
        event.preventDefault();
        event.stopPropagation();
        const startX = event.clientX;
        const startY = event.clientY;
        const startW = dock.w;
        const startH = dock.h;
        const startLeft = dock.x ?? Math.max(8, window.innerWidth - dock.w - 24);
        const startTop = dock.y ?? Math.max(8, window.innerHeight - dock.h - 24);
        const west = corner === 'nw' || corner === 'sw';
        const north = corner === 'nw' || corner === 'ne';
        const move = (moveEvent) => {
          const dx = moveEvent.clientX - startX;
          const dy = moveEvent.clientY - startY;
          const patch = {};
          if (west) {
            const width = Math.max(360, Math.min(startW + startLeft, startW - dx));
            patch.w = width;
            patch.x = Math.max(0, startLeft + (startW - width));
          } else {
            patch.w = Math.max(360, Math.min(window.innerWidth - startLeft - 8, startW + dx));
          }
          if (north) {
            const height = Math.max(240, Math.min(startH + startTop, startH - dy));
            patch.h = height;
            patch.y = Math.max(0, startTop + (startH - height));
          } else {
            patch.h = Math.max(240, Math.min(window.innerHeight - startTop - 8, startH + dy));
          }
          dockStore.set(patch);
        };
        const up = () => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
          document.body.style.cursor = '';
        };
        document.body.style.cursor = west === north ? 'nwse-resize' : 'nesw-resize';
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
      }, [dock.maximized, dock.w, dock.h, dock.x, dock.y]);

      if (!dock.open) return null;

      const parentPathOf = (path) => {
        const normalized = String(path).replaceAll('\\', '/');
        const cut = normalized.lastIndexOf('/');
        if (cut <= 0) return '.';
        return normalized.slice(0, cut);
      };

      const frame = dock.maximized
        ? { left: 0, top: 0, width: '100vw', height: '100vh' }
        : {
          width: dock.w + 'px',
          height: dock.h + 'px',
          left: (dock.x ?? Math.max(8, window.innerWidth - dock.w - 24)) + 'px',
          top: (dock.y ?? Math.max(8, window.innerHeight - dock.h - 24)) + 'px',
        };

      const head = h('div', {
        className: 'mdedit-dock-head',
        onPointerDown: startDrag,
        onDoubleClick: () => dockStore.set({ maximized: !dock.maximized }),
        title: labels.title,
      }, [
        h('span', { key: 't', className: 'mdedit-dock-title' }, labels.title),
        h('span', { key: 'g', className: 'mdedit-dock-grow' }),
        h('button', {
          key: 'max', type: 'button', className: 'mdedit-ib',
          onClick: () => dockStore.set({ maximized: !dock.maximized }),
          'aria-label': dock.maximized ? labels.restore : labels.maximize,
          title: dock.maximized ? labels.restore : labels.maximize,
        }, dock.maximized ? '▣' : '▢'),
        h('button', {
          key: 'x', type: 'button', className: 'mdedit-ib',
          onClick: () => dockStore.set({ open: false }),
          'aria-label': labels.close, title: labels.close,
        }, [glyph(XMARK, 12)]),
      ]);

      const tabs = h('div', { className: 'mdedit-dock-tabs', role: 'tablist' }, [
        h('button', {
          key: 'recent', type: 'button', role: 'tab', className: 'mdedit-dock-tab',
          'aria-selected': tab === 'recent',
          onClick: () => setTab('recent'),
        }, labels.recent),
        h('button', {
          key: 'browse', type: 'button', role: 'tab', className: 'mdedit-dock-tab',
          'aria-selected': tab === 'browse',
          onClick: () => setTab('browse'),
        }, labels.browse),
      ]);

      let body;
      if (editing !== null) {
        body = editorNode;
      } else if (tab === 'recent') {
        body = phase === 'loading'
          ? h('div', { className: 'mdedit-dock-empty' }, labels.loading)
          : phase === 'error'
            ? h('div', { className: 'mdedit-dock-empty' }, [
              h('span', { key: 'm' }, error + ' '),
              h('button', { key: 'r', type: 'button', className: 'mdedit-ib', onClick: () => { void loadFiles(); } }, labels.refresh),
            ])
            : files.length === 0
              ? h('div', { className: 'mdedit-dock-empty' }, labels.empty)
              : h('div', { className: 'mdedit-dock-list' }, files.map(file => {
                // A row without a session cannot be resolved by the Host; keep
                // it visible but inert instead of offering a dead click.
                const addressable = typeof file.sessionId === 'string' && file.sessionId.length > 0;
                return h('button', {
                  key: file.path + ':' + String(file.sessionId),
                  type: 'button',
                  className: 'mdedit-dock-row',
                  disabled: !addressable,
                  title: addressable ? file.path : file.path + '（旧记录，缺少会话归属）',
                  onClick: () => {
                    if (!addressable) return;
                    setEditing({ sessionId: file.sessionId, path: file.path });
                  },
                }, [
                  h('span', { key: 'n', className: 'mdedit-dock-name' }, basenameOf(file.path)),
                  h('span', { key: 's', className: 'mdedit-dock-sub' },
                    labels.origin + ' ' + titleOfSession(file.sessionId) + ' · ' + file.revisions),
                ]);
              }));
      } else {
        const picker = h('div', { className: 'mdedit-dock-pick' }, [
          h('select', {
            key: 'sel',
            className: 'mdedit-dock-select',
            value: browseSession,
            onChange: (event) => { setBrowseSession(event.target.value); },
          }, [
            h('option', { key: '', value: '' }, labels.pickSession),
            ...sessionList.map(row => h('option', { key: row.id, value: row.id },
              row.displayTitle + (row.cwd ? ' — ' + basenameOf(row.cwd) : ''))),
          ]),
        ]);
        const crumb = browseSession === '' ? null : h('div', { className: 'mdedit-dock-crumb' }, [
          h('button', {
            key: 'up', type: 'button', className: 'mdedit-ib',
            disabled: dirPath === '.',
            onClick: () => { void browse(browseSession, parentPathOf(dirPath)); },
          }, '↑ ' + labels.up),
          h('span', { key: 'p', className: 'mdedit-dock-crumb-path', title: dirPath }, dirPath),
        ]);
        const listing = browseSession === ''
          ? h('div', { className: 'mdedit-dock-empty' }, labels.pickSession)
          : browsePhase === 'loading'
            ? h('div', { className: 'mdedit-dock-empty' }, labels.loading)
            : browsePhase === 'error'
              ? h('div', { className: 'mdedit-dock-empty' }, [
                h('span', { key: 'm' }, browseError + ' '),
                h('button', { key: 'r', type: 'button', className: 'mdedit-ib', onClick: () => { void browse(browseSession, dirPath); } }, labels.refresh),
              ])
              : entries.length === 0
                ? h('div', { className: 'mdedit-dock-empty' }, labels.noFiles)
                : h('div', { className: 'mdedit-dock-list' }, entries.map(entry => h('button', {
                  key: entry.name,
                  type: 'button',
                  className: 'mdedit-dock-row',
                  title: entry.name,
                  onClick: () => {
                    if (entry.type === 'directory') {
                      void browse(browseSession, dirPath === '.' ? entry.name : dirPath + '/' + entry.name);
                    } else {
                      setEditing({
                        sessionId: browseSession,
                        path: dirPath === '.' ? entry.name : dirPath + '/' + entry.name,
                      });
                    }
                  },
                }, [
                  h('span', { key: 'n', className: 'mdedit-dock-name' },
                    (entry.type === 'directory' ? '📁 ' : '📄 ') + entry.name),
                ])));
        body = h('div', { className: 'mdedit-dock-body' }, [picker, crumb, listing].filter(Boolean));
      }

      return h('aside', {
        className: 'mdedit-dock',
        'data-mdedit-dock': true,
        'data-maximized': dock.maximized ? 'true' : undefined,
        style: frame,
        'aria-label': labels.title,
      }, [
        ...['nw', 'ne', 'sw', 'se'].map(corner => h('button', {
          key: 'corner-' + corner,
          type: 'button',
          className: 'mdedit-dock-corner',
          'data-corner': corner,
          'aria-label': 'resize',
          tabIndex: -1,
          onPointerDown: (event) => startResize(event, corner),
        })),
        head,
        editing === null ? tabs : null,
        editing === null ? body : h('div', { className: 'mdedit-dock-body' }, body),
      ].filter(Boolean));
    }

    /**
     * Footer toggle for the dock. The host's foot passes `wide`; a collapsed
     * rail gets the glyph alone so the row keeps its height.
     */
    function DockToggle({ t, wide }) {
      const dock = useDockStore();
      const label = tr(t, 'dock.button', zh['dock.button']);
      const title = tr(t, 'dock.title', zh['dock.title']);
      return h('button', {
        type: 'button',
        className: 'mdedit-btn' + (wide === false ? ' mdedit-btn-icon' : ''),
        'data-mdedit-dock-toggle': true,
        'aria-pressed': dock.open,
        'aria-label': title,
        title,
        onClick: () => dockStore.set({ open: !dock.open }),
      }, wide === false ? [glyph(DOCK_ICON, 14)] : [glyph(DOCK_ICON, 12), label]);
    }

    function apply(ctx) {
      ensureStyles();
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'md-editor: dictionaries');
      ctx.slots.inject('sidebar.right.tab.document.actions', () => ctx.slots.register({
        name: 'sidebar.right.tab.document.actions',
        id: 'md-editor',
        order: 50,
        locale: NS,
      }, EditButton));
      // The cross-session dock: a footer toggle plus a frame-wide floating
      // window. Both are root-scope seats, so they outlive every session and
      // every session's recently edited files stay one click away.
      ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
        name: 'sidebar.footer.action',
        id: 'md-editor-dock',
        order: 20,
        locale: NS,
      }, DockToggle));
      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'md-editor-dock',
        order: 40,
        locale: NS,
      }, FileDock));
    }

    exports.apply = apply;
    exports.inject = ['slots', 'locale'];
    // Test hooks: pure helpers pinned by the smoke tests.
    exports.parseFileAddress = parseFileAddress;
    exports.isEditablePath = isEditablePath;
    exports.parseHeadings = parseHeadings;
    exports.parseMarkdownBlocks = parseMarkdownBlocks;
    exports.buildRenderedBlocks = buildRenderedBlocks;
    return module.exports;
  },
});