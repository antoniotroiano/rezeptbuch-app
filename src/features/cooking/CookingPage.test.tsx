// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, describe, expect, it } from 'vitest'
import { RepositoryContext } from '../../app/repository'
import { recipeSchema } from '../../domain/recipe'
import { IndexedDbRecipeRepository } from '../../storage/IndexedDbRecipeRepository'
import { RecipePage } from '../recipe/RecipePage'
import { CookingPage } from './CookingPage'

afterEach(cleanup)

const now = '2026-01-01T12:00:00.000Z'

async function open(path: string) {
  const repository = new IndexedDbRecipeRepository(crypto.randomUUID())
  await repository.save(
    recipeSchema.parse({
      id: 'brot',
      title: 'Brot',
      servings: 2,
      ingredients: [{ items: [{ amount: 200, unit: 'g', name: 'Mehl' }] }],
      steps: ['Teig kneten.', 'Gehen lassen.'],
      createdAt: now,
      updatedAt: now,
    }),
  )
  const router = createMemoryRouter(
    [
      { path: '/rezept/:id', element: <RecipePage /> },
      { path: '/rezept/:id/kochen', element: <CookingPage /> },
    ],
    { initialEntries: [path] },
  )
  render(
    <RepositoryContext value={repository}>
      <RouterProvider router={router} />
    </RepositoryContext>,
  )
  return { router, user: userEvent.setup() }
}

describe('Kochmodus', () => {
  it('blättert mit Pfeiltasten und Knöpfen, ohne über die Enden hinaus', async () => {
    const { user } = await open('/rezept/brot/kochen')
    expect(await screen.findByText('Teig kneten.')).toBeTruthy()

    await user.keyboard('{ArrowLeft}')
    expect(screen.getByText('Schritt 1 von 2')).toBeTruthy()

    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(screen.getByText('Gehen lassen.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Fertig' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Zurück' }))
    expect(screen.getByText('Teig kneten.')).toBeTruthy()
  })

  it('behält abgehakte Zutaten beim Blättern', async () => {
    const { user } = await open('/rezept/brot/kochen')
    const flour = () => screen.getByRole<HTMLInputElement>('checkbox', { name: '200 g Mehl' })
    await screen.findByText('Teig kneten.')

    await user.click(flour())
    await user.click(screen.getByRole('button', { name: 'Weiter' }))

    expect(flour().checked).toBe(true)
  })

  it('übernimmt die gewählten Portionen und behält sie nach dem Beenden', async () => {
    const { router, user } = await open('/rezept/brot')

    await user.click(await screen.findByRole('button', { name: 'Eine Portion mehr' }))
    await user.click(screen.getByRole('link', { name: 'Kochmodus' }))
    expect(await screen.findByRole('checkbox', { name: '300 g Mehl' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Kochmodus beenden' }))
    expect(await screen.findByText('3 Portionen')).toBeTruthy()
    expect(router.state.location.pathname).toBe('/rezept/brot')
  })
})
