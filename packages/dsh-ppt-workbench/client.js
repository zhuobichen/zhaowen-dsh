/**
 * dsh-ppt-workbench · 浏览器半边（Swiss Style 皮肤）
 *
 * 照 PPT制作规范.md 九、视觉规范：
 *   标题栏 #1C2833 / 背景 #F4F6F6 / 正文 #2C3E50 / 强调 #2E86AB（单色）/ 辅助 #7F8C8D
 *   不用渐变、不用阴影、不用圆角；标题左对齐；越大越细、越小越粗
 * 数据从 /ppt-workbench/state 读，与 ppt_style 工具同一份。
 */
window.__ModuleLoader__.load({
  id: '@zhuobichen/dsh-ppt-workbench',
  factory(require) {
    var module = { exports: {} }
    var exports = module.exports

    const React = require('react')
    const h = React.createElement
    const TITLE = 'PPT 设计工作台'
    const API = '/ppt-workbench/state'

    const COPY = {
      kicker: 'PPT DESIGN WORKBENCH / 20 STYLES BY OCCASION',
      title: 'PPT 设计工作台',
      line: '20 种 deck 风格，按适用场合分组：学术会议 / 论文答辩 / 公司分享 / 晋升述职 / 路演 / 发布 / 教学 / 研报',
      hint: '点卡片看配色 / 字体 / 母版 / 标志 · 复制引用粘给 AI',
      repo: 'https://github.com/alchaincyf/huashu-design/blob/master/references/design-styles.md',
      repoLabel: 'huashu-design · PPT 风格库（20 种）',
    }

    let styleDone = false
    function useStyleOnce() {
      if (styleDone) return
      styleDone = true
      try {
        if (document.querySelector('style[data-pptwb]')) return
        const tag = document.createElement('style')
        tag.setAttribute('data-pptwb', '1')
        tag.textContent = `
          /* Swiss Style：无圆角、无阴影、无渐变；网格与留白说话 */
          .pp-wrap{--ink:#1C2833;--paper:#F4F6F6;--text:#2C3E50;--accent:#2E86AB;--muted:#7F8C8D;
            --line:#D5DBDB;display:flex;flex-direction:column;gap:16px;padding:22px 24px 48px;height:100%;overflow:auto;overflow-x:hidden;box-sizing:border-box;
            font-family:"Microsoft YaHei","Helvetica Neue",Arial,sans-serif;color:var(--text);
            background:var(--paper);}
          .pp-hero{border-top:6px solid var(--ink);padding:16px 0 14px;display:flex;flex-direction:column;gap:6px;}
          .pp-kicker{font-family:Arial,Helvetica,sans-serif;font-size:10px;letter-spacing:.22em;color:var(--muted);text-transform:uppercase;}
          .pp-title{font-size:32px;font-weight:300;letter-spacing:.01em;color:var(--ink);margin:2px 0 0;line-height:1.15;}
          .pp-line{font-size:13px;color:var(--text);line-height:1.6;}
          .pp-repo{display:flex;align-items:center;gap:8px;margin-top:4px;font-family:Arial,sans-serif;font-size:11px;}
          .pp-repo-k{letter-spacing:.16em;color:var(--muted);text-transform:uppercase;}
          .pp-repo a{color:var(--accent);text-decoration:none;border-bottom:1px solid var(--accent);}
          .pp-repo a:hover{color:var(--ink);border-bottom-color:var(--ink);}
          .pp-metrics{display:flex;gap:22px;flex-wrap:wrap;margin-top:8px;border-top:1px solid var(--line);padding-top:10px;}
          .pp-metric{display:flex;flex-direction:column;gap:1px;}
          .pp-metric b{font-family:Arial,Helvetica,sans-serif;font-size:20px;font-weight:700;color:var(--accent);line-height:1;}
          .pp-metric span{font-size:10px;letter-spacing:.14em;color:var(--muted);text-transform:uppercase;}
          /* 层切换：直角块，选中填强调色 */
          .pp-tabs{display:flex;gap:0;flex-wrap:wrap;border:1px solid var(--ink);}
          .pp-tab{font-size:13px;font-weight:400;padding:8px 16px;border:0;border-right:1px solid var(--line);background:transparent;color:var(--text);cursor:pointer;font-family:inherit;}
          .pp-tab:last-child{border-right:0;}
          .pp-tab:hover{background:#E8EDED;}
          .pp-tab-on{background:var(--ink);color:#fff;font-weight:700;}
          .pp-tab-n{font-family:Arial,Helvetica,sans-serif;font-size:10px;opacity:.62;margin-left:5px;}
          .pp-hint{font-size:11.5px;color:var(--muted);letter-spacing:.02em;}
          /* 卡片：1px 实线，无圆角无阴影，hover 只换边色 */
          .pp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(272px,100%),1fr));gap:1px;background:var(--line);border:1px solid var(--line);}
          .pp-card{background:#fff;cursor:pointer;text-align:left;font:inherit;color:inherit;border:0;padding:0;display:flex;flex-direction:column;
            transition:outline-color .12s;}
          .pp-card:hover{outline:2px solid var(--accent);outline-offset:-2px;}
          .pp-visual{width:100%;aspect-ratio:16/9;overflow:hidden;background:var(--ink);position:relative;display:flex;align-items:center;justify-content:center;}
          .pp-visual img{width:100%;height:100%;object-fit:cover;display:block;}
          .pp-visual-tag{position:absolute;left:0;top:0;background:var(--ink);color:#fff;font-family:Arial,sans-serif;font-size:9px;letter-spacing:.14em;padding:3px 7px;text-transform:uppercase;}
          .pp-body{padding:11px 13px 13px;display:flex;flex-direction:column;gap:5px;flex:1;}
          .pp-name{font-size:13.5px;font-weight:700;line-height:1.4;color:var(--ink);}
          .pp-oneline{font-size:11.5px;line-height:1.55;color:var(--text);}
          .pp-tags{display:flex;gap:4px;flex-wrap:wrap;margin-top:auto;padding-top:6px;}
          .pp-tag{font-size:9.5px;letter-spacing:.04em;padding:1px 6px;border:1px solid var(--line);color:var(--muted);}
          .pp-empty{border:1px solid var(--line);padding:18px;font-size:12.5px;color:var(--muted);background:#fff;}
          /* 详情弹层 */
          .pp-modal{position:fixed;inset:0;z-index:9000;background:rgba(28,40,51,.72);display:flex;align-items:center;justify-content:center;padding:24px;}
          .pp-modal-card{background:#fff;border-top:6px solid var(--ink);width:min(1000px,100%);max-height:88vh;overflow:auto;padding:20px 22px;display:flex;flex-direction:column;gap:14px;}
          .pp-modal-head{display:flex;align-items:flex-start;gap:10px;}
          .pp-modal-head b{font-size:19px;font-weight:700;color:var(--ink);line-height:1.3;}
          .pp-origin{font-family:Arial,sans-serif;font-size:9.5px;letter-spacing:.1em;text-transform:uppercase;padding:1px 7px;border:1px solid var(--ink);color:var(--ink);white-space:nowrap;}
          .pp-two{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:18px;align-items:start;}
          @media(max-width:700px){.pp-two{grid-template-columns:1fr}}
          .pp-two img{width:100%;display:block;border:1px solid var(--line);}
          .pp-swatch{width:100%;aspect-ratio:16/9;border:1px solid var(--line);}
          .pp-sec{font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:var(--muted);border-bottom:1px solid var(--line);padding-bottom:4px;margin-bottom:6px;}
          .pp-ul{margin:0;padding-left:16px;font-size:12.5px;line-height:1.85;color:var(--text);}
          .pp-howto{font-size:12px;line-height:1.65;color:var(--text);background:var(--paper);border-left:3px solid var(--accent);padding:8px 11px;}
          .pp-pre{white-space:pre-wrap;word-break:break-word;font-family:Consolas,"Courier New",monospace;font-size:11.5px;line-height:1.65;background:var(--paper);border:1px solid var(--line);padding:11px 13px;color:var(--ink);margin:0;}
          .pp-btn{font-family:inherit;font-size:12.5px;padding:7px 15px;border:1px solid var(--ink);background:#fff;color:var(--ink);cursor:pointer;}
          .pp-btn:hover{background:var(--ink);color:#fff;}
          .pp-btn-primary{background:var(--accent);border-color:var(--accent);color:#fff;}
          .pp-btn-primary:hover{background:#256F8D;}
          .pp-close{width:30px;height:30px;flex:0 0 auto;border:1px solid var(--ink);background:#fff;color:var(--ink);cursor:pointer;font-size:15px;line-height:1;}
          .pp-close:hover{background:var(--ink);color:#fff;}
          .pp-src{font-size:11px;color:var(--muted);word-break:break-all;}
          .pp-colors{display:flex;gap:1px;flex-wrap:wrap;margin-top:8px;border:1px solid var(--line);}
          .pp-color{flex:1;min-width:72px;display:flex;flex-direction:column;gap:2px;padding:6px 8px;background:#fff;}
          .pp-color span{display:block;height:14px;border:1px solid var(--line);}
          .pp-color em{font-style:normal;font-size:9.5px;color:var(--muted);}
          .pp-color code{font-family:Arial,sans-serif;font-size:10px;color:var(--ink);}
          .pp-fontline{font-size:11px;color:var(--text);margin-top:6px;line-height:1.5;}
          .pp-picks{display:flex;flex-direction:column;gap:1px;border:1px solid var(--line);}
          .pp-pick{text-align:left;font:inherit;font-size:12px;padding:7px 10px;border:0;border-bottom:1px solid var(--line);background:#fff;cursor:pointer;color:var(--ink);}
          .pp-pick:last-child{border-bottom:0;}
          .pp-pick:hover{background:var(--paper);color:var(--accent);}
          .pp-toast{position:fixed;left:50%;transform:translateX(-50%);bottom:26px;z-index:9600;background:var(--ink);color:#fff;font-size:12px;padding:8px 18px;letter-spacing:.04em;}
        `
        document.head.appendChild(tag)
      } catch (e) { /* 样式失败不影响功能 */ }
    }

    function copyText(t) {
      try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(() => true, () => false) } catch (e) {}
      return Promise.resolve(false)
    }

    function Visual(entry) {
      if (typeof entry.cover === 'string' && entry.cover !== '') {
        return h('div', { className: 'pp-visual' },
          h('img', { src: '/ppt-workbench/cover/' + encodeURIComponent(entry.id), alt: '' }),
          h('span', { className: 'pp-visual-tag' }, entry.kind === 'image' ? 'IMAGE' : 'FILE'),
        )
      }
      const sw = entry.swatch || { a: '#1C2833', b: '#2E86AB' }
      return h('div', { className: 'pp-visual', style: { background: sw.a } },
        h('div', { style: { position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(' + (sw.accent || '#2E86AB') + '33 1px, transparent 1px), linear-gradient(90deg,' + (sw.accent || '#2E86AB') + '33 1px, transparent 1px)', backgroundSize: '22px 22px' } }),
        h('span', { className: 'pp-visual-tag' }, 'SPEC'),
      )
    }

    function Workbench() {
      useStyleOnce()
      const [state, setState] = React.useState(null)
      const [err, setErr] = React.useState('')
      const [layerId, setLayerId] = React.useState('')
      const [openId, setOpenId] = React.useState('')
      const [toast, setToast] = React.useState('')

      React.useEffect(() => {
        fetch(API, { cache: 'no-store' }).then((r) => r.json()).then((j) => {
          if (!j || j.ok !== true) { setErr((j && j.error) || '状态接口异常'); return }
          setErr(''); setState(j)
        }).catch((e) => setErr(String((e && e.message) || e)))
      }, [])

      const copy = (t, what) => copyText(t).then((ok) => {
        setToast(ok ? what + ' 已复制' : '复制被拦了：手动选中那段')
        setTimeout(() => setToast(''), 2400)
      })

      const layers = (state && state.layers) || []
      const layer = layers.find((l) => l.id === layerId) || layers[0] || null
      const entries = layer ? layer.entries : []
      const open = (function () {
        for (const l of layers) { const e = l.entries.find((x) => x.id === openId); if (e) return e }
        return null
      })()
      const layerNameOf = (id) => { for (const l of layers) if (l.entries.some((e) => e.id === id)) return l.name; return '' }
      const entryById = (id) => { for (const l of layers) { const e = l.entries.find((x) => x.id === id); if (e) return e } return null }
      const refText = (e) => [
        `用 PPT 设计工作台里的「${e.name}」（${layerNameOf(e.id)} · ${e.id}），按这个来。`,
        (function () { const s = (e.sources || [])[0]; return s ? (s.url || s.path || '') : '' })(),
        `要看完整规格：ppt_style op=get ${e.id}`,
      ].filter(Boolean).join('\n')

      return h('div', { className: 'pp-wrap' },
        h('div', { className: 'pp-hero' },
          h('div', { className: 'pp-kicker' }, COPY.kicker),
          h('div', { className: 'pp-title' }, COPY.title),
          h('div', { className: 'pp-line' }, COPY.line),
          h('div', { className: 'pp-repo' },
            h('span', { className: 'pp-repo-k' }, 'SOURCE'),
            h('a', { href: COPY.repo, target: '_blank', rel: 'noreferrer' }, COPY.repoLabel),
          ),
          h('div', { className: 'pp-metrics' },
            h('div', { className: 'pp-metric' }, h('b', null, String(layers.length)), h('span', null, 'LAYERS')),
            h('div', { className: 'pp-metric' }, h('b', null, String(state ? state.total : 0)), h('span', null, 'ENTRIES')),
            h('div', { className: 'pp-metric' }, h('b', null, 'AI'), h('span', null, 'ppt_style')),
          ),
        ),

        err ? h('div', { className: 'pp-empty' }, '接口报错：' + err) : null,
        !state ? h('div', { className: 'pp-empty' }, '加载中…') : null,

        h('div', { className: 'pp-tabs' },
          layers.map((l) => h('button', {
            key: l.id, type: 'button',
            className: 'pp-tab' + (layer && layer.id === l.id ? ' pp-tab-on' : ''),
            onClick: () => setLayerId(l.id), title: l.hint,
          }, l.name, h('span', { className: 'pp-tab-n' }, String(l.entries.length)))),
        ),
        layer ? h('div', { className: 'pp-hint' }, layer.hint + ' · ' + COPY.hint) : null,

        h('div', { className: 'pp-grid' },
          entries.map((e) => h('div', {
            key: e.id, role: 'button', tabIndex: 0, className: 'pp-card',
            onClick: () => setOpenId(e.id),
            onKeyDown: (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); setOpenId(e.id) } },
          },
            Visual(e),
            h('div', { className: 'pp-body' },
              h('div', { className: 'pp-name' }, e.name),
              h('div', { className: 'pp-oneline' }, e.oneLine),
              h('div', { className: 'pp-tags' }, (e.tags || []).map((t) => h('span', { key: t, className: 'pp-tag' }, t))),
            ),
          )),
        ),
        entries.length === 0 ? h('div', { className: 'pp-empty' }, '这一层还没有条目。') : null,

        open ? h('div', { className: 'pp-modal', onClick: (ev) => { if (ev.target === ev.currentTarget) setOpenId('') } },
          h('div', { className: 'pp-modal-card' },
            h('div', { className: 'pp-modal-head' },
              h('div', { style: { flex: 1, minWidth: 0 } },
                h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
                  h('b', null, open.name),
                  h('span', { className: 'pp-origin' }, layerNameOf(open.id)),
                ),
                h('div', { style: { fontSize: 12, color: 'var(--muted)', marginTop: 4 } }, open.oneLine),
              ),
              h('button', { className: 'pp-close', onClick: () => setOpenId(''), title: '关闭' }, '×'),
            ),

            h('div', { className: 'pp-two' },
              h('div', null,
                typeof open.cover === 'string' && open.cover !== ''
                  ? h('img', { src: '/ppt-workbench/cover/' + encodeURIComponent(open.id), alt: '' })
                  : h('div', { className: 'pp-swatch', style: { background: (open.swatch && open.swatch.a) || '#1C2833' } }),
                open.style && open.style.colors ? h('div', { className: 'pp-colors' },
                  [['底', open.style.colors.bg], ['字', open.style.colors.ink], ['强调', open.style.colors.accent], ['网格', open.style.colors.border]].map(function (p, i) {
                    return h('div', { key: i, className: 'pp-color', title: p[0] + ' ' + p[1] },
                      h('span', { style: { background: p[1] } }),
                      h('em', null, p[0]),
                      h('code', null, p[1]),
                    )
                  }),
                ) : null,
                open.style && open.style.font ? h('div', { className: 'pp-fontline' }, '字体：' + open.style.font) : null,
                h('div', { className: 'pp-src', style: { marginTop: 6 } }, open.source),
              ),
              h('div', null,
                (open.picks && open.picks.length > 0) ? h('div', { style: { marginBottom: 12 } },
                  h('div', { className: 'pp-sec' }, '推荐风格（点开看）'),
                  h('div', { className: 'pp-picks' },
                    open.picks.map(function (pid, i) {
                      const pe = entryById(pid)
                      return h('button', {
                        key: pid, type: 'button', className: 'pp-pick', title: pid,
                        onClick: function () { setOpenId(pid) },
                      }, pe ? pe.name : pid)
                    }),
                  ),
                ) : null,
                h('div', { className: 'pp-sec' }, '要点'),
                h('ul', { className: 'pp-ul' }, (open.bullets || []).map((b, i) => h('li', { key: i }, b))),
                h('div', { className: 'pp-sec', style: { marginTop: 12 } }, '怎么用'),
                h('div', { className: 'pp-howto' }, open.howto),
              ),
            ),

            open.body ? h('div', null,
              h('div', { className: 'pp-sec' }, '完整提示词'),
              h('pre', { className: 'pp-pre' }, open.body),
            ) : null,

            (open.files && open.files.length) ? h('div', null,
              h('div', { className: 'pp-sec' }, '文件'),
              h('ul', { className: 'pp-ul' }, open.files.map((f, i) => h('li', { key: i }, f))),
            ) : null,

            (open.sources && open.sources.length) ? h('div', null,
              h('div', { className: 'pp-sec' }, '原始材料'),
              open.sources.map((s, i) => h('div', { key: i, className: 'pp-src' }, s.label + '：' + (s.url || s.path))),
            ) : null,

            h('div', null,
              h('div', { className: 'pp-sec' }, '引用给 AI'),
              h('pre', { className: 'pp-pre' }, refText(open)),
            ),
            h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
              h('button', { className: 'pp-btn pp-btn-primary', onClick: () => copy(refText(open), '引用') }, '复制引用'),
              h('button', { className: 'pp-btn', onClick: () => setOpenId('') }, '关闭'),
            ),
          ),
        ) : null,

        toast ? h('div', { className: 'pp-toast' }, toast) : null,
      )
    }

    function apply(ctx) {
      ctx.slots.inject('conversation.view', () => ctx.slots.register({
        name: 'conversation.view', id: 'ppt-workbench', order: 24, label: () => TITLE,
      }, Workbench))
    }

    exports.name = 'dsh-ppt-workbench'
    exports.inject = ['slots']
    exports.apply = apply

    return module.exports
  },
})
