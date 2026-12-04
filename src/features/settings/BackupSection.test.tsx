// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { RepositoryContext } from '../../app/repository'
import { recipeSchema } from '../../domain/recipe'
import { IndexedDbRecipeRepository } from '../../storage/IndexedDbRecipeRepository'
import { downloadFile } from '../../ui/downloadFile'
import { formatDateTime } from '../recipe/format'
import { BackupSection } from './BackupSection'
import { loadLastBackup } from './lastBackup'

vi.mock('../../ui/downloadFile', () => ({ downloadFile: vi.fn() }))

const share = vi.fn<() => Promise<void>>()
let touch = false

beforeAll(() => {
  // jsdom kennt keine modalen Dialoge.
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
})

beforeEach(() => {
  touch = false
  vi.stubGlobal('matchMedia', () => ({ matches: touch }))
  Object.assign(navigator, { share, canShare: () => true })
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

const NOW = '2026-01-01T10:00:00.000Z'

async function openBackup(titles: string[] = []) {
  const repository = new IndexedDbRecipeRepository(crypto.randomUUID())
  for (const title of titles) {
    await repository.save(recipeSchema.parse({ id: title, title, createdAt: NOW, updatedAt: NOW }))
  }
  render(
    <MemoryRouter>
      <RepositoryContext value={repository}>
        <BackupSection />
      </RepositoryContext>
    </MemoryRouter>,
  )
  const user = userEvent.setup()
  const choose = (titlesInFile: string[]) =>
    user.upload(
      screen.getByLabelText('Backup-Datei'),
      new File(
        [
          JSON.stringify({
            app: 'rezeptbuch',
            formatVersion: 1,
            exportedAt: NOW,
            recipes: titlesInFile.map((title) =>
              recipeSchema.parse({ id: title, title, createdAt: NOW, updatedAt: NOW }),
            ),
            images: {},
          }),
        ],
        'backup.json',
        { type: 'application/json' },
      ),
    )
  return { repository, user, choose }
}

const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })
const status = (text: RegExp) => screen.findByText(text, { selector: '[role="status"]' })
const cancelled = () => new DOMException('', 'AbortError')
const denied = () => new DOMException('', 'NotAllowedError')

