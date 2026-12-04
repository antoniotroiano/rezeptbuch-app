// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useWakeLock } from './useWakeLock'

function sentinel() {
  const lock = {
    released: false,
    release: vi.fn(() => {
      lock.released = true
      return Promise.resolve()
    }),
  }
  return lock
}

function supportWakeLock(request: () => Promise<unknown>) {
  const spy = vi.fn(request)
  Object.defineProperty(navigator, 'wakeLock', { value: { request: spy }, configurable: true })
  return spy
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
const returnToPage = () => document.dispatchEvent(new Event('visibilitychange'))

afterEach(() => {
  cleanup()
  Reflect.deleteProperty(navigator, 'wakeLock')
})

describe('useWakeLock', () => {
  it('fordert die Sperre an und gibt sie beim Verlassen frei', async () => {
    const lock = sentinel()
    const request = supportWakeLock(() => Promise.resolve(lock))

    const { unmount } = renderHook(() => useWakeLock())
    await settle()
    expect(request).toHaveBeenCalledWith('screen')

    unmount()
    expect(lock.release).toHaveBeenCalled()
  })

  it('holt eine vom Browser freigegebene Sperre bei der Rückkehr neu', async () => {
    const lock = sentinel()
    const request = supportWakeLock(() => Promise.resolve(lock))
    renderHook(() => useWakeLock())
    await settle()

    returnToPage()
    expect(request).toHaveBeenCalledTimes(1)

    lock.released = true
    returnToPage()
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('gibt eine Sperre frei, die erst nach dem Verlassen eintrifft', async () => {
    const lock = sentinel()
    supportWakeLock(() => Promise.resolve(lock))

    renderHook(() => useWakeLock()).unmount()
    await settle()

    expect(lock.release).toHaveBeenCalled()
  })

  it('tut ohne Unterstützung nichts', () => {
    expect(() => renderHook(() => useWakeLock()).unmount()).not.toThrow()
  })
})
