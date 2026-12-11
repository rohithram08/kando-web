import React from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import CreditsPage from '../CreditsPage'
import { CREDIT_GROUPS } from '../../data/credits'

describe('CreditsPage', () => {
  it('lists every credited source with its licence', () => {
    render(
      <HelmetProvider>
        <MemoryRouter>
          <CreditsPage />
        </MemoryRouter>
      </HelmetProvider>,
    )
    expect(screen.getByRole('heading', { level: 1, name: /credits/i })).toBeInTheDocument()
    for (const group of CREDIT_GROUPS) {
      for (const entry of group.entries) {
        expect(screen.getByText(entry.name)).toBeInTheDocument()
      }
    }
  })

  it('every credit has a name, licence and https url', () => {
    for (const group of CREDIT_GROUPS) {
      for (const e of group.entries) {
        expect(e.name && e.licence && e.use && e.author).toBeTruthy()
        expect(e.url.startsWith('https://')).toBe(true)
      }
    }
  })
})
