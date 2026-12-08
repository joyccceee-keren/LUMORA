import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2 } from 'lucide-react'
import { EditorialLayout } from '../layouts/EditorialLayout'

export function AboutPage() {
  return (
    <EditorialLayout>
      <section className="py-20 sm:py-24">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] mb-3" style={{ color: 'var(--text-secondary)' }}>
            About LUMORA
          </p>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-[-0.03em]" style={{ color: 'var(--text-heading)' }}>
            Bridging format barriers in everyday learning materials.
          </h1>
          <p className="mt-6 text-lg leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            LUMORA is an inclusive learning content tool created to transform static educational PDFs, audio, and video
            into adaptable formats without requiring complex assistive workflows.
          </p>

          <div className="mt-14 space-y-6">
            <section className="surface-subtle p-8">
              <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text-heading)' }}>
                What LUMORA supports
              </h2>
              <ul className="space-y-3 text-sm list-none p-0 m-0" style={{ color: 'var(--text-primary)' }}>
                <li className="flex items-start gap-3">
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                  <span>
                    <strong>Low Vision Support:</strong> Scalable typography, adjustable line height and letter spacing, light/dark themes, and high-contrast mode.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                  <span>
                    <strong>Blindness & Screen-Reader Support:</strong> Semantic HTML landmarks, heading structure extracted from documents, visible focus rings, keyboard shortcuts, live region announcements, and built-in SpeechSynthesis playback.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                  <span>
                    <strong>Deaf & Hard-of-Hearing Support:</strong> Dedicated Captions & Transcript Studio with synchronized caption cues, full readable transcripts, and `.txt`, `.vtt`, and `.srt` downloads.
                  </span>
                </li>
              </ul>
            </section>

            <section className="surface-card p-8">
              <h2 className="text-lg font-semibold mb-3" style={{ color: 'var(--text-heading)' }}>
                Honest engineering & WCAG 2.2 AA reference
              </h2>
              <p className="text-sm leading-relaxed mb-4" style={{ color: 'var(--text-secondary)' }}>
                LUMORA uses <strong style={{ color: 'var(--text-heading)' }}>WCAG 2.2 Level AA</strong> as its design
                and testing reference. Formal conformance requires comprehensive testing across target assistive
                technologies and real user validation; accordingly, LUMORA reports real system capabilities transparently:
              </p>
              <ul className="space-y-2 text-sm list-disc pl-5 m-0" style={{ color: 'var(--text-secondary)' }}>
                <li>Scanned image-only PDFs are explicitly flagged as requiring OCR rather than returning empty pages.</li>
                <li>Audio and video transcription runs against configured Speech-to-Text providers and never displays fabricated captions.</li>
                <li>Preferences persist locally and synchronize with the backend SQLite database when connected.</li>
              </ul>
            </section>
          </div>

          <div className="mt-10 flex flex-wrap gap-3">
            <Link
              to="/overview"
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-medium no-underline btn-primary"
            >
              <span>Go to Workspace Overview</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              to="/settings"
              className="inline-flex items-center px-6 py-2.5 text-sm font-medium no-underline btn-secondary"
            >
              Open Accessibility Settings
            </Link>
          </div>
        </div>
      </section>
    </EditorialLayout>
  )
}
