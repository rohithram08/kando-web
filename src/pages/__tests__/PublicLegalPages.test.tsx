import React from 'react'
import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import AboutPage from '../AboutPage'
import PrivacyPage from '../PrivacyPage'
import TermsPage from '../TermsPage'
import ContactPage from '../ContactPage'

describe('Public AdSense & Domain Trust Pages', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('renders AboutPage with Kando Japanese creator and domain overview', () => {
    render(
      <MemoryRouter>
        <AboutPage />
      </MemoryRouter>
    )
    expect(screen.getByRole('heading', { level: 1, name: /Japanese Mastery/i })).toBeDefined()
    expect(screen.getAllByText(/kandojapanese\.cyou/i).length).toBeGreaterThan(0)
    expect(screen.getByText(/Rohith Ram H/i)).toBeDefined()
  })

  it('discloses chat processing and opt-in diagnostics without advertising', () => {
    render(
      <MemoryRouter>
        <PrivacyPage />
      </MemoryRouter>
    )
    expect(screen.getByRole('heading', { level: 1, name: /Privacy Policy/i })).toBeDefined()
    expect(screen.getByText(/does not load advertising scripts/i)).toBeDefined()
    expect(screen.getByText(/dashboard diagnostics are off by default/i)).toBeDefined()
    expect(screen.getByText(/AI chat can send text/i)).toBeDefined()
  })

  it('renders TermsPage with clear educational terms for kandojapanese.cyou', () => {
    render(
      <MemoryRouter>
        <TermsPage />
      </MemoryRouter>
    )
    expect(screen.getByRole('heading', { level: 1, name: /Terms of Service/i })).toBeDefined()
    expect(screen.getAllByText(/https:\/\/kandojapanese\.cyou/i).length).toBeGreaterThan(0)
  })

  it('renders ContactPage form and submits valid inquiries cleanly', () => {
    render(
      <MemoryRouter>
        <ContactPage />
      </MemoryRouter>
    )
    fireEvent.change(screen.getByLabelText(/Your Name/i), { target: { value: 'Aiko Tanaka' } })
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'aiko@example.com' } })
    fireEvent.change(screen.getByLabelText(/Message/i), { target: { value: 'Loving N4 Speech Lab!' } })
    fireEvent.click(screen.getByRole('button', { name: /Send Message/i }))
    expect(screen.getByText(/Thank you for reaching out!/i)).toBeDefined()
  })
})
