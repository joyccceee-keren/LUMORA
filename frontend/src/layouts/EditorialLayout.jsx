import { Link, NavLink } from 'react-router-dom'
import { LumoraLogo } from '../components/LumoraLogo'
import { QuickAccessibilityBar } from '../components/QuickAccessibilityBar'

export function EditorialLayout({ children }) {
  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-page)', color: 'var(--text-primary)' }}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header
        className="sticky top-0 z-30 border-b apple-glass"
        style={{ borderColor: 'var(--border-default)' }}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <Link to="/" className="no-underline" aria-label="LUMORA home">
            <LumoraLogo size={20} />
          </Link>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7 text-xs font-medium">
            <NavLink
              to="/"
              end
              className="no-underline transition-colors"
              style={({ isActive }) => ({
                color: isActive ? 'var(--text-heading)' : 'var(--text-secondary)',
              })}
            >
              Overview
            </NavLink>
            <Link
              to="/#features"
              className="no-underline transition-colors"
              style={{ color: 'var(--text-secondary)' }}
            >
              Features
            </Link>
            <Link
              to="/#how-it-works"
              className="no-underline transition-colors"
              style={{ color: 'var(--text-secondary)' }}
            >
              Workflow
            </Link>
            <NavLink
              to="/about"
              className="no-underline transition-colors"
              style={({ isActive }) => ({
                color: isActive ? 'var(--text-heading)' : 'var(--text-secondary)',
              })}
            >
              About LUMORA
            </NavLink>
            <NavLink
              to="/settings"
              className="no-underline transition-colors"
              style={({ isActive }) => ({
                color: isActive ? 'var(--text-heading)' : 'var(--text-secondary)',
              })}
            >
              Accessibility
            </NavLink>
          </nav>

          <div className="flex items-center gap-3">
            <QuickAccessibilityBar />
            <Link
              to="/overview"
              className="inline-flex items-center justify-center px-4 py-1.5 text-xs font-medium no-underline btn-primary"
            >
              Open Workspace
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>

      <footer
        className="border-t py-14 mt-20"
        style={{
          borderColor: 'var(--border-default)',
          backgroundColor: 'var(--bg-subtle)',
        }}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-3 gap-10 text-xs">
          <div>
            <LumoraLogo size={18} />
            <p className="mt-3 max-w-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              An inclusive learning content platform built for students with visual and hearing impairments.
            </p>
          </div>
          <div>
            <h2 className="text-[11px] font-semibold uppercase tracking-wider mb-3" style={{ color: 'var(--text-heading)' }}>
              Workspace & Studios
            </h2>
            <ul className="space-y-2 list-none p-0 m-0">
              <li><Link to="/overview" className="no-underline hover:underline" style={{ color: 'var(--text-secondary)' }}>Workspace Overview</Link></li>
              <li><Link to="/library" className="no-underline hover:underline" style={{ color: 'var(--text-secondary)' }}>Learning Library</Link></li>
              <li><Link to="/upload" className="no-underline hover:underline" style={{ color: 'var(--text-secondary)' }}>Upload Material</Link></li>
              <li><Link to="/read" className="no-underline hover:underline" style={{ color: 'var(--text-secondary)' }}>Reading Studio</Link></li>
              <li><Link to="/audio" className="no-underline hover:underline" style={{ color: 'var(--text-secondary)' }}>Audio Studio</Link></li>
              <li><Link to="/captions" className="no-underline hover:underline" style={{ color: 'var(--text-secondary)' }}>Captions & Transcripts</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="text-[11px] font-semibold uppercase tracking-wider mb-3" style={{ color: 'var(--text-heading)' }}>
              Accessibility
            </h2>
            <ul className="space-y-2 list-none p-0 m-0">
              <li><Link to="/settings" className="no-underline hover:underline" style={{ color: 'var(--text-secondary)' }}>Accessibility Settings</Link></li>
              <li><Link to="/about" className="no-underline hover:underline" style={{ color: 'var(--text-secondary)' }}>About LUMORA</Link></li>
              <li className="pt-2 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Designed with WCAG 2.2 Level AA as a continuous engineering reference.
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  )
}