describe('BackupSection: Ersetzen', () => {
  it('bietet bei einem leeren Backup nichts zum Einspielen an', async () => {
    const { choose } = await openBackup(['Suppe'])

    await choose([])

    expect(await screen.findByText(/enthält keine Rezepte/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Ersetzen' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Zusammenführen' })).toBeNull()
  })

  it('nennt vor dem Löschen, was geht und was kommt', async () => {
    const { repository, user, choose } = await openBackup(['Suppe', 'Salat'])
    await screen.findByText(/noch kein Backup/)

    await choose(['Brot'])
    await user.click(await screen.findByRole('button', { name: 'Ersetzen' }))

    expect(screen.getByRole('dialog').textContent).toContain(
      `Gelöscht: 2 Rezepte in diesem Browser.\nStattdessen: 1 Rezept aus dem Backup vom ${formatDateTime(NOW)} Uhr.`,
    )
    expect(screen.getByRole('dialog', { description: /^Gelöscht: 2 Rezepte/ })).toBeTruthy()
    expect(await repository.list()).toHaveLength(2)
  })

  it('fragt nach, wenn der Bestand nicht lesbar ist', async () => {
    const failing = vi
      .spyOn(IndexedDbRecipeRepository.prototype, 'list')
      .mockRejectedValue(new Error('gesperrt'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { user, choose } = await openBackup()

    await choose(['Brot'])
    await user.click(await screen.findByRole('button', { name: 'Ersetzen' }))

    expect(screen.getByRole('dialog').textContent).toContain('Gelöscht: alle Rezepte')
    failing.mockRestore()
  })
})

describe('BackupSection: Sichern', () => {
  it('sperrt den Export ohne Rezepte', async () => {
    await openBackup()

    expect(await screen.findByText('Noch keine Rezepte zum Sichern.')).toBeTruthy()
    expect(button('Backup herunterladen').disabled).toBe(true)
  })

  it('meldet am Rechner nur den gestarteten Download', async () => {
    const { user } = await openBackup(['Suppe'])

    await user.click(button('Backup herunterladen'))

    expect(await status(/^Download gestartet: rezeptbuch-backup-/)).toBeTruthy()
    expect(downloadFile).toHaveBeenCalledOnce()
    expect(share).not.toHaveBeenCalled()
    expect(loadLastBackup()).toBeDefined()
  })

  it('zählt ein abgebrochenes Teilen nicht als Backup', async () => {
    touch = true
    share.mockRejectedValue(cancelled())
    const { user } = await openBackup(['Suppe'])

    await user.click(button('Backup herunterladen'))

    expect(await status(/abgebrochen/)).toBeTruthy()
    expect(loadLastBackup()).toBeUndefined()
    expect(downloadFile).not.toHaveBeenCalled()
  })

  it('merkt sich das Backup nach erfolgreichem Teilen', async () => {
    touch = true
    share.mockResolvedValue()
    const { user } = await openBackup(['Suppe'])

    await user.click(button('Backup herunterladen'))

    expect(await status(/^Backup mit 1 Rezept gesichert/)).toBeTruthy()
    expect(loadLastBackup()).toBeDefined()
    expect(downloadFile).not.toHaveBeenCalled()
  })

  it('verlangt einen zweiten Tipp und lädt herunter, wenn auch der nicht teilen darf', async () => {
    touch = true
    share.mockRejectedValue(denied())
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { user } = await openBackup(['Suppe'])

    await user.click(button('Backup herunterladen'))

    expect(await status(/Die Datei ist bereit/)).toBeTruthy()
    expect(loadLastBackup()).toBeUndefined()
    expect(downloadFile).not.toHaveBeenCalled()

    await user.click(button('Datei speichern'))

    expect(await status(/^Download gestartet/)).toBeTruthy()
    expect(downloadFile).toHaveBeenCalledOnce()
    expect(loadLastBackup()).toBeDefined()
  })
})

describe('BackupSection: während der Arbeit', () => {
  it('meldet den Stand, lässt den Fokus stehen und nimmt keinen zweiten Klick an', async () => {
    const { repository, user } = await openBackup(['Suppe'])
    await screen.findByText(/noch kein Backup/)
    const list = vi.spyOn(repository, 'list').mockReturnValue(new Promise(() => {}))
    const exportButton = button('Backup herunterladen')

    await user.click(exportButton)
    await user.click(exportButton)

    expect(await status(/^Backup wird erstellt/)).toBeTruthy()
    expect(exportButton.getAttribute('aria-disabled')).toBe('true')
    expect(exportButton.disabled).toBe(false)
    expect(document.activeElement).toBe(exportButton)
    await vi.waitFor(() => expect(list).toHaveBeenCalledOnce())
  })

  it('nimmt die Meldung zurück, wenn das Sichern scheitert', async () => {
    const { repository, user } = await openBackup(['Suppe'])
    await screen.findByText(/noch kein Backup/)
    vi.spyOn(repository, 'list').mockRejectedValue(new Error('gesperrt'))
    vi.spyOn(console, 'error').mockImplementation(() => {})

    await user.click(button('Backup herunterladen'))

    expect((await screen.findByRole('alert')).textContent).toContain('nicht erstellt')
    expect(screen.getByRole('status').textContent).toBe('')
  })
})

describe('BackupSection: leere Bibliothek', () => {
  it('bietet nur „Einspielen“ an und übernimmt das Backup', async () => {
    const { repository, user, choose } = await openBackup()
    await screen.findByText('Noch keine Rezepte zum Sichern.')

    await choose(['Brot'])

    const restore = await screen.findByRole('button', { name: 'Einspielen' })
    expect(screen.queryByRole('button', { name: 'Ersetzen' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Zusammenführen' })).toBeNull()

    await user.click(restore)

    expect(await status(/^1 Rezept eingespielt/)).toBeTruthy()
    expect((await repository.list()).map((recipe) => recipe.title)).toEqual(['Brot'])
  })
})

describe('BackupSection: Erinnerung', () => {
  it('nennt ein überfälliges Backup samt Datum nur einmal', async () => {
    localStorage.setItem('rezeptbuch.lastBackup', NOW)
    await openBackup(['Suppe'])

    expect(await screen.findByText(/vom 01\.01\.2026 ist älter als 30 Tage/)).toBeTruthy()
    expect(screen.queryByText(/^Letztes Backup:/)).toBeNull()
  })

  it('übersteht ein unlesbares Datum', async () => {
    localStorage.setItem('rezeptbuch.lastBackup', 'kaputt')
    await openBackup(['Suppe'])

    expect(await screen.findByText('Du hast noch kein Backup erstellt.')).toBeTruthy()
  })
})

describe('BackupSection: nächster Schritt', () => {
  it('sagt, dass nichts zu tun war, und führt zu den Rezepten', async () => {
    const { user, choose } = await openBackup(['Suppe'])
    await choose(['Suppe'])

    await user.click(await screen.findByRole('button', { name: 'Zusammenführen' }))

    expect(await status(/^Nichts zu tun: Das Rezept ist schon aktuell/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Rezepte ansehen' })).toBeTruthy()
  })

  it('verlinkt bei einer fremden Datei den Import', async () => {
    const { user } = await openBackup()

    await user.upload(
      screen.getByLabelText('Backup-Datei'),
      new File(['{"title":"Suppe"}'], 'rezept.json', { type: 'application/json' }),
    )

    const link = await screen.findByRole('link', { name: 'Zum Import' })
    expect(link.getAttribute('href')).toBe('/import')
  })
})

describe('BackupSection: Fokus', () => {
  const panel = () => screen.findByRole('group', { name: 'Gewähltes Backup' })
  const focused = (element: () => Element) =>
    vi.waitFor(() => expect(document.activeElement).toBe(element()))

  it('führt zur Auswahl und nach „Abbrechen“ zurück', async () => {
    const { user, choose } = await openBackup(['Suppe'])

    await choose(['Brot'])
    const chosen = await panel()
    await focused(() => chosen)

    await user.click(button('Abbrechen'))

    await focused(() => button('Backup einspielen'))
  })

  it('kehrt nach dem Einspielen zum Auslöser zurück', async () => {
    const { user, choose } = await openBackup(['Suppe'])
    await choose(['Brot'])

    await user.click(await screen.findByRole('button', { name: 'Zusammenführen' }))

    expect(await status(/eingespielt/)).toBeTruthy()
    await focused(() => button('Backup einspielen'))
  })

  it('bleibt nach einem gescheiterten Einspielen bei der Auswahl', async () => {
    const { repository, user, choose } = await openBackup(['Suppe'])
    vi.spyOn(repository, 'restore').mockRejectedValue(new Error('voll'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await choose(['Brot'])

    await user.click(await screen.findByRole('button', { name: 'Zusammenführen' }))

    expect((await screen.findByRole('alert')).textContent).toContain('sind unverändert')
    const chosen = await panel()
    await focused(() => chosen)
  })
})
