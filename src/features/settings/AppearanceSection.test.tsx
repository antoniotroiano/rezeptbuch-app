// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { AppearanceSection } from './AppearanceSection'
import { loadTheme } from './theme'

afterEach(() => {
  cleanup()
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

const option = (name: string) => screen.getByRole('button', { name })
const pressed = (name: string) => option(name).getAttribute('aria-pressed')

describe('AppearanceSection', () => {
  it('wendet die Wahl an, merkt sie sich und kehrt zu „System“ zurück', async () => {
    const user = userEvent.setup()
    render(<AppearanceSection />)
    expect(pressed('System')).toBe('true')

    await user.click(option('Dunkel'))

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(loadTheme()).toBe('dark')
    expect(pressed('Dunkel')).toBe('true')

    await user.click(option('System'))

    expect(document.documentElement.dataset.theme).toBeUndefined()
    expect(loadTheme()).toBe('system')
  })
})
