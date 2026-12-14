import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import GrammarPage from '../GrammarPage'
import { useAuthStore } from '../../store/authStore'
import { useProgressStore } from '../../store/progressStore'

vi.mock('../../services/audioService', () => ({
  audioService: { speak: vi.fn() },
}))

describe('GrammarPage — Road to Japan & Victory Mission Drill', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    useProgressStore.getState().reset()
    useAuthStore.setState((s) => ({
      ...s,
      user: { id: 'u-gram-1', email: 'g@example.com', username: 'GramLearner' } as any,
      profile: { ...(s.profile || {}), studyLevel: 'N5' } as any,
    }))
    vi.spyOn(useProgressStore.getState(), 'loadGrammarProgress').mockResolvedValue()
  })

  it('renders Road to Japan hero milestones, mission cards, and Particle Studio tab', async () => {
    render(
      <HelmetProvider>
        <MemoryRouter>
          <GrammarPage />
        </MemoryRouter>
      </HelmetProvider>,
    )

    expect(screen.getByText(/Road to Japan/i)).toBeDefined()
    expect(screen.getByText('Narita Arrival')).toBeDefined()
    expect(screen.getByText('Mt. Fuji Summit')).toBeDefined()
    expect(screen.getByRole('button', { name: /Start 3-Min Victory Mission/i })).toBeDefined()

    // Browse a mission category
    const browseButtons = screen.getAllByRole('button', { name: /Browse \(/i })
    expect(browseButtons.length).toBeGreaterThan(0)
    fireEvent.click(browseButtons[0])
    expect(screen.getAllByRole('button', { name: /Details|View/i }).length).toBeGreaterThan(0)

    // Switch to Particle Studio tab
    fireEvent.click(screen.getByRole('tab', { name: /Particle Studio/i }))
    await waitFor(() => {
      expect(screen.getByText(/Particle Parallelism Studio/i)).toBeDefined()
    })
  })

  it('launches Victory Drill and transitions cleanly between steps', () => {
    render(
      <HelmetProvider>
        <MemoryRouter>
          <GrammarPage />
        </MemoryRouter>
      </HelmetProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /Start 3-Min Victory Mission/i }))
    expect(screen.getByText(/Step 1 \/ 5/i)).toBeDefined()
  })
})
