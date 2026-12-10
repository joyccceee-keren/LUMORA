import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  Upload,
  Volume2,
} from 'lucide-react'
import { AskLumoraPanel } from '../components/AskLumoraPanel'
import { VoiceCommandBar } from '../components/VoiceCommandBar'
import { useAccessibility } from '../context/AccessibilityContext'
import { buildSpeechSegments, useSpeechSynthesis } from '../hooks/useSpeechSynthesis'
import { useVoiceCommands } from '../hooks/useVoiceCommands'
import { WorkspaceLayout } from '../layouts/WorkspaceLayout'
import { api } from '../services/api'

export function AudioStudioPage() {
  const { id } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { preferences, updatePreference, announce } = useAccessibility()

  const [documents, setDocuments] = useState([])
  const [doc, setDoc] = useState(null)
  const [neuralTtsAvailable, setNeuralTtsAvailable] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastVoiceAction, setLastVoiceAction] = useState('')
  const [assistantRequest, setAssistantRequest] = useState(null)
  const activeSegRef = useRef(null)

  useEffect(() => {
    api
      .health()
      .then((res) => {
        setNeuralTtsAvailable(Boolean(res?.tts?.neuralTtsConfigured))
      })
      .catch(() => {})
  }, [])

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
    volume: preferences.speechVolume ?? 1.0,
    preferredVoice: preferences.preferredVoice || '',
    neuralTtsAvailable,
  })

  const totalPages = doc?.pageCount || 1
  const currentPage = speech.activeSegment?.page || segments[speech.lastIndex]?.page || 1

  useEffect(() => {
    if (speech.activeIndex >= 0 && activeSegRef.current) {
      activeSegRef.current.scrollIntoView({
        behavior: preferences.reducedMotion ? 'auto' : 'smooth',
        block: 'nearest',
      })
    }
  }, [speech.activeIndex, preferences.reducedMotion])

  const handleTogglePlayPause = useCallback(() => {
    if (speech.status === 'playing') {
      speech.pause()
      announce('Audio playback paused.')
      setLastVoiceAction('Paused reading')
    } else if (speech.status === 'paused') {
      speech.resume()
      announce('Audio playback resumed.')
      setLastVoiceAction('Resumed reading')
    } else {
      speech.play(speech.lastIndex || 0)
      announce('Audio playback started.')
      setLastVoiceAction('Reading PDF aloud')
    }
  }, [announce, speech])

  const handleStop = useCallback(() => {
    speech.stop()
    announce('Audio playback stopped.')
    setLastVoiceAction('Stopped reading')
  }, [announce, speech])

  const handleRepeat = useCallback(() => {
    if (speech.repeatCurrent()) {
      announce('Repeating current passage.')
      setLastVoiceAction('Repeated current passage')
    }
  }, [announce, speech])

  const handleStep = useCallback(
    (delta) => {
      if (!segments.length) return
      const current = speech.activeIndex >= 0 ? speech.activeIndex : speech.lastIndex
      const next = Math.max(0, Math.min(segments.length - 1, current + delta))
      speech.play(next)
      announce(`Reading passage ${next + 1} of ${segments.length}.`)
      setLastVoiceAction(`Passage ${next + 1} of ${segments.length}`)
    },
    [announce, segments.length, speech],
  )

  const handleJumpPage = useCallback(
    (targetPage) => {
      if (!segments.length) return
      const clamped = Math.max(1, Math.min(totalPages, targetPage))
      if (speech.playPage(clamped)) {
        announce(`Reading page ${clamped} of ${totalPages}.`)
        setLastVoiceAction(`Reading Page ${clamped}`)
      }
    },
    [announce, segments.length, speech, totalPages],
  )

  const handleStepRate = useCallback(
    (delta) => {
      const next = speech.changeRate(speech.speechRate + delta)
      updatePreference('speechRate', next, `Reading speed set to ${next.toFixed(2)}x.`)
      setLastVoiceAction(`Speed ${next.toFixed(2)}×`)
    },
    [speech, updatePreference],
  )

  const triggerExplainParagraph = useCallback(
    (paragraphOverride = null, pageOverride = null, autoSpeak = true) => {
      if (!doc?.id) return
      const fallbackSeg = speech.activeSegment || segments[speech.lastIndex] || segments[0]
      const targetText = paragraphOverride || fallbackSeg?.text || ''
      const targetPage = pageOverride || fallbackSeg?.page || currentPage
      speech.stop()
      setAssistantRequest({
        id: Date.now(),
        question: 'Explain this paragraph in simple words.',
        paragraphText: targetText,
        pageNumber: targetPage,
        autoSpeak,
      })
      setLastVoiceAction('Explaining paragraph in simple words')
    },
    [currentPage, doc?.id, segments, speech],
  )

  const handleVoiceCommand = useCallback(
    (cmd) => {
      if (!cmd) return
      switch (cmd.type) {
        case 'play':
          speech.play(speech.activeIndex >= 0 ? speech.activeIndex : speech.lastIndex || 0)
          announce('Started reading PDF.')
          setLastVoiceAction('Started reading PDF')
          break
        case 'pause':
          speech.pause()
          announce('Paused reading.')
          setLastVoiceAction('Paused reading')
          break
        case 'resume':
          if (speech.status === 'paused') {
            speech.resume()
          } else {
            speech.play(speech.lastIndex || 0)
          }
          announce('Continued reading.')
          setLastVoiceAction('Continued reading')
          break
        case 'stop':
          handleStop()
          break
        case 'repeat':
          handleRepeat()
          break
        case 'next_page':
          handleJumpPage(currentPage + 1)
          break
        case 'prev_page':
          handleJumpPage(currentPage - 1)
          break
        case 'slower':
          handleStepRate(-0.2)
          break
        case 'faster':
          handleStepRate(0.2)
          break
        case 'explain_paragraph':
          triggerExplainParagraph(null, null, true)
          break
        case 'ask':
          if (doc?.id) {
            speech.stop()
            setAssistantRequest({
              id: Date.now(),
              question: cmd.question,
              pageNumber: currentPage,
              autoSpeak: true,
            })
            setLastVoiceAction(`Asked LUMORA: "${cmd.question}"`)
          }
          break
        default:
          break
      }
    },
    [
      announce,
      currentPage,
      doc?.id,
      handleJumpPage,
      handleRepeat,
      handleStepRate,
      handleStop,
      speech,
      triggerExplainParagraph,
    ],
  )

  const voice = useVoiceCommands({
    onCommand: handleVoiceCommand,
    ttsActive: speech.status === 'playing',
  })

  useEffect(() => {
    const onExternalAction = (event) => {
      handleVoiceCommand(event.detail)
    }
    window.addEventListener('lumora:voice-action', onExternalAction)
    return () => window.removeEventListener('lumora:voice-action', onExternalAction)
  }, [handleVoiceCommand])

  // Start speaking when explicitly requested from UploadPage or Voice Companion (?listen=1)
  useEffect(() => {
    if (searchParams.get('listen') === '1' && doc?.id === id && doc?.status === 'ready' && segments.length > 0) {
      setSearchParams({}, { replace: true })
      speech.play(0)
      announce(`Started speaking ${doc.title}. Say Stop speaking or press Alt S to stop.`)
      setLastVoiceAction('Started speaking')
    }
  }, [announce, doc?.id, doc?.status, doc?.title, id, searchParams, segments.length, setSearchParams, speech])

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!e.altKey) return
      const key = e.key.toLowerCase()
      if (key === 'm') {
        e.preventDefault()
        voice.toggleListening()
        return
      }
      if (!segments.length) return
      if (key === 'p') {
        e.preventDefault()
        handleTogglePlayPause()
      } else if (key === 's') {
        e.preventDefault()
        handleStop()
      } else if (key === 'r') {
        e.preventDefault()
        handleRepeat()
      } else if (key === 'n') {
        e.preventDefault()
        handleStep(1)
      } else if (key === 'b') {
        e.preventDefault()
        handleStep(-1)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        handleJumpPage(currentPage + 1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        handleJumpPage(currentPage - 1)
      } else if (key === '-' || key === '_') {
        e.preventDefault()
        handleStepRate(-0.15)
      } else if (key === '=' || key === '+') {
        e.preventDefault()
        handleStepRate(0.15)
      } else if (key === 'e') {
        e.preventDefault()
        triggerExplainParagraph(null, null, true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    currentPage,
    handleJumpPage,
    handleRepeat,
    handleStep,
    handleStepRate,
    handleStop,
    handleTogglePlayPause,
    segments.length,
    triggerExplainParagraph,
    voice,
  ])

  const progressPct =
    segments.length > 0 && speech.activeIndex >= 0
      ? Math.round(((speech.activeIndex + 1) / segments.length) * 100)
      : 0

  return (
    <WorkspaceLayout
      title={doc ? `Voice Reader · ${doc.title}` : 'AI Voice PDF Reader'}
      subtitle="Listen to your PDF with natural voices, voice commands, page navigation, and Ask LUMORA explanations."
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
            className="flex-1 max-w-md px-3.5 py-1.5 text-sm rounded-full border"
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
                {item.title} ({item.pageCount} pages · {item.wordCount.toLocaleString()} words)
              </option>
            ))}
          </select>
        </div>

        {doc?.pageCount > 0 && (
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => handleJumpPage(currentPage - 1)}
              disabled={currentPage <= 1}
              className="p-1.5 rounded-full border disabled:opacity-40"
              style={{ borderColor: 'var(--border-default)', backgroundColor: 'var(--bg-page)' }}
              aria-label="Read previous page"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <span className="tabular-nums font-medium" style={{ color: 'var(--text-heading)' }}>
              Page {currentPage} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => handleJumpPage(currentPage + 1)}
              disabled={currentPage >= totalPages}
              className="p-1.5 rounded-full border disabled:opacity-40"
              style={{ borderColor: 'var(--border-default)', backgroundColor: 'var(--bg-page)' }}
              aria-label="Read next page"
            >
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Opt-in Voice Command Bar */}
      {doc && doc.status === 'ready' && (
        <div className="mb-6">
          <VoiceCommandBar voice={voice} lastActionMessage={lastVoiceAction} />
        </div>
      )}

      {!speech.supported && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-2xl border text-sm"
          style={{
            backgroundColor: 'var(--status-warn-bg)',
            borderColor: 'var(--status-warn-border)',
            color: 'var(--status-warn-text)',
          }}
        >
          Your browser does not expose the Web SpeechSynthesis API. Try Chrome, Edge, Safari, or Firefox.
        </div>
      )}

      {(error || speech.error) && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-2xl border text-sm"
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
          Loading voice reader…
        </div>
      ) : !doc ? (
        <div className="surface-card p-10 text-center">
          <Headphones className="w-7 h-7 mx-auto mb-3" style={{ color: 'var(--text-secondary)' }} aria-hidden="true" />
          <h2 className="text-base font-semibold" style={{ color: 'var(--text-heading)' }}>
            No readable document selected
          </h2>
          <p className="text-sm mt-1.5 mb-5" style={{ color: 'var(--text-secondary)' }}>
            Upload a PDF with selectable or scanned OCR text to listen to it here.
          </p>
          <Link
            to="/upload"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium no-underline btn-primary"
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
                    className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium btn-primary"
                  >
                    <Pause className="w-4 h-4" aria-hidden="true" />
                    <span>Pause</span>
                  </button>
                ) : speech.status === 'paused' ? (
                  <button
                    type="button"
                    onClick={handleTogglePlayPause}
                    className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium rounded-full"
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
                    className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium disabled:opacity-50 btn-primary"
                  >
                    <Play className="w-4 h-4" aria-hidden="true" />
                    <span>Read PDF</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleStop}
                  disabled={speech.status === 'idle'}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium btn-secondary disabled:opacity-40"
                >
                  <Square className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Stop</span>
                </button>

                <button
                  type="button"
                  onClick={handleRepeat}
                  disabled={!segments.length}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium btn-secondary disabled:opacity-40"
                  aria-label="Repeat current sentence or paragraph"
                  title="Repeat current passage (Alt+R)"
                >
                  <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Repeat</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleStep(-1)}
                  disabled={!segments.length}
                  className="p-2 rounded-full border disabled:opacity-40"
                  style={{ borderColor: 'var(--border-default)', backgroundColor: 'var(--bg-page)' }}
                  aria-label="Previous passage"
                  title="Previous passage (Alt+B)"
                >
                  <SkipBack className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => handleStep(1)}
                  disabled={!segments.length}
                  className="p-2 rounded-full border disabled:opacity-40"
                  style={{ borderColor: 'var(--border-default)', backgroundColor: 'var(--bg-page)' }}
                  aria-label="Next passage"
                  title="Next passage (Alt+N)"
                >
                  <SkipForward className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                {speech.activeIndex >= 0
                  ? `Page ${currentPage} · Passage ${speech.activeIndex + 1} of ${segments.length} (${progressPct}%)`
                  : `${segments.length} passages ready`}
              </div>
            </div>

            {/* Progress bar */}
            <div
              className="w-full h-1.5 rounded-full overflow-hidden"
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

            {/* Speed, Volume, Voice & Auto-continue */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-3 border-t" style={{ borderColor: 'var(--border-default)' }}>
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
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[0.75, 1.0, 1.25, 1.5, 1.75].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        speech.changeRate(preset)
                        updatePreference('speechRate', preset, `Reading speed set to ${preset}x.`)
                      }}
                      className="px-2.5 py-0.5 text-xs rounded-full border tabular-nums"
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
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="speech-volume-range" className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                    Volume
                  </label>
                  <span className="text-xs font-medium tabular-nums" style={{ color: 'var(--text-heading)' }}>
                    {Math.round(speech.speechVolume * 100)}%
                  </span>
                </div>
                <input
                  id="speech-volume-range"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={speech.speechVolume}
                  onChange={(e) => {
                    const next = Number(e.target.value)
                    speech.changeVolume(next)
                    updatePreference('speechVolume', next)
                  }}
                  className="w-full"
                />
                <label className="mt-3 flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-primary)' }}>
                  <input
                    type="checkbox"
                    checked={speech.autoContinue}
                    onChange={(e) => speech.setAutoContinue(e.target.checked)}
                    className="w-4 h-4 accent-[#2DA44E]"
                  />
                  <span>Auto-continue to next paragraph</span>
                </label>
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
                  className="w-full px-3 py-2 text-sm rounded-full border"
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
                {neuralTtsAvailable && (
                  <label className="mt-2 flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-primary)' }}>
                    <input
                      type="checkbox"
                      checked={speech.useNeuralVoice}
                      onChange={(e) => speech.setUseNeuralVoice(e.target.checked)}
                      className="w-4 h-4 accent-[#2DA44E]"
                    />
                    <span>Use Cloud AI Neural Voice</span>
                  </label>
                )}
              </div>
            </div>
          </section>

          {/* Highlighted Passage Stream */}
          <section aria-label="Document passages with live highlighting" className="surface-card overflow-hidden">
            <div className="px-6 py-4 border-b flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--border-default)', backgroundColor: 'var(--bg-subtle)' }}>
              <h2 className="text-sm font-semibold flex items-center gap-2" style={{ color: 'var(--text-heading)' }}>
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>Document Passages (select any passage to listen or explain)</span>
              </h2>
              <button
                type="button"
                onClick={() => triggerExplainParagraph(null, null, true)}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium btn-secondary"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Explain active passage</span>
              </button>
            </div>

            <div className="divide-y max-h-[52vh] overflow-y-auto" style={{ borderColor: 'var(--border-default)' }}>
              {segments.map((seg) => {
                const isActive = seg.index === speech.activeIndex
                return (
                  <div
                    key={seg.index}
                    ref={isActive ? activeSegRef : null}
                    className="px-5 py-4 transition-colors flex items-start justify-between gap-4 border-l-4"
                    style={{
                      backgroundColor: isActive ? 'var(--accent-subtle)' : 'var(--bg-elevated)',
                      borderLeftColor: isActive ? 'var(--accent)' : 'transparent',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => speech.play(seg.index)}
                      aria-current={isActive ? 'true' : undefined}
                      className="flex-1 text-left flex items-start gap-4 bg-transparent border-0 p-0 cursor-pointer"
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

                    <button
                      type="button"
                      onClick={() => triggerExplainParagraph(seg.text, seg.page, true)}
                      className="px-2.5 py-1 text-xs font-medium btn-secondary shrink-0"
                      aria-label={`Explain passage ${seg.index + 1} in simple words`}
                    >
                      Explain
                    </button>
                  </div>
                )
              })}
            </div>
          </section>

          {/* Ask LUMORA Document Assistant */}
          <AskLumoraPanel
            documentId={doc.id}
            documentTitle={doc.title}
            currentPage={currentPage}
            activeParagraph={(speech.activeSegment || segments[speech.lastIndex])?.text || null}
            externalQuestionRequest={assistantRequest}
            onSpeakAnswer={(answerText) => speech.speakCustomText(answerText)}
            onStopSpeaking={() => speech.stop()}
          />
        </div>
      )}
    </WorkspaceLayout>
  )
}
