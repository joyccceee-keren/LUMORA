import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Captions,
  FileText,
  FolderOpen,
  Headphones,
  Play,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Video,
} from 'lucide-react'
import { StatusBadge } from '../components/StatusBadge'
import { WorkspaceLayout } from '../layouts/WorkspaceLayout'
import { api } from '../services/api'

function formatBytes(bytes) {
  if (!bytes) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatRelativeDate(iso) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

export function OverviewPage() {
  const [documents, setDocuments] = useState([])
  const [mediaItems, setMediaItems] = useState([])
  const [health, setHealth] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function loadWorkspace() {
      setLoading(true)
      setError('')
      try {
        const [docsRes, mediaRes, healthRes] = await Promise.all([
          api.listDocuments(),
          api.listMedia(),
          api.health(),
        ])
        if (!active) return
        setDocuments(docsRes.items || [])
        setMediaItems(mediaRes.items || [])
        setHealth(healthRes)
      } catch (err) {
        if (!active) return
        setError(err.message || 'Unable to connect to the LUMORA backend service.')
      } finally {
        if (active) setLoading(false)
      }
    }
    loadWorkspace()
    return () => {
      active = false
    }
  }, [])

  const recentMaterials = [
    ...documents.map((d) => ({ ...d, kind: 'document' })),
    ...mediaItems.map((m) => ({ ...m, kind: 'media' })),
  ]
    .sort((a, b) => new Date(b.lastAccessedAt || b.createdAt) - new Date(a.lastAccessedAt || a.createdAt))
    .slice(0, 5)

  const readyPdf = documents
    .filter((d) => d.status === 'ready')
    .sort((a, b) => new Date(b.lastAccessedAt || b.createdAt) - new Date(a.lastAccessedAt || a.createdAt))[0]

  return (
    <WorkspaceLayout
      title="Overview"
      subtitle="Upload learning PDFs, continue listening with the AI Voice Reader, or ask LUMORA questions about your materials."
      actions={
        <>
          {readyPdf && (
            <Link
              to={`/audio/${readyPdf.id}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium no-underline btn-primary"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Continue listening</span>
            </Link>
          )}
          <Link
            to="/upload"
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium no-underline ${readyPdf ? 'btn-secondary' : 'btn-primary'}`}
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Upload PDF</span>
          </Link>
          <Link
            to="/settings"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium no-underline btn-secondary"
          >
            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            <span>Accessibility</span>
          </Link>
        </>
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-8 p-4 rounded-2xl border flex items-start gap-3 text-sm"
          style={{
            backgroundColor: 'var(--status-error-bg)',
            borderColor: 'var(--status-error-border)',
            color: 'var(--status-error-text)',
          }}
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Backend connection unavailable</p>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Apple Bento Studio Launchers */}
      <section aria-labelledby="quick-actions-heading" className="mb-12">
        <div className="flex items-center justify-between mb-4">
          <h2 id="quick-actions-heading" className="text-xs font-semibold uppercase tracking-[0.1em]" style={{ color: 'var(--text-secondary)' }}>
            Studios & Quick Actions
          </h2>
          {readyPdf && (
            <Link
              to={`/read/${readyPdf.id}`}
              className="inline-flex items-center gap-1 text-xs font-medium no-underline hover:underline"
              style={{ color: 'var(--text-heading)' }}
            >
              <span>Continue “{readyPdf.title}”</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>

        <div className="surface-subtle p-5 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold" style={{ color: 'var(--text-heading)' }}>
              Hands-Free Voice & Keyboard Navigation
            </p>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Press <kbd className="font-mono px-1.5 py-0.5 rounded border" style={{ borderColor: 'var(--border-default)', backgroundColor: 'var(--bg-elevated)' }}>Alt + L</kbd> anywhere to speak directly with LUMORA (say “Hey LUMORA” to navigate pages, read your latest PDF, or ask questions aloud). Screen-reader landmarks and full keyboard shortcuts are active throughout.
            </p>
          </div>
          <Link
            to={readyPdf ? `/audio/${readyPdf.id}` : '/audio'}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium no-underline btn-secondary shrink-0"
          >
            <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open Voice Reader</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              to: '/upload',
              icon: Upload,
              title: 'Upload PDF & Media',
              desc: 'Text extraction, scanned PDF OCR, and media captions',
            },
            {
              to: readyPdf ? `/audio/${readyPdf.id}` : '/audio',
              icon: Headphones,
              title: readyPdf ? 'Continue Listening' : 'Voice Assistant & Reader',
              desc: readyPdf ? `Resume "${readyPdf.title}" with voice controls` : 'Listen to PDFs with natural voice commands',
            },
            {
              to: readyPdf ? `/ask/${readyPdf.id}` : '/ask',
              icon: Sparkles,
              title: 'Ask LUMORA',
              desc: 'Summaries, key points, and simple explanations from your PDF',
            },
            {
              to: '/read',
              icon: BookOpen,
              title: 'Reading Studio',
              desc: 'Scalable type, spacing, and contrast themes',
            },
            {
              to: '/library',
              icon: FolderOpen,
              title: 'My Learning Materials',
              desc: 'Browse, search, and manage uploaded PDFs and media',
            },
            {
              to: '/captions',
              icon: Captions,
              title: 'Captions & Transcripts',
              desc: 'Timed captions and downloadable transcripts',
            },
          ].map((card) => {
            const Icon = card.icon
            return (
              <Link
                key={card.to}
                to={card.to}
                className="surface-subtle p-6 no-underline transition-colors flex flex-col justify-between gap-6 hover:bg-[var(--bg-hover)]"
              >
                <span
                  className="w-10 h-10 rounded-full flex items-center justify-center border"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-heading)',
                  }}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-base font-semibold tracking-tight" style={{ color: 'var(--text-heading)' }}>
                    {card.title}
                  </p>
                  <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {card.desc}
                  </p>
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Recently Accessed Materials */}
        <section aria-labelledby="recent-heading" className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 id="recent-heading" className="text-xs font-semibold uppercase tracking-[0.1em]" style={{ color: 'var(--text-secondary)' }}>
              Recently Accessed
            </h2>
            <Link to="/library" className="text-xs font-medium no-underline hover:underline" style={{ color: 'var(--text-heading)' }}>
              View all →
            </Link>
          </div>

          <div className="surface-card overflow-hidden">
            {loading ? (
              <div className="p-6 text-sm" style={{ color: 'var(--text-secondary)' }}>
                Loading workspace materials…
              </div>
            ) : recentMaterials.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-base font-semibold" style={{ color: 'var(--text-heading)' }}>
                  No learning materials yet
                </p>
                <p className="text-xs mt-1.5 mb-5" style={{ color: 'var(--text-secondary)' }}>
                  Upload a PDF or audio/video file to start reading, listening, or viewing captions.
                </p>
                <Link
                  to="/upload"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium no-underline btn-primary"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Upload first material</span>
                </Link>
              </div>
            ) : (
              <ul className="divide-y list-none p-0 m-0" style={{ borderColor: 'var(--border-default)' }}>
                {recentMaterials.map((item) => {
                  const isDoc = item.kind === 'document'
                  const targetUrl = isDoc
                    ? item.status === 'ready'
                      ? `/read/${item.id}`
                      : '/library'
                    : `/captions/${item.id}`
                  return (
                    <li key={`${item.kind}-${item.id}`} className="px-6 py-4 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                          style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-heading)' }}
                        >
                          {isDoc ? (
                            <FileText className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Video className="w-4 h-4" aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <Link
                            to={targetUrl}
                            className="text-sm font-semibold no-underline block truncate hover:underline"
                            style={{ color: 'var(--text-heading)' }}
                          >
                            {item.title}
                          </Link>
                          <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-secondary)' }}>
                            {isDoc
                              ? `PDF · ${item.pageCount} page(s) · ${item.wordCount.toLocaleString()} words`
                              : `${item.mediaKind.toUpperCase()} · ${formatBytes(item.fileSize)}`}{' '}
                            · {formatRelativeDate(item.lastAccessedAt || item.createdAt)}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={item.status} />
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </section>

        {/* System Status & Available Resources */}
        <aside aria-label="Workspace readiness and resources" className="lg:col-span-5 space-y-6">
          <div className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-[0.1em]" style={{ color: 'var(--text-secondary)' }}>
              Processing Status
            </h2>
            <div className="surface-card p-6 space-y-3.5 text-sm">
              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--text-primary)' }}>Document Extractor (PyMuPDF + OCR)</span>
                <StatusBadge status={health ? 'ready' : 'error'} />
              </div>

              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--text-primary)' }}>Browser Text-to-Speech</span>
                <StatusBadge status={typeof window !== 'undefined' && 'speechSynthesis' in window ? 'ready' : 'error'} />
              </div>

              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--text-primary)' }}>Ask LUMORA Assistant</span>
                <StatusBadge status={health ? 'ready' : 'error'} />
              </div>

              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--text-primary)' }}>Server Speech-to-Text</span>
                <StatusBadge status={health?.stt?.configured ? 'ready' : 'configuration_required'} />
              </div>

              {health && !health.stt?.configured && (
                <p
                  className="text-xs pt-3 border-t leading-relaxed"
                  style={{ borderColor: 'var(--border-default)', color: 'var(--text-secondary)' }}
                >
                  {health.stt.setupInstructions}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-[0.1em]" style={{ color: 'var(--text-secondary)' }}>
              Available Resources
            </h2>
            <div className="surface-subtle p-6 grid grid-cols-2 gap-4">
              <div>
                <p className="text-3xl font-semibold tracking-tight tabular-nums" style={{ color: 'var(--text-heading)' }}>
                  {documents.length}
                </p>
                <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                  PDF Documents
                </p>
              </div>
              <div>
                <p className="text-3xl font-semibold tracking-tight tabular-nums" style={{ color: 'var(--text-heading)' }}>
                  {mediaItems.length}
                </p>
                <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                  Audio & Video Files
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Uploaded Documents List */}
      <section aria-labelledby="uploaded-docs-heading" className="mt-12 space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="uploaded-docs-heading" className="text-xs font-semibold uppercase tracking-[0.1em]" style={{ color: 'var(--text-secondary)' }}>
            Uploaded Documents
          </h2>
          <Link to="/upload" className="text-xs font-medium no-underline hover:underline" style={{ color: 'var(--text-heading)' }}>
            + Add PDF
          </Link>
        </div>

        <div className="surface-card overflow-hidden">
          {documents.length === 0 ? (
            <div className="p-6 text-sm" style={{ color: 'var(--text-secondary)' }}>
              No PDF documents uploaded yet.
            </div>
          ) : (
            <ul className="divide-y list-none p-0 m-0" style={{ borderColor: 'var(--border-default)' }}>
              {documents.map((doc) => (
                <li
                  key={doc.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-heading)' }}>
                        {doc.title}
                      </p>
                      <StatusBadge status={doc.status} />
                    </div>
                    <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                      {doc.originalFilename} · {doc.pageCount} page(s) · {doc.wordCount.toLocaleString()} words
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {doc.status === 'ready' ? (
                      <>
                        <Link
                          to={`/read/${doc.id}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium no-underline btn-secondary"
                        >
                          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Open Reader</span>
                        </Link>
                        <Link
                          to={`/audio/${doc.id}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium no-underline btn-primary"
                        >
                          <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Listen</span>
                        </Link>
                      </>
                    ) : (
                      <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {doc.status === 'ocr_required' ? 'OCR required' : 'Unavailable'}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </WorkspaceLayout>
  )
}
