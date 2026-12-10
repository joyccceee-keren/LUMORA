import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AccessibilityProvider } from './context/AccessibilityContext'
import { AboutPage } from './pages/AboutPage'
import { AccessibilitySettingsPage } from './pages/AccessibilitySettingsPage'
import { AskLumoraPage } from './pages/AskLumoraPage'
import { AudioStudioPage } from './pages/AudioStudioPage'
import { CaptionsStudioPage } from './pages/CaptionsStudioPage'
import { LandingPage } from './pages/LandingPage'
import { LibraryPage } from './pages/LibraryPage'
import { OverviewPage } from './pages/OverviewPage'
import { ReadingStudioPage } from './pages/ReadingStudioPage'
import { UploadPage } from './pages/UploadPage'

export default function App() {
  return (
    <AccessibilityProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/overview" element={<OverviewPage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/upload" element={<UploadPage />} />
          <Route path="/read" element={<ReadingStudioPage />} />
          <Route path="/read/:id" element={<ReadingStudioPage />} />
          <Route path="/audio" element={<AudioStudioPage />} />
          <Route path="/audio/:id" element={<AudioStudioPage />} />
          <Route path="/ask" element={<AskLumoraPage />} />
          <Route path="/ask/:id" element={<AskLumoraPage />} />
          <Route path="/captions" element={<CaptionsStudioPage />} />
          <Route path="/captions/:id" element={<CaptionsStudioPage />} />
          <Route path="/settings" element={<AccessibilitySettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AccessibilityProvider>
  )
}
