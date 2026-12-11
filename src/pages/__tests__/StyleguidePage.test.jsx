import React from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import StyleguidePage from '../StyleguidePage'

describe('StyleguidePage (dev only)', () => {
  it('renders every primitive without crashing', () => {
    render(<StyleguidePage />)
    expect(screen.getByRole('heading', { level: 1, name: /design system/i })).toBeInTheDocument()
    expect(screen.getAllByRole('progressbar').length).toBeGreaterThanOrEqual(4)
    expect(screen.getByRole('button', { name: 'Extra large' })).toBeInTheDocument()
  })
})
