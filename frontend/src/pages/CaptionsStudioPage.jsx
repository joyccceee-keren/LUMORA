import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  Captions,
  Download,
  FileUp,
  Mic,
  MicOff,
  RefreshCw,
  Search,
  Upload,
} from 'lucide-react'
import { StatusBadge } from '../components/StatusBadge'
import { useAccessibility } from '../context/AccessibilityContext'
import { WorkspaceLayout } from '../layouts/WorkspaceLayout'
import { api } from '../services/api'

function formatTimestamp(seconds) {
  const total = Math.max(0, Math.floor(seconds || 0))
  const mins = Math.floor(total / 60)
  const secs = total % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

function buildWebVttBlobUrl(segments) {
  if (!segments?.length) return null
  const fmt = (sec) => {
    const msTotal = Math.max(0, Math.round(sec * 1000))
    const h = Math.floor(msTotal / 3_600_000)
    const m = Math.floor((msTotal % 3_600_000) / 60_000)
    const s = Math.floor((msTotal % 60_000) / 1000)
    const ms = msTotal % 1000
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`
  }
  const lines = ['WEBVTT', '']
  for (const seg of segments) {
    lines.push(`${fmt(seg.start)} --> ${fmt(seg.end)}`)
    lines.push(seg.text)
    lines.push('')
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/vtt' })
  return URL.createObjectURL(blob)
}

export function CaptionsStudioPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { announce } = useAccessibility()

  const mediaRef = useRef(null)
  const captionFileRef = useRef(null)
  const recognitionRef = useRef(null)

  const [mediaList, setMediaList] = useState([])
  const [media, setMedia] = useState(null)
  const [currentTime, setCurrentTime] = useState(0)
  const [transcriptFilter, setTranscriptFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [retrying, setRetrying] = useState(false)
  const [importingCaptions, setImportingCaptions] = useState(false)
  const [error, setError] = useState('')

  // Browser live microphone speech recognition (where supported by browser)
  const speechRecognitionCtor =
    typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null
  const [liveMicActive, setLiveMicActive] = useState(false)
  const [liveLines, setLiveLines] = useState([])
  const [liveInterim, setLiveInterim] = useState('')

  useEffect(() => {
    let active = true
    api
      .listMedia()
      .then((res) => {
        if (!active) return
        const items = res.items || []
        setMediaList(items)
        if (!id && items.length > 0) {
          navigate(`/captions/${items[0].id}`, { replace: true })
        } else if (!id) {
          setLoading(false)
        }
      })
      .catch((err) => {
        if (!active) return
        setError(err.message || 'Unable to load media library.')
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
    setCurrentTime(0)
    api
      .getMedia(id)
      .then((data) => {
        if (!active) return
        setMedia(data)
        api.recordMediaAccess(id).catch(() => {})
      })
      .catch((err) => {
        if (!active) return
        setError(err.message || 'Media item could not be loaded.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id])

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop()
        } catch {
          // Ignore stop errors
        }
      }
    }
  }, [])

  const segments = useMemo(() => (Array.isArray(media?.segments) ? media.segments : []), [media])

  const vttUrl = useMemo(() => {
    return buildWebVttBlobUrl(segments)
  }, [segments])

  useEffect(() => {
    return () => {
      if (vttUrl) URL.revokeObjectURL(vttUrl)
    }
  }, [vttUrl])

  const activeSegment = useMemo(() => {
    return segments.find((seg) => currentTime >= seg.start && currentTime <= seg.end) || null
  }, [segments, currentTime])

  const filteredSegments = useMemo(() => {
    if (!transcriptFilter.trim()) return segments
    const q = transcriptFilter.trim().toLowerCase()
    return segments.filter((seg) => seg.text.toLowerCase().includes(q))
  }, [segments, transcriptFilter])

  const seekTo = (seconds) => {
    if (!mediaRef.current) return
    mediaRef.current.currentTime = seconds
    mediaRef.current.play().catch(() => {})
  }

  const handleRetryTranscription = async () => {
    if (!media) return
    setRetrying(true)
    setError('')
    try {
      const updated = await api.retryTranscription(media.id)
      setMedia(updated)
      announce(`Transcription check finished with status ${updated.status}.`)
    } catch (err) {
      setError(err.message || 'Transcription attempt failed.')
    } finally {
      setRetrying(false)
    }
  }

  const handleCaptionImport = async (file) => {
    if (!file || !media) return
    setImportingCaptions(true)
    setError('')
    try {
      const updated = await api.uploadCaptionFile(media.id, file)
      setMedia(updated)
      announce(`Imported ${updated.segments?.length || 0} timed captions from ${file.name}.`)
    } catch (err) {
      setError(err.message || 'Failed to import caption file.')
    } finally {
      setImportingCaptions(false)
      if (captionFileRef.current) captionFileRef.current.value = ''
    }
  }

  const toggleLiveMic = () => {
    if (!speechRecognitionCtor) return
    if (liveMicActive) {
      recognitionRef.current?.stop()
      setLiveMicActive(false)
      setLiveInterim('')
      announce('Live microphone captioning stopped.')
      return
    }

    const recognition = new speechRecognitionCtor()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = 'en-US'

    recognition.onresult = (event) => {
      let interim = ''
      const finalized = []
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i]
        const text = res[0]?.transcript?.trim()
        if (!text) continue
        if (res.isFinal) {
          finalized.push({
            id: `${Date.now()}-${i}`,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            text,
          })
        } else {
          interim += `${text} `
        }
      }
      if (finalized.length > 0) {
        setLiveLines((prev) => [...prev, ...finalized])
      }
      setLiveInterim(interim.trim())
    }

    recognition.onerror = (event) => {
      setError(`Live browser speech recognition error: ${event.error}`)
      setLiveMicActive(false)
    }

    recognition.onend = () => {
      setLiveMicActive(false)
      setLiveInterim('')
    }

    recognitionRef.current = recognition
    recognition.start()
    setLiveMicActive(true)
    announce('Live microphone captioning started.')
  }

  return (
    <WorkspaceLayout
      title={media ? `Captions & Transcripts · ${media.title}` : 'Captions & Transcript Studio'}
      subtitle="Accessible audio and video playback with timed captions, searchable transcripts, and exportable subtitle tracks."
      actions={
        <Link
          to="/upload"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium no-underline btn-primary"
        >
          <Upload className="w-4 h-4" aria-hidden="true" />
          <span>Upload Media</span>
        </Link>
      }
    >
      {/* Media Selector */}
      <div className="surface-card p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-1">
          <label htmlFor="media-select" className="text-xs font-semibold uppercase tracking-wider shrink-0" style={{ color: 'var(--text-secondary)' }}>
            Recording
          </label>
          <select
            id="media-select"
            value={media?.id || ''}
            onChange={(e) => {
              if (e.target.value) navigate(`/captions/${e.target.value}`)
            }}
            className="flex-1 max-w-md px-3 py-1.5 text-sm rounded border"
            style={{
              borderColor: 'var(--border-default)',
              backgroundColor: 'var(--bg-page)',
              color: 'var(--text-primary)',
            }}
          >
            <option value="" disabled>
              {mediaList.length ? 'Select an uploaded audio/video recording…' : 'No media uploaded yet'}
            </option>
            {mediaList.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title} ({item.mediaKind.toUpperCase()})
              </option>
            ))}
          </select>
        </div>

        {media && <StatusBadge status={media.status} />}
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 p-4 rounded border text-sm"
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
          Loading Captions & Transcript Studio…
        </div>
      ) : !media ? (
        <div className="surface-card p-10 text-center">
          <Captions className="w-7 h-7 mx-auto mb-3" style={{ color: 'var(--text-secondary)' }} aria-hidden="true" />
          <h2 className="text-base font-semibold" style={{ color: 'var(--text-heading)' }}>
            No audio or video recording selected
          </h2>
          <p className="text-sm mt-1.5 mb-5" style={{ color: 'var(--text-secondary)' }}>
            Upload an audio or video file to view captions, generate or import transcripts, or use live captioning.
          </p>
          <Link
            to="/upload"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded no-underline"
            style={{ backgroundColor: 'var(--bg-charcoal)', color: 'var(--text-on-charcoal)' }}
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Upload Audio or Video</span>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Player + Caption Track */}
          <div className="lg:col-span-7 space-y-5">
            <section aria-label="Media player and synchronized captions" className="surface-card p-5 space-y-4">
              {media.mediaKind === 'video' ? (
                <video
                  ref={mediaRef}
                  controls
                  src={media.streamUrl}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  className="w-full rounded border bg-black max-h-[420px]"
                  style={{ borderColor: 'var(--border-default)' }}
                >
                  {vttUrl && (
                    <track kind="captions" src={vttUrl} srcLang={media.language || 'en'} label="Captions" default />
                  )}
                </video>
              ) : (
                <audio
                  ref={mediaRef}
                  controls
                  src={media.streamUrl}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  className="w-full"
                />
              )}

              {/* High-visibility synchronized caption bar */}
              <div
                aria-live="off"
                className="p-4 rounded border min-h-[4.25rem] flex items-center justify-center text-center"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-default)',
                }}
              >
                {segments.length === 0 ? (
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    No timed captions available yet for this recording.
                  </p>
                ) : activeSegment ? (
                  <p className="text-base font-medium leading-relaxed" style={{ color: 'var(--text-heading)' }}>
                    {activeSegment.text}
                  </p>
                ) : (
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Press Play to view synchronized captions ({formatTimestamp(currentTime)}).
                  </p>
                )}
              </div>
            </section>

            {/* Honest STT Configuration / Diagnostics Banner */}
            {media.status !== 'ready' && (
              <section
                aria-label="Speech-to-Text configuration requirements"
                className="surface-card p-5 space-y-4"
                style={{
                  backgroundColor: 'var(--status-warn-bg)',
                  borderColor: 'var(--status-warn-border)',
                  color: 'var(--status-warn-text)',
                }}
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
                  <div className="space-y-2 text-sm">
                    <h2 className="font-semibold">
                      {media.status === 'configuration_required'
                        ? 'Speech-to-Text Provider Configuration Required'
                        : 'Transcription Error'}
                    </h2>
                    <p className="leading-relaxed">{media.statusMessage}</p>
                    <div
                      className="p-3 rounded border text-xs font-mono"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-default)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      # Option 1: Cloud Whisper API in backend/.env
                      <br />
                      OPENAI_API_KEY=sk-...
                      <br />
                      <br />
                      # Option 2: Offline transcription in backend/.venv
                      <br />
                      pip install faster-whisper
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleRetryTranscription}
                    disabled={retrying}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded border"
                    style={{
                      borderColor: 'var(--border-strong)',
                      backgroundColor: 'var(--bg-elevated)',
                      color: 'var(--text-heading)',
                    }}
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{retrying ? 'Checking & transcribing…' : 'Retry Speech-to-Text'}</span>
                  </button>

                  <input
                    ref={captionFileRef}
                    type="file"
                    accept=".vtt,.srt"
                    onChange={(e) => handleCaptionImport(e.target.files?.[0])}
                    className="sr-only"
                    id="import-caption-file"
                  />
                  <button
                    type="button"
                    onClick={() => captionFileRef.current?.click()}
                    disabled={importingCaptions}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded border"
                    style={{
                      borderColor: 'var(--border-strong)',
                      backgroundColor: 'var(--bg-elevated)',
                      color: 'var(--text-heading)',
                    }}
                  >
                    <FileUp className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{importingCaptions ? 'Importing…' : 'Attach .vtt / .srt Captions'}</span>
                  </button>
                </div>
              </section>
            )}

            {/* Live Browser Microphone Captioning (Real Web Speech API) */}
            <section aria-label="Live classroom microphone captioning" className="surface-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold" style={{ color: 'var(--text-heading)' }}>
                    Live Browser Speech-to-Text (Microphone)
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    Captures live spoken audio via your browser’s Web Speech API when available.
                  </p>
                </div>

                {speechRecognitionCtor ? (
                  <button
                    type="button"
                    onClick={toggleLiveMic}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded"
                    style={{
                      backgroundColor: liveMicActive ? 'var(--bg-charcoal)' : 'var(--accent)',
                      color: liveMicActive ? 'var(--text-on-charcoal)' : '#ffffff',
                    }}
                  >
                    {liveMicActive ? (
                      <>
                        <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Stop Live Captions</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Start Live Captions</span>
                      </>
                    )}
                  </button>
                ) : (
                  <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Not supported in this browser
                  </span>
                )}
              </div>

              {(liveLines.length > 0 || liveInterim) && (
                <div
                  className="p-3.5 rounded border max-h-40 overflow-y-auto space-y-1.5 text-sm"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-default)',
                  }}
                >
                  {liveLines.map((line) => (
                    <p key={line.id}>
                      <span className="text-xs font-mono mr-2" style={{ color: 'var(--text-secondary)' }}>
                        [{line.time}]
                      </span>
                      <span>{line.text}</span>
                    </p>
                  ))}
                  {liveInterim && (
                    <p className="italic" style={{ color: 'var(--text-secondary)' }}>
                      {liveInterim}
                    </p>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* Interactive Transcript & Downloads */}
          <aside aria-label="Interactive transcript and export" className="lg:col-span-5 surface-card overflow-hidden">
            <div className="px-5 py-3.5 border-b space-y-3" style={{ borderColor: 'var(--border-default)', backgroundColor: 'var(--bg-subtle)' }}>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold" style={{ color: 'var(--text-heading)' }}>
                  Transcript
                </h2>
                {media.status === 'ready' && (
                  <div className="flex items-center gap-1.5">
                    {['txt', 'vtt', 'srt'].map((fmt) => (
                      <a
                        key={fmt}
                        href={api.getTranscriptDownloadUrl(media.id, fmt)}
                        download
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border no-underline uppercase"
                        style={{
                          borderColor: 'var(--border-default)',
                          backgroundColor: 'var(--bg-elevated)',
                          color: 'var(--text-heading)',
                        }}
                        aria-label={`Download transcript as ${fmt.toUpperCase()}`}
                      >
                        <Download className="w-3 h-3" aria-hidden="true" />
                        <span>{fmt}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {segments.length > 0 && (
                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: 'var(--text-secondary)' }}
                    aria-hidden="true"
                  />
                  <label htmlFor="transcript-search" className="sr-only">
                    Filter transcript lines
                  </label>
                  <input
                    id="transcript-search"
                    type="search"
                    value={transcriptFilter}
                    onChange={(e) => setTranscriptFilter(e.target.value)}
                    placeholder="Search transcript…"
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded border"
                    style={{
                      borderColor: 'var(--border-default)',
                      backgroundColor: 'var(--bg-page)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              )}
            </div>

            {segments.length === 0 ? (
              <div className="p-6 text-sm" style={{ color: 'var(--text-secondary)' }}>
                No transcript cues are stored for this file yet. Configure a Speech-to-Text provider or attach an
                existing `.vtt` or `.srt` file to populate timed captions and downloadable transcripts.
              </div>
            ) : filteredSegments.length === 0 ? (
              <div className="p-6 text-sm" style={{ color: 'var(--text-secondary)' }}>
                No transcript lines match “{transcriptFilter}”.
              </div>
            ) : (
              <div className="divide-y max-h-[62vh] overflow-y-auto" style={{ borderColor: 'var(--border-default)' }}>
                {filteredSegments.map((seg) => {
                  const isCurrent = activeSegment?.id === seg.id
                  return (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => seekTo(seg.start)}
                      aria-current={isCurrent ? 'true' : undefined}
                      className="w-full text-left px-4 py-3 flex items-start gap-3 transition-colors border-l-4"
                      style={{
                        backgroundColor: isCurrent ? 'var(--accent-subtle)' : 'var(--bg-elevated)',
                        borderLeftColor: isCurrent ? 'var(--accent)' : 'transparent',
                      }}
                    >
                      <span
                        className="text-xs font-mono shrink-0 mt-0.5 tabular-nums"
                        style={{ color: isCurrent ? 'var(--accent-text)' : 'var(--text-secondary)' }}
                      >
                        {formatTimestamp(seg.start)}
                      </span>
                      <span className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                        {seg.text}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </aside>
        </div>
      )}
    </WorkspaceLayout>
  )
}
