// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, type InitialEntry } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RepositoryContext } from '../../app/repository'
import { recipeSchema, type Recipe } from '../../domain/recipe'
import { IndexedDbRecipeRepository } from '../../storage/IndexedDbRecipeRepository'
import { RecipePage } from './RecipePage'

afterEach(() => {
  cleanup()
  // Gemerkte Portionen würden sonst in den nächsten Test mitgehen.
  sessionStorage.clear()
})

async function openRecipe(
  fields: Partial<Recipe> = {},
  initialEntries: InitialEntry[] = ['/rezept/a'],
) {
  const repository = new IndexedDbRecipeRepository(crypto.randomUUID())
  const createdAt = '2026-01-01T10:00:00.000Z'
  await repository.save(
    recipeSchema.parse({ id: 'a', title: 'Dal', createdAt, updatedAt: createdAt, ...fields }),
  )
  const router = createMemoryRouter(
    [
      { path: '/', element: null },
      { path: '/rezept/:id', element: <RecipePage /> },
    ],
    { initialEntries, initialIndex: initialEntries.length - 1 },
  )
  render(
    <RepositoryContext value={repository}>
      <RouterProvider router={router} />
    </RepositoryContext>,
  )
  const cooked = await screen.findByRole('button', { name: 'Heute gekocht' })
  const stored = async () => (await repository.get('a'))?.lastCookedAt
  return { cooked, stored, router, repository, user: userEvent.setup() }
}

const undoButton = () => screen.queryByRole('button', { name: 'Rückgängig' })

describe('RecipePage: Heute gekocht', () => {
  it('stellt das vorherige Datum wieder her, auch nach doppeltem Tippen', async () => {
    const before = '2026-03-05T18:00:00.000Z'
    const { cooked, stored, user } = await openRecipe({ lastCookedAt: before })

    await user.click(cooked)
    await user.click(cooked)
    await waitFor(async () => expect(await stored()).not.toBe(before))
    await user.click(undoButton()!)

    await waitFor(async () => expect(await stored()).toBe(before))
    expect(undoButton()).toBeNull()
    expect(document.activeElement).toBe(cooked)
  })

  it('lässt ein nie gekochtes Rezept danach wieder ohne Datum', async () => {
    const { cooked, stored, user } = await openRecipe()

    await user.click(cooked)
    await waitFor(async () => expect(await stored()).toBeDefined())
    await user.click(undoButton()!)

    await waitFor(async () => expect(await stored()).toBeUndefined())
    expect(screen.queryByText(/Zuletzt gekocht/)).toBeNull()
  })
})

