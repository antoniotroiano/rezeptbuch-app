// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { RepositoryContext } from '../../app/repository'
import { BACKUP_APP } from '../../backup/format'
import { recipeSchema } from '../../domain/recipe'
import { AI_PROMPT } from '../../import/aiPrompt'
import { IndexedDbRecipeRepository } from '../../storage/IndexedDbRecipeRepository'
import { ImportPage } from './ImportPage'

beforeAll(() => {
  // jsdom kennt keine modalen Dialoge.
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
})

afterEach(() => {
  cleanup()
  localStorage.clear()
})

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
    await user.clear(screen.getByRole('textbox', { name: 'Antwort der AI' }))
    await user.paste(json)
    await user.click(screen.getByRole('button', { name: /^Vorschau/ }))
  }
  return { repository, user, preview, router }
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

    const card = await screen.findByRole('article', { name: 'Tomatensuppe' })
    expect(document.activeElement).toBe(card)
    expect(await repository.list()).toEqual([])

    await user.click(button('Rezept speichern'))
    await screen.findByText('Detailansicht')
    expect(await repository.list()).toMatchObject([
      { title: 'Tomatensuppe', ingredients: [{ items: [{ name: 'Salz' }] }] },
    ])
  })

  it('führt mit „Zurück“ aus dem Nachbearbeiten zur Vorschau', async () => {
    const { user, preview, router } = await openImport()
    await preview('{"title": "Suppe"}')
    await user.click(button('Bearbeiten'))

    await act(() => router.navigate(-1))

    expect(screen.getByRole('article', { name: 'Suppe' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/import')
  })

  it('fragt, bevor eine neue Vorschau Verworfenes zurückholt', async () => {
    const { user, preview } = await openImport()
    await preview('[{"title": "Suppe"}, {"title": "Salat"}]')
    await user.click(screen.getAllByRole('button', { name: 'Verwerfen' })[0]!)

    await preview('[{"title": "Brot"}]')
    await user.click(button('Behalten'))

    expect(screen.getByRole('article', { name: 'Salat' })).toBeTruthy()
    expect(screen.queryByRole('article', { name: 'Brot' })).toBeNull()

    await user.click(button('Vorschau neu erstellen'))
    await user.click(button('Ersetzen'))

    expect(screen.getByRole('article', { name: 'Brot' })).toBeTruthy()
    expect(screen.queryByRole('article', { name: 'Salat' })).toBeNull()
  })

  it('holt Verworfenes zurück', async () => {
    const { user, preview } = await openImport()
    await preview('{"title": "Suppe"}')

    await user.click(button('Verwerfen'))
    expect(screen.queryByRole('button', { name: 'Rezept speichern' })).toBeNull()
    const undo = button('Rückgängig')
    const description = document.getElementById(undo.getAttribute('aria-describedby') ?? '')
    expect(description?.textContent).toContain('Suppe')
    await user.click(undo)

    expect(screen.getByRole('article', { name: 'Suppe' })).toBeTruthy()
  })

  it('übernimmt ein Backup nicht ins Feld, sondern verweist auf die Einstellungen', async () => {
    const { user } = await openImport()
    const backup = JSON.stringify({ app: BACKUP_APP, formatVersion: 1, recipes: [] })
    const input = document.querySelector<HTMLInputElement>('input[type=file]')!

    await user.upload(input, new File([backup], 'backup.json', { type: 'application/json' }))

    expect((await screen.findByRole('alert')).textContent).toContain('Das ist ein Backup')
    expect(screen.getByRole('link', { name: 'Zu den Einstellungen' })).toBeTruthy()
    expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toBe('')
  })

  it('behält die Vorschau bei einem Fehlversuch', async () => {
    const { preview } = await openImport()
    await preview('{"title": "Suppe"}')

    await preview('kein JSON')

    expect(screen.getByRole('alert').textContent).toContain('Kein JSON gefunden')
    expect(screen.getByRole('article', { name: 'Suppe' })).toBeTruthy()
    // Derselbe Text führte nur wieder zum selben Fehler.
    expect(screen.queryByRole('button', { name: 'Vorschau neu erstellen' })).toBeNull()
  })

  it('stellt den Import nach einem Neuladen wieder her', async () => {
    const first = await openImport()
    await first.preview('[{"title": "Suppe"}, {"title": "Salat"}]')
    await first.user.click(screen.getAllByRole('button', { name: 'Verwerfen' })[0]!)
    cleanup()

    // Ein neues Repository: Im Arbeitsspeicher ist nichts mehr.
    await openImport()

    expect(screen.getByRole('article', { name: 'Salat' })).toBeTruthy()
    expect(screen.queryByRole('article', { name: 'Suppe' })).toBeNull()
    expect(button('Rückgängig')).toBeTruthy()
  })

  it('importiert nicht das Beispiel aus dem noch kopierten Prompt', async () => {
    const { user } = await openImport()
    await navigator.clipboard.writeText(AI_PROMPT)

    await user.click(button('Aus Zwischenablage einfügen'))

    // Das Lesen der Zwischenablage endet erst nach dem Klick.
    expect((await screen.findByRole('alert')).textContent).toContain('noch der Prompt')
    expect(screen.queryByRole('article')).toBeNull()

    await navigator.clipboard.writeText('{"title": "Suppe"}')
    await user.click(button('Aus Zwischenablage einfügen'))

    expect(await screen.findByRole('article', { name: 'Suppe' })).toBeTruthy()
  })
})
