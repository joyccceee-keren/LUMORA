import { useEffect, useState } from 'react'
import { MessageSquareText, Mic, MicOff, Send, Sparkles, Square, Volume2 } from 'lucide-react'
import { useAccessibility } from '../context/AccessibilityContext'
import { useVoiceCommands } from '../hooks/useVoiceCommands'
import { api } from '../services/api'

const QUICK_PROMPTS = [
  'Summarize this chapter.',
  'Explain this topic in simple language.',
  'What are the important points?',
  'Give me a short revision of this page.',
  'Explain this paragraph again.',
]

export function AskLumoraPanel({
  documentId,
  documentTitle,
  currentPage = null,
  activeParagraph = null,
  externalQuestionRequest = null,
  onSpeakAnswer,
  onStopSpeaking,
}) {
  const { announce } = useAccessibility()
  const [question, setQuestion] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [response, setResponse] = useState(null)

  const submitQuestion = async (qText, opts = {}) => {
    const clean = (qText || '').trim()
    if (!clean || !documentId) return

    setLoading(true)
    setError('')
    setQuestion(clean)
    try {
      const res = await api.askLumora({
        documentId,
        question: clean,
        pageNumber: opts.pageNumber ?? currentPage,
        paragraphText: opts.paragraphText ?? (clean.toLowerCase().includes('paragraph') ? activeParagraph : null),
      })
      setResponse(res)
      announce('Ask LUMORA answer is ready.')
      if (opts.autoSpeak && typeof onSpeakAnswer === 'function') {
        onSpeakAnswer(res.answer)
      }
    } catch (err) {
      setError(err.message || 'Could not get an answer for this document.')
      announce('Ask LUMORA request failed.')
    } finally {
      setLoading(false)
    }
  }

  const voice = useVoiceCommands({
    singleTurn: true,
    onCommand: (cmd) => {
      if (!cmd) return
      const spokenText = cmd.question || cmd.raw
      if (spokenText) {
        submitQuestion(spokenText, { autoSpeak: true })
      }
    },
  })

  useEffect(() => {
    if (!externalQuestionRequest?.id || !documentId) return
    submitQuestion(externalQuestionRequest.question, {
      pageNumber: externalQuestionRequest.pageNumber ?? currentPage,
      paragraphText: externalQuestionRequest.paragraphText ?? null,
      autoSpeak: Boolean(externalQuestionRequest.autoSpeak),
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalQuestionRequest?.id])

  const handleFormSubmit = (e) => {
    e.preventDefault()
    submitQuestion(question)
  }

  const handleSpeakPrompt = () => {
    if (typeof onStopSpeaking === 'function') onStopSpeaking()
    voice.toggleListening()
  }

  return (
    <section
      aria-label="Ask LUMORA learning assistant"
      className="surface-card p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />
          <h2 className="text-base font-semibold" style={{ color: 'var(--text-heading)' }}>
            Ask LUMORA
          </h2>
        </div>
        {documentTitle && (
          <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Grounded in: {documentTitle}
          </span>
        )}
      </div>

      <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
        Type or speak a question about your PDF. Answers are based strictly on the uploaded document and can be read aloud.
      </p>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Suggested study prompts">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={!documentId || loading}
            onClick={() => submitQuestion(prompt)}
            className="px-3 py-1.5 text-xs font-medium btn-secondary disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Question Form with LUMORA Voice Input */}
      <form onSubmit={handleFormSubmit} className="flex flex-col sm:flex-row gap-2.5">
        <label htmlFor="ask-lumora-input" className="sr-only">
          Ask a question about the uploaded PDF
        </label>
        <input
          id="ask-lumora-input"
          type="text"
          value={voice.interimText ? voice.interimText : question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Type or click Speak to ask about this PDF…"
          disabled={!documentId || loading}
          className="flex-1 px-4 py-2 text-sm rounded-full border"
          style={{
            borderColor: 'var(--border-default)',
            backgroundColor: 'var(--bg-page)',
            color: 'var(--text-primary)',
          }}
        />
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={!documentId || loading}
            onClick={handleSpeakPrompt}
            aria-pressed={voice.enabled}
            aria-label={voice.enabled ? 'Stop speaking question' : 'Speak question to Ask LUMORA'}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium rounded-full border disabled:opacity-50"
            style={{
              backgroundColor: voice.enabled ? 'var(--accent)' : 'var(--bg-subtle)',
              borderColor: voice.enabled ? 'var(--accent)' : 'var(--border-default)',
              color: voice.enabled ? '#ffffff' : 'var(--text-heading)',
            }}
          >
            {voice.enabled ? (
              <>
                <Mic className="w-4 h-4" aria-hidden="true" />
                <span>Listening…</span>
              </>
            ) : (
              <>
                <MicOff className="w-4 h-4" aria-hidden="true" />
                <span>Speak</span>
              </>
            )}
          </button>

          <button
            type="submit"
            disabled={!documentId || loading || !question.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2 text-sm font-medium btn-primary disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{loading ? 'Thinking…' : 'Ask'}</span>
          </button>
        </div>
      </form>

      {voice.error && (
        <div
          role="alert"
          className="p-3 rounded-xl border text-xs"
          style={{
            backgroundColor: 'var(--status-warn-bg)',
            borderColor: 'var(--status-warn-border)',
            color: 'var(--status-warn-text)',
          }}
        >
          {voice.error}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-xl border text-xs"
          style={{
            backgroundColor: 'var(--status-error-bg)',
            borderColor: 'var(--status-error-border)',
            color: 'var(--status-error-text)',
          }}
        >
          {error}
        </div>
      )}

      {response && (
        <div
          aria-live="polite"
          className="p-5 rounded-2xl border space-y-3"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-default)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-heading)' }}>
              <MessageSquareText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {response.provider === 'openai' ? 'AI Document Answer' : 'Document Excerpt Answer'}
              </span>
            </span>

            <div className="flex items-center gap-2">
              {typeof onSpeakAnswer === 'function' && (
                <button
                  type="button"
                  onClick={() => onSpeakAnswer(response.answer)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium btn-secondary"
                >
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Hear Answer Aloud</span>
                </button>
              )}
              {typeof onStopSpeaking === 'function' && (
                <button
                  type="button"
                  onClick={onStopSpeaking}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium btn-secondary"
                  aria-label="Stop speaking answer"
                >
                  <Square className="w-3 h-3" aria-hidden="true" />
                  <span>Stop</span>
                </button>
              )}
            </div>
          </div>

          <div className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--text-primary)' }}>
            {response.answer}
          </div>

          {Array.isArray(response.citations) && response.citations.length > 0 && (
            <div className="pt-2 border-t flex flex-wrap gap-2" style={{ borderColor: 'var(--border-default)' }}>
              {response.citations.map((cit, idx) => (
                <span
                  key={`${cit.page}-${idx}`}
                  className="px-2.5 py-0.5 text-xs rounded-full border"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Page {cit.page}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
