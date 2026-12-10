import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Captions,
  CheckCircle2,
  FileText,
  Headphones,
  Play,
  Upload,
  Video,
} from 'lucide-react'
import { StatusBadge } from '../components/StatusBadge'
import { VoiceCommandBar } from '../components/VoiceCommandBar'
import { useAccessibility } from '../context/AccessibilityContext'
import { useVoiceCommands } from '../hooks/useVoiceCommands'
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

function speakFeedback(text, preferences) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.rate = preferences?.speechRate || 1.0
  utterance.volume = preferences?.speechVolume ?? 1.0
  window.speechSynthesis.speak(utterance)
}

export function UploadPage() {
  const navigate = useNavigate()
  const { preferences, announce } = useAccessibility()
  const fileInputRef = useRef(null)

  const [mode, setMode] = useState('pdf') // pdf | media
  const [selectedFile, setSelectedFile] = useState(null)
  const [title, setTitle] = useState('')
  const [autoExtract, setAutoExtract] = useState(true)
  const [autoSpeakAfterUpload, setAutoSpeakAfterUpload] = useState(false)
  const [speakProgress, setSpeakProgress] = useState(true)
  const [dragActive, setDragActive] = useState(false)
  const [validationError, setValidationError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [processingNote, setProcessingNote] = useState('')
  const [result, setResult] = useState(null)
  const [lastVoiceAction, setLastVoiceAction] = useState('')

  const switchMode = (nextMode) => {
    setMode(nextMode)
    setSelectedFile(null)
    setTitle('')
    setValidationError('')
    setResult(null)
    setUploadProgress(0)
    setProcessingNote('')
  }

  const runUpload = useCallback(
    async (fileToUpload, titleToUse) => {
      if (!fileToUpload) {
        setValidationError('Choose a file before uploading.')
        if (speakProgress) speakFeedback('Please choose a file first. Press Alt F to browse files.', preferences)
        return
      }

      setUploading(true)
      setValidationError('')
      setResult(null)
      setUploadProgress(0)
      const note =
        mode === 'pdf'
          ? 'Uploading PDF and extracting text and OCR where needed…'
          : 'Uploading media and running configured Speech-to-Text check…'
      setProcessingNote(note)
      announce(note)
      if (speakProgress) {
        speakFeedback(
          mode === 'pdf'
            ? `Uploading and extracting ${fileToUpload.name}. Please wait.`
            : `Uploading ${fileToUpload.name}. Please wait.`,
          preferences,
        )
      }

      try {
        const response =
          mode === 'pdf'
            ? await api.uploadDocument(fileToUpload, (titleToUse || '').trim(), (pct) => setUploadProgress(pct))
            : await api.uploadMedia(fileToUpload, (titleToUse || '').trim(), (pct) => setUploadProgress(pct))

        setUploadProgress(100)
        setResult({ kind: mode, data: response })
        announce(`Upload complete. Status: ${response.status}.`)

        if (mode === 'pdf' && response.status === 'ready') {
          if (autoSpeakAfterUpload) {
            navigate(`/audio/${response.id}?listen=1`)
            return
          }
          if (speakProgress) {
            speakFeedback(
              `Extraction complete. ${response.statusMessage} Say Start speaking or press Alt P to listen now.`,
              preferences,
            )
          }
        } else if (speakProgress) {
          speakFeedback(response.statusMessage || `Upload complete with status ${response.status}.`, preferences)
        }
      } catch (err) {
        const msg = err.message || 'Upload failed. Please verify the backend server is running.'
        setValidationError(msg)
        announce('Upload failed.')
        if (speakProgress) speakFeedback(`Upload failed. ${msg}`, preferences)
      } finally {
        setUploading(false)
        setProcessingNote('')
      }
    },
    [announce, autoSpeakAfterUpload, mode, navigate, preferences, speakProgress],
  )

  const validateAndSelectFile = useCallback(
    (file) => {
      setValidationError('')
      setResult(null)
      if (!file) return

      const nameLower = file.name.toLowerCase()
      if (file.size === 0) {
        const msg = 'The selected file is empty (0 bytes).'
        setValidationError(msg)
        if (speakProgress) speakFeedback(msg, preferences)
        return
      }

      if (mode === 'pdf') {
        if (!nameLower.endsWith('.pdf')) {
          const msg = 'Please select a valid .pdf document.'
          setValidationError(msg)
          if (speakProgress) speakFeedback(msg, preferences)
          return
        }
        if (file.size > MAX_PDF_BYTES) {
          const msg = 'PDF file exceeds the 25 MB limit.'
          setValidationError(msg)
          if (speakProgress) speakFeedback(msg, preferences)
          return
        }
      } else {
        const validExt = MEDIA_EXTENSIONS.some((ext) => nameLower.endsWith(ext))
        if (!validExt) {
          const msg = `Unsupported media format. Accepted: ${MEDIA_EXTENSIONS.join(', ')}`
          setValidationError(msg)
          if (speakProgress) speakFeedback(msg, preferences)
          return
        }
        if (file.size > MAX_MEDIA_BYTES) {
          const msg = 'Media file exceeds the 100 MB limit.'
          setValidationError(msg)
          if (speakProgress) speakFeedback(msg, preferences)
          return
        }
      }

      const derivedTitle = title.trim() || file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim()
      setSelectedFile(file)
      if (!title.trim()) {
        setTitle(derivedTitle)
      }
      announce(`Selected file ${file.name}.`)

      if (autoExtract) {
        runUpload(file, derivedTitle)
      } else if (speakProgress) {
        speakFeedback(`Selected ${file.name}. Say Extract file or press Upload to start.`, preferences)
      }
    },
    [announce, autoExtract, mode, preferences, runUpload, speakProgress, title],
  )

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    const file = e.dataTransfer?.files?.[0]
    if (file) validateAndSelectFile(file)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    await runUpload(selectedFile, title)
  }

  const handleUploadVoiceAction = useCallback(
    (cmd) => {
      if (!cmd) return
      switch (cmd.type) {
        case 'stop':
          if ('speechSynthesis' in window) window.speechSynthesis.cancel()
          setLastVoiceAction('Stopped speaking')
          break
        case 'choose_file':
          setLastVoiceAction('Opening file picker')
          try {
            fileInputRef.current?.click()
          } catch {
            speakFeedback('Press Alt F to open the file browser.', preferences)
          }
          break
        case 'submit_upload':
          setLastVoiceAction('Extracting selected file')
          runUpload(selectedFile, title)
          break
        case 'play':
          if (result?.kind === 'pdf' && result?.data?.status === 'ready') {
            setLastVoiceAction('Opening Voice Reader')
            navigate(`/audio/${result.data.id}?listen=1`)
          } else {
            speakFeedback('Upload and extract a PDF first. Press Alt F to choose a PDF file.', preferences)
          }
          break
        default:
          break
      }
    },
    [navigate, preferences, result, runUpload, selectedFile, title],
  )

  const voice = useVoiceCommands({ onCommand: handleUploadVoiceAction })

  useEffect(() => {
    const onExternalAction = (event) => {
      handleUploadVoiceAction(event.detail)
    }
    window.addEventListener('lumora:voice-action', onExternalAction)
    return () => window.removeEventListener('lumora:voice-action', onExternalAction)
  }, [handleUploadVoiceAction])

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!e.altKey) return
      const key = e.key.toLowerCase()
      if (key === 'f') {
        e.preventDefault()
        fileInputRef.current?.click()
      } else if (key === 'p' && result?.kind === 'pdf' && result?.data?.status === 'ready') {
        e.preventDefault()
        navigate(`/audio/${result.data.id}?listen=1`)
      } else if (key === 'm') {
        e.preventDefault()
        voice.toggleListening()
      } else if (key === 's') {
        e.preventDefault()
        if ('speechSynthesis' in window) window.speechSynthesis.cancel()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [navigate, result, voice])

  return (
    <WorkspaceLayout
      title="Upload Learning Material"
      subtitle="Upload educational PDFs (automatic text & scanned OCR extraction) or audio/video files. Supports hands-free spoken guidance."
    >
      <div className="max-w-3xl space-y-6">
        <VoiceCommandBar voice={voice} lastActionMessage={lastVoiceAction} />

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
          <div className="space-y-2.5">
            <label className="flex items-center gap-2.5 text-xs cursor-pointer" style={{ color: 'var(--text-primary)' }}>
              <input
                type="checkbox"
                checked={autoExtract}
                onChange={(e) => setAutoExtract(e.target.checked)}
                className="w-4 h-4 accent-[#2DA44E]"
              />
              <span>Automatically upload and extract as soon as a file is selected (recommended for keyboard & voice users)</span>
            </label>

            {mode === 'pdf' && (
              <label className="flex items-center gap-2.5 text-xs cursor-pointer" style={{ color: 'var(--text-primary)' }}>
                <input
                  type="checkbox"
                  checked={autoSpeakAfterUpload}
                  onChange={(e) => setAutoSpeakAfterUpload(e.target.checked)}
                  className="w-4 h-4 accent-[#2DA44E]"
                />
                <span>Immediately open Voice Reader and start reading aloud after extraction finishes</span>
              </label>
            )}

            <label className="flex items-center gap-2.5 text-xs cursor-pointer" style={{ color: 'var(--text-primary)' }}>
              <input
                type="checkbox"
                checked={speakProgress}
                onChange={(e) => setSpeakProgress(e.target.checked)}
                className="w-4 h-4 accent-[#2DA44E]"
              />
              <span>Speak upload and extraction status aloud</span>
            </label>
          </div>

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
              className="w-full px-3.5 py-2 text-sm rounded-full border"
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
              className="rounded-2xl border-2 border-dashed p-8 text-center transition-colors"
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
                  ? 'Accepts .pdf documents (extracts selectable text and applies automatic OCR to scanned pages). Shortcut: Alt + F.'
                  : 'Accepted formats: .mp3, .wav, .m4a, .ogg, .webm, .mp4, .mov. Shortcut: Alt + F.'}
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
                Browse files (Alt + F)
              </button>

              {selectedFile && (
                <div
                  className="mt-5 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs"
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
              className="p-3.5 rounded-xl border flex items-start gap-2.5 text-sm"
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
                className="w-full h-2 rounded-full overflow-hidden border"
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
                  className="p-4 rounded-xl border text-sm leading-relaxed max-h-48 overflow-y-auto whitespace-pre-wrap"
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
                    to={`/audio/${result.data.id}?listen=1`}
                    className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-medium no-underline btn-primary"
                  >
                    <Play className="w-4 h-4" aria-hidden="true" />
                    <span>Start Speaking PDF (Alt + P)</span>
                  </Link>
                  <Link
                    to={`/read/${result.data.id}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium no-underline btn-secondary"
                  >
                    <BookOpen className="w-4 h-4" aria-hidden="true" />
                    <span>Open in Reading Studio</span>
                  </Link>
                  <Link
                    to={`/audio/${result.data.id}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium no-underline btn-secondary"
                  >
                    <Headphones className="w-4 h-4" aria-hidden="true" />
                    <span>Open Voice Reader</span>
                  </Link>
                </div>
              </>
            )}

            {result.kind === 'media' && (
              <div className="pt-1">
                <Link
                  to={`/captions/${result.data.id}`}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-medium no-underline btn-primary"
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
