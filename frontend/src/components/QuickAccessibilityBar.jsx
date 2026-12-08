import { Contrast, Minus, Moon, Plus, Sun } from 'lucide-react'
import { useAccessibility } from '../context/AccessibilityContext'

export function QuickAccessibilityBar() {
  const { preferences, updatePreference } = useAccessibility()

  const toggleTheme = () => {
    const next = preferences.theme === 'dark' ? 'light' : 'dark'
    updatePreference('theme', next, `Switched to ${next} theme.`)
  }

  const toggleContrast = () => {
    const next = !preferences.highContrast
    updatePreference('highContrast', next, next ? 'High contrast mode enabled.' : 'High contrast mode disabled.')
  }

  const stepFont = (delta) => {
    const next = Math.min(28, Math.max(14, preferences.fontSize + delta))
    updatePreference('fontSize', next, `Reading text size set to ${next} pixels.`)
  }

  return (
    <div
      className="inline-flex items-center gap-1 p-1 rounded-full border"
      style={{
        borderColor: 'var(--border-default)',
        backgroundColor: 'var(--bg-subtle)',
      }}
      role="group"
      aria-label="Quick accessibility controls"
    >
      <button
        type="button"
        onClick={() => stepFont(-2)}
        className="w-7 h-7 rounded-full flex items-center justify-center transition-colors hover:bg-[var(--bg-elevated)]"
        style={{ color: 'var(--text-primary)' }}
        aria-label="Decrease reading text size"
        title="Decrease text size"
      >
        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      <span
        className="text-xs font-medium px-1.5 tabular-nums hidden sm:inline"
        style={{ color: 'var(--text-secondary)' }}
        aria-label={`Current text size ${preferences.fontSize} pixels`}
      >
        {preferences.fontSize}px
      </span>
      <button
        type="button"
        onClick={() => stepFont(2)}
        className="w-7 h-7 rounded-full flex items-center justify-center transition-colors hover:bg-[var(--bg-elevated)]"
        style={{ color: 'var(--text-primary)' }}
        aria-label="Increase reading text size"
        title="Increase text size"
      >
        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      <span className="w-px h-4 mx-0.5" style={{ backgroundColor: 'var(--border-default)' }} aria-hidden="true" />

      <button
        type="button"
        onClick={toggleTheme}
        className="w-7 h-7 rounded-full flex items-center justify-center transition-colors hover:bg-[var(--bg-elevated)]"
        style={{ color: 'var(--text-primary)' }}
        aria-pressed={preferences.theme === 'dark'}
        aria-label={preferences.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        title="Toggle light/dark theme"
      >
        {preferences.theme === 'dark' ? (
          <Sun className="w-3.5 h-3.5" aria-hidden="true" />
        ) : (
          <Moon className="w-3.5 h-3.5" aria-hidden="true" />
        )}
      </button>

      <button
        type="button"
        onClick={toggleContrast}
        className="inline-flex items-center gap-1 px-2.5 h-7 rounded-full text-xs font-medium transition-colors"
        style={{
          backgroundColor: preferences.highContrast ? 'var(--bg-charcoal)' : 'transparent',
          color: preferences.highContrast ? 'var(--text-on-charcoal)' : 'var(--text-primary)',
        }}
        aria-pressed={preferences.highContrast}
        aria-label="Toggle high contrast mode"
        title="Toggle high contrast mode"
      >
        <Contrast className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="hidden md:inline">Contrast</span>
      </button>
    </div>
  )
}
