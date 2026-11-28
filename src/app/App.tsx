import { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import LibraryPage from '../pages/LibraryPage'
import ReaderPage from '../pages/ReaderPage'
import { useSettingsStore } from '../features/settings/useSettingsStore'

export default function App() {
  const loadSettings = useSettingsStore((state) => state.load)

  useEffect(() => {
    void loadSettings()
  }, [loadSettings])

  return (
    <Routes>
      <Route path="/" element={<LibraryPage />} />
      <Route path="/read/:bookId" element={<ReaderPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
