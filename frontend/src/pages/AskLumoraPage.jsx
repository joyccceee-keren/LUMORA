import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { BookOpen, Headphones, Sparkles, Square, Upload } from 'lucide-react'
import { AskLumoraPanel } from '../components/AskLumoraPanel'
import { useAccessibility } from '../context/AccessibilityContext'
import { buildSpeechSegments, useSpeechSynthesis } from '../hooks/useSpeechSynthesis'
import { WorkspaceLayout } from '../layouts/WorkspaceLayout'
import { api } from '../services/api'

export function AskLumoraPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { preferences } = useAccessibility()

  const [documents, setDocuments] = useState([])
  const [doc, setDoc] = useState(null)
  const [selectedPage, setSelectedPage] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api
      .listDocuments()
      .then((res) => {
        if (!active) return
        const items = res.items || []
        setDocuments(items)
        if (!id) {
          const firstReady = items.find((d) => d.status === 'ready')
          if (firstReady) {
            navigate(`/ask/${firstReady.id}`, { replace: true })
          } else {
            setLoading(false)
          }
        }
      })
      .catch((err) => {
        if (!active) return
        setError(err.message || 'Could not load documents.')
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
        setSelectedPage('')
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
  })

  return (
    <WorkspaceLayout
      title="Ask LUMORA"
      subtitle="Ask questions, generate summaries, and hear simple explanations grounded strictly in your uploaded PDF."
      actions={
        doc && doc.status === 'ready' ? (
          <div className="flex flex-wrap gap-2">
            <Link
              to={`/read/${doc.id}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium no-underline btn-secondary"
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>Reading Studio</span>
            </Link>
            <Link
              to={`/audio/${doc.id}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium no-underline btn-primary"
            >
              <Headphones className="w-4 h-4" aria-hidden="true" />
              <span>Voice Reader</span>
            </Link>
          </div>
        ) : null
      }
    >
      <div className="surface-card p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-1">
          <label htmlFor="ask-doc-select" className="text-xs font-semibold uppercase tracking-wider shrink-0" style={{ color: 'var(--text-secondary)' }}>
            Document
          </label>
          <select
            id="ask-doc-select"
            value={doc?.id || ''}
            onChange={(e) => {
              speech.stop()
              if (e.target.value) navigate(`/ask/${e.target.value}`)
            }}
            className="flex-1 max-w-md px-3 py-1.5 text-sm rounded-full border"
            style={{
              borderColor: 'var(--border-default)',
              backgroundColor: 'var(--bg-page)',
              color: 'var(--text-primary)',
            }}
          >
            <option value="" disabled>
              {readyDocs.length ? 'Select a ready document…' : 'No ready documents available'}
            </option>
            {readyDocs.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title} ({item.pageCount} pages)
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          {doc?.pageCount > 0 && (
            <>
              <label htmlFor="ask-page-focus" className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Focus page:
              </label>
              <select
                id="ask-page-focus"
                value={selectedPage}
                onChange={(e) => setSelectedPage(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-full border"
                style={{
                  borderColor: 'var(--border-default)',
                  backgroundColor: 'var(--bg-page)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="">All pages</option>
                {Array.from({ length: doc.pageCount }, (_, idx) => idx + 1).map((p) => (
                  <option key={p} value={String(p)}>
                    Page {p}
                  </option>
                ))}
              </select>
            </>
          )}
          <button
            type="button"
            onClick={() => speech.stop()}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium btn-secondary"
            aria-label="Stop reading answer aloud"
          >
            <Square className="w-3 h-3" aria-hidden="true" />
            <span>Stop Voice</span>
          </button>
        </div>
      </div>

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
          Loading Ask LUMORA…
        </div>
      ) : !doc ? (
        <div className="surface-card p-10 text-center">
          <Sparkles className="w-7 h-7 mx-auto mb-3" style={{ color: 'var(--text-secondary)' }} aria-hidden="true" />
          <h2 className="text-base font-semibold" style={{ color: 'var(--text-heading)' }}>
            No readable PDF selected
          </h2>
          <p className="text-sm mt-1.5 mb-5" style={{ color: 'var(--text-secondary)' }}>
            Upload a PDF document first so Ask LUMORA can summarize and answer questions from it.
          </p>
          <Link
            to="/upload"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium no-underline btn-primary"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Upload PDF Document</span>
          </Link>
        </div>
      ) : (
        <AskLumoraPanel
          documentId={doc.id}
          documentTitle={doc.title}
          currentPage={selectedPage ? Number(selectedPage) : null}
          onSpeakAnswer={(answerText) => speech.speakCustomText(answerText)}
          onStopSpeaking={() => speech.stop()}
        />
      )}
    </WorkspaceLayout>
  )
}
