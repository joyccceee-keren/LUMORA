import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, Captions, Check, ChevronRight, FileText, Headphones, Keyboard } from 'lucide-react'
import { EditorialLayout } from '../layouts/EditorialLayout'

const CORE_FEATURES = [
  {
    number: '01',
    title: 'Structured Document Reading',
    description:
      'Extract readable headings and paragraphs from educational PDFs and render them inside a calm, distraction-free Reading Studio.',
    points: [
      'PyMuPDF server-side text and heading extraction',
      'Clear notification when a scanned PDF requires OCR',
      'Adjustable font size, line height, spacing, and contrast themes',
    ],
    icon: BookOpen,
    to: '/read',
    cta: 'Open Reading Studio',
  },
  {
    number: '02',
    title: 'Text-to-Speech Audio Studio',
    description:
      'Convert extracted course readings into spoken audio directly in your browser with synchronized passage highlighting.',
    points: [
      'Play, pause, resume, and stop controls',
      'Adjustable reading speed and browser voice selection',
      'Visual passage tracking with keyboard-accessible controls',
    ],
    icon: Headphones,
    to: '/audio',
    cta: 'Open Audio Studio',
  },
  {
    number: '03',
    title: 'Captions & Transcripts',
    description:
      'Make lecture audio and video accessible for deaf and hard-of-hearing students with timed captions and transcripts.',
    points: [
      'Real Speech-to-Text integration when configured, or VTT/SRT import',
      'Interactive transcript navigation synced to playback timestamps',
      'Exportable plain text, WebVTT, and SRT transcript files',
    ],
    icon: Captions,
    to: '/captions',
    cta: 'Open Captions Studio',
  },
  {
    number: '04',
    title: 'Accessible by Architecture',
    description:
      'Built with semantic HTML landmarks, visible focus indicators, and screen-reader announcements across every route.',
    points: [
      'Distinct support for low-vision scaling and screen-reader navigation',
      'Persistent global preferences across every studio',
      'Keyboard shortcuts and skip-to-content links throughout',
    ],
    icon: Keyboard,
    to: '/settings',
    cta: 'Configure Accessibility',
  },
]

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Upload educational material',
    detail: 'Add lecture PDFs, reading handouts, or audio and video recordings through a validated, accessible uploader.',
  },
  {
    step: '02',
    title: 'Extract and structure content',
    detail: 'LUMORA extracts structured text with PyMuPDF or prepares timed captions and transcripts for supported media.',
  },
  {
    step: '03',
    title: 'Learn in your preferred format',
    detail: 'Read with customized typography, listen with synchronized highlighting, or follow timed captions and transcripts.',
  },
]

