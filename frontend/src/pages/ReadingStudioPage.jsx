import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Contrast,
  Headphones,
  Minus,
  Plus,
  Upload,
} from 'lucide-react'
import { useAccessibility } from '../context/AccessibilityContext'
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
    setLoading(true)
    setError('')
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

  const jumpToPage = (pageNum) => {
    const clamped = Math.max(1, Math.min(pageNum, pages.length || 1))
    setActivePage(clamped)
    if (viewMode === 'all') {
      const el = document.getElementById(`reading-page-${clamped}`)
      if (el) el.scrollIntoView({ behavior: preferences.reducedMotion ? 'auto' : 'smooth', block: 'start' })
    }
    announce(`Viewing page ${clamped} of ${pages.length || 1}.`)
  }

  useEffect(() => {
    if (!pages.length) return
    const handleKeyDown = (e) => {
      if (!e.altKey) return
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        jumpToPage(activePage + 1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        jumpToPage(activePage - 1)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  })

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
          <Link
            to={`/audio/${doc.id}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium no-underline btn-primary"
          >
            <Headphones className="w-4 h-4" aria-hidden="true" />
            <span>Listen in Audio Studio</span>
          </Link>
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
                if (e.target.value) navigate(`/read/${e.target.value}`)
              }}
              className="flex-1 max-w-md px-3 py-1.5 text-sm rounded border"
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
            <div className="inline-flex items-center rounded border" style={{ borderColor: 'var(--border-default)' }}>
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

            {/* Line spacing */}
            <label htmlFor="reading-line-height" className="sr-only">
              Line spacing
            </label>
            <select
              id="reading-line-height"
              value={preferences.lineHeight}
              onChange={(e) => updatePreference('lineHeight', Number(e.target.value), `Line spacing set to ${e.target.value}.`)}
              className="px-2.5 py-1.5 text-xs rounded border"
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

            {/* Font family */}
            <select
              value={preferences.fontFamily}
              onChange={(e) => updatePreference('fontFamily', e.target.value, `Font family changed to ${e.target.value}.`)}
              className="px-2.5 py-1.5 text-xs rounded border"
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

            {/* High contrast quick toggle */}
            <button
              type="button"
              onClick={() =>
                updatePreference('highContrast', !preferences.highContrast, !preferences.highContrast ? 'High contrast enabled.' : 'High contrast disabled.')
              }
              aria-pressed={preferences.highContrast}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border"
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
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border disabled:opacity-40"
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
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border disabled:opacity-40"
                style={{ borderColor: 'var(--border-default)', backgroundColor: 'var(--bg-page)' }}
                aria-label="Next page"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              {preferences.keyboardHints && (
                <span className="hidden sm:inline ml-2" style={{ color: 'var(--text-secondary)' }}>
                  Alt+← / Alt+→ to switch pages
                </span>
              )}
            </div>
          </div>
        )}
      </section>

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
          Loading reading surface…
        </div>
      ) : !doc ? (
        <div className="surface-card p-10 text-center">
          <BookOpen className="w-7 h-7 mx-auto mb-3" style={{ color: 'var(--text-secondary)' }} aria-hidden="true" />
          <h2 className="text-base font-semibold" style={{ color: 'var(--text-heading)' }}>
            No extracted PDF selected
          </h2>
          <p className="text-sm mt-1.5 mb-5" style={{ color: 'var(--text-secondary)' }}>
            Upload a readable PDF document to open it in the Reading Studio.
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
                  className="px-2.5 py-1 text-xs rounded border tabular-nums"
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
                      className="text-left w-full px-2 py-1.5 rounded hover:underline"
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
                  <div className="mb-4 flex items-center justify-between">
                    <span
                      id={`page-heading-${page.page}`}
                      className="text-xs font-mono uppercase tracking-wider px-2 py-0.5 rounded border"
                      style={{
                        borderColor: 'var(--border-default)',
                        backgroundColor: 'var(--bg-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      Page {page.page}
                    </span>
                  </div>

                  <div className="space-y-4">
                    {(page.blocks || []).map((blk, idx) =>
                      blk.type === 'heading' ? (
                        <h2
                          key={idx}
                          className="font-semibold pt-2"
                          style={{
                            color: 'var(--text-heading)',
                            fontSize: '1.25em',
                            lineHeight: 1.35,
                          }}
                        >
                          {blk.text}
                        </h2>
                      ) : (
                        <p key={idx} style={{ color: 'var(--text-primary)' }}>
                          {blk.text}
                        </p>
                      ),
                    )}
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
