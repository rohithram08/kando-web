import React from 'react'
import { Link } from 'react-router-dom'
import PublicPageShell from '../components/common/PublicPageShell'
import SEO from '../components/common/SEO'
import { CREDIT_GROUPS, ORIGINAL_WORK_NOTE } from '../data/credits'

export default function CreditsPage() {
  return (
    <PublicPageShell activePath="/credits">
      <SEO
        title="Credits & Licences"
        description="Open data, artwork and software that Kando Japanese is built on, with their licences."
        path="/credits"
      />

      <article className="space-y-8 text-sm leading-relaxed text-muted-foreground">
        <header className="space-y-2 border-b border-border pb-6">
          <p className="text-xs font-bold uppercase tracking-wider text-primary">Thank you</p>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground">
            Credits &amp; Licences
          </h1>
          <p>
            Kando Japanese stands on the shoulders of open projects. {ORIGINAL_WORK_NOTE} Questions or
            corrections? <Link to="/contact" className="text-primary underline hover:opacity-80">Contact us</Link>.
          </p>
        </header>

        {CREDIT_GROUPS.map((group) => (
          <section key={group.id} aria-labelledby={`credits-${group.id}`} className="space-y-3">
            <h2 id={`credits-${group.id}`} className="text-lg font-bold text-foreground">
              {group.title}
            </h2>
            <ul className="space-y-3">
              {group.entries.map((entry) => (
                <li
                  key={entry.name}
                  className="rounded-xl border border-border bg-surface p-4 space-y-1"
                  data-status={entry.status}
                >
                  <p className="font-semibold text-foreground">
                    <a
                      href={entry.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary underline hover:opacity-80"
                    >
                      {entry.name}
                    </a>
                  </p>
                  <p>{entry.use}</p>
                  <p className="text-xs">
                    {entry.author} · <span className="font-mono">{entry.licence}</span>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <section>
          <h2 className="font-semibold">Japanese practice sentences</h2>
          <p>Selected Tatoeba examples via ManyThings, with readings and kana substitutions by Kando.
            {' '}<a className="underline" href="/data/sentence-credits.txt">Authors, sentence IDs and CC BY 2.0 France license</a>
          </p>
        </section>
      </article>
    </PublicPageShell>
  )
}