describe('RecipePage: zurück zur Übersicht', () => {
  const ingredients = [{ items: [{ name: 'Linsen' }] }]

  it('geht von der Liste aus im Verlauf zurück, auch nach dem Umrechnen', async () => {
    const entry = { pathname: '/rezept/a', state: { fromLibrary: true } }
    const { router, user } = await openRecipe({ ingredients }, ['/?vorher', entry])

    await user.click(screen.getByRole('button', { name: 'Eine Portion mehr' }))
    await user.click(screen.getByRole('link', { name: 'Rezepte' }))

    // Ein neuer Eintrag „/“ hätte keine Suchangabe.
    await waitFor(() => expect(router.state.location.search).toBe('?vorher'))
    expect(router.state.historyAction).toBe('POP')
  })

  it('führt ohne diese Herkunft zur Übersicht', async () => {
    const { router, user } = await openRecipe()

    await user.click(screen.getByRole('link', { name: 'Rezepte' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(router.state.historyAction).toBe('PUSH')
  })
})

describe('RecipePage: Portionen', () => {
  const ingredients = [{ items: [{ amount: 100, unit: 'g', name: 'Linsen' }] }]

  it('merkt sie über die Übersicht hinweg, bis man zum Original zurückkehrt', async () => {
    const { router, user } = await openRecipe({ ingredients })
    const kochmodus = () => screen.getByRole('link', { name: 'Kochmodus' }).getAttribute('href')

    await user.click(screen.getByRole('button', { name: 'Eine Portion mehr' }))
    await router.navigate('/')
    await router.navigate('/rezept/a')

    expect(await screen.findByText('5 Portionen')).toBeTruthy()
    expect(kochmodus()).toBe('/rezept/a/kochen?portionen=5')

    await user.click(screen.getByRole('button', { name: 'Original: 4 wiederherstellen' }))
    expect(screen.getByText('4 Portionen')).toBeTruthy()
    expect(kochmodus()).toBe('/rezept/a/kochen')
  })
})

describe('RecipePage: schnell erfasstes Rezept', () => {
  it('führt zu Quelle und Editor statt in den Kochmodus und zeigt die Notizen', async () => {
    const url = 'https://example.com/reel'
    await openRecipe({ source: { type: 'instagram', url }, notes: 'Mit extra Limette' })

    expect(screen.queryByRole('link', { name: 'Kochmodus' })).toBeNull()
    expect(screen.queryByRole('group', { name: 'Portionen' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Quelle öffnen' }).getAttribute('href')).toBe(url)
    expect(screen.getByRole('link', { name: 'Zutaten ergänzen' })).toBeTruthy()
    expect(screen.getByText('Mit extra Limette')).toBeTruthy()
  })
})

describe('RecipePage: Abschnittswechsel', () => {
  it('nimmt den Fokus mit, damit Tab nicht an den Seitenanfang zurückführt', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const { user } = await openRecipe({ steps: ['Kochen'] })

    await user.click(screen.getByRole('button', { name: 'Zubereitung' }))
    const steps = screen.getByRole('region', { name: 'Zubereitung' })
    expect(steps).toBe(document.activeElement)

    await user.click(screen.getByRole('button', { name: 'Zutaten' }))
    expect(screen.getByRole('region', { name: 'Zutaten' })).toBe(document.activeElement)
    scrollTo.mockRestore()
  })
})

describe('RecipePage: Speichern', () => {
  const favorite = () => screen.getByRole('button', { name: 'Favorit' })

  it('behält nach einem Fehlschlag die spätere Änderung, ohne die gescheiterte', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { cooked, repository, user } = await openRecipe()
    let fail = () => {}
    vi.spyOn(repository, 'save').mockImplementationOnce(
      () => new Promise((_, reject) => (fail = () => reject(new Error('voll')))),
    )

    await user.click(favorite())
    await user.click(cooked)
    fail()

    await waitFor(async () => expect((await repository.get('a'))?.lastCookedAt).toBeDefined())
    expect((await repository.get('a'))?.favorite).toBe(false)
    expect(favorite().getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByText(/Zuletzt gekocht/)).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toContain('nicht gespeichert')
    vi.restoreAllMocks()
  })

  it('legt ein gelöschtes Rezept nicht durch ein ausstehendes Speichern wieder an', async () => {
    // jsdom kennt die Dialog-Methoden nicht.
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true
    }
    HTMLDialogElement.prototype.close = function () {
      this.open = false
    }
    const { repository, router, user } = await openRecipe()
    const save = repository.save.bind(repository)
    let release = () => {}
    vi.spyOn(repository, 'save').mockImplementationOnce(async (recipe) => {
      await new Promise<void>((resolve) => (release = resolve))
      return save(recipe)
    })

    await user.click(favorite())
    await user.click(screen.getByRole('button', { name: 'Löschen' }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Löschen' }))
    release()

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(await repository.get('a')).toBeUndefined()
  })
})

describe('RecipePage: Foto', () => {
  it('lässt den Platzhalter weg, wenn das Bild fehlt', async () => {
    const { repository } = await openRecipe({ imageId: 'weg' })
    const header = screen.getByRole('heading', { level: 1 }).closest('header')!

    await waitFor(() => expect(header.children).toHaveLength(1))
    expect(await repository.getImage('weg')).toBeUndefined()
  })
})
