import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  BookOpen,
  Headphones,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
  Upload,
  Volume2,
} from 'lucide-react'
import { useAccessibility } from '../context/AccessibilityContext'
import { buildSpeechSegments, useSpeechSynthesis } from '../hooks/useSpeechSynthesis'
import { WorkspaceLayout } from '../layouts/WorkspaceLayout'
import { api } from '../services/api'

export function AudioStudioPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { preferences, updatePreference, announce } = useAccessibility()

  const [documents, setDocuments] = useState([])
  const [doc, setDoc] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const activeSegRef = useRef(null)

  useEffect(() => {
    let active = true
    api
      .listDocuments()
      .then((res) => {
        if (!active) return
        const items = res.items || []
        setDocuments(items)
        if (!id) {
          const firstReady = items.find((item) => item.status === 'ready')
          if (firstReady) {
            navigate(`/audio/${firstReady.id}`, { replace: true })
          } else {
            setLoading(false)
          }
        }
      })
      .catch((err) => {
        if (!active) return
        setError(err.message || 'Unable to load documents.')
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id, navigate])

  useEffect(() => {
    if (!id) return
    let active = true
    setLoading(true)
    setError('')
    api
      .getDocument(id)
      .then((data) => {
        if (!active) return
        setDoc(data)
        api.recordDocumentAccess(id).catch(() => {})
      })
      .catch((err) => {
        if (!active) return
        setError(err.message || 'Document could not be loaded.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id])

  const readyDocs = useMemo(() => documents.filter((d) => d.status === 'ready'), [documents])
  const segments = useMemo(() => buildSpeechSegments(doc), [doc])

  const speech = useSpeechSynthesis({
    segments,
    rate: preferences.speechRate || 1.0,
    preferredVoice: preferences.preferredVoice || '',
  })

  useEffect(() => {
    if (speech.activeIndex >= 0 && activeSegRef.current) {
      activeSegRef.current.scrollIntoView({
        behavior: preferences.reducedMotion ? 'auto' : 'smooth',
        block: 'nearest',
      })
    }
  }, [speech.activeIndex, preferences.reducedMotion])

  const handleTogglePlayPause = () => {
    if (speech.status === 'playing') {
      speech.pause()
      announce('Audio playback paused.')
    } else if (speech.status === 'paused') {
      speech.resume()
      announce('Audio playback resumed.')
    } else {
      speech.play(0)
      announce('Audio playback started.')
    }
  }

  const handleStop = () => {
    speech.stop()
    announce('Audio playback stopped.')
  }

  const handleStep = (delta) => {
    if (!segments.length) return
    const current = speech.activeIndex >= 0 ? speech.activeIndex : 0
    const next = Math.max(0, Math.min(segments.length - 1, current + delta))
    speech.play(next)
    announce(`Reading passage ${next + 1} of ${segments.length}.`)
  }

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!e.altKey || !segments.length) return
      const key = e.key.toLowerCase()
      if (key === 'p') {
        e.preventDefault()
        handleTogglePlayPause()
      } else if (key === 's') {
        e.preventDefault()
        handleStop()
      } else if (key === 'n') {
        e.preventDefault()
        handleStep(1)
      } else if (key === 'b') {
        e.preventDefault()
        handleStep(-1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const progressPct =
    segments.length > 0 && speech.activeIndex >= 0
      ? Math.round(((speech.activeIndex + 1) / segments.length) * 100)
      : 0

  return (
    <WorkspaceLayout
      title={doc ? `Audio Studio · ${doc.title}` : 'Audio Studio'}
      subtitle="Listen to extracted document content using browser Text-to-Speech with adjustable rate, voice, and live passage tracking."
      actions={
        doc && doc.status === 'ready' ? (
          <Link
            to={`/read/${doc.id}`}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium no-underline btn-secondary"
          >
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            <span>Open in Reading Studio</span>
          </Link>
        ) : null
      }
    >
      {/* Document selector */}
      <div className="surface-card p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-1">
          <label htmlFor="audio-doc-select" className="text-xs font-semibold uppercase tracking-wider shrink-0" style={{ color: 'var(--text-secondary)' }}>
            Document
          </label>
          <select
            id="audio-doc-select"
            value={doc?.id || ''}
            onChange={(e) => {
              speech.stop()
              if (e.target.value) navigate(`/audio/${e.target.value}`)
            }}
            className="flex-1 max-w-md px-3 py-1.5 text-sm rounded border"
            style={{
              borderColor: 'var(--border-default)',
              backgroundColor: 'var(--bg-page)',
              color: 'var(--text-primary)',
            }}
          >
            <option value="" disabled>
              {readyDocs.length ? 'Select a document to listen…' : 'No ready documents available'}
            </option>
            {readyDocs.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title} ({item.wordCount.toLocaleString()} words)
              </option>
            ))}
          </select>
        </div>

        {preferences.keyboardHints && (
          <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Shortcuts: Alt+P Play/Pause · Alt+S Stop · Alt+B/N Prev/Next passage
          </span>
        )}
      </div>

      {!speech.supported && (
        <div
          role="alert"
          className="mb-6 p-4 rounded border text-sm"
          style={{
            backgroundColor: 'var(--status-warn-bg)',
            borderColor: 'var(--status-warn-border)',
            color: 'var(--status-warn-text)',
          }}
        >
          Your browser does not expose the Web SpeechSynthesis API. Try a modern desktop browser such as Chrome, Edge, Safari, or Firefox.
        </div>
      )}

      {(error || speech.error) && (
        <div
          role="alert"
          className="mb-6 p-4 rounded border text-sm"
          style={{
            backgroundColor: 'var(--status-error-bg)',
            borderColor: 'var(--status-error-border)',
            color: 'var(--status-error-text)',
          }}
        >
          {error || speech.error}
        </div>
      )}

      {loading ? (
        <div className="surface-card p-8 text-sm" style={{ color: 'var(--text-secondary)' }}>
          Loading audio studio…
        </div>
      ) : !doc ? (
        <div className="surface-card p-10 text-center">
          <Headphones className="w-7 h-7 mx-auto mb-3" style={{ color: 'var(--text-secondary)' }} aria-hidden="true" />
          <h2 className="text-base font-semibold" style={{ color: 'var(--text-heading)' }}>
            No readable document selected
          </h2>
          <p className="text-sm mt-1.5 mb-5" style={{ color: 'var(--text-secondary)' }}>
            Upload a PDF with selectable text to listen to it here.
          </p>
          <Link
            to="/upload"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded no-underline"
            style={{ backgroundColor: 'var(--accent)', color: '#ffffff' }}
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Upload PDF Document</span>
          </Link>
        </div>
      ) : doc.status !== 'ready' ? (
        <div
          role="status"
          className="surface-card p-6 flex items-start gap-3 text-sm"
          style={{
            backgroundColor: 'var(--status-warn-bg)',
            borderColor: 'var(--status-warn-border)',
            color: 'var(--status-warn-text)',
          }}
        >
          <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Audio playback unavailable for this file</p>
            <p className="mt-1">{doc.statusMessage}</p>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Player Controls */}
          <section aria-label="Speech playback controls" className="surface-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2.5">
                {speech.status === 'playing' ? (
                  <button
                    type="button"
                    onClick={handleTogglePlayPause}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded"
                    style={{ backgroundColor: 'var(--bg-charcoal)', color: 'var(--text-on-charcoal)' }}
                  >
                    <Pause className="w-4 h-4" aria-hidden="true" />
                    <span>Pause</span>
                  </button>
                ) : speech.status === 'paused' ? (
                  <button
                    type="button"
                    onClick={handleTogglePlayPause}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded"
                    style={{ backgroundColor: 'var(--accent)', color: '#ffffff' }}
                  >
                    <Play className="w-4 h-4" aria-hidden="true" />
                    <span>Resume</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleTogglePlayPause}
                    disabled={!segments.length || !speech.supported}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium disabled:opacity-50 btn-primary"
                  >
                    <Play className="w-4 h-4" aria-hidden="true" />
                    <span>Play</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleStop}
                  disabled={speech.status === 'idle'}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded border disabled:opacity-40"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-heading)',
                  }}
                >
                  <Square className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Stop</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleStep(-1)}
                  disabled={!segments.length || speech.activeIndex <= 0}
                  className="p-2 rounded border disabled:opacity-40"
                  style={{ borderColor: 'var(--border-default)', backgroundColor: 'var(--bg-page)' }}
                  aria-label="Previous passage"
                  title="Previous passage"
                >
                  <SkipBack className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => handleStep(1)}
                  disabled={!segments.length || speech.activeIndex >= segments.length - 1}
                  className="p-2 rounded border disabled:opacity-40"
                  style={{ borderColor: 'var(--border-default)', backgroundColor: 'var(--bg-page)' }}
                  aria-label="Next passage"
                  title="Next passage"
                >
                  <SkipForward className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                {speech.activeIndex >= 0
                  ? `Passage ${speech.activeIndex + 1} of ${segments.length} (${progressPct}%)`
                  : `${segments.length} passages ready`}
              </div>
            </div>

            {/* Progress bar */}
            <div
              className="w-full h-1.5 rounded overflow-hidden"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
              role="progressbar"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Document reading progress"
            >
              <div
                className="h-full transition-all"
                style={{ width: `${progressPct}%`, backgroundColor: 'var(--accent)' }}
              />
            </div>

            {/* Speed and Voice */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t" style={{ borderColor: 'var(--border-default)' }}>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="speech-rate-range" className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                    Reading Speed
                  </label>
                  <span className="text-xs font-medium tabular-nums" style={{ color: 'var(--text-heading)' }}>
                    {speech.speechRate.toFixed(2)}×
                  </span>
                </div>
                <input
                  id="speech-rate-range"
                  type="range"
                  min="0.5"
                  max="2.0"
                  step="0.05"
                  value={speech.speechRate}
                  onChange={(e) => {
                    const next = Number(e.target.value)
                    speech.changeRate(next)
                    updatePreference('speechRate', next)
                  }}
                  className="w-full"
                />
                <div className="flex gap-1.5 mt-2">
                  {[0.75, 1.0, 1.25, 1.5, 1.75].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        speech.changeRate(preset)
                        updatePreference('speechRate', preset, `Reading speed set to ${preset}x.`)
                      }}
                      className="px-2 py-1 text-xs rounded border tabular-nums"
                      style={{
                        borderColor: Math.abs(speech.speechRate - preset) < 0.03 ? 'var(--accent)' : 'var(--border-default)',
                        backgroundColor: Math.abs(speech.speechRate - preset) < 0.03 ? 'var(--accent-subtle)' : 'var(--bg-page)',
                        color: Math.abs(speech.speechRate - preset) < 0.03 ? 'var(--accent-text)' : 'var(--text-primary)',
                      }}
                    >
                      {preset}×
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="speech-voice-select" className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  Voice Selection
                </label>
                <select
                  id="speech-voice-select"
                  value={speech.selectedVoiceURI}
                  onChange={(e) => {
                    speech.changeVoice(e.target.value)
                    updatePreference('preferredVoice', e.target.value)
                  }}
                  className="w-full px-3 py-2 text-sm rounded border"
                  style={{
                    borderColor: 'var(--border-default)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {speech.voices.length === 0 ? (
                    <option value="">System default voice</option>
                  ) : (
                    speech.voices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {v.name} ({v.lang})
                      </option>
                    ))
                  )}
                </select>
                <p className="text-xs mt-1.5" style={{ color: 'var(--text-secondary)' }}>
                  Available voices depend on your browser and operating system speech engines.
                </p>
              </div>
            </div>
          </section>

          {/* Highlighted Passage Stream */}
          <section aria-label="Document passages with live highlighting" className="surface-card overflow-hidden">
            <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-default)', backgroundColor: 'var(--bg-subtle)' }}>
              <h2 className="text-sm font-semibold flex items-center gap-2" style={{ color: 'var(--text-heading)' }}>
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>Passages (click any passage to listen from there)</span>
              </h2>
            </div>

            <div className="divide-y max-h-[60vh] overflow-y-auto" style={{ borderColor: 'var(--border-default)' }}>
              {segments.map((seg) => {
                const isActive = seg.index === speech.activeIndex
                return (
                  <button
                    key={seg.index}
                    ref={isActive ? activeSegRef : null}
                    type="button"
                    onClick={() => speech.play(seg.index)}
                    aria-current={isActive ? 'true' : undefined}
                    className="w-full text-left px-5 py-4 transition-colors flex items-start gap-4 border-l-4"
                    style={{
                      backgroundColor: isActive ? 'var(--accent-subtle)' : 'var(--bg-elevated)',
                      borderLeftColor: isActive ? 'var(--accent)' : 'transparent',
                    }}
                  >
                    <span
                      className="text-xs font-mono shrink-0 mt-1 tabular-nums"
                      style={{ color: isActive ? 'var(--accent-text)' : 'var(--text-secondary)' }}
                    >
                      p.{seg.page} · #{seg.index + 1}
                    </span>
                    <span
                      className="reading-surface text-base leading-relaxed"
                      style={{
                        color: 'var(--text-primary)',
                        fontWeight: seg.type === 'heading' ? 600 : 400,
                      }}
                    >
                      {seg.text}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
        </div>
      )}
    </WorkspaceLayout>
  )
}
