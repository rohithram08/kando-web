import React from 'react'
import { Link } from 'react-router-dom'
import PublicPageShell from '../components/common/PublicPageShell'
import SEO from '../components/common/SEO'

export default function TermsPage() {
  return (
    <PublicPageShell activePath="/terms">
      <SEO
        title="Terms of Service"
        description="Terms of Service governing access to Kando Japanese (kandojapanese.cyou)."
        path="/terms"
      />

      <article className="space-y-7 text-sm leading-relaxed text-muted-foreground">
        <header className="space-y-2 border-b border-border pb-6">
          <p className="text-xs font-bold uppercase tracking-wider text-primary">Legal</p>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground">Terms of Service</h1>
          <p className="text-xs text-muted-foreground">
            Effective Date: December 2, 2026 · Website: https://kandojapanese.cyou
          </p>
        </header>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">1. Acceptance of Terms</h2>
          <p>
            By accessing or using Kando Japanese at{' '}
            <span className="font-mono text-xs text-foreground">https://kandojapanese.cyou</span>, you agree to be
            bound by these Terms of Service and our{' '}
            <Link to="/privacy" className="text-primary underline hover:opacity-80">
              Privacy Policy
            </Link>
            .
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">2. Educational Use & Free Access</h2>
          <p>
            Kando Japanese is provided free of charge for personal, non-commercial language study. You retain
            responsibility for keeping your login credentials secure.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">3. Acceptable Conduct</h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Do not attempt automated scraping, API flooding, or bypassing rate limits and authentication checks.</li>
            <li>Do not upload offensive or infringing profile content or abuse AI tutor endpoints.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">4. Curriculum & AI Assistance Disclaimer</h2>
          <p>
            Lessons, dictionary definitions, pitch accent curves, and AI Sensei conversation coaching are provided for
            language practice &ldquo;as is&rdquo; without warranty of exam outcomes. Official JLPT testing is
            administered independently by JEES and the Japan Foundation.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">5. Contact</h2>
          <p>
            Questions about these terms may be submitted through our{' '}
            <Link to="/contact" className="text-primary underline hover:opacity-80">
              Contact page
            </Link>
            .
          </p>
        </section>
      </article>
    </PublicPageShell>
  )
}
