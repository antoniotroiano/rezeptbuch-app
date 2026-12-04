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
import { ImportPage } from './ImportPage'

afterEach(cleanup)

async function openImport(storedTitle?: string) {
  const repository = new IndexedDbRecipeRepository(crypto.randomUUID())
  if (storedTitle) {
    const now = new Date().toISOString()
    await repository.save(
      recipeSchema.parse({ id: 'alt', title: storedTitle, createdAt: now, updatedAt: now }),
    )
  }
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>Startseite</p> },
      { path: '/import', element: <ImportPage /> },
      { path: '/rezept/:id', element: <p>Detailansicht</p> },
    ],
    { initialEntries: ['/import'] },
  )
  render(
    <RepositoryContext value={repository}>
      <RouterProvider router={router} />
    </RepositoryContext>,
  )
  const user = userEvent.setup()
  const preview = async (json: string) => {
    await user.click(screen.getByRole('textbox', { name: 'JSON' }))
    await user.paste(json)
    await user.click(screen.getByRole('button', { name: 'Vorschau anzeigen' }))
  }
  return { repository, user, preview }
}

const button = (name: string) => screen.getByRole('button', { name })

describe('ImportPage', () => {
  it('zeigt Fehler an und bietet nichts zum Speichern an', async () => {
    const { preview } = await openImport()

    await preview('{"servings": 2}')

    expect(screen.getByRole('alert').textContent).toContain('Titel fehlt')
    expect(screen.queryByRole('button', { name: 'Rezept speichern' })).toBeNull()
  })

  it('speichert erst nach der Vorschau', async () => {
    const { repository, user, preview } = await openImport()

    await preview('```json\n{"title": "Suppe", "tags": ["warm"]}\n```')
    expect(screen.getByRole('article', { name: 'Suppe' })).toBeTruthy()
    expect(await repository.list()).toEqual([])

    await user.click(button('Rezept speichern'))

    expect(await screen.findByText('Detailansicht')).toBeTruthy()
    expect((await repository.list()).map((recipe) => recipe.title)).toEqual(['Suppe'])
  })

  it('weist auf ein vorhandenes Rezept hin und lässt es verwerfen', async () => {
    const { repository, user, preview } = await openImport('Suppe')

    await preview('[{"title": "suppe"}, {"title": "Salat"}]')
    expect(await screen.findByRole('link', { name: 'Suppe' })).toBeTruthy()

    await user.click(screen.getAllByRole('button', { name: 'Verwerfen' })[0]!)
    await user.click(button('Rezept speichern'))

    await screen.findByText('Detailansicht')
    expect((await repository.list()).map((recipe) => recipe.title).sort()).toEqual([
      'Salat',
      'Suppe',
    ])
  })

  it('übernimmt Änderungen aus dem Editor, ohne schon zu speichern', async () => {
    const { repository, user, preview } = await openImport()
    await preview('{"title": "Suppe", "ingredients": [{"items": [{"name": "Salz"}]}]}')

    await user.click(button('Bearbeiten'))
    const title = screen.getByRole('textbox', { name: 'Titel' })
    await user.clear(title)
    await user.type(title, 'Tomatensuppe')
    await user.click(button('Übernehmen'))

    expect(screen.getByRole('article', { name: 'Tomatensuppe' })).toBeTruthy()
    expect(await repository.list()).toEqual([])

    await user.click(button('Rezept speichern'))
    await screen.findByText('Detailansicht')
    expect(await repository.list()).toMatchObject([
      { title: 'Tomatensuppe', ingredients: [{ items: [{ name: 'Salz' }] }] },
    ])
  })
})
