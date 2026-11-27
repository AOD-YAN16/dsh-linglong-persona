/**
 * Client half of the Linglong persona bundle: a settings page that edits the
 * persona file through the Host route `/linglong-persona`.
 *
 * The page is one tab inside Settings › Plugins. It owns no persona logic — the
 * Host plugin reads the file and injects it — so saving here is exactly the same
 * operation as editing the markdown file by hand.
 */
window.__ModuleLoader__.load({
  // Must equal the package name exactly, or the settings tab never mounts.
  id: 'dsh-linglong-persona',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const styles = {
      page: {
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
        padding: '24px',
        maxWidth: '820px',
        color: 'var(--dsw-alias-label-primary)',
      },
      title: { margin: 0, fontSize: '16px', fontWeight: 600, lineHeight: 1.4 },
      hint: { margin: 0, fontSize: '12px', lineHeight: 1.6, color: 'var(--dsw-alias-label-secondary)' },
      path: {
        margin: 0,
        fontFamily: 'ui-monospace, SFMono-Regular, Consolas, monospace',
        fontSize: '11px',
        lineHeight: 1.5,
        color: 'var(--dsw-alias-label-secondary)',
        wordBreak: 'break-all',
      },
      editor: {
        width: '100%',
        minHeight: '360px',
        boxSizing: 'border-box',
        padding: '12px 14px',
        borderRadius: '8px',
        border: '1px solid var(--dsw-alias-border-l1)',
        background: 'var(--dsw-alias-bg-layer-1)',
        color: 'var(--dsw-alias-label-primary)',
        fontFamily: 'inherit',
        fontSize: '13px',
        lineHeight: 1.75,
        resize: 'vertical',
        outline: 'none',
      },
      row: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' },
      button: {
        padding: '6px 14px',
        borderRadius: '6px',
        border: '1px solid var(--dsw-alias-border-l2)',
        background: 'var(--dsw-alias-bg-layer-1)',
        color: 'var(--dsw-alias-label-primary)',
        fontSize: '12px',
        lineHeight: 1.5,
        cursor: 'pointer',
      },
      primary: {
        padding: '6px 14px',
        borderRadius: '6px',
        border: '1px solid var(--dsw-alias-brand-primary)',
        background: 'var(--dsw-alias-brand-primary)',
        color: '#ffffff',
        fontSize: '12px',
        lineHeight: 1.5,
        cursor: 'pointer',
      },
      status: { fontSize: '12px', lineHeight: 1.5 },
    }

    /** Map a status kind to its theme colour. */
    function statusColor(kind) {
      if (kind === 'error') return 'var(--dsw-alias-state-error-primary)'
      if (kind === 'ok') return 'var(--dsw-alias-state-success-primary)'
      return 'var(--dsw-alias-label-secondary)'
    }

    function PersonaPage() {
      const [text, setText] = React.useState('')
      const [path, setPath] = React.useState('')
      const [loading, setLoading] = React.useState(true)
      const [busy, setBusy] = React.useState(false)
      const [status, setStatus] = React.useState({ kind: 'idle', message: '' })

      const load = React.useCallback(async () => {
        setLoading(true)
        setStatus({ kind: 'idle', message: '' })
        try {
          const response = await fetch('/linglong-persona', { headers: { accept: 'application/json' } })
          const payload = await response.json()
          if (!response.ok) throw new Error(payload && payload.error ? payload.error : '读取失败')
          setText(typeof payload.text === 'string' ? payload.text : '')
          setPath(typeof payload.path === 'string' ? payload.path : '')
        } catch (error) {
          setStatus({ kind: 'error', message: '读取失败：' + String((error && error.message) || error) })
        } finally {
          setLoading(false)
        }
      }, [])

      React.useEffect(() => { load() }, [load])

      const save = React.useCallback(async (next) => {
        setBusy(true)
        setStatus({ kind: 'idle', message: '保存中…' })
        try {
          const response = await fetch('/linglong-persona', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ text: next }),
          })
          const payload = await response.json()
          if (!response.ok) throw new Error(payload && payload.error ? payload.error : '保存失败')
          setText(next)
          setStatus({
            kind: 'ok',
            message: next.trim().length === 0 ? '已清空，下一条消息起不再注入人格' : '已保存，下一条消息生效',
          })
        } catch (error) {
          setStatus({ kind: 'error', message: '保存失败：' + String((error && error.message) || error) })
        } finally {
          setBusy(false)
        }
      }, [])

      return h('div', { style: styles.page },
        h('h2', { style: styles.title }, '玲珑人格'),
        h('p', { style: styles.hint },
          '这段文字会作为一段全局提示词叠在任意 agent 预设之上，不改变任何工具或权限。保存后从下一条消息开始生效；改成空内容即关闭人格。'),
        path ? h('p', { style: styles.path }, path) : null,
        h('textarea', {
          style: styles.editor,
          value: loading ? '读取中…' : text,
          disabled: loading || busy,
          spellCheck: false,
          'aria-label': '玲珑人格正文',
          placeholder: '在这里写玲珑的人格。清空 = 关闭人格。',
          onChange: (event) => setText(event.target.value),
        }),
        h('div', { style: styles.row },
          h('button', {
            type: 'button',
            style: busy || loading ? { ...styles.primary, opacity: 0.6, cursor: 'default' } : styles.primary,
            disabled: busy || loading,
            onClick: () => save(text),
          }, busy ? '保存中…' : '保存'),
          h('button', {
            type: 'button',
            style: busy || loading ? { ...styles.button, opacity: 0.6, cursor: 'default' } : styles.button,
            disabled: busy || loading,
            onClick: load,
          }, '放弃修改并重新读取'),
          h('button', {
            type: 'button',
            style: busy || loading ? { ...styles.button, opacity: 0.6, cursor: 'default' } : styles.button,
            disabled: busy || loading,
            onClick: () => save(''),
          }, '清空并保存'),
          h('span', {
            role: 'status',
            'aria-live': 'polite',
            style: { ...styles.status, color: statusColor(status.kind) },
          }, status.message),
        ),
      )
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('settings.plugins.tab', () => ctx.slots.register({
          name: 'settings.plugins.tab',
          id: 'linglong-persona',
          order: 10,
          label: () => '玲珑人格',
        }, PersonaPage))
      },
    }
  },
})
