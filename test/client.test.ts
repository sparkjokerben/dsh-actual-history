// @ts-nocheck -- the browser bundle is plain JavaScript; only its toggle and service declarations are exercised here.
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

const SESSION = 'session-actual-history'

let factory

beforeAll(async () => {
  globalThis.window = {
    __ModuleLoader__: {
      load(definition) { factory = definition.factory },
    },
  }
  await import('../client.js')
})

afterAll(() => {
  delete globalThis.window
})

afterEach(() => {
  delete globalThis.localStorage
  if (globalThis.window !== undefined) delete globalThis.window.__gooftokenMissingUiNotice
})

/** Minimal React surface the factory touches at definition and render time. */
const react = {
  Fragment: Symbol.for('react.fragment'),
  createElement(type, props, ...children) {
    return { type, props: props ?? {}, children }
  },
  useSyncExternalStore(subscribe, getSnapshot) {
    return getSnapshot()
  },
}

function loadModule() {
  const definition = factory(() => react)
  return definition
}

function createStore(initial) {
  const value = initial
  return {
    getSnapshot: () => value,
    subscribe: () => () => {},
  }
}

describe('persistence', () => {
  it('reads and writes the per-session preference', () => {
    const { readEnabled, writeEnabled } = loadModule().__test
    const store = new Map()
    globalThis.localStorage = {
      getItem: key => (store.has(key) ? store.get(key) : null),
      setItem: (key, value) => { store.set(key, value) },
      removeItem: key => { store.delete(key) },
    }
    expect(readEnabled(SESSION)).toBe(false)
    writeEnabled(SESSION, true)
    expect(readEnabled(SESSION)).toBe(true)
    expect(store.get(`dsh.actual-history.${SESSION}`)).toBe('1')
    writeEnabled(SESSION, false)
    expect(readEnabled(SESSION)).toBe(false)
  })
})

describe('toggle component', () => {
  it('reflects the mode and the hidden count in its accessibility state', () => {
    const { HistoryToggle } = loadModule().__test
    const dict = { 'toggle.label': 'Actual history', 'toggle.title': 'Only model-visible', 'toggle.hidden': '{count} hidden' }
    const t = (key, values) => dict[key].replace(/\{(\w+)\}/g, (match, name) => (values && values[name] !== undefined ? String(values[name]) : match))
    const tree = HistoryToggle({
      useEnabled: selector => selector(true),
      useHiddenCount: selector => selector(4),
      toggle: vi.fn(),
      t,
    })
    const button = tree.children.find(child => child.type === 'button')
    expect(button.props['aria-pressed']).toBe('true')
    expect(button.props.title).toBe('Only model-visible · 4 hidden')
    expect(button.props.className).toBe('dah-toggle')
  })
})

