// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { isSafeToReload, RETRY_MS, watchForUpdates } from './appUpdate'
import { setUnsavedWork } from './unsavedWork'

function setup({ installed = true, safe = true } = {}) {
  const container = Object.assign(new EventTarget(), {
    controller: installed ? {} : null,
    getRegistration: vi.fn(),
  })
  const state = { safe }
  const reload = vi.fn()
  const updates = watchForUpdates({
    container: container as unknown as ServiceWorkerContainer,
    isSafe: () => state.safe,
    reload,
  })
  const takeOver = () => container.dispatchEvent(new Event('controllerchange'))
  return { state, reload, updates, takeOver }
}

describe('watchForUpdates', () => {
  it('lädt neu, sobald eine neue Version übernimmt', () => {
    const { reload, takeOver } = setup()
    takeOver()
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('lädt beim allerersten Installieren nicht neu, beim Update danach schon', () => {
    const { reload, takeOver } = setup({ installed: false })
    takeOver()
    expect(reload).not.toHaveBeenCalled()
    takeOver()
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('wartet, bis nichts mehr verloren gehen kann, und lädt dann von selbst', () => {
    vi.useFakeTimers()
    const { state, reload, takeOver } = setup({ safe: false })
    takeOver()
    vi.advanceTimersByTime(RETRY_MS * 3)
    expect(reload).not.toHaveBeenCalled()

    state.safe = true
    vi.advanceTimersByTime(RETRY_MS * 3)
    expect(reload).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })

  it('lädt ohne neue Version nie neu', () => {
    const { reload, updates } = setup()
    updates.apply()
    expect(reload).not.toHaveBeenCalled()
  })
})

describe('isSafeToReload', () => {
  afterEach(() => {
    setUnsavedWork('import', false)
    document.body.innerHTML = ''
  })

  it('erlaubt nur Übersicht und Detailansicht', () => {
    expect(isSafeToReload('/')).toBe(true)
    expect(isSafeToReload('/rezept/abc')).toBe(true)
    for (const path of [
      '/neu',
      '/rezept/abc/bearbeiten',
      '/rezept/abc/kochen',
      '/import',
      '/einstellungen',
    ]) {
      expect(isSafeToReload(path), path).toBe(false)
    }
  })

  it('wartet bei einer offenen Import-Vorschau, auch auf anderen Seiten', () => {
    setUnsavedWork('import', true)
    expect(isSafeToReload('/')).toBe(false)
  })

  it('stört weder beim Tippen noch bei offenem Dialog', () => {
    document.body.innerHTML = '<input type="search">'
    document.querySelector('input')?.focus()
    expect(isSafeToReload('/')).toBe(false)

    document.body.innerHTML = '<dialog open></dialog>'
    expect(isSafeToReload('/')).toBe(false)
  })
})
