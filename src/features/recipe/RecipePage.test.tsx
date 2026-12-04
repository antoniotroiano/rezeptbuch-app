// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, type InitialEntry } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, describe, expect, it } from 'vitest'
import { RepositoryContext } from '../../app/repository'
import { recipeSchema, type Recipe } from '../../domain/recipe'
import { IndexedDbRecipeRepository } from '../../storage/IndexedDbRecipeRepository'
import { RecipePage } from './RecipePage'

afterEach(cleanup)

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
  return { cooked, stored, router, user: userEvent.setup() }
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
