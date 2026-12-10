import { useState } from 'react'
import { ChevronDown, ChevronUp, Keyboard, Mic, MicOff, ShieldCheck } from 'lucide-react'

const COMMAND_GUIDE = [
  { voice: '"Start speaking" / "Read this PDF"', shortcut: 'Alt + P', action: 'Start or toggle reading aloud' },
  { voice: '"Stop speaking" / "Stop reading"', shortcut: 'Alt + S', action: 'Stop playback immediately' },
  { voice: '"Pause reading" / "Continue reading"', shortcut: 'Alt + P', action: 'Pause or resume speech' },
  { voice: '"Repeat that"', shortcut: 'Alt + R', action: 'Repeat current sentence or passage' },
  { voice: '"Read the next page"', shortcut: 'Alt + →', action: 'Move to next page' },
  { voice: '"Go to the previous page"', shortcut: 'Alt + ←', action: 'Move to previous page' },
  { voice: '"Read more slowly" / "Read faster"', shortcut: 'Alt + - / Alt + =', action: 'Adjust reading speed' },
  { voice: '"Explain this paragraph in simple words"', shortcut: 'Alt + E', action: 'Ask LUMORA to explain current passage' },
  { voice: 'Toggle Microphone / Global LUMORA', shortcut: 'Alt + M / Alt + L', action: 'Enable or disable voice recognition' },
]

export function VoiceCommandBar({ voice, lastActionMessage = '' }) {
  const [showGuide, setShowGuide] = useState(false)

  return (
    <section
      aria-label="Voice assistant and keyboard commands"
      className="surface-card p-5 space-y-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <button
            type="button"
            onClick={voice.toggleListening}
            aria-pressed={voice.enabled}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-full transition-colors shrink-0"
            style={{
              backgroundColor: voice.enabled ? 'var(--accent)' : 'var(--bg-charcoal)',
              color: voice.enabled ? '#ffffff' : 'var(--text-on-charcoal)',
            }}
          >
            {voice.enabled ? (
              <>
                <Mic className="w-4 h-4" aria-hidden="true" />
                <span>Microphone Active · Stop</span>
              </>
            ) : (
              <>
                <MicOff className="w-4 h-4" aria-hidden="true" />
                <span>Enable Voice Commands</span>
              </>
            )}
          </button>

          <div className="text-xs space-y-0.5">
            <div className="flex items-center gap-2">
              <span
                className="w-2 h-2 rounded-full inline-block"
                style={{
                  backgroundColor:
                    voice.micState === 'listening' ? 'var(--accent)' : 'var(--text-secondary)',
                }}
                aria-hidden="true"
              />
              <span className="font-semibold" style={{ color: 'var(--text-heading)' }}>
                {voice.micState === 'listening'
                  ? 'Listening for voice commands'
                  : voice.micState === 'requesting'
                    ? 'Requesting microphone permission…'
                    : 'Voice recognition off'}
              </span>
            </div>
            <p className="flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Opt-in browser speech recognition only; audio is never continuously recorded or sent to a server.</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          aria-expanded={showGuide}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium btn-secondary self-start sm:self-auto shrink-0"
        >
          <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Commands & Keys</span>
          {showGuide ? (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {(voice.lastHeard || voice.interimText || lastActionMessage) && (
        <div
          aria-live="polite"
          className="px-3.5 py-2.5 rounded-xl text-xs flex flex-wrap items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <span>
            {voice.interimText
              ? `Hearing: "${voice.interimText}"`
              : voice.lastHeard
                ? `Heard: "${voice.lastHeard}"`
                : 'Ready'}
          </span>
          {lastActionMessage && (
            <span className="font-medium" style={{ color: 'var(--accent-text)' }}>
              {lastActionMessage}
            </span>
          )}
        </div>
      )}

      {voice.error && (
        <div
          role="alert"
          className="p-3 rounded-xl border text-xs"
          style={{
            backgroundColor: 'var(--status-warn-bg)',
            borderColor: 'var(--status-warn-border)',
            color: 'var(--status-warn-text)',
          }}
        >
          {voice.error}
        </div>
      )}

      {showGuide && (
        <div className="pt-3 border-t overflow-x-auto" style={{ borderColor: 'var(--border-default)' }}>
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border-default)', color: 'var(--text-secondary)' }}>
                <th className="py-2 pr-4 font-semibold">Voice Command</th>
                <th className="py-2 pr-4 font-semibold">Keyboard Shortcut</th>
                <th className="py-2 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-default)' }}>
              {COMMAND_GUIDE.map((item) => (
                <tr key={item.voice}>
                  <td className="py-2 pr-4 font-medium" style={{ color: 'var(--text-heading)' }}>
                    {item.voice}
                  </td>
                  <td className="py-2 pr-4 font-mono" style={{ color: 'var(--text-secondary)' }}>
                    {item.shortcut}
                  </td>
                  <td className="py-2" style={{ color: 'var(--text-primary)' }}>
                    {item.action}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
