// Dev-only living styleguide (route: /styleguide, registered only when
// import.meta.env.DEV so it is never shipped). Class names are written out in
// full so Tailwind can see them; do not build them with string concatenation.
import React from 'react'
import ThemeToggle from '../components/ui/ThemeToggle'
import { Button } from '../components/ui/button'
import { Badge } from '../components/ui/Badge'
import { ProgressBar } from '../components/ui/ProgressBar'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card'

const COLORS = [
  { group: 'Surfaces', items: [
    ['background', 'bg-background'], ['surface', 'bg-surface'], ['surface-muted', 'bg-surface-muted'], ['muted', 'bg-muted'],
  ] },
  { group: 'Brand & actions', items: [
    ['primary', 'bg-primary'], ['secondary', 'bg-secondary'], ['accent', 'bg-accent'], ['destructive', 'bg-destructive'],
  ] },
  { group: 'Status & game feel', items: [
    ['success', 'bg-success'], ['warning', 'bg-warning'], ['info', 'bg-info'], ['xp', 'bg-xp'], ['streak', 'bg-streak'], ['gold', 'bg-gold'],
  ] },
  { group: 'Slime palette', items: [
    ['slime', 'bg-slime'], ['slime-lime', 'bg-slime-lime'], ['slime-deep', 'bg-slime-deep'], ['slime-dark', 'bg-slime-dark'], ['slime-cream', 'bg-slime-cream'], ['slime-mint', 'bg-slime-mint'],
  ] },
]

const TYPE = [
  ['text-3xs', 'text-3xs'], ['text-2xs', 'text-2xs'], ['text-xs', 'text-xs'], ['text-sm', 'text-sm'],
  ['text-base', 'text-base'], ['text-lg', 'text-lg'], ['text-2xl', 'text-2xl'], ['text-4xl', 'text-4xl'],
]
const RADII = [['rounded-control', 'rounded-control'], ['rounded-card', 'rounded-card'], ['rounded-sheet', 'rounded-sheet'], ['rounded-full', 'rounded-full']]
const SHADOWS = [['shadow-card', 'shadow-card'], ['shadow-card-md', 'shadow-card-md'], ['shadow-card-lg', 'shadow-card-lg']]

const Section = ({ title, children }) => (
  <section className="space-y-4">
    <h2 className="text-lg font-bold tracking-tight">{title}</h2>
    {children}
  </section>
)

export default function StyleguidePage() {
  return (
    <main className="mx-auto max-w-5xl space-y-12 p-6 sm:p-10 text-foreground">
      <header className="flex items-start justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-2xs font-bold uppercase tracking-wider text-primary">Dev only</p>
          <h1 className="text-3xl font-black tracking-tight">Kando design system</h1>
          <p className="text-sm text-muted-foreground">Tokens and primitives. Toggle the theme to check dark mode.</p>
        </div>
        <ThemeToggle />
      </header>

      <Section title="Colour tokens">
        {COLORS.map((g) => (
          <div key={g.group} className="space-y-2">
            <p className="text-xs font-semibold text-muted-foreground">{g.group}</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {g.items.map(([name, cls]) => (
                <div key={name} className="space-y-1.5">
                  <div className={`${cls} h-14 rounded-control border border-border`} />
                  <p className="text-2xs font-mono text-muted-foreground">{name}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </Section>

      <Section title="Type scale">
        <div className="space-y-2">
          {TYPE.map(([label, cls]) => (
            <p key={label} className={cls}>
              <span className="mr-3 inline-block w-20 font-mono text-2xs text-muted-foreground">{label}</span>
              日本語を楽しく学ぼう / Learn Japanese
            </p>
          ))}
        </div>
      </Section>

      <Section title="Radius & elevation">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {RADII.map(([label, cls]) => (
            <div key={label} className={`${cls} flex h-20 items-center justify-center border border-border bg-surface text-2xs font-mono`}>{label}</div>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {SHADOWS.map(([label, cls]) => (
            <div key={label} className={`${cls} flex h-20 items-center justify-center rounded-card bg-card text-2xs font-mono`}>{label}</div>
          ))}
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="soft">Soft</Button>
          <Button variant="success">Success</Button>
          <Button variant="destructive">Destructive</Button>
          <Button variant="link">Link</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Small</Button>
          <Button>Default</Button>
          <Button size="lg">Large</Button>
          <Button size="xl">Extra large</Button>
          <Button loading>Saving</Button>
          <Button disabled>Disabled</Button>
        </div>
      </Section>

      <Section title="Badges">
        <div className="flex flex-wrap gap-2">
          <Badge>Neutral</Badge>
          <Badge tone="brand">Brand</Badge>
          <Badge tone="success">Success</Badge>
          <Badge tone="warning">Warning</Badge>
          <Badge tone="danger">Danger</Badge>
          <Badge tone="info">Info</Badge>
          <Badge tone="xp">+120 XP</Badge>
          <Badge tone="streak">7 day streak</Badge>
          <Badge tone="gold">Gold</Badge>
        </div>
      </Section>

      <Section title="Progress">
        <div className="max-w-md space-y-3">
          <ProgressBar value={72} label="Brand" />
          <ProgressBar value={55} tone="xp" size="lg" label="XP" />
          <ProgressBar value={30} tone="streak" size="sm" label="Streak" />
          <ProgressBar value={90} tone="success" label="Success" />
        </div>
      </Section>

      <Section title="Cards">
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Static card</CardTitle>
              <CardDescription>Uses bg-card, border-border and shadow-card.</CardDescription>
            </CardHeader>
            <CardContent><Badge tone="info">N5</Badge></CardContent>
          </Card>
          <Card interactive>
            <CardHeader>
              <CardTitle>Interactive card</CardTitle>
              <CardDescription>Lifts on hover using motion tokens.</CardDescription>
            </CardHeader>
            <CardContent><Badge tone="success">Complete</Badge></CardContent>
          </Card>
        </div>
      </Section>
    </main>
  )
}
