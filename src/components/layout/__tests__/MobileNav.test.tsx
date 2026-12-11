import { describe, it, expect, afterEach, beforeEach } from 'vitest'
import React from 'react'
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import MobileNav from '../MobileNav'
import { useProgressStore } from '../../../store/progressStore'

afterEach(() => cleanup())

describe('MobileNav labels', () => {
  // A returning learner gets the full pinned set (Home + 4 + More).
  beforeEach(() => useProgressStore.setState({ totalXP: 500, vocabLearned: 10 } as any))

  const renderNav = () => render(<MemoryRouter><MobileNav onMoreClick={() => {}} /></MemoryRouter>)

  it('uses the short "Reader" label so the tab fits on one line (it wrapped as "Graded / Reader")', () => {
    renderNav()
    expect(screen.getByText('Reader')).toBeDefined()
    expect(screen.queryByText('Graded Reader')).toBeNull()
  })

  it('every tab label is single-line and truncates instead of wrapping', () => {
    renderNav()
    const nav = document.querySelector('nav') as HTMLElement
    const labels = [...nav.querySelectorAll('span')].filter((s) => /truncate/.test(s.className))
    expect(labels.length).toBeGreaterThanOrEqual(6) // 5 pinned tabs + More
    for (const l of labels) expect(l.className).toMatch(/whitespace-nowrap/)
  })
})

describe('MobileNav for a brand-new learner', () => {
  it('pins only Kana, Reader and Review (plus Home and More)', () => {
    useProgressStore.setState({ totalXP: 0, kanjiLearned: 0, vocabLearned: 0, kanaLearned: 0 } as any)
    render(<MemoryRouter><MobileNav onMoreClick={() => {}} /></MemoryRouter>)
    const hrefs = [...document.querySelectorAll('nav a')].map((a) => a.getAttribute('href'))
    expect(hrefs).toEqual(['/dashboard', '/kana', '/reading', '/review'])
    expect(screen.getByRole('button', { name: /more/i })).toBeDefined()
  })
})
