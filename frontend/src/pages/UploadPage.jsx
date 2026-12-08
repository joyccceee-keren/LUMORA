import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Captions,
  CheckCircle2,
  FileText,
  Headphones,
  Upload,
  Video,
} from 'lucide-react'
import { StatusBadge } from '../components/StatusBadge'
import { useAccessibility } from '../context/AccessibilityContext'
import { WorkspaceLayout } from '../layouts/WorkspaceLayout'
import { api } from '../services/api'

const MAX_PDF_BYTES = 25 * 1024 * 1024
const MAX_MEDIA_BYTES = 100 * 1024 * 1024
const MEDIA_EXTENSIONS = ['.mp3', '.wav', '.m4a', '.ogg', '.webm', '.mp4', '.mov']

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function UploadPage() {
  const { announce } = useAccessibility()
  const fileInputRef = useRef(null)

  const [mode, setMode] = useState('pdf') // pdf | media
  const [selectedFile, setSelectedFile] = useState(null)
  const [title, setTitle] = useState('')
  const [dragActive, setDragActive] = useState(false)
  const [validationError, setValidationError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [processingNote, setProcessingNote] = useState('')
  const [result, setResult] = useState(null)

  const switchMode = (nextMode) => {
    setMode(nextMode)
    setSelectedFile(null)
    setTitle('')
    setValidationError('')
    setResult(null)
    setUploadProgress(0)
    setProcessingNote('')
  }

  const validateAndSelectFile = (file) => {
    setValidationError('')
    setResult(null)
    if (!file) return

    const nameLower = file.name.toLowerCase()
    if (file.size === 0) {
      setValidationError('The selected file is empty (0 bytes).')
      return
    }

    if (mode === 'pdf') {
      if (!nameLower.endsWith('.pdf')) {
        setValidationError('Please select a valid .pdf document.')
        return
      }
      if (file.size > MAX_PDF_BYTES) {
        setValidationError('PDF file exceeds the 25 MB limit.')
        return
      }
    } else {
      const validExt = MEDIA_EXTENSIONS.some((ext) => nameLower.endsWith(ext))
      if (!validExt) {
        setValidationError(`Unsupported media format. Accepted: ${MEDIA_EXTENSIONS.join(', ')}`)
        return
      }
      if (file.size > MAX_MEDIA_BYTES) {
        setValidationError('Media file exceeds the 100 MB limit.')
        return
      }
    }

    setSelectedFile(file)
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim())
    }
    announce(`Selected file ${file.name}.`)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    const file = e.dataTransfer?.files?.[0]
    if (file) validateAndSelectFile(file)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!selectedFile) {
      setValidationError('Choose a file before uploading.')
      return
    }

    setUploading(true)
    setValidationError('')
    setResult(null)
    setUploadProgress(0)
    setProcessingNote(
      mode === 'pdf'
        ? 'Uploading PDF and extracting structured text with PyMuPDF…'
        : 'Uploading media and running configured Speech-to-Text check…',
    )

    try {
      const response =
        mode === 'pdf'
          ? await api.uploadDocument(selectedFile, title.trim(), (pct) => setUploadProgress(pct))
          : await api.uploadMedia(selectedFile, title.trim(), (pct) => setUploadProgress(pct))

      setUploadProgress(100)
      setResult({ kind: mode, data: response })
      announce(`Upload complete. Status: ${response.status}.`)
    } catch (err) {
      setValidationError(err.message || 'Upload failed. Please verify the backend server is running.')
      announce('Upload failed.')
    } finally {
      setUploading(false)
      setProcessingNote('')
    }
  }

  return (
    <WorkspaceLayout
      title="Upload Learning Material"
      subtitle="Upload educational PDFs for Reading & Audio Studios, or audio and video files for Captions & Transcripts."
    >
      <div className="max-w-3xl space-y-6">
        {/* Apple-style Segmented Upload Mode Switcher */}
        <div
          role="tablist"
          aria-label="Material type"
          className="inline-flex p-1 rounded-full border"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-default)',
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'pdf'}
            onClick={() => switchMode('pdf')}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium rounded-full transition-colors"
            style={{
              backgroundColor: mode === 'pdf' ? 'var(--bg-elevated)' : 'transparent',
              color: mode === 'pdf' ? 'var(--text-heading)' : 'var(--text-secondary)',
              boxShadow: mode === 'pdf' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
            }}
          >
            <FileText className="w-4 h-4" aria-hidden="true" />
            <span>PDF Document</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'media'}
            onClick={() => switchMode('media')}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium rounded-full transition-colors"
            style={{
              backgroundColor: mode === 'media' ? 'var(--bg-elevated)' : 'transparent',
              color: mode === 'media' ? 'var(--text-heading)' : 'var(--text-secondary)',
              boxShadow: mode === 'media' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
            }}
          >
            <Video className="w-4 h-4" aria-hidden="true" />
            <span>Audio / Video Media</span>
          </button>
        </div>

        {/* Upload Form */}
        <form onSubmit={handleSubmit} className="surface-card p-6 space-y-5" noValidate>
          <div>
            <label htmlFor="material-title" className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-heading)' }}>
              Material title <span className="font-normal" style={{ color: 'var(--text-secondary)' }}>(optional)</span>
            </label>
            <input
              id="material-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={mode === 'pdf' ? 'e.g., Week 3 — Cell Biology Notes' : 'e.g., Lecture 04 — Introduction to Ethics'}
              className="w-full px-3 py-2 text-sm rounded border"
              style={{
                borderColor: 'var(--border-default)',
                backgroundColor: 'var(--bg-page)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          {/* Drag and Drop Area */}
          <div>
            <span className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-heading)' }}>
              {mode === 'pdf' ? 'PDF file (max 25 MB)' : 'Audio or Video file (max 100 MB)'}
            </span>

            <div
              onDragOver={(e) => {
                e.preventDefault()
                setDragActive(true)
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className="rounded border-2 border-dashed p-8 text-center transition-colors"
              style={{
                borderColor: dragActive ? 'var(--accent)' : 'var(--border-strong)',
                backgroundColor: dragActive ? 'var(--accent-subtle)' : 'var(--bg-subtle)',
              }}
            >
              <Upload className="w-6 h-6 mx-auto mb-3" style={{ color: 'var(--text-secondary)' }} aria-hidden="true" />
              <p className="text-sm font-medium" style={{ color: 'var(--text-heading)' }}>
                Drag and drop your {mode === 'pdf' ? 'PDF document' : 'audio or video file'} here
              </p>
              <p className="text-xs mt-1 mb-4" style={{ color: 'var(--text-secondary)' }}>
                {mode === 'pdf'
                  ? 'Accepts standard .pdf files with selectable text.'
                  : 'Accepted formats: .mp3, .wav, .m4a, .ogg, .webm, .mp4, .mov'}
              </p>

              <input
                ref={fileInputRef}
                id="lumora-file-input"
                type="file"
                accept={mode === 'pdf' ? '.pdf,application/pdf' : MEDIA_EXTENSIONS.join(',')}
                onChange={(e) => validateAndSelectFile(e.target.files?.[0])}
                className="sr-only"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-5 py-2 text-sm font-medium btn-secondary"
              >
                Browse files
              </button>

              {selectedFile && (
                <div
                  className="mt-5 inline-flex items-center gap-2 px-3 py-1.5 rounded border text-xs"
                  style={{
                    borderColor: 'var(--border-default)',
                    backgroundColor: 'var(--bg-elevated)',
                    color: 'var(--text-heading)',
                  }}
                >
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="font-medium">{selectedFile.name}</span>
                  <span style={{ color: 'var(--text-secondary)' }}>({formatBytes(selectedFile.size)})</span>
                </div>
              )}
            </div>
          </div>

          {validationError && (
            <div
              role="alert"
              className="p-3.5 rounded border flex items-start gap-2.5 text-sm"
              style={{
                backgroundColor: 'var(--status-error-bg)',
                borderColor: 'var(--status-error-border)',
                color: 'var(--status-error-text)',
              }}
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{validationError}</span>
            </div>
          )}

          {uploading && (
            <div className="space-y-2" aria-live="polite">
              <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-secondary)' }}>
                <span>{processingNote || 'Uploading…'}</span>
                <span className="tabular-nums font-medium">{uploadProgress}%</span>
              </div>
              <div
                className="w-full h-2 rounded overflow-hidden border"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-default)' }}
                role="progressbar"
                aria-valuenow={uploadProgress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Upload progress"
              >
                <div
                  className="h-full transition-all"
                  style={{ width: `${uploadProgress}%`, backgroundColor: 'var(--accent)' }}
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium disabled:opacity-50 btn-primary"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>{uploading ? 'Processing…' : mode === 'pdf' ? 'Upload & Extract PDF' : 'Upload & Process Media'}</span>
            </button>
          </div>
        </form>

        {/* Upload Result */}
        {result && (
          <section
            aria-label="Upload result"
            className="surface-card p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {result.data.status === 'ready' ? (
                  <CheckCircle2 className="w-5 h-5" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-5 h-5" style={{ color: 'var(--status-warn-text)' }} aria-hidden="true" />
                )}
                <h2 className="text-base font-semibold" style={{ color: 'var(--text-heading)' }}>
                  {result.data.title}
                </h2>
              </div>
              <StatusBadge status={result.data.status} />
            </div>

            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {result.data.statusMessage}
            </p>

            {result.kind === 'pdf' && result.data.status === 'ready' && (
              <>
                <div
                  className="p-4 rounded border text-sm leading-relaxed max-h-48 overflow-y-auto whitespace-pre-wrap"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {result.data.extractedText.slice(0, 750)}
                  {result.data.extractedText.length > 750 ? '…' : ''}
                </div>

                <div className="flex flex-wrap gap-3 pt-1">
                  <Link
                    to={`/read/${result.data.id}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded no-underline"
                    style={{ backgroundColor: 'var(--bg-charcoal)', color: 'var(--text-on-charcoal)' }}
                  >
                    <BookOpen className="w-4 h-4" aria-hidden="true" />
                    <span>Open in Reading Studio</span>
                  </Link>
                  <Link
                    to={`/audio/${result.data.id}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded border no-underline"
                    style={{
                      borderColor: 'var(--border-strong)',
                      backgroundColor: 'var(--bg-elevated)',
                      color: 'var(--text-heading)',
                    }}
                  >
                    <Headphones className="w-4 h-4" aria-hidden="true" />
                    <span>Listen in Audio Studio</span>
                  </Link>
                </div>
              </>
            )}

            {result.kind === 'media' && (
              <div className="pt-1">
                <Link
                  to={`/captions/${result.data.id}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded no-underline"
                  style={{ backgroundColor: 'var(--bg-charcoal)', color: 'var(--text-on-charcoal)' }}
                >
                  <Captions className="w-4 h-4" aria-hidden="true" />
                  <span>Open in Captions & Transcript Studio</span>
                </Link>
              </div>
            )}
          </section>
        )}
      </div>
    </WorkspaceLayout>
  )
}
