import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, BookOpen } from 'lucide-react'
import KandoSlimeLogo from '../mascot/KandoSlimeLogo'
import ThemeToggle from '../ui/ThemeToggle'

const NAV_LINKS = [
  { to: '/about', label: 'About' },
  { to: '/privacy', label: 'Privacy Policy' },
  { to: '/terms', label: 'Terms' },
  { to: '/credits', label: 'Credits' },
  { to: '/contact', label: 'Contact' },
]

export default function PublicPageShell({ activePath = '', children }) {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/85 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="flex items-center gap-2.5 font-bold text-sm sm:text-base text-foreground hover:opacity-90 transition-opacity"
            >
              <KandoSlimeLogo size={28} />
              <span>Kando Japanese</span>
            </Link>
          </div>

          <nav className="hidden md:flex items-center gap-1" aria-label="Information pages">
            {NAV_LINKS.map((item) => {
              const active = activePath === item.to
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                  }`}
                >
                  {item.label}
                </Link>
              )
            })}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              to="/reading"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-border bg-card hover:bg-muted transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              <span>Start Reading</span>
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-primary text-primary-foreground hover:opacity-95 transition-opacity"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Home</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {children}
      </main>

      <footer className="border-t border-border bg-surface/70 py-8 text-xs text-muted-foreground">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-bold text-foreground">Kando Japanese</span>
            <span>·</span>
            <span>© {new Date().getFullYear()} kandojapanese.cyou</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4">
            {NAV_LINKS.map((item) => (
              <Link key={item.to} to={item.to} className="hover:text-foreground transition-colors">
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </footer>
    </div>
  )
}
