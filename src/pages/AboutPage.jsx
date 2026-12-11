import React from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Mic, Languages, Layers, Sparkles, ArrowRight } from 'lucide-react'
import PublicPageShell from '../components/common/PublicPageShell'
import SEO from '../components/common/SEO'

const PILLARS = [
  {
    icon: Sparkles,
    title: 'Kana & Writing Engine',
    desc: 'Interactive Hiragana and Katakana mastery covering gojūon, dakuon, handakuon, and horizontal yōon triplets with stroke guides and native audio.',
  },
  {
    icon: Layers,
    title: '7,800+ JLPT Vocabulary & Kanji',
    desc: 'Structured N5 through N1 curriculum with localized explanations in English, Tamil, and Hindi alongside 12 translated interface languages.',
  },
  {
    icon: BookOpen,
    title: 'Graded Readers & Listening Dojo',
    desc: 'Level-matched Japanese stories with toggleable furigana, tap-to-lookup dictionary cards, comprehension quizzes, and everyday listening scenarios.',
  },
  {
    icon: Mic,
    title: 'Koe Lab (声ラボ) & Tokyo Pitch Contours',
    desc: 'Daily 10 random word practice tailored to your JLPT level, AI-assisted mora pronunciation estimates, curated Tamil & English coaching tips, and My Tough Words drills.',
  },
]

export default function AboutPage() {
  return (
    <PublicPageShell activePath="/about">
      <SEO
        title="About Kando Japanese"
        description="Learn about Kando Japanese (感動), a free, open Japanese language learning platform covering JLPT N5 to N1."
        path="/about"
      />

      <article className="space-y-8">
        <header className="space-y-3 border-b border-border pb-6">
          <p className="text-xs font-bold uppercase tracking-wider text-primary">
            About Kando Japanese · 感動日本語
          </p>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground">
            Free, Structured Japanese Mastery from N5 to N1
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Kando Japanese (<strong className="text-foreground">kandojapanese.cyou</strong>) was built with one
            clear goal: giving self-learners worldwide free access to disciplined Japanese study tools without
            paywalls or subscription gates.
          </p>
        </header>

        <section className="grid sm:grid-cols-2 gap-4">
          {PILLARS.map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-border bg-card p-5 space-y-2 shadow-2xs"
              >
                <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </div>
                <h2 className="text-base font-bold text-foreground">{item.title}</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
              </div>
            )
          })}
        </section>

        <section className="rounded-2xl border border-border bg-card p-6 space-y-3">
          <div className="flex items-center gap-2 text-foreground font-bold text-base">
            <Languages className="w-4 h-4 text-primary" aria-hidden="true" />
            <h2>Creator & Platform Stewardship</h2>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Kando Japanese is developed and maintained by <strong className="text-foreground">Rohith Ram H</strong>.
            The curriculum architecture combines SM-2 spaced repetition, Tokyo pitch-accent visualization,
            contextual reading comprehension, and multilingual accessibility across 12 supported locales.
          </p>
          <p className="text-xs text-muted-foreground">
            Published research reference:{' '}
            <a
              href="https://doi.org/10.5281/zenodo.23891582"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline hover:opacity-80"
            >
              Zenodo DOI 10.5281/zenodo.23891582
            </a>
          </p>
        </section>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            to="/reading"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:opacity-95 transition-opacity"
          >
            <span>Explore Graded Readers</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-border bg-card hover:bg-muted text-sm font-bold text-foreground transition-colors"
          >
            <span>Contact the Creator</span>
          </Link>
        </div>
      </article>
    </PublicPageShell>
  )
}
