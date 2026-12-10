import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Mic, MicOff, Send, Sparkles, Square, Volume2, X } from 'lucide-react'
import { useAccessibility } from '../context/AccessibilityContext'
import { parseVoiceCommand, useVoiceCommands } from '../hooks/useVoiceCommands'
import { api } from '../services/api'

function speakReply(text, preferences) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.rate = preferences?.speechRate || 1.0
  utterance.volume = preferences?.speechVolume ?? 1.0
  const voices = window.speechSynthesis.getVoices() || []
  if (preferences?.preferredVoice) {
    const match = voices.find((v) => v.voiceURI === preferences.preferredVoice)
    if (match) utterance.voice = match
  } else {
    const natural = voices.find((v) =>
      ['natural', 'neural', 'online', 'google', 'aria', 'jenny'].some((h) =>
        (v.name || '').toLowerCase().includes(h),
      ),
    )
    if (natural) utterance.voice = natural
  }
  window.speechSynthesis.speak(utterance)
}

export function VoiceAssistantDock({ open, onOpenChange }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { preferences, announce } = useAccessibility()

  const [inputValue, setInputValue] = useState('')
  const [continuousMode, setContinuousMode] = useState(true)
  const [busy, setBusy] = useState(false)
  const [reply, setReply] = useState('')
  const [heardText, setHeardText] = useState('')

  const getActiveDocIdFromUrl = useCallback(() => {
    const match = location.pathname.match(/^\/(?:read|audio|ask)\/([^/]+)/)
    return match ? match[1] : null
  }, [location.pathname])

  const respondAndSpeak = useCallback(
    (message) => {
      setReply(message)
      announce(message)
      speakReply(message, preferences)
    },
    [announce, preferences],
  )

  const executeCommand = useCallback(
    async (cmd) => {
      if (!cmd) return
      setHeardText(cmd.raw || cmd.question || '')

      if (cmd.type === 'stop') {
        if ('speechSynthesis' in window) window.speechSynthesis.cancel()
        window.dispatchEvent(new CustomEvent('lumora:voice-action', { detail: cmd }))
        setReply('Stopped speaking.')
        announce('Stopped speaking.')
        return
      }

      if (cmd.type === 'greet') {
        respondAndSpeak(
          'Hi, I am LUMORA, your accessible learning assistant. Say Start speaking to read your PDF, Stop speaking to stop, Upload PDF, or ask any question.',
        )
        return
      }

      if (cmd.type === 'help') {
        respondAndSpeak(
          'You can say: Start speaking, Stop speaking, Pause reading, Continue reading, Repeat that, Next page, Previous page, Upload PDF, Open library, or ask a question about your document.',
        )
        return
      }

      // Forward playback & upload actions to active pages
      if (
        ['pause', 'resume', 'repeat', 'next_page', 'prev_page', 'slower', 'faster', 'explain_paragraph', 'choose_file', 'submit_upload'].includes(
          cmd.type,
        )
      ) {
        window.dispatchEvent(new CustomEvent('lumora:voice-action', { detail: cmd }))
        setReply(`Executed: ${cmd.raw}`)
        return
      }

      if (cmd.type === 'play') {
        const isOnReader = /^\/(?:read|audio)\/[^/]+/.test(location.pathname)
        if (isOnReader) {
          window.dispatchEvent(new CustomEvent('lumora:voice-action', { detail: cmd }))
          setReply('Started speaking.')
          return
        }
        setBusy(true)
        try {
          const res = await api.listDocuments()
          const ready = (res.items || []).find((d) => d.status === 'ready')
          if (ready) {
            navigate(`/audio/${ready.id}?listen=1`)
            setReply(`Starting Voice Reader for ${ready.title}.`)
          } else {
            navigate('/upload')
            respondAndSpeak('No PDF found yet. Opened Upload Material. Press Alt F to choose a PDF file.')
          }
        } catch {
          navigate('/audio')
        } finally {
          setBusy(false)
        }
        return
      }

      if (cmd.type === 'navigate') {
        navigate(cmd.target)
        if (cmd.target === '/upload') {
          respondAndSpeak('Opened Upload Material. Press Alt F or click Browse files to choose your PDF. Auto-extraction will start automatically.')
        } else {
          respondAndSpeak(`Opening ${cmd.label}.`)
        }
        return
      }

      if (cmd.type === 'navigate_latest_audio') {
        setBusy(true)
        try {
          const res = await api.listDocuments()
          const ready = (res.items || []).find((d) => d.status === 'ready')
          if (ready) {
            navigate(`/audio/${ready.id}?listen=1`)
            setReply(`Reading ${ready.title} aloud.`)
          } else {
            navigate('/upload')
            respondAndSpeak('No extracted PDF found yet. Opened Upload Material. Press Alt F to select a PDF.')
          }
        } catch {
          navigate('/audio')
          respondAndSpeak('Opening Voice Reader.')
        } finally {
          setBusy(false)
        }
        return
      }

      const questionText = cmd.question || cmd.raw
      if (!questionText) return

      setBusy(true)
      try {
        let targetDocId = getActiveDocIdFromUrl()
        if (!targetDocId) {
          const docsRes = await api.listDocuments()
          const latestReady = (docsRes.items || []).find((d) => d.status === 'ready')
          targetDocId = latestReady?.id || null
        }

        if (!targetDocId) {
          respondAndSpeak('You do not have an extracted PDF uploaded yet. Say Upload PDF to add one.')
          return
        }

        const ans = await api.askLumora({
          documentId: targetDocId,
          question: questionText,
        })
        respondAndSpeak(ans.answer)
      } catch (err) {
        respondAndSpeak(err.message || 'Sorry, I could not answer that right now.')
      } finally {
        setBusy(false)
      }
    },
    [announce, getActiveDocIdFromUrl, location.pathname, navigate, respondAndSpeak],
  )

  const voice = useVoiceCommands({
    singleTurn: !continuousMode,
    onCommand: executeCommand,
  })

  const startVoicePrompt = useCallback(() => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    onOpenChange(true)
    voice.startListening()
  }, [onOpenChange, voice])

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.altKey && e.key.toLowerCase() === 'l') {
        e.preventDefault()
        if (voice.enabled) {
          voice.stopListening()
        } else {
          startVoicePrompt()
        }
      } else if (e.key === 'Escape' && open) {
        voice.stopListening()
        if ('speechSynthesis' in window) window.speechSynthesis.cancel()
        window.dispatchEvent(new CustomEvent('lumora:voice-action', { detail: { type: 'stop' } }))
        onOpenChange(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onOpenChange, open, startVoicePrompt, voice])

  const handleManualSubmit = (e) => {
    e.preventDefault()
    const clean = inputValue.trim()
    if (!clean) return
    setInputValue('')
    const parsed = parseVoiceCommand(clean)
    if (parsed) {
      executeCommand(parsed)
    }
  }

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-label="LUMORA Voice Assistant"
      aria-modal="false"
      className="fixed bottom-5 right-5 z-50 w-[calc(100vw-2.5rem)] max-w-md surface-card p-5 space-y-4"
      style={{
        boxShadow: '0 12px 36px rgba(0, 0, 0, 0.12)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-heading)' }}>
            LUMORA Voice Assistant
          </h2>
          <span className="text-[11px] font-mono" style={{ color: 'var(--text-secondary)' }}>
            Alt+L
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            voice.stopListening()
            if ('speechSynthesis' in window) window.speechSynthesis.cancel()
            onOpenChange(false)
          }}
          className="p-1.5 rounded-full hover:bg-[var(--bg-subtle)]"
          aria-label="Close LUMORA Voice Assistant"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
        Say “Start speaking”, “Stop speaking”, “Upload PDF”, or ask any question. While active, saying “Stop speaking” stops audio immediately without pressing a button.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => (voice.enabled ? voice.stopListening() : startVoicePrompt())}
          aria-pressed={voice.enabled}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-full"
          style={{
            backgroundColor: voice.enabled ? 'var(--accent)' : 'var(--bg-charcoal)',
            color: voice.enabled ? '#ffffff' : 'var(--text-on-charcoal)',
          }}
        >
          {voice.enabled ? (
            <>
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Microphone Active · Stop</span>
            </>
          ) : (
            <>
              <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Talk to LUMORA</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            if ('speechSynthesis' in window) window.speechSynthesis.cancel()
            window.dispatchEvent(new CustomEvent('lumora:voice-action', { detail: { type: 'stop' } }))
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium btn-secondary"
          aria-label="Stop LUMORA speaking"
        >
          <Square className="w-3 h-3" aria-hidden="true" />
          <span>Stop Speaking</span>
        </button>

        <button
          type="button"
          onClick={() => executeCommand({ type: 'help', raw: 'help' })}
          className="px-3 py-2 text-xs font-medium btn-secondary"
        >
          Hear Commands
        </button>
      </div>

      <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-primary)' }}>
        <input
          type="checkbox"
          checked={continuousMode}
          onChange={(e) => {
            setContinuousMode(e.target.checked)
            if (voice.enabled) voice.stopListening()
          }}
          className="w-4 h-4 accent-[#2DA44E]"
        />
        <span>Keep microphone active so you can say “Stop speaking” hands-free</span>
      </label>

      <form onSubmit={handleManualSubmit} className="flex gap-2">
        <label htmlFor="lumora-companion-input" className="sr-only">
          Type a command or question for LUMORA
        </label>
        <input
          id="lumora-companion-input"
          type="text"
          value={voice.interimText ? voice.interimText : inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="Or type: Start speaking, Stop speaking…"
          className="flex-1 px-3.5 py-2 text-xs rounded-full border"
          style={{
            borderColor: 'var(--border-default)',
            backgroundColor: 'var(--bg-page)',
            color: 'var(--text-primary)',
          }}
        />
        <button
          type="submit"
          disabled={busy || !inputValue.trim()}
          className="px-3.5 py-2 text-xs font-medium btn-primary disabled:opacity-50"
          aria-label="Send command or question to LUMORA"
        >
          <Send className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </form>

      {voice.error && (
        <div
          role="alert"
          className="p-2.5 rounded-xl border text-xs"
          style={{
            backgroundColor: 'var(--status-warn-bg)',
            borderColor: 'var(--status-warn-border)',
            color: 'var(--status-warn-text)',
          }}
        >
          {voice.error}
        </div>
      )}

      {(heardText || reply || busy) && (
        <div
          aria-live="polite"
          className="p-3.5 rounded-xl border space-y-2 text-xs max-h-48 overflow-y-auto"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-default)',
          }}
        >
          {heardText && (
            <p style={{ color: 'var(--text-secondary)' }}>
              <strong>You:</strong> {heardText}
            </p>
          )}
          {busy ? (
            <p style={{ color: 'var(--text-heading)' }}>LUMORA is working…</p>
          ) : (
            reply && (
              <div className="space-y-1.5">
                <p className="whitespace-pre-wrap leading-relaxed" style={{ color: 'var(--text-heading)' }}>
                  <strong>LUMORA:</strong> {reply}
                </p>
                <button
                  type="button"
                  onClick={() => speakReply(reply, preferences)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium underline"
                  style={{ color: 'var(--accent-text)' }}
                >
                  <Volume2 className="w-3 h-3" aria-hidden="true" />
                  <span>Replay aloud</span>
                </button>
              </div>
            )
          )}
        </div>
      )}
    </div>
  )
}
