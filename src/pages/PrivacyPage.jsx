import React from 'react'
import { Link } from 'react-router-dom'
import PublicPageShell from '../components/common/PublicPageShell'
import SEO from '../components/common/SEO'

export default function PrivacyPage() {
  return (
    <PublicPageShell activePath="/privacy">
      <SEO
        title="Privacy Policy"
        description="Privacy Policy for Kando Japanese (kandojapanese.cyou), covering learning data, cookies, third-party advertising, and Google AdSense disclosures."
        path="/privacy"
      />

      <article className="space-y-7 text-sm leading-relaxed text-muted-foreground">
        <header className="space-y-2 border-b border-border pb-6">
          <p className="text-xs font-bold uppercase tracking-wider text-primary">Legal & Transparency</p>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground">Privacy Policy</h1>
          <p className="text-xs text-muted-foreground">
            Effective Date: December 2, 2026 · Website: https://kandojapanese.cyou
          </p>
        </header>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">1. Overview</h2>
          <p>
            Kando Japanese respects your privacy and keeps data collection limited to what is strictly necessary
            to run interactive Japanese lessons, sync spaced-repetition progress, and sustain free access to the
            platform.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">2. Information We Collect</h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong className="text-foreground">Guest Learners:</strong> Study preferences, daily practice status,
              and local progress are stored only in your browser&apos;s <code className="text-xs">localStorage</code>.
            </li>
            <li>
              <strong className="text-foreground">Registered Accounts:</strong> When you sign up with email or
              optional Google OAuth, we store your account email, username, study level, Wave XP, streaks, and SRS
              review history to sync across devices.
            </li>
            <li>
              <strong className="text-foreground">Koe Lab (声ラボ) Voice &amp; Speech Features:</strong> Pronunciation
              coaching uses your browser&apos;s built-in Speech Synthesis for slow-mo playback and, only after your
              explicit consent, sends a short (&le;10s) audio clip with <code className="text-xs">language=ja</code> to
              our speech transcription provider (Groq Whisper) for deterministic mora feedback. Kando Japanese does not
              save your audio recordings in its database, files, or application logs. The clip is processed by Groq
              under Groq&apos;s own terms and privacy policy. You can revoke consent at any time inside Koe Lab.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">3. Cookies & Third-Party Advertising (Google AdSense)</h2>
          <p>
            To keep Kando Japanese completely free for students, we may display non-intrusive advertisements through
            third-party advertising partners, including <strong className="text-foreground">Google AdSense</strong>.
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              Third-party vendors, including Google, use cookies to serve ads based on a user&apos;s prior visits to
              this website or other websites.
            </li>
            <li>
              Google&apos;s use of advertising cookies enables it and its partners to serve ads to users based on
              their visit to Kando Japanese and/or other sites on the Internet.
            </li>
            <li>
              You may opt out of personalized advertising by visiting{' '}
              <a
                href="https://adssettings.google.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline hover:opacity-80"
              >
                Google Ads Settings
              </a>{' '}
              or by visiting{' '}
              <a
                href="https://www.aboutads.info/choices/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline hover:opacity-80"
              >
                aboutads.info/choices
              </a>
              .
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">4. Data Security & User Rights</h2>
          <p>
            We never sell personal email addresses or user learning records to data brokers. Authentication cookies
            are transmitted over HTTPS. You can update preferences inside{' '}
            <Link to="/settings" className="text-primary underline hover:opacity-80">
              Settings
            </Link>{' '}
            or request account assistance or deletion via our{' '}
            <Link to="/contact" className="text-primary underline hover:opacity-80">
              Contact page
            </Link>
            .
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">5. Updates & Contact</h2>
          <p>
            We may update this Privacy Policy as features evolve. Any changes take effect when posted at{' '}
            <span className="font-mono text-xs text-foreground">https://kandojapanese.cyou/privacy</span>. Questions?
            Reach us anytime on the{' '}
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
