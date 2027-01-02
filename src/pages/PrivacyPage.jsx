import React from 'react'
import { Link } from 'react-router-dom'
import PublicPageShell from '../components/common/PublicPageShell'
import SEO from '../components/common/SEO'

export default function PrivacyPage() {
  return (
    <PublicPageShell activePath="/privacy">
      <SEO
        title="Privacy Policy"
        description="Privacy Policy for Kando Japanese (kandojapanese.cyou), covering study records, privacy controls and service providers."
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
              <strong className="text-foreground">Previews and device profiles</strong> Public previews require no account. Device profiles store your practice positions in encrypted browser storage. Lock your profile before sharing a device.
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
          <h2 className="text-lg font-bold text-foreground">3. Cookies, diagnostics and AI</h2>
          <p>We use cookies for sign-in and request protection. Kando does not load advertising scripts. Servers process technical information including request times, session information and errors to run and protect the service.</p>
          <p>Optional dashboard diagnostics are off by default. If enabled, sampled load durations, cache categories and random request IDs go to our server logs. These can be linked to a request. They exclude lesson text and account names. Turn them off in Settings → Privacy &amp; Data.</p>
          <p>AI chat can send text and recent messages to Groq. Conversation history is stored with your account until cleared or the account is deleted. Do not enter personal information. AI can make mistakes. Ask a teacher to check uncertain answers.</p>
          <p>Picture words can also save a device-only learner account. An animal character stands in for a name. The encrypted file holds study positions for guest conversations, words and picture cards, recalled words and words to review. Anyone with your passphrase and backup can open it. Keep both private. Lock or erase the profile from Picture words on shared devices. If enabled, a verified guardian can separately choose to store a copy of the encrypted file until approval expires or they delete it. No automatic upload occurs.</p>
          <p>Public previews use study files without saving a chat or creating a profile. Hosting services may still process connection information. Saved adult chats are available for 30 days. You can clear them sooner. A scheduled cleanup removes expired messages from the active database. This limit does not describe hosting logs or backups.</p>
          <p>Use a nickname. League participation can show your username, avatar and scores to others. On shared devices, sign out before leaving. An adult or guardian can manage an online account using their own email. Learners of any age can use a private device profile without an email address or date of birth. Selecting a guardian account does not verify consent for a child’s cloud backup.</p>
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
