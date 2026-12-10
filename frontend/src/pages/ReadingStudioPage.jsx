import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Contrast,
  Headphones,
  Minus,
  Pause,
  Play,
  Plus,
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

export function ReadingStudioPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { preferences, updatePreference, announce } = useAccessibility()

  const [documents, setDocuments] = useState([])
  const [doc, setDoc] = useState(null)
  const [activePage, setActivePage] = useState(1)
  const [viewMode, setViewMode] = useState('all') // all | page
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showVoiceTools, setShowVoiceTools] = useState(false)
  const [lastVoiceAction, setLastVoiceAction] = useState('')
  const [assistantRequest, setAssistantRequest] = useState(null)

  useEffect(() => {
    let active = true
    async function loadList() {
      try {
        const res = await api.listDocuments()
        if (!active) return
        const items = res.items || []
        setDocuments(items)
        if (!id) {
          const firstReady = items.find((item) => item.status === 'ready')
          if (firstReady) {
            navigate(`/read/${firstReady.id}`, { replace: true })
          } else {
            setLoading(false)
          }
        }
      } catch (err) {
        if (!active) return
        setError(err.message || 'Unable to load documents.')
        setLoading(false)
      }
    }
    loadList()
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
        setActivePage(1)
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
  const pages = useMemo(() => (Array.isArray(doc?.pages) ? doc.pages : []), [doc])
  const segments = useMemo(() => buildSpeechSegments(doc), [doc])

  const speech = useSpeechSynthesis({
    segments,
    rate: preferences.speechRate || 1.0,
    volume: preferences.speechVolume ?? 1.0,
    preferredVoice: preferences.preferredVoice || '',
  })

  const outlineHeadings = useMemo(() => {
    const items = []
    for (const page of pages) {
      for (const blk of page.blocks || []) {
        if (blk.type === 'heading') {
          items.push({ page: page.page, text: blk.text })
        }
      }
    }
    return items
  }, [pages])

  const visiblePages = useMemo(() => {
    if (viewMode === 'page') {
      return pages.filter((p) => p.page === activePage)
    }
    return pages
  }, [pages, viewMode, activePage])

  const jumpToPage = useCallback(
    (pageNum) => {
      const clamped = Math.max(1, Math.min(pageNum, pages.length || 1))
      setActivePage(clamped)
      if (viewMode === 'all') {
        const el = document.getElementById(`reading-page-${clamped}`)
        if (el) el.scrollIntoView({ behavior: preferences.reducedMotion ? 'auto' : 'smooth', block: 'start' })
      }
      announce(`Viewing page ${clamped} of ${pages.length || 1}.`)
      return clamped
    },
    [announce, pages.length, preferences.reducedMotion, viewMode],
  )

  const handleToggleReadAloud = useCallback(() => {
    if (speech.status === 'playing') {
      speech.pause()
      announce('Paused reading aloud.')
      setLastVoiceAction('Paused reading')
    } else if (speech.status === 'paused') {
      speech.resume()
      announce('Resumed reading aloud.')
      setLastVoiceAction('Resumed reading')
    } else {
      speech.playPage(activePage)
      announce(`Reading page ${activePage} aloud.`)
      setLastVoiceAction(`Reading Page ${activePage}`)
    }
  }, [activePage, announce, speech])

  const speakBlock = (pageNumber, blockIndex) => {
    const segIdx = segments.findIndex((s) => s.page === pageNumber && s.blockIndex === blockIndex)
    if (segIdx >= 0) {
      speech.play(segIdx)
      announce(`Reading passage on page ${pageNumber}.`)
    }
  }

  const explainBlock = (pageNumber, text) => {
    speech.stop()
    setShowVoiceTools(true)
    setAssistantRequest({
      id: Date.now(),
      question: 'Explain this paragraph in simple words.',
      pageNumber,
      paragraphText: text,
      autoSpeak: true,
    })
  }

  const handleVoiceCommand = useCallback(
    (cmd) => {
      if (!cmd) return
      switch (cmd.type) {
        case 'play':
          speech.playPage(activePage)
          setLastVoiceAction(`Reading Page ${activePage}`)
          break
        case 'pause':
          speech.pause()
          setLastVoiceAction('Paused reading')
          break
        case 'resume':
          if (speech.status === 'paused') speech.resume()
          else speech.play(speech.lastIndex || 0)
          setLastVoiceAction('Continued reading')
          break
        case 'stop':
          speech.stop()
          setLastVoiceAction('Stopped reading')
          break
        case 'repeat':
          speech.repeatCurrent()
          setLastVoiceAction('Repeated current passage')
          break
        case 'next_page': {
          const next = jumpToPage(activePage + 1)
          speech.playPage(next)
          setLastVoiceAction(`Moved to Page ${next}`)
          break
        }
        case 'prev_page': {
          const prev = jumpToPage(activePage - 1)
          speech.playPage(prev)
          setLastVoiceAction(`Moved to Page ${prev}`)
          break
        }
        case 'slower': {
          const rate = speech.changeRate(speech.speechRate - 0.2)
          updatePreference('speechRate', rate)
          setLastVoiceAction(`Speed ${rate.toFixed(2)}×`)
          break
        }
        case 'faster': {
          const rate = speech.changeRate(speech.speechRate + 0.2)
          updatePreference('speechRate', rate)
          setLastVoiceAction(`Speed ${rate.toFixed(2)}×`)
          break
        }
        case 'explain_paragraph': {
          const seg = speech.activeSegment || segments.find((s) => s.page === activePage) || segments[0]
          if (seg) explainBlock(seg.page, seg.text)
          setLastVoiceAction('Explaining paragraph')
          break
        }
        case 'ask':
          if (doc?.id) {
            setShowVoiceTools(true)
            setAssistantRequest({
              id: Date.now(),
              question: cmd.question,
              pageNumber: activePage,
              autoSpeak: true,
            })
            setLastVoiceAction(`Asked LUMORA: "${cmd.question}"`)
          }
          break
        default:
          break
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activePage, doc?.id, jumpToPage, segments, speech, updatePreference],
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

  useEffect(() => {
    if (!pages.length) return
    const handleKeyDown = (e) => {
      if (!e.altKey) return
      const key = e.key.toLowerCase()
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        jumpToPage(activePage + 1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        jumpToPage(activePage - 1)
      } else if (key === 'p') {
        e.preventDefault()
        handleToggleReadAloud()
      } else if (key === 's') {
        e.preventDefault()
        speech.stop()
      } else if (key === 'm') {
        e.preventDefault()
        setShowVoiceTools(true)
        voice.toggleListening()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activePage, handleToggleReadAloud, jumpToPage, pages.length, speech, voice])

  return (
    <WorkspaceLayout
      title={doc ? doc.title : 'Reading Studio'}
      subtitle={
        doc
          ? `${doc.pageCount} page(s) · ${doc.wordCount.toLocaleString()} words · Customizable accessible reader`
          : 'Open any extracted PDF in a customizable, screen-reader-ready reading surface.'
      }
      actions={
        doc && doc.status === 'ready' ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleReadAloud}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium btn-secondary"
            >
              {speech.status === 'playing' ? (
                <>
                  <Pause className="w-4 h-4" aria-hidden="true" />
                  <span>Pause Voice</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                  <span>Read Aloud</span>
                </>
              )}
            </button>
            {speech.status !== 'idle' && (
              <button
                type="button"
                onClick={() => speech.stop()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium btn-secondary"
                aria-label="Stop reading aloud"
              >
                <Square className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Stop</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowVoiceTools((v) => !v)}
              aria-expanded={showVoiceTools}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium btn-secondary"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Voice & Ask LUMORA</span>
            </button>
            <Link
              to={`/audio/${doc.id}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium no-underline btn-primary"
            >
              <Headphones className="w-4 h-4" aria-hidden="true" />
              <span>Full Voice Reader</span>
            </Link>
          </div>
        ) : null
      }
    >
      {/* Document Picker & Reading Controls Bar */}
      <section aria-label="Reading controls" className="surface-card p-4 mb-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-1">
            <label htmlFor="reading-doc-select" className="text-xs font-semibold uppercase tracking-wider shrink-0" style={{ color: 'var(--text-secondary)' }}>
              Document
            </label>
            <select
              id="reading-doc-select"
              value={doc?.id || ''}
              onChange={(e) => {
                speech.stop()
                if (e.target.value) navigate(`/read/${e.target.value}`)
              }}
              className="flex-1 max-w-md px-3 py-1.5 text-sm rounded-full border"
              style={{
                borderColor: 'var(--border-default)',
                backgroundColor: 'var(--bg-page)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="" disabled>
                {readyDocs.length ? 'Select a ready document…' : 'No ready PDF documents available'}
              </option>
              {readyDocs.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title} ({item.pageCount} pages)
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Font size */}
            <div className="inline-flex items-center rounded-full border" style={{ borderColor: 'var(--border-default)' }}>
              <button
                type="button"
                onClick={() =>
                  updatePreference('fontSize', Math.max(14, preferences.fontSize - 2), `Font size ${Math.max(14, preferences.fontSize - 2)} pixels.`)
                }
                className="px-2.5 py-1.5 text-xs"
                aria-label="Decrease reading font size"
              >
                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span className="px-2 text-xs font-medium tabular-nums" style={{ color: 'var(--text-heading)' }}>
                {preferences.fontSize}px
              </span>
              <button
                type="button"
                onClick={() =>
                  updatePreference('fontSize', Math.min(28, preferences.fontSize + 2), `Font size ${Math.min(28, preferences.fontSize + 2)} pixels.`)
                }
                className="px-2.5 py-1.5 text-xs"
                aria-label="Increase reading font size"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <label htmlFor="reading-line-height" className="sr-only">
              Line spacing
            </label>
            <select
              id="reading-line-height"
              value={preferences.lineHeight}
              onChange={(e) => updatePreference('lineHeight', Number(e.target.value), `Line spacing set to ${e.target.value}.`)}
              className="px-3 py-1.5 text-xs rounded-full border"
              style={{
                borderColor: 'var(--border-default)',
                backgroundColor: 'var(--bg-page)',
                color: 'var(--text-primary)',
              }}
              aria-label="Line spacing"
            >
              <option value={1.4}>Line spacing: 1.4</option>
              <option value={1.7}>Line spacing: 1.7</option>
              <option value={2.0}>Line spacing: 2.0</option>
            </select>

            <select
              value={preferences.fontFamily}
              onChange={(e) => updatePreference('fontFamily', e.target.value, `Font family changed to ${e.target.value}.`)}
              className="px-3 py-1.5 text-xs rounded-full border"
              style={{
                borderColor: 'var(--border-default)',
                backgroundColor: 'var(--bg-page)',
                color: 'var(--text-primary)',
              }}
              aria-label="Reading font family"
            >
              <option value="sans">Font: Sans-serif</option>
              <option value="serif">Font: Serif</option>
              <option value="mono">Font: Monospace</option>
            </select>

            <button
              type="button"
              onClick={() =>
                updatePreference('highContrast', !preferences.highContrast, !preferences.highContrast ? 'High contrast enabled.' : 'High contrast disabled.')
              }
              aria-pressed={preferences.highContrast}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full border"
              style={{
                borderColor: preferences.highContrast ? 'var(--accent)' : 'var(--border-default)',
                backgroundColor: preferences.highContrast ? 'var(--accent-subtle)' : 'var(--bg-page)',
                color: preferences.highContrast ? 'var(--accent-text)' : 'var(--text-primary)',
              }}
            >
              <Contrast className="w-3.5 h-3.5" aria-hidden="true" />
              <span>High Contrast</span>
            </button>
          </div>
        </div>

        {pages.length > 0 && (
          <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-3 text-xs" style={{ borderColor: 'var(--border-default)' }}>
            <div className="inline-flex p-0.5 rounded-full border" style={{ borderColor: 'var(--border-default)', backgroundColor: 'var(--bg-subtle)' }}>
              <button
                type="button"
                onClick={() => setViewMode('all')}
                aria-pressed={viewMode === 'all'}
                className="px-3 py-1 rounded-full transition-colors"
                style={{
                  backgroundColor: viewMode === 'all' ? 'var(--bg-elevated)' : 'transparent',
                  color: viewMode === 'all' ? 'var(--text-heading)' : 'var(--text-secondary)',
                }}
              >
                All pages
              </button>
              <button
                type="button"
                onClick={() => setViewMode('page')}
                aria-pressed={viewMode === 'page'}
                className="px-3 py-1 rounded-full transition-colors"
                style={{
                  backgroundColor: viewMode === 'page' ? 'var(--bg-elevated)' : 'transparent',
                  color: viewMode === 'page' ? 'var(--text-heading)' : 'var(--text-secondary)',
                }}
              >
                Single page
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => jumpToPage(activePage - 1)}
                disabled={activePage <= 1}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full border disabled:opacity-40"
                style={{ borderColor: 'var(--border-default)', backgroundColor: 'var(--bg-page)' }}
                aria-label="Previous page"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Prev</span>
              </button>
              <span className="tabular-nums font-medium" style={{ color: 'var(--text-heading)' }}>
                Page {activePage} of {pages.length}
              </span>
              <button
                type="button"
                onClick={() => jumpToPage(activePage + 1)}
                disabled={activePage >= pages.length}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full border disabled:opacity-40"
                style={{ borderColor: 'var(--border-default)', backgroundColor: 'var(--bg-page)' }}
                aria-label="Next page"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              {preferences.keyboardHints && (
                <span className="hidden sm:inline ml-2" style={{ color: 'var(--text-secondary)' }}>
                  Alt+← / Alt+→ pages · Alt+P read aloud
                </span>
              )}
            </div>
          </div>
        )}
      </section>

      {showVoiceTools && doc && doc.status === 'ready' && (
        <div className="space-y-6 mb-6">
          <VoiceCommandBar voice={voice} lastActionMessage={lastVoiceAction} />
          <AskLumoraPanel
            documentId={doc.id}
            documentTitle={doc.title}
            currentPage={activePage}
            activeParagraph={speech.activeSegment?.text || null}
            externalQuestionRequest={assistantRequest}
            onSpeakAnswer={(answerText) => speech.speakCustomText(answerText)}
            onStopSpeaking={() => speech.stop()}
          />
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-2xl border text-sm"
          style={{
            backgroundColor: 'var(--status-error-bg)',
            borderColor: 'var(--status-error-border)',
            color: 'var(--status-error-text)',
          }}
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="surface-card p-8 text-sm" style={{ color: 'var(--text-secondary)' }}>
          Loading reading surface…
        </div>
      ) : !doc ? (
        <div className="surface-card p-10 text-center">
          <BookOpen className="w-7 h-7 mx-auto mb-3" style={{ color: 'var(--text-secondary)' }} aria-hidden="true" />
          <h2 className="text-base font-semibold" style={{ color: 'var(--text-heading)' }}>
            No extracted PDF selected
          </h2>
          <p className="text-sm mt-1.5 mb-5" style={{ color: 'var(--text-secondary)' }}>
            Upload a readable or scanned PDF document to open it in the Reading Studio.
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
            <p className="font-semibold">{doc.status === 'ocr_required' ? 'OCR Required for This Document' : 'Document Not Readable'}</p>
            <p className="mt-1 leading-relaxed">{doc.statusMessage}</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Document Outline / Page Jump */}
          <aside
            aria-label="Document structure and page navigation"
            className="lg:col-span-3 surface-card p-4 lg:sticky lg:top-20 max-h-[70vh] overflow-y-auto"
          >
            <h2 className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: 'var(--text-secondary)' }}>
              Pages
            </h2>
            <div className="flex flex-wrap gap-1.5 mb-5">
              {pages.map((p) => (
                <button
                  key={p.page}
                  type="button"
                  onClick={() => jumpToPage(p.page)}
                  aria-current={activePage === p.page ? 'page' : undefined}
                  className="px-2.5 py-1 text-xs rounded-full border tabular-nums"
                  style={{
                    borderColor: activePage === p.page ? 'var(--accent)' : 'var(--border-default)',
                    backgroundColor: activePage === p.page ? 'var(--accent-subtle)' : 'var(--bg-page)',
                    color: activePage === p.page ? 'var(--accent-text)' : 'var(--text-primary)',
                  }}
                >
                  {p.page}
                </button>
              ))}
            </div>

            <h2 className="text-xs font-semibold uppercase tracking-wider mb-2.5" style={{ color: 'var(--text-secondary)' }}>
              Detected Headings
            </h2>
            {outlineHeadings.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                No section headings detected; use page numbers above to navigate.
              </p>
            ) : (
              <ul className="space-y-1.5 list-none p-0 m-0 text-xs">
                {outlineHeadings.map((item, idx) => (
                  <li key={`${item.page}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => jumpToPage(item.page)}
                      className="text-left w-full px-2 py-1.5 rounded-lg hover:underline"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <span className="font-mono mr-1.5" style={{ color: 'var(--text-secondary)' }}>
                        p.{item.page}
                      </span>
                      <span>{item.text}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>

          {/* Main Reading Canvas */}
          <article
            aria-label={`Reading content for ${doc.title}`}
            className="lg:col-span-9 surface-card p-6 sm:p-10"
          >
            <div className="reading-surface mx-auto space-y-10">
              {visiblePages.map((page) => (
                <section
                  key={page.page}
                  id={`reading-page-${page.page}`}
                  aria-labelledby={`page-heading-${page.page}`}
                  className="pb-8 border-b last:border-b-0"
                  style={{ borderColor: 'var(--border-default)' }}
                >
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <span
                      id={`page-heading-${page.page}`}
                      className="text-xs font-mono uppercase tracking-wider px-2.5 py-0.5 rounded-full border"
                      style={{
                        borderColor: 'var(--border-default)',
                        backgroundColor: 'var(--bg-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      Page {page.page}
                    </span>
                    <button
                      type="button"
                      onClick={() => speech.playPage(page.page)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium btn-secondary"
                      aria-label={`Read page ${page.page} aloud`}
                    >
                      <Play className="w-3 h-3" aria-hidden="true" />
                      <span>Listen to page</span>
                    </button>
                  </div>

                  <div className="space-y-5">
                    {(page.blocks || []).map((blk, idx) => {
                      const isSpokenBlock =
                        speech.activeSegment &&
                        speech.activeSegment.page === page.page &&
                        speech.activeSegment.blockIndex === idx

                      return (
                        <div
                          key={idx}
                          className="group rounded-xl p-2 -mx-2 transition-colors"
                          style={{
                            backgroundColor: isSpokenBlock ? 'var(--accent-subtle)' : 'transparent',
                          }}
                        >
                          {blk.type === 'heading' ? (
                            <h2
                              className="font-semibold pt-1"
                              style={{
                                color: 'var(--text-heading)',
                                fontSize: '1.25em',
                                lineHeight: 1.35,
                              }}
                            >
                              {blk.text}
                            </h2>
                          ) : (
                            <p style={{ color: 'var(--text-primary)' }}>{blk.text}</p>
                          )}

                          <div className="mt-1.5 flex items-center gap-2 opacity-85 group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => speakBlock(page.page, idx)}
                              className="text-xs px-2 py-0.5 rounded-full border"
                              style={{
                                borderColor: 'var(--border-default)',
                                backgroundColor: 'var(--bg-elevated)',
                                color: 'var(--text-secondary)',
                              }}
                              aria-label={`Read aloud from this ${blk.type} on page ${page.page}`}
                            >
                              Read aloud
                            </button>
                            <button
                              type="button"
                              onClick={() => explainBlock(page.page, blk.text)}
                              className="text-xs px-2 py-0.5 rounded-full border"
                              style={{
                                borderColor: 'var(--border-default)',
                                backgroundColor: 'var(--bg-elevated)',
                                color: 'var(--text-secondary)',
                              }}
                              aria-label={`Explain this ${blk.type} in simple words`}
                            >
                              Explain
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </section>
              ))}
            </div>
          </article>
        </div>
      )}
    </WorkspaceLayout>
  )
}