export function LandingPage() {
  return (
    <EditorialLayout>
      {/* Apple-inspired Hero Section */}
      <section className="pt-20 pb-24 sm:pt-28 sm:pb-32">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] mb-4" style={{ color: 'var(--text-secondary)' }}>
            LUMORA · Inclusive Learning
          </p>

          <h1
            className="text-4xl sm:text-6xl md:text-[4.25rem] font-semibold tracking-[-0.035em] leading-[1.05]"
            style={{ color: 'var(--text-heading)' }}
          >
            Learning should be accessible to everyone.
          </h1>

          <p
            className="mt-6 text-lg sm:text-2xl leading-relaxed max-w-2xl mx-auto font-normal"
            style={{ color: 'var(--text-secondary)' }}
          >
            Transform educational content into accessible learning experiences through audio, text and personalized reading tools.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/overview"
              className="inline-flex items-center gap-2 px-7 py-3 text-sm font-medium no-underline btn-primary"
            >
              <span>Get started</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>

            <a
              href="#features"
              className="inline-flex items-center gap-1 px-6 py-3 text-sm font-medium no-underline btn-secondary"
            >
              <span>Explore features</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Apple-style Bento Showcase Strip */}
        <div className="max-w-5xl mx-auto px-4 sm:px-6 mt-20">
          <div className="surface-subtle p-6 sm:p-10">
            <div className="flex items-center justify-between mb-8">
              <p className="text-xs font-semibold uppercase tracking-[0.1em]" style={{ color: 'var(--text-secondary)' }}>
                One workspace · Three accessible formats
              </p>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--accent-text)' }}>
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--accent)' }} aria-hidden="true" />
                WCAG 2.2 AA Reference
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="surface-card p-6">
                <FileText className="w-5 h-5 mb-4" style={{ color: 'var(--text-heading)' }} aria-hidden="true" />
                <p className="text-base font-semibold mb-1.5" style={{ color: 'var(--text-heading)' }}>
                  Clean, structured text
                </p>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Preserves headings and reading order from course PDFs while flagging scanned documents that require OCR.
                </p>
              </div>

              <div className="surface-card p-6">
                <Headphones className="w-5 h-5 mb-4" style={{ color: 'var(--text-heading)' }} aria-hidden="true" />
                <p className="text-base font-semibold mb-1.5" style={{ color: 'var(--text-heading)' }}>
                  Listen at your own pace
                </p>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Play, pause, adjust reading speed, switch voices, and follow highlighted passages in real time.
                </p>
              </div>

              <div className="surface-card p-6">
                <Captions className="w-5 h-5 mb-4" style={{ color: 'var(--text-heading)' }} aria-hidden="true" />
                <p className="text-base font-semibold mb-1.5" style={{ color: 'var(--text-heading)' }}>
                  Synchronized transcripts
                </p>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Jump to any spoken timestamp and export transcripts in plain text, WebVTT, or SRT.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Product Introduction */}
      <section className="py-24 border-t" style={{ borderColor: 'var(--border-default)' }}>
        <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] mb-3" style={{ color: 'var(--text-secondary)' }}>
            Why LUMORA
          </p>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] leading-tight" style={{ color: 'var(--text-heading)' }}>
            Educational materials should adapt to the learner, not the other way around.
          </h2>
          <p className="mt-5 text-base sm:text-lg leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Course readings and lecture recordings are often locked inside rigid formats. Students with low vision need
            scalable typography and contrast; blind students need semantic structure and spoken output; deaf or
            hard-of-hearing students need timed captions and transcripts. LUMORA unifies these tools in one quiet workspace.
          </p>
        </div>
      </section>

      {/* Core Features Bento Grid */}
      <section id="features" className="py-24 border-t" style={{ borderColor: 'var(--border-default)' }}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-14">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] mb-3" style={{ color: 'var(--text-secondary)' }}>
              Core Capabilities
            </p>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em]" style={{ color: 'var(--text-heading)' }}>
              Four studios designed for everyday study.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {CORE_FEATURES.map((feature) => {
              const Icon = feature.icon
              return (
                <article
                  key={feature.number}
                  className="surface-subtle p-8 sm:p-10 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-6">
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
                      <span className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
                        {feature.number}
                      </span>
                    </div>

                    <h3 className="text-xl font-semibold mb-2.5 tracking-[-0.02em]" style={{ color: 'var(--text-heading)' }}>
                      {feature.title}
                    </h3>
                    <p className="text-sm leading-relaxed mb-6" style={{ color: 'var(--text-secondary)' }}>
                      {feature.description}
                    </p>

                    <ul className="space-y-2.5 list-none p-0 m-0 mb-8">
                      {feature.points.map((point) => (
                        <li key={point} className="flex items-start gap-2.5 text-sm" style={{ color: 'var(--text-primary)' }}>
                          <Check className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    to={feature.to}
                    className="inline-flex items-center gap-1 text-sm font-medium no-underline hover:underline"
                    style={{ color: 'var(--text-heading)' }}
                  >
                    <span>{feature.cta}</span>
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="py-24 border-t"
        style={{ borderColor: 'var(--border-default)', backgroundColor: 'var(--bg-subtle)' }}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-14">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] mb-3" style={{ color: 'var(--text-secondary)' }}>
              How It Works
            </p>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em]" style={{ color: 'var(--text-heading)' }}>
              From static file to accessible session in three steps.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {WORKFLOW_STEPS.map((item) => (
              <div key={item.step} className="surface-card p-8">
                <p className="text-3xl font-light tracking-tight mb-5" style={{ color: 'var(--text-secondary)' }}>
                  {item.step}
                </p>
                <h3 className="text-lg font-semibold mb-2" style={{ color: 'var(--text-heading)' }}>
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Accessibility Design Philosophy */}
      <section className="py-24">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] mb-3" style={{ color: 'var(--text-secondary)' }}>
              Accessibility Philosophy
            </p>
            <h2 className="text-3xl font-semibold tracking-[-0.03em] leading-tight" style={{ color: 'var(--text-heading)' }}>
              Designed for clarity, restraint, and assistive compatibility.
            </h2>
          </div>

          <div className="lg:col-span-7 space-y-5 text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            <p>
              Accessibility is not a single toggle. Students with <strong style={{ color: 'var(--text-heading)' }}>low vision</strong> rely on scalable text, generous line spacing, dark themes, and high-contrast surfaces, whereas students who are <strong style={{ color: 'var(--text-heading)' }}>blind</strong> depend on clean heading hierarchies, labeled controls, keyboard focus management, and spoken output.
            </p>
            <p>
              Students who are <strong style={{ color: 'var(--text-heading)' }}>deaf or hard of hearing</strong> require reliable captions, readable transcripts, and visual status feedback without relying on audio cues alone.
            </p>

            <div className="pt-4 flex flex-wrap gap-3">
              <Link
                to="/overview"
                className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-medium no-underline btn-primary"
              >
                <span>Enter LUMORA Workspace</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/about"
                className="inline-flex items-center px-6 py-2.5 text-sm font-medium no-underline btn-secondary"
              >
                Read about our approach
              </Link>
            </div>
          </div>
        </div>
      </section>
    </EditorialLayout>
  )
}
