// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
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

afterEach(() => {
  cleanup()
  localStorage.clear()
})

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
    const details = preview.querySelector('details')!
    expect(details.open).toBe(false)
    await user.click(within(preview).getByText('2 Zutaten erkannt, 1 ohne Menge'))
    const items = within(preview).getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual(['200 gMehl', 'Salz (nach Geschmack)'])
  })

  it('sagt an, wenn ein Tag übernommen oder entfernt wird', async () => {
    const { user } = openEditor()
    await user.click(screen.getByText('Details'))

    await user.type(field('Tags'), 'schnell,')
    expect(screen.getByRole('status').textContent).toBe('Tag übernommen: schnell')

    await user.click(screen.getByRole('button', { name: 'Tag schnell entfernen' }))
    expect(screen.getByRole('status').textContent).toBe('Tag entfernt: schnell')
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
    await user.click(within(dialog).getByRole('button', { name: 'Weiter bearbeiten' }))
    expect(field('Titel')).toHaveProperty('value', 'Angefangen')

    await user.click(screen.getByRole('link', { name: 'Übersicht' }))
    await user.click(await screen.findByRole('button', { name: 'Verwerfen' }))
    expect(await screen.findByText('Startseite')).toBeTruthy()
  })

  it('stellt einen Entwurf wieder her, wenn die Seite ohne Speichern verschwindet', async () => {
    const { user } = openEditor()
    await user.type(field('Titel'), 'Fund von Instagram')
    await user.type(field('Zutaten'), '200 g Mehl')
    // Wie ein Neuladen: Die Seite ist weg, ohne dass jemand etwas bestätigt hat.
    cleanup()

    openEditor()

    expect(field('Titel')).toHaveProperty('value', 'Fund von Instagram')
    expect(field('Zutaten')).toHaveProperty('value', '200 g Mehl')
    // Angesagt wird erst kurz nach dem Einhängen.
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('wieder da'))
  })

  it('behält den Titel aus der Suche im Entwurf, auch ohne erneute Suche', async () => {
    const { user } = openEditor({ title: 'Linsencurry' })
    await user.type(field('Zutaten'), 'Linsen')
    cleanup()

    openEditor()

    expect(field('Titel')).toHaveProperty('value', 'Linsencurry')
  })

  it('vergisst den Entwurf nach dem Speichern', async () => {
    const { user } = openEditor()
    await user.type(field('Titel'), 'Suppe')
    await user.click(saveButton())
    await screen.findByText('Detailansicht')
    cleanup()

    openEditor()

    expect(field('Titel')).toHaveProperty('value', '')
    expect(screen.queryByRole('button', { name: 'Entwurf verwerfen' })).toBeNull()
  })

  it('vergisst den Entwurf, wenn beim Verlassen verworfen wird', async () => {
    const { user } = openEditor()
    await user.type(field('Titel'), 'Angefangen')
    await user.click(screen.getByRole('link', { name: 'Übersicht' }))
    await user.click(await screen.findByRole('button', { name: 'Verwerfen' }))
    await screen.findByText('Startseite')
    cleanup()

    openEditor()

    expect(field('Titel')).toHaveProperty('value', '')
  })

  it('leert das Formular, wenn der wiederhergestellte Entwurf verworfen wird', async () => {
    const first = openEditor()
    await first.user.type(field('Titel'), 'Alt')
    cleanup()
    const { user } = openEditor()

    await user.click(screen.getByRole('button', { name: 'Entwurf verwerfen' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Verwerfen' }))

    expect(field('Titel')).toHaveProperty('value', '')
    expect(localStorage.length).toBe(0)
  })

  it('ignoriert einen unlesbaren Entwurf', () => {
    localStorage.setItem('rezeptbuch.draft.new', '{kaputt')

    openEditor()

    expect(field('Titel')).toHaveProperty('value', '')
  })

  it('klappt die Details auf, wenn dort ein Fehler steckt', async () => {
    const { user } = openEditor()
    const summary = screen.getByText('Details')
    const details = summary.closest('details')!
    expect(details.open).toBe(false)
    await user.type(field('Titel'), 'Suppe')

    await user.click(summary)
    await user.type(field('Portionen'), 'x')
    await user.click(summary)
    await waitFor(() => expect(details.open).toBe(false))
    await user.click(saveButton())

    expect(details.open).toBe(true)
    expect(field('Portionen').getAttribute('aria-invalid')).toBe('true')
  })

  it('nimmt eine Fehlermeldung zurück, sobald das Feld geändert wird', async () => {
    const { user } = openEditor()
    await user.click(saveButton())
    expect(screen.getByRole('alert').textContent).toContain('1 Feld prüfen')

    await user.type(field('Titel'), 'S')

    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.queryByText('Bitte einen Titel eingeben.')).toBeNull()
  })

  it('führt mit Enter vom Titel zum Link und weiter zu den Zutaten', async () => {
    const { user } = openEditor()

    await user.type(field('Titel'), 'Dal{Enter}')
    expect(document.activeElement).toHaveProperty('type', 'url')
    await user.keyboard('{Enter}')

    expect(document.activeElement).toBe(field('Zutaten'))
    expect(field('Titel')).toHaveProperty('value', 'Dal')
  })
})
