import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  BookOpen,
  Captions,
  FileText,
  Headphones,
  Search,
  Trash2,
  Upload,
  Video,
  Volume2,
} from 'lucide-react'
import { StatusBadge } from '../components/StatusBadge'
import { useAccessibility } from '../context/AccessibilityContext'
import { WorkspaceLayout } from '../layouts/WorkspaceLayout'
import { api } from '../services/api'

function formatBytes(bytes) {
  if (!bytes) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function LibraryPage() {
  const { announce } = useAccessibility()
  const [documents, setDocuments] = useState([])
  const [mediaItems, setMediaItems] = useState([])
  const [query, setQuery] = useState('')
  const [kindFilter, setKindFilter] = useState('all') // all | pdf | media
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [deletingKey, setDeletingKey] = useState('')

  const loadAll = async () => {
    setLoading(true)
    setError('')
    try {
      const [docsRes, mediaRes] = await Promise.all([api.listDocuments(), api.listMedia()])
      setDocuments(docsRes.items || [])
      setMediaItems(mediaRes.items || [])
    } catch (err) {
      setError(err.message || 'Could not load library items.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  const combined = useMemo(() => {
    const list = [
      ...documents.map((d) => ({ ...d, itemKind: 'pdf' })),
      ...mediaItems.map((m) => ({ ...m, itemKind: 'media' })),
    ]
    return list
      .filter((item) => {
        if (kindFilter === 'pdf' && item.itemKind !== 'pdf') return false
        if (kindFilter === 'media' && item.itemKind !== 'media') return false
        if (query.trim()) {
          const q = query.trim().toLowerCase()
          return (
            item.title.toLowerCase().includes(q) ||
            item.originalFilename.toLowerCase().includes(q)
          )
        }
        return true
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  }, [documents, mediaItems, kindFilter, query])

  const handleDelete = async (item) => {
    const key = `${item.itemKind}-${item.id}`
    if (!window.confirm(`Delete "${item.title}" from LUMORA?`)) return
    setDeletingKey(key)
    try {
      if (item.itemKind === 'pdf') {
        await api.deleteDocument(item.id)
        setDocuments((prev) => prev.filter((d) => d.id !== item.id))
      } else {
        await api.deleteMedia(item.id)
        setMediaItems((prev) => prev.filter((m) => m.id !== item.id))
      }
      announce(`Deleted ${item.title} from your library.`)
    } catch (err) {
      setError(err.message || 'Delete failed.')
    } finally {
      setDeletingKey('')
    }
  }

  return (
    <WorkspaceLayout
      title="Learning Library"
      subtitle="Manage uploaded documents, audio recordings, and captioned video materials."
      actions={
        <Link
          to="/upload"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium no-underline btn-primary"
        >
          <Upload className="w-4 h-4" aria-hidden="true" />
          <span>Upload material</span>
        </Link>
      }
    >
      {/* Filters */}
      <div className="surface-card p-4 mb-6 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text-secondary)' }}
            aria-hidden="true"
          />
          <label htmlFor="library-search" className="sr-only">
            Search materials by title or filename
          </label>
          <input
            id="library-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title or filename…"
            className="w-full pl-9 pr-3 py-2 text-sm rounded border"
            style={{
              borderColor: 'var(--border-default)',
              backgroundColor: 'var(--bg-page)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        <div
          className="inline-flex p-1 rounded-full border"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-default)',
          }}
          role="group"
          aria-label="Filter by material format"
        >
          {[
            { id: 'all', label: 'All' },
            { id: 'pdf', label: 'PDF Documents' },
            { id: 'media', label: 'Audio & Video' },
          ].map((tab) => {
            const active = kindFilter === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setKindFilter(tab.id)}
                aria-pressed={active}
                className="px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors"
                style={{
                  backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                  color: active ? 'var(--text-heading)' : 'var(--text-secondary)',
                  boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                }}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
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
          Loading learning library…
        </div>
      ) : combined.length === 0 ? (
        <div className="surface-card p-10 text-center">
          <p className="text-base font-medium" style={{ color: 'var(--text-heading)' }}>
            {query || kindFilter !== 'all' ? 'No matching materials found' : 'Your learning library is empty'}
          </p>
          <p className="text-sm mt-1.5 mb-5" style={{ color: 'var(--text-secondary)' }}>
            Upload a course PDF for Reading and Audio Studios, or an audio/video file for Captions and Transcripts.
          </p>
          <Link
            to="/upload"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded no-underline"
            style={{ backgroundColor: 'var(--bg-charcoal)', color: 'var(--text-on-charcoal)' }}
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Upload Material</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {combined.map((item) => {
            const isPdf = item.itemKind === 'pdf'
            const key = `${item.itemKind}-${item.id}`
            const Icon = isPdf ? FileText : item.mediaKind === 'video' ? Video : Volume2

            return (
              <article key={key} className="surface-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className="w-9 h-9 rounded border flex items-center justify-center shrink-0 mt-0.5"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-default)',
                      color: 'var(--text-heading)',
                    }}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-base font-semibold truncate" style={{ color: 'var(--text-heading)' }}>
                        {item.title}
                      </h2>
                      <StatusBadge status={item.status} />
                    </div>

                    <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                      {item.originalFilename} · {formatBytes(item.fileSize)}
                      {isPdf
                        ? ` · ${item.pageCount} page(s) · ${item.wordCount.toLocaleString()} words`
                        : ` · ${item.mediaKind.toUpperCase()}`}
                    </p>

                    {item.status !== 'ready' && item.statusMessage && (
                      <p
                        className="mt-2 text-xs flex items-start gap-1.5 leading-relaxed"
                        style={{
                          color: item.status === 'error' ? 'var(--status-error-text)' : 'var(--status-warn-text)',
                        }}
                      >
                        <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                        <span>{item.statusMessage}</span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isPdf && item.status === 'ready' && (
                    <>
                      <Link
                        to={`/read/${item.id}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium no-underline btn-secondary"
                      >
                        <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Read</span>
                      </Link>
                      <Link
                        to={`/audio/${item.id}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium no-underline btn-primary"
                      >
                        <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Listen</span>
                      </Link>
                    </>
                  )}

                  {!isPdf && (
                    <Link
                      to={`/captions/${item.id}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border no-underline"
                      style={{
                        borderColor: 'var(--border-strong)',
                        backgroundColor: 'var(--bg-page)',
                        color: 'var(--text-heading)',
                      }}
                    >
                      <Captions className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Open Studio</span>
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    disabled={deletingKey === key}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded border transition-colors"
                    style={{
                      borderColor: 'var(--border-default)',
                      backgroundColor: 'var(--bg-page)',
                      color: 'var(--text-secondary)',
                    }}
                    aria-label={`Delete ${item.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{deletingKey === key ? 'Deleting…' : 'Delete'}</span>
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </WorkspaceLayout>
  )
}
