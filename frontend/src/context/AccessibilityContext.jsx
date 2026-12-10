import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { api } from '../services/api'

const STORAGE_KEY = 'lumora.accessibility.preferences.v1'

export const DEFAULT_PREFERENCES = {
  theme: 'light',
  highContrast: false,
  fontSize: 18,
  lineHeight: 1.7,
  letterSpacing: 0.0,
  fontFamily: 'sans',
  contentWidth: 'comfortable',
  reducedMotion: false,
  enhancedFocus: true,
  keyboardHints: true,
  screenReaderVerbosity: 'balanced',
  speechRate: 1.0,
  speechVolume: 1.0,
  preferredVoice: '',
}

const FONT_MAP = {
  sans: "var(--font-sans)",
  serif: "var(--font-serif)",
  mono: "var(--font-mono)",
}

const WIDTH_MAP = {
  narrow: '58ch',
  comfortable: '72ch',
  wide: '90ch',
}

const AccessibilityContext = createContext(null)

function readInitialPreferences() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      return { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) }
    }
  } catch {
    // Ignore storage read errors in restricted environments
  }
  return { ...DEFAULT_PREFERENCES }
}

function applyPreferencesToDom(prefs) {
  const root = document.documentElement
  root.setAttribute('data-theme', prefs.theme === 'dark' ? 'dark' : 'light')
  root.setAttribute('data-contrast', prefs.highContrast ? 'high' : 'normal')
  root.setAttribute('data-enhanced-focus', prefs.enhancedFocus ? 'true' : 'false')
  root.setAttribute('data-reduced-motion', prefs.reducedMotion ? 'true' : 'false')

  root.style.setProperty('--lumora-font-size', `${prefs.fontSize}px`)
  root.style.setProperty('--lumora-line-height', String(prefs.lineHeight))
  root.style.setProperty('--lumora-letter-spacing', `${prefs.letterSpacing}em`)
  root.style.setProperty('--lumora-font-family', FONT_MAP[prefs.fontFamily] || FONT_MAP.sans)
  root.style.setProperty('--lumora-reading-max-width', WIDTH_MAP[prefs.contentWidth] || WIDTH_MAP.comfortable)
}

export function AccessibilityProvider({ children }) {
  const [preferences, setPreferences] = useState(readInitialPreferences)
  const [announcement, setAnnouncement] = useState('')
  const [syncStatus, setSyncStatus] = useState('idle') // idle | saving | saved | local-only
  const saveTimerRef = useRef(null)

  useEffect(() => {
    applyPreferencesToDom(preferences)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences))
    } catch {
      // Ignore storage write errors
    }
  }, [preferences])

  useEffect(() => {
    let active = true
    api
      .fetchPreferences()
      .then((res) => {
        if (!active || !res?.settings) return
        setPreferences((prev) => ({ ...prev, ...res.settings }))
      })
      .catch(() => {
        // Backend offline: continue seamlessly with localStorage preferences
      })
    return () => {
      active = false
    }
  }, [])

  const persistToBackend = useCallback((nextPrefs) => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    setSyncStatus('saving')
    saveTimerRef.current = setTimeout(() => {
      api
        .savePreferences(nextPrefs)
        .then(() => setSyncStatus('saved'))
        .catch(() => setSyncStatus('local-only'))
    }, 250)
  }, [])

  const announce = useCallback((message) => {
    setAnnouncement('')
    requestAnimationFrame(() => {
      setAnnouncement(message)
    })
  }, [])

  const updatePreference = useCallback(
    (key, value, announceText) => {
      setPreferences((prev) => {
        const next = { ...prev, [key]: value }
        persistToBackend(next)
        return next
      })
      if (announceText) announce(announceText)
    },
    [announce, persistToBackend],
  )

  const updatePreferences = useCallback(
    (patch, announceText) => {
      setPreferences((prev) => {
        const next = { ...prev, ...patch }
        persistToBackend(next)
        return next
      })
      if (announceText) announce(announceText)
    },
    [announce, persistToBackend],
  )

  const resetPreferences = useCallback(() => {
    const fresh = { ...DEFAULT_PREFERENCES }
    setPreferences(fresh)
    persistToBackend(fresh)
    announce('Accessibility preferences reset to default settings.')
  }, [announce, persistToBackend])

  return (
    <AccessibilityContext.Provider
      value={{
        preferences,
        updatePreference,
        updatePreferences,
        resetPreferences,
        announce,
        syncStatus,
      }}
    >
      {children}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>
    </AccessibilityContext.Provider>
  )
}

export function useAccessibility() {
  const ctx = useContext(AccessibilityContext)
  if (!ctx) {
    throw new Error('useAccessibility must be used inside AccessibilityProvider')
  }
  return ctx
}