describe('service declaration', () => {
  function harness({ missing = false } = {}) {
    const slots = []
    const disposers = []
    const pending = []
    const history = { actual: new Map(), hidden: new Map(), calls: [] }
    let localeRegistered = false
    const service = {
      history: {
        setActualHistory(sessionId, enabled, options) {
          history.calls.push(['actual', sessionId, enabled, options])
          history.actual.set(sessionId, enabled)
        },
        hiddenCount(sessionId) {
          if (!history.hidden.has(sessionId)) history.hidden.set(sessionId, createStore(0))
          return history.hidden.get(sessionId)
        },
      },
    }
    const ctx = {
      get(name) {
        if (name !== 'gooftokenUi') return undefined
        return missing ? undefined : service
      },
      inject(deps, callback) {
        if (missing) pending.push(callback)
        else callback(ctx)
        return { dispose() {} }
      },
      effect(body) {
        const dispose = body()
        disposers.push(dispose)
        return () => {}
      },
      locale: {
        register: () => { localeRegistered = true; return () => {} },
        bind: () => key => key,
      },
      slots: {
        inject: (key, callback) => { callback(); return () => {} },
        register: options => { slots.push(options); return () => {} },
      },
    }
    return { ctx, slots, disposers, pending, service, history, localeRegistered: () => localeRegistered }
  }

  it('declares only slots and locale; the shared adapter is resolved after boot', () => {
    const mod = loadModule()
    expect(mod.inject).toEqual(['slots', 'locale'])
  })

  it('declares the persisted mode for the injected session', () => {
    const { apply } = loadModule()
    const h = harness()
    apply(h.ctx)
    expect(h.localeRegistered()).toBe(true)
    const options = h.slots.find(entry => entry.id === 'actual-history')
    expect(options).toMatchObject({
      name: 'conversation.session.header.utilities',
      id: 'actual-history',
      order: 20,
      locale: 'actual-history',
    })
    const injected = options.inject(SESSION)
    expect(h.history.actual.get(SESSION)).toBe(false)
    expect(injected.hooks.enabled.getSnapshot()).toBe(false)
    expect(injected.hooks.hiddenCount.getSnapshot()).toBe(0)
  })

  it('toggles the store, persists the preference and re-declares the mode', () => {
    const { apply } = loadModule()
    const h = harness()
    const store = new Map()
    globalThis.localStorage = {
      getItem: key => (store.has(key) ? store.get(key) : null),
      setItem: (key, value) => { store.set(key, value) },
      removeItem: key => { store.delete(key) },
    }
    apply(h.ctx)
    const injected = h.slots.find(entry => entry.id === 'actual-history').inject(SESSION)
    injected.toggle()
    expect(injected.hooks.enabled.getSnapshot()).toBe(true)
    expect(h.history.actual.get(SESSION)).toBe(true)
    expect(h.history.calls.at(-1)).toEqual(['actual', SESSION, true, { reveal: true }])
    expect(store.get(`dsh.actual-history.${SESSION}`)).toBe('1')
    injected.toggle()
    expect(injected.hooks.enabled.getSnapshot()).toBe(false)
    expect(h.history.actual.get(SESSION)).toBe(false)
    expect(h.history.calls.at(-1)).toEqual(['actual', SESSION, false, { reveal: false }])
    expect(store.has(`dsh.actual-history.${SESSION}`)).toBe(false)
  })

  it('points at the missing plugin instead of registering the toggle', () => {
    vi.useFakeTimers()
    try {
      const { apply } = loadModule()
      const h = harness({ missing: true })
      apply(h.ctx)
      expect(h.localeRegistered()).toBe(true)
      expect(h.slots.some(entry => entry.id === 'actual-history')).toBe(false)
      const notice = h.slots.find(entry => entry.id === 'actual-history.missing-dependency')
      expect(notice).toMatchObject({ name: 'shell.overlay', locale: 'actual-history' })
      expect(notice.inject().status.getSnapshot()).toBe('waiting')
      vi.advanceTimersByTime(6000)
      expect(notice.inject().status.getSnapshot()).toBe('missing')
    } finally {
      vi.useRealTimers()
    }
  })

  it('registers the toggle when the shared adapter activates late', () => {
    vi.useFakeTimers()
    try {
      const { apply } = loadModule()
      const h = harness({ missing: true })
      apply(h.ctx)
      const notice = h.slots.find(entry => entry.id === 'actual-history.missing-dependency')
      // Simulate the provider activating after this plugin: the service appears
      // and the deferred injection callback runs.
      h.ctx.get = name => (name === 'gooftokenUi' ? h.service : undefined)
      vi.advanceTimersByTime(300)
      expect(notice.inject().status.getSnapshot()).toBe('ready')
      h.pending[0](h.ctx)
      expect(h.slots.some(entry => entry.id === 'actual-history')).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('clears the declared modes on dispose', () => {
    const { apply } = loadModule()
    const h = harness()
    apply(h.ctx)
    const injected = h.slots.find(entry => entry.id === 'actual-history').inject(SESSION)
    injected.toggle()
    for (const dispose of h.disposers) if (typeof dispose === 'function') dispose()
    expect(h.history.actual.get(SESSION)).toBe(false)
  })
})
