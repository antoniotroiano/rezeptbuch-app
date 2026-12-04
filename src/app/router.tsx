import { createHashRouter, createRoutesFromElements, Navigate, Route } from 'react-router'
import { CookingPage } from '../features/cooking/CookingPage'
import { EditorPage } from '../features/editor/EditorPage'
import { ImportPage } from '../features/import/ImportPage'
import { LibraryPage } from '../features/library/LibraryPage'
import { RecipePage } from '../features/recipe/RecipePage'
import { SettingsPage } from '../features/settings/SettingsPage'
import { Layout } from './Layout'

// Data-Router, weil nur er das Verlassen einer Seite aufhalten kann (Editor).
export const router = createHashRouter(
  createRoutesFromElements(
    <>
      <Route element={<Layout />}>
        <Route index element={<LibraryPage />} />
        <Route path="neu" element={<EditorPage />} />
        <Route path="rezept/:id" element={<RecipePage />} />
        <Route path="rezept/:id/bearbeiten" element={<EditorPage />} />
        <Route path="import" element={<ImportPage />} />
        <Route path="einstellungen" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
      {/* Kochmodus läuft im Vollbild, also ohne Layout. */}
      <Route path="rezept/:id/kochen" element={<CookingPage />} />
    </>,
  ),
)
