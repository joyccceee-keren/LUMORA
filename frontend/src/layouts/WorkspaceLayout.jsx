import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import {
  ArrowUpRight,
  BookOpen,
  Captions,
  FolderOpen,
  Headphones,
  Info,
  LayoutDashboard,
  Menu,
  Mic,
  SlidersHorizontal,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import { LumoraLogo } from '../components/LumoraLogo'
import { QuickAccessibilityBar } from '../components/QuickAccessibilityBar'
import { VoiceAssistantDock } from '../components/VoiceAssistantDock'

const NAV_GROUPS = [
  {
    heading: 'Library',
    items: [
      { to: '/overview', label: 'Overview', icon: LayoutDashboard },
      { to: '/library', label: 'Learning Library', icon: FolderOpen },
      { to: '/upload', label: 'Upload Material', icon: Upload },
    ],
  },
  {
    heading: 'Studios',
    items: [
      { to: '/read', label: 'Reading Studio', icon: BookOpen },
      { to: '/audio', label: 'Voice Reader', icon: Headphones },
      { to: '/ask', label: 'Ask LUMORA', icon: Sparkles },
      { to: '/captions', label: 'Captions & Transcripts', icon: Captions },
    ],
  },
  {
    heading: 'Preferences',
    items: [{ to: '/settings', label: 'Accessibility Settings', icon: SlidersHorizontal }],
  },
]

export function WorkspaceLayout({ title, subtitle, actions, children }) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [voiceDockOpen, setVoiceDockOpen] = useState(false)

  const navContent = (
    <nav aria-label="Workspace navigation" className="flex flex-col h-full justify-between py-6 px-4">
      <div className="space-y-6">
        {NAV_GROUPS.map((group) => (
          <div key={group.heading} className="space-y-1">
            <p
              className="px-3 pb-1 text-[11px] font-semibold tracking-wide"
              style={{ color: 'var(--text-secondary)' }}
            >
              {group.heading}
            </p>
            {group.items.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileNavOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-xl no-underline transition-colors"
                  style={({ isActive }) => ({
                    backgroundColor: isActive ? 'var(--bg-elevated)' : 'transparent',
                    color: isActive ? 'var(--text-heading)' : 'var(--text-secondary)',
                    boxShadow: isActive ? '0 1px 2px rgba(0, 0, 0, 0.04)' : 'none',
                  })}
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className="w-4 h-4 shrink-0"
                        style={{ color: isActive ? 'var(--accent)' : 'var(--text-secondary)' }}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </>
                  )}
                </NavLink>
              )
            })}
          </div>
        ))}
      </div>

      <div className="pt-4 mt-6 border-t space-y-1" style={{ borderColor: 'var(--border-default)' }}>
        <Link
          to="/about"
          onClick={() => setMobileNavOpen(false)}
          className="flex items-center gap-2.5 px-3 py-2 text-sm rounded-xl no-underline transition-colors hover:bg-[var(--bg-elevated)]"
          style={{ color: 'var(--text-secondary)' }}
        >
          <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>About LUMORA</span>
        </Link>
        <Link
          to="/"
          onClick={() => setMobileNavOpen(false)}
          className="flex items-center justify-between px-3 py-1.5 text-xs rounded-xl no-underline transition-colors hover:bg-[var(--bg-elevated)]"
          style={{ color: 'var(--text-secondary)' }}
        >
          <span>LUMORA Home</span>
          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>
    </nav>
  )

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-page)', color: 'var(--text-primary)' }}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header
        className="sticky top-0 z-30 border-b h-14 flex items-center justify-between px-4 sm:px-8 apple-glass"
        style={{ borderColor: 'var(--border-default)' }}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            className="lg:hidden p-1.5 rounded-full border"
            style={{
              borderColor: 'var(--border-default)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
            }}
            aria-expanded={mobileNavOpen}
            aria-controls="mobile-workspace-nav"
            aria-label={mobileNavOpen ? 'Close workspace menu' : 'Open workspace menu'}
          >
            {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          <Link to="/" className="no-underline" aria-label="LUMORA home">
            <LumoraLogo size={20} />
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setVoiceDockOpen((v) => !v)}
            aria-expanded={voiceDockOpen}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium btn-secondary"
            title="Talk to LUMORA (Alt+L)"
          >
            <Mic className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Talk to LUMORA</span>
            <span className="sr-only md:hidden">Talk to LUMORA (Alt+L)</span>
          </button>
          <QuickAccessibilityBar />
          <Link
            to="/upload"
            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium no-underline btn-primary"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Material</span>
          </Link>
        </div>
      </header>

      <div className="flex-1 flex">
        {/* macOS / Apple Books-inspired tinted sidebar */}
        <aside
          aria-label="Sidebar"
          className="hidden lg:block w-64 shrink-0 border-r"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-default)',
          }}
        >
          <div className="sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto">{navContent}</div>
        </aside>

        {mobileNavOpen && (
          <div
            id="mobile-workspace-nav"
            className="lg:hidden fixed inset-x-0 top-14 bottom-0 z-40 border-r overflow-y-auto"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-default)',
            }}
          >
            {navContent}
          </div>
        )}

        <main id="main-content" tabIndex={-1} className="flex-1 min-w-0 outline-none">
          <div className="max-w-5xl mx-auto px-5 sm:px-12 py-10 sm:py-12">
            {(title || actions) && (
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-8 mb-10 border-b" style={{ borderColor: 'var(--border-default)' }}>
                <div>
                  {title && (
                    <h1 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em]" style={{ color: 'var(--text-heading)' }}>
                      {title}
                    </h1>
                  )}
                  {subtitle && (
                    <p className="mt-2 text-base leading-relaxed max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
                      {subtitle}
                    </p>
                  )}
                </div>
                {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
              </div>
            )}
            {children}
          </div>
        </main>
      </div>
      <VoiceAssistantDock open={voiceDockOpen} onOpenChange={setVoiceDockOpen} />
    </div>
  )
}
