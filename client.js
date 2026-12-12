/**
 * Browser half of @gooftoken/dsh-actual-history.
 *
 * Declares one per-Session mode: show the history the model actually sees.
 * The native surface adaptation (folding compaction replacements, choosing the
 * events to claim, re-anchoring compaction cards and filtering the rail) lives
 * in @gooftoken/dsh-gooftoken-ui.history; this plugin only persists the mode and
 * renders the header toggle.
 */
window.__ModuleLoader__.load({
  id: '@gooftoken/dsh-actual-history',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'actual-history'
    const STORAGE_PREFIX = 'dsh.actual-history.'
    /** Plugin that owns the shared history service this half cannot run without. */
    const REQUIRED_PLUGIN = '@gooftoken/dsh-gooftoken-ui'
    /** Bounded wait for a late-activating provider before the reminder appears. */
    const DEPENDENCY_RETRY_MS = 300
    const DEPENDENCY_RETRIES = 10
    /** Keep watching an established provider so a runtime disable is reported too. */
    const REMOVAL_POLL_MS = 1000

    const zh = {
      'toggle.label': '实际历史',
      'toggle.title': '只显示模型实际可见的历史（隐藏被压缩替换的消息）',
      'toggle.hidden': '已隐藏 {count} 条已加载消息',
      'missing.title': '缺少 GoofToken UI 插件',
      'missing.body': '实际历史依赖 {plugin} 提供的历史适配；它未安装或未启用时，本插件无法运行。请在「插件」页安装并启用它，然后刷新页面。',
      'missing.command': 'dsh plugin add {plugin}',
    }

    const en = {
      'toggle.label': 'Actual history',
      'toggle.title': 'Show only the history the model actually sees (messages replaced by compaction are hidden)',
      'toggle.hidden': '{count} loaded messages hidden',
      'missing.title': 'GoofToken UI plugin is missing',
      'missing.body': 'Actual history depends on the history adapter that {plugin} provides. Without it installed and enabled, this plugin cannot run. Install and enable it on the Plugins page, then reload the page.',
      'missing.command': 'dsh plugin add {plugin}',
    }

    const STYLE = `
.dah-toggle{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.12));border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary,#666);font:inherit;font-size:12px;line-height:1;white-space:nowrap;cursor:pointer}
.dah-toggle:hover{background:var(--dsw-alias-bg-layer-2,rgba(0,0,0,.05))}
.dah-toggle[aria-pressed="true"]{background:var(--dsw-alias-bg-layer-2,rgba(0,0,0,.05));border-color:var(--dsw-alias-brand-primary,#2f6fed);color:var(--dsw-alias-label-primary,#111)}
.dah-toggle:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#2f6fed);outline-offset:2px}
`

    /** Minimal observable store shared with slot hooks. */
    function createStore(initial) {
      let value = initial
      const listeners = new Set()
      return {
        getSnapshot: () => value,
        subscribe: (listener) => {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
        set: (next) => {
          if (Object.is(next, value)) return
          value = next
          for (const listener of [...listeners]) listener()
        },
      }
    }

    /** Logo: stacked history rows with one row hidden. */
    function ToggleGlyph() {
      return h('svg', {
        width: 14, height: 14, viewBox: '0 0 24 24', 'aria-hidden': true, focusable: false,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round',
      },
        h('path', { d: 'M4 7h16' }),
        h('path', { d: 'M4 12h9', strokeDasharray: '3 2.4' }),
        h('path', { d: 'M4 17h16' }),
      )
    }

    /** Header toggle bound to one Session's persisted mode. */
    function HistoryToggle({ useEnabled, useHiddenCount, toggle, t }) {
      const enabled = useEnabled(value => value)
      const hidden = useHiddenCount(value => value)
      const title = enabled && hidden > 0
        ? `${t('toggle.title')} · ${t('toggle.hidden', { count: hidden })}`
        : t('toggle.title')
      return h(React.Fragment, null,
        h('style', null, STYLE),
        h('button', {
          type: 'button',
          className: 'dah-toggle',
          'aria-pressed': enabled ? 'true' : 'false',
          title,
          onClick: () => { toggle() },
        }, h(ToggleGlyph), h('span', null, t('toggle.label'))))
    }

    /** Read the per-Session mode preference. */
    function readEnabled(sessionId) {
      try {
        return typeof localStorage !== 'undefined'
          && localStorage.getItem(STORAGE_PREFIX + sessionId) === '1'
      } catch {
        return false
      }
    }

    /** Persist the per-Session mode preference. */
    function writeEnabled(sessionId, enabled) {
      try {
        if (typeof localStorage === 'undefined') return
        if (enabled) localStorage.setItem(STORAGE_PREFIX + sessionId, '1')
        else localStorage.removeItem(STORAGE_PREFIX + sessionId)
      } catch {
        // A browser without storage keeps the in-memory mode only.
      }
    }

    /** Single shared claim so the two history plugins never stack identical reminders. */
    const NOTICE_CLAIM = '__gooftokenMissingUiNotice'

    const MISSING_STYLE = `
.gw-missing{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:60;max-width:min(560px,calc(100vw - 32px))}
.gw-missing-card{display:flex;flex-direction:column;gap:6px;padding:12px 16px;border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.12));border-radius:12px;background:var(--dsw-alias-bg-layer-1,#fff);box-shadow:0 8px 28px rgba(0,0,0,.18);color:var(--dsw-alias-label-primary,#111);font:inherit;font-size:13px;line-height:20px}
.gw-missing-title{font-weight:600}
.gw-missing-body{color:var(--dsw-alias-label-secondary,#555)}
.gw-missing-command{align-self:flex-start;padding:2px 8px;border-radius:6px;background:var(--dsw-alias-bg-layer-2,rgba(0,0,0,.05));font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;user-select:text}
`

    /** Reminder that names the plugin this half cannot run without. */
    function MissingDependencyNotice(props) {
      const status = React.useSyncExternalStore(props.status.subscribe, props.status.getSnapshot)
      if (status !== 'missing' || !claimMissingNotice('actual-history')) return null
      const t = props.t
      return h('div', { className: 'gw-missing' },
        h('style', null, MISSING_STYLE),
        h('div', { className: 'gw-missing-card', role: 'alert' },
          h('div', { className: 'gw-missing-title' }, t('missing.title')),
          h('div', { className: 'gw-missing-body' }, t('missing.body', { plugin: REQUIRED_PLUGIN })),
          h('code', { className: 'gw-missing-command' }, t('missing.command', { plugin: REQUIRED_PLUGIN }))))
    }

    /** Claim the reminder; whichever history plugin shows it first owns it. */
    function claimMissingNotice(owner) {
      if (typeof window === 'undefined') return true
      if (window[NOTICE_CLAIM] === undefined) window[NOTICE_CLAIM] = owner
      return window[NOTICE_CLAIM] === owner
    }

    /**
     * Watch the shared service: explain its absence, and keep watching so a
     * provider disabled at runtime is reported too.
     * @param ctx - browser root context.
     * @param status - observable status store.
     */
    function watchDependency(ctx, status) {
      let timer = null
      let misses = 0
      const tick = () => {
        timer = null
        if (ctx.get('gooftokenUi') !== undefined) {
          misses = 0
          status.set('ready')
          timer = setTimeout(tick, REMOVAL_POLL_MS)
          return
        }
        misses += 1
        const current = status.getSnapshot()
        if (current === 'missing') {
          timer = setTimeout(tick, REMOVAL_POLL_MS)
          return
        }
        if (misses >= (current === 'ready' ? 1 : DEPENDENCY_RETRIES)) {
          status.set('missing')
          timer = setTimeout(tick, REMOVAL_POLL_MS)
          return
        }
        timer = setTimeout(tick, DEPENDENCY_RETRY_MS)
      }
      timer = setTimeout(tick, DEPENDENCY_RETRY_MS)
      ctx.effect(() => () => {
        if (timer !== null) {
          clearTimeout(timer)
          timer = null
        }
      }, 'actual-history: gooftoken-ui watch')
    }

    const inject = ['slots', 'locale']

    /**
     * Register the dictionary, then the toggle once the shared history service
     * exists; without it, explain the gap instead of staying silently inert.
     * @param ctx - browser root context.
     */
    function apply(ctx) {
      const records = new Map()
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'actual-history: dictionaries')
      const t = ctx.locale.bind(NS)
      const status = createStore('waiting')
      // Inspectable from the page console: undefined means this build is stale.
      if (typeof window !== 'undefined') {
        const watches = window.__gooftokenUiWatch ??= {}
        watches.actualHistory = status
      }
      // A child fiber owns the toggle, so a provider removed at runtime
      // unloads it and a restored one mounts it again.
      ctx.inject(['gooftokenUi'], (scope) => {
        status.set('ready')
        registerFeature(scope, scope.get('gooftokenUi'), records, t)
      })
      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'actual-history.missing-dependency',
        locale: NS,
        inject: () => ({ status }),
      }, MissingDependencyNotice))
      watchDependency(ctx, status)
    }

    /** Register the header toggle and declare the mode to the shared adapter. */
    function registerFeature(ctx, ui, records, t) {
      const recordOf = (sessionId) => {
        let record = records.get(sessionId)
        if (record === undefined) {
          record = {
            sessionId,
            enabled: createStore(readEnabled(sessionId)),
            hidden: ui.history.hiddenCount(sessionId),
          }
          records.set(sessionId, record)
          ui.history.setActualHistory(sessionId, record.enabled.getSnapshot())
        } else {
          // A Session can be re-listed with a fresh adapter record.
          record.hidden = ui.history.hiddenCount(sessionId)
        }
        return record
      }

      const toggle = (sessionId) => {
        const record = recordOf(sessionId)
        const next = !record.enabled.getSnapshot()
        record.enabled.set(next)
        writeEnabled(sessionId, next)
        ui.history.setActualHistory(sessionId, next, { reveal: next })
      }

      ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
        name: 'conversation.session.header.utilities',
        id: 'actual-history',
        order: 20,
        locale: NS,
        label: () => t('toggle.label'),
        inject: sessionId => {
          const record = recordOf(sessionId)
          return {
            hooks: { enabled: record.enabled, hiddenCount: record.hidden },
            toggle: () => { toggle(sessionId) },
          }
        },
      }, HistoryToggle))

      ctx.effect(() => () => {
        // The provider may already be gone when this fiber unloads; there is
        // no mode to clear in that case.
        if (ctx.get('gooftokenUi') !== undefined) {
          for (const sessionId of records.keys()) ui.history.setActualHistory(sessionId, false)
        }
        records.clear()
      }, 'actual-history: mode')
    }

    return {
      name: 'actual-history-client',
      inject,
      apply,
      __test: {
        createStore,
        readEnabled,
        writeEnabled,
        HistoryToggle,
        MissingDependencyNotice,
        REQUIRED_PLUGIN,
      },
    }
  },
})
