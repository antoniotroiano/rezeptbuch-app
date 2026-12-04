// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Link, Outlet } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { RepositoryContext } from '../../app/repository'
import { IndexedDbRecipeRepository } from '../../storage/IndexedDbRecipeRepository'
import { EditorPage } from './EditorPage'

beforeAll(() => {
  // jsdom kennt <dialog> nur als Element, nicht seine Methoden.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})

afterEach(cleanup)

function openEditor(state?: { title: string }) {
  const repository = new IndexedDbRecipeRepository(crypto.randomUUID())
  const router = createMemoryRouter(
    [
      {
        element: (
          <>
            <Link to="/">Übersicht</Link>
            <Outlet />
          </>
        ),
        children: [
          { path: '/', element: <p>Startseite</p> },
          { path: '/neu', element: <EditorPage /> },
          { path: '/rezept/:id', element: <p>Detailansicht</p> },
        ],
      },
    ],
    { initialEntries: [{ pathname: '/neu', state }] },
  )
  render(
    <RepositoryContext value={repository}>
      <RouterProvider router={router} />
    </RepositoryContext>,
  )
  return { repository, user: userEvent.setup() }
}

const field = (name: string) => screen.getByRole('textbox', { name })
const saveButton = () => screen.getByRole('button', { name: 'Speichern' })

describe('EditorPage', () => {
  it('belegt den Titel aus einer Suche ohne Treffer vor', async () => {
    const { repository, user } = openEditor({ title: 'Linsencurry' })

    await user.click(saveButton())

    expect(await screen.findByText('Detailansicht')).toBeTruthy()
    expect((await repository.list()).map((recipe) => recipe.title)).toEqual(['Linsencurry'])
  })

  it('speichert ein Rezept, das nur einen Titel hat', async () => {
    const { repository, user } = openEditor()

    await user.type(field('Titel'), 'Pasta al limone')
    await user.click(saveButton())

    expect(await screen.findByText('Detailansicht')).toBeTruthy()
    expect((await repository.list()).map((recipe) => recipe.title)).toEqual(['Pasta al limone'])
  })

  it('verlangt einen Titel und speichert ohne ihn nichts', async () => {
    const { repository, user } = openEditor()

    await user.click(saveButton())

    expect(screen.getByText('Bitte einen Titel eingeben.')).toBeTruthy()
    expect(field('Titel').getAttribute('aria-invalid')).toBe('true')
    expect(await repository.list()).toEqual([])
  })

  it('zeigt beim Tippen, was als Zutat erkannt wird', async () => {
    const { user } = openEditor()

    await user.type(field('Zutaten'), '200 g Mehl{Enter}Salz nach Geschmack')

    const preview = screen.getByRole('region', { name: 'Erkannte Zutaten' })
    const items = within(preview).getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual(['200 gMehl', 'Salz (nach Geschmack)'])
  })

  it('speichert per Tastenkürzel auch bei Doppeldruck nur einmal', async () => {
    const { repository, user } = openEditor()

    await user.type(field('Titel'), 'Suppe')
    await user.keyboard('{Control>}{Enter}{Enter}{/Control}')

    await screen.findByText('Detailansicht')
    expect(await repository.list()).toHaveLength(1)
  })

  it('fragt nach, bevor ungespeicherte Eingaben verloren gehen', async () => {
    const { user } = openEditor()
    await user.type(field('Titel'), 'Angefangen')

    await user.click(screen.getByRole('link', { name: 'Übersicht' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Abbrechen' }))
    expect(field('Titel')).toHaveProperty('value', 'Angefangen')

    await user.click(screen.getByRole('link', { name: 'Übersicht' }))
    await user.click(await screen.findByRole('button', { name: 'Verwerfen' }))
    expect(await screen.findByText('Startseite')).toBeTruthy()
  })
})
