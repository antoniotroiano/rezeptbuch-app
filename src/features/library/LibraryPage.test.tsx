// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, useLocation } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { RepositoryContext } from '../../app/repository'
import { recipeSchema } from '../../domain/recipe'
import { createDraft } from '../../domain/recipeDraft'
import { writeDraft } from '../../storage/draftStore'
import { IndexedDbRecipeRepository } from '../../storage/IndexedDbRecipeRepository'
import { LibraryPage } from './LibraryPage'

// jsdom kann nicht scrollen und meldet das sonst bei jedem Aufruf.
window.scrollTo = vi.fn()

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

const button = (name: string | RegExp) => screen.queryByRole('button', { name })

describe('LibraryPage: Tag-Filter', () => {
  it('bietet nur passende Tags an und lässt gewählte einzeln entfernen', async () => {
    const repository = new IndexedDbRecipeRepository(crypto.randomUUID())
    const createdAt = '2026-01-01T10:00:00.000Z'
    for (const [id, tags] of [
      ['Dal', ['vegan', 'indisch']],
      ['Tiramisu', ['süß']],
    ] as const) {
      await repository.save(
        recipeSchema.parse({ id, title: id, tags, createdAt, updatedAt: createdAt }),
      )
    }
    const router = createMemoryRouter([{ path: '/', element: <LibraryPage /> }])
    render(
      <RepositoryContext value={repository}>
        <RouterProvider router={router} />
      </RepositoryContext>,
    )
    const user = userEvent.setup()

    const toggle = await screen.findByRole('button', { name: 'Tags' })
    expect(button(/#vegan/)).toBeNull()
    await user.click(toggle)
    await user.click(button('#vegan, 1 Rezept')!)

    // „süß“ führte zusammen mit „vegan“ ins Leere.
    expect(button(/#süß/)).toBeNull()
    expect(screen.queryByRole('link', { name: /Tiramisu/ })).toBeNull()

    await user.keyboard('{Escape}')
    expect(toggle.getAttribute('aria-expanded')).toBe('false')

    await user.click(button('Filter #vegan entfernen')!)
    expect(screen.getByRole('link', { name: /Tiramisu/ })).toBeTruthy()
    expect(document.activeElement).toBe(toggle)
  })
})

describe('LibraryPage: Sortierung', () => {
  it('merkt sich „Zuletzt gekocht“ über das Neuladen und zeigt dann das Datum', async () => {
    const repository = new IndexedDbRecipeRepository(crypto.randomUUID())
    const createdAt = '2026-01-01T10:00:00.000Z'
    const lastCookedAt = '2026-03-05T12:00:00.000Z'
    await repository.save(
      recipeSchema.parse({ id: 'a', title: 'Dal', lastCookedAt, createdAt, updatedAt: createdAt }),
    )
    const open = () =>
      render(
        <RepositoryContext value={repository}>
          <RouterProvider router={createMemoryRouter([{ path: '/', element: <LibraryPage /> }])} />
        </RepositoryContext>,
      )
    const user = userEvent.setup()
    const sort = () => screen.findByRole<HTMLSelectElement>('combobox', { name: 'Sortierung' })

    open()
    await user.selectOptions(await sort(), 'cooked')
    expect(screen.getByText('Gekocht am 05.03.2026')).toBeTruthy()
    expect(localStorage.getItem('rezeptbuch.sort')).toBe('cooked')

    cleanup()
    open()
    expect((await sort()).value).toBe('cooked')
  })
})

describe('LibraryPage: keine Treffer', () => {
  it('bietet das Anlegen nur an, wenn die Suche selbst nichts findet', async () => {
    const repository = new IndexedDbRecipeRepository(crypto.randomUUID())
    const createdAt = '2026-01-01T10:00:00.000Z'
    for (const [title, favorite] of [
      ['Dal', false],
      ['Brot', true],
    ] as const) {
      await repository.save(
        recipeSchema.parse({ id: title, title, favorite, createdAt, updatedAt: createdAt }),
      )
    }
    const router = createMemoryRouter([{ path: '/', element: <LibraryPage /> }])
    render(
      <RepositoryContext value={repository}>
        <RouterProvider router={router} />
      </RepositoryContext>,
    )
    const user = userEvent.setup()
    const search = await screen.findByRole('searchbox', { name: 'Rezepte durchsuchen' })

    await user.click(button('Favoriten')!)
    await user.type(search, 'Dal')
    expect(screen.queryByRole('link', { name: /anlegen/ })).toBeNull()
    await user.click(button('Ohne Filter suchen')!)
    expect(screen.getByRole('link', { name: /Dal/ })).toBeTruthy()
    // Der Knopf ist weg; der Fokus darf nicht mit ihm verschwinden.
    expect(document.activeElement).toBe(screen.getByRole('status'))

    await user.clear(search)
    await user.type(search, 'Curry')
    expect(screen.getByRole('link', { name: '„Curry“ anlegen' })).toBeTruthy()
    // Ohne gewählte Filter gibt es nur die Suche zu leeren.
    expect(button('Filter zurücksetzen')).toBeNull()
    await user.click(button('Suche leeren')!)
    expect(screen.getByRole('link', { name: /Brot/ })).toBeTruthy()
    expect(document.activeElement).toBe(search)

    await user.click(button('Favoriten')!)
    await user.click(button('Filter zurücksetzen')!)
    expect(button('Filter zurücksetzen')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('status'))
  })
})

describe('LibraryPage: angefangenes Rezept', () => {
  it('führt zum Entwurf, solange einer gesichert ist', () => {
    const open = () => {
      const router = createMemoryRouter([{ path: '/', element: <LibraryPage /> }])
      render(
        <RepositoryContext value={new IndexedDbRecipeRepository(crypto.randomUUID())}>
          <RouterProvider router={router} />
        </RepositoryContext>,
      )
    }
    const hint = () => screen.queryByRole('link', { name: /Entwurf weiterschreiben/ })

    open()
    expect(hint()).toBeNull()

    cleanup()
    const base = createDraft()
    writeDraft(undefined, { draft: { ...base, title: 'Dal' }, base, photoChanged: false })
    open()

    expect(hint()?.textContent).toContain('Dal')
    expect(hint()?.getAttribute('href')).toBe('/neu')
  })
})

describe('LibraryPage: „anlegen“ neben einem alten Entwurf', () => {
  function NewPage() {
    return <p>Editor für {(useLocation().state as { title: string }).title}</p>
  }

  async function searchWithDraft(draftTitle: string, term: string) {
    const base = createDraft()
    writeDraft(undefined, {
      draft: { ...base, title: draftTitle, ingredientsText: '200 g Mehl' },
      base,
      photoChanged: false,
    })
    const repository = new IndexedDbRecipeRepository(crypto.randomUUID())
    const createdAt = '2026-01-01T10:00:00.000Z'
    await repository.save(
      recipeSchema.parse({ id: 'a', title: 'Brot', createdAt, updatedAt: createdAt }),
    )
    const router = createMemoryRouter([
      { path: '/', element: <LibraryPage /> },
      { path: '/neu', element: <NewPage /> },
    ])
    render(
      <RepositoryContext value={repository}>
        <RouterProvider router={router} />
      </RepositoryContext>,
    )
    const user = userEvent.setup()
    const search = await screen.findByRole('searchbox')
    // Die Ansicht überlebt das Verlassen der Seite, also auch den vorigen Test.
    await user.clear(search)
    await user.type(search, term)
    await user.click(screen.getByRole('link', { name: `„${term}“ anlegen` }))
    return user
  }

  const storedDraft = () => localStorage.getItem('rezeptbuch.draft.new')

  it('löscht den Entwurf erst nach Rückfrage', async () => {
    const user = await searchWithDraft('Omas Kuchen', 'Curry')
    const dialog = () => screen.getByRole('dialog')
    expect(dialog().textContent).toContain('„Omas Kuchen“')

    await user.click(within(dialog()).getByRole('button', { name: 'Behalten' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(storedDraft()).toContain('Omas Kuchen')

    await user.click(screen.getByRole('link', { name: '„Curry“ anlegen' }))
    await user.click(within(dialog()).getByRole('button', { name: 'Verwerfen' }))
    expect(await screen.findByText('Editor für Curry')).toBeTruthy()
    expect(storedDraft()).toBeNull()
  })

  it('fragt auch bei einem Entwurf ohne Titel, sonst bekäme er den neuen', async () => {
    await searchWithDraft('', 'Curry')

    expect(screen.getByRole('dialog').textContent).toContain('Ein Entwurf ohne Titel')
  })

  it('führt ohne Rückfrage weiter, wenn der Entwurf genau so heißt', async () => {
    await searchWithDraft('Curry', 'curry')

    expect(await screen.findByText('Editor für curry')).toBeTruthy()
    expect(storedDraft()).toContain('200 g Mehl')
  })
})
