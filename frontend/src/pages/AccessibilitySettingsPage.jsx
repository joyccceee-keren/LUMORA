import { RotateCcw } from 'lucide-react'
import { useAccessibility } from '../context/AccessibilityContext'
import { WorkspaceLayout } from '../layouts/WorkspaceLayout'

export function AccessibilitySettingsPage() {
  const { preferences, updatePreference, resetPreferences, syncStatus } = useAccessibility()

  return (
    <WorkspaceLayout
      title="Accessibility Settings"
      subtitle="Personalize visual appearance, typography, contrast, keyboard focus, and speech preferences across LUMORA."
      actions={
        <div className="flex items-center gap-3">
          <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            {syncStatus === 'saving'
              ? 'Saving…'
              : syncStatus === 'saved'
                ? 'Saved to workspace'
                : syncStatus === 'local-only'
                  ? 'Saved locally'
                  : 'Preferences active'}
          </span>
          <button
            type="button"
            onClick={resetPreferences}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-heading)',
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset defaults</span>
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Theme & Contrast */}
          <section aria-labelledby="theme-settings-heading" className="surface-card p-6 space-y-4">
            <div>
              <h2 id="theme-settings-heading" className="text-base font-semibold" style={{ color: 'var(--text-heading)' }}>
                Display Theme & Contrast
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                Designed for low-vision comfort, glare reduction, and crisp legibility.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Color theme">
              {[
                { id: 'light', label: 'Light Theme', desc: 'Crisp white surface (#FFFFFF)' },
                { id: 'dark', label: 'Dark Theme', desc: 'Reduced glare dark surface' },
              ].map((opt) => {
                const selected = preferences.theme === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => updatePreference('theme', opt.id, `${opt.label} selected.`)}
                    className="p-4 rounded-xl border text-left transition-colors"
                    style={{
                      borderColor: selected ? 'var(--text-heading)' : 'var(--border-default)',
                      backgroundColor: selected ? 'var(--bg-subtle)' : 'var(--bg-page)',
                    }}
                  >
                    <p className="text-sm font-semibold" style={{ color: 'var(--text-heading)' }}>
                      {opt.label}
                    </p>
                    <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                      {opt.desc}
                    </p>
                  </button>
                )
              })}
            </div>

            <div className="pt-3 border-t flex items-center justify-between gap-4" style={{ borderColor: 'var(--border-default)' }}>
              <div>
                <label htmlFor="pref-high-contrast" className="text-sm font-medium block" style={{ color: 'var(--text-heading)' }}>
                  High Contrast Mode
                </label>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  Maximum foreground-to-background contrast with bold borders and high-visibility focus rings.
                </p>
              </div>
              <input
                id="pref-high-contrast"
                type="checkbox"
                checked={preferences.highContrast}
                onChange={(e) =>
                  updatePreference(
                    'highContrast',
                    e.target.checked,
                    e.target.checked ? 'High contrast mode enabled.' : 'High contrast mode disabled.',
                  )
                }
                className="w-5 h-5 accent-[#2DA44E]"
              />
            </div>
          </section>

          {/* Typography & Reading Spacing */}
          <section aria-labelledby="typography-settings-heading" className="surface-card p-6 space-y-5">
            <div>
              <h2 id="typography-settings-heading" className="text-base font-semibold" style={{ color: 'var(--text-heading)' }}>
                Typography & Reading Spacing
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                Applies directly to Reading Studio and Passage Streams.
              </p>
            </div>

            <div>
              <div className="flex justify-between text-sm mb-1.5">
                <label htmlFor="pref-font-size" className="font-medium" style={{ color: 'var(--text-heading)' }}>
                  Font Size
                </label>
                <span className="tabular-nums font-medium" style={{ color: 'var(--text-secondary)' }}>
                  {preferences.fontSize}px
                </span>
              </div>
              <input
                id="pref-font-size"
                type="range"
                min="14"
                max="28"
                step="1"
                value={preferences.fontSize}
                onChange={(e) => updatePreference('fontSize', Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-sm mb-1.5">
                <label htmlFor="pref-line-height" className="font-medium" style={{ color: 'var(--text-heading)' }}>
                  Line Spacing
                </label>
                <span className="tabular-nums font-medium" style={{ color: 'var(--text-secondary)' }}>
                  {preferences.lineHeight.toFixed(1)}
                </span>
              </div>
              <input
                id="pref-line-height"
                type="range"
                min="1.3"
                max="2.2"
                step="0.1"
                value={preferences.lineHeight}
                onChange={(e) => updatePreference('lineHeight', Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-sm mb-1.5">
                <label htmlFor="pref-letter-spacing" className="font-medium" style={{ color: 'var(--text-heading)' }}>
                  Letter Spacing
                </label>
                <span className="tabular-nums font-medium" style={{ color: 'var(--text-secondary)' }}>
                  {preferences.letterSpacing.toFixed(2)}em
                </span>
              </div>
              <input
                id="pref-letter-spacing"
                type="range"
                min="0"
                max="0.08"
                step="0.01"
                value={preferences.letterSpacing}
                onChange={(e) => updatePreference('letterSpacing', Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pref-font-family" className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-heading)' }}>
                  Typeface
                </label>
                <select
                  id="pref-font-family"
                  value={preferences.fontFamily}
                  onChange={(e) => updatePreference('fontFamily', e.target.value, `Typeface set to ${e.target.value}.`)}
                  className="w-full px-3 py-2 text-sm rounded border"
                  style={{
                    borderColor: 'var(--border-default)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <option value="sans">Clean Sans-Serif (Inter / System)</option>
                  <option value="serif">Editorial Serif (Georgia)</option>
                  <option value="mono">Monospace</option>
                </select>
              </div>

              <div>
                <label htmlFor="pref-content-width" className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-heading)' }}>
                  Line Width
                </label>
                <select
                  id="pref-content-width"
                  value={preferences.contentWidth}
                  onChange={(e) => updatePreference('contentWidth', e.target.value, `Line width set to ${e.target.value}.`)}
                  className="w-full px-3 py-2 text-sm rounded border"
                  style={{
                    borderColor: 'var(--border-default)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <option value="narrow">Narrow (58ch)</option>
                  <option value="comfortable">Comfortable (72ch)</option>
                  <option value="wide">Wide (90ch)</option>
                </select>
              </div>
            </div>
          </section>

          {/* Navigation, Focus & Screen-Reader Preferences */}
          <section aria-labelledby="nav-settings-heading" className="surface-card p-6 space-y-4">
            <div>
              <h2 id="nav-settings-heading" className="text-base font-semibold" style={{ color: 'var(--text-heading)' }}>
                Keyboard Navigation & Assistive Preferences
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                Tune focus visibility, motion reduction, and studio shortcuts.
              </p>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <label htmlFor="pref-enhanced-focus" className="text-sm font-medium block" style={{ color: 'var(--text-heading)' }}>
                  Enhanced Focus Outlines
                </label>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  Renders thicker, high-visibility focus rings when navigating by keyboard.
                </p>
              </div>
              <input
                id="pref-enhanced-focus"
                type="checkbox"
                checked={preferences.enhancedFocus}
                onChange={(e) => updatePreference('enhancedFocus', e.target.checked)}
                className="w-5 h-5 accent-[#2DA44E]"
              />
            </div>

            <div className="pt-3 border-t flex items-center justify-between gap-4" style={{ borderColor: 'var(--border-default)' }}>
              <div>
                <label htmlFor="pref-reduced-motion" className="text-sm font-medium block" style={{ color: 'var(--text-heading)' }}>
                  Reduce Motion
                </label>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  Disables smooth scrolling and interface transitions.
                </p>
              </div>
              <input
                id="pref-reduced-motion"
                type="checkbox"
                checked={preferences.reducedMotion}
                onChange={(e) => updatePreference('reducedMotion', e.target.checked)}
                className="w-5 h-5 accent-[#2DA44E]"
              />
            </div>

            <div className="pt-3 border-t flex items-center justify-between gap-4" style={{ borderColor: 'var(--border-default)' }}>
              <div>
                <label htmlFor="pref-keyboard-hints" className="text-sm font-medium block" style={{ color: 'var(--text-heading)' }}>
                  Show Keyboard Shortcut Hints
                </label>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  Displays keyboard shortcut references inside Reading and Audio Studios.
                </p>
              </div>
              <input
                id="pref-keyboard-hints"
                type="checkbox"
                checked={preferences.keyboardHints}
                onChange={(e) => updatePreference('keyboardHints', e.target.checked)}
                className="w-5 h-5 accent-[#2DA44E]"
              />
            </div>

            <div className="pt-3 border-t" style={{ borderColor: 'var(--border-default)' }}>
              <div className="flex justify-between text-sm mb-1.5">
                <label htmlFor="pref-speech-rate" className="font-medium" style={{ color: 'var(--text-heading)' }}>
                  Default Voice Reader Speed
                </label>
                <span className="tabular-nums font-medium" style={{ color: 'var(--text-secondary)' }}>
                  {preferences.speechRate.toFixed(2)}×
                </span>
              </div>
              <input
                id="pref-speech-rate"
                type="range"
                min="0.5"
                max="2.0"
                step="0.05"
                value={preferences.speechRate}
                onChange={(e) => updatePreference('speechRate', Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="pt-3 border-t" style={{ borderColor: 'var(--border-default)' }}>
              <div className="flex justify-between text-sm mb-1.5">
                <label htmlFor="pref-speech-volume" className="font-medium" style={{ color: 'var(--text-heading)' }}>
                  Default Voice Reader Volume
                </label>
                <span className="tabular-nums font-medium" style={{ color: 'var(--text-secondary)' }}>
                  {Math.round((preferences.speechVolume ?? 1.0) * 100)}%
                </span>
              </div>
              <input
                id="pref-speech-volume"
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={preferences.speechVolume ?? 1.0}
                onChange={(e) => updatePreference('speechVolume', Number(e.target.value))}
                className="w-full"
              />
            </div>
          </section>
        </div>

        {/* Live Reading Preview */}
        <aside aria-label="Live reading settings preview" className="lg:col-span-5 surface-card p-6 lg:sticky lg:top-20">
          <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: 'var(--text-secondary)' }}>
            Live Reading Preview
          </p>
          <div
            className="p-5 rounded border reading-surface"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-default)',
            }}
          >
            <h3 className="font-semibold mb-2" style={{ color: 'var(--text-heading)', fontSize: '1.2em' }}>
              Principles of Inclusive Design
            </h3>
            <p style={{ color: 'var(--text-primary)' }}>
              Readable educational material relies on clear structure, predictable hierarchy, and typography tailored to
              the individual student. Adjust the controls on the left to test how text appears in your Reading Studio.
            </p>
          </div>
        </aside>
      </div>
    </WorkspaceLayout>
  )
}
