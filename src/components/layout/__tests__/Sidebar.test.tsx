import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import React from 'react'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Sidebar from '../Sidebar'
import { useAuthStore } from '../../../store/authStore'
import { useProgressStore } from '../../../store/progressStore'
import { useReadingStore } from '../../../store/readingStore'

afterEach(() => cleanup())

describe('Sidebar navigation & My Profile', () => {
  beforeEach(() => {
    useAuthStore.setState({
      profile: {
        id: 'u1',
        username: 'sakura_learner',
        display_name: 'Sakura Learner',
        avatarId: 'avatar-3',
        avatarUrl: null,
      },
    } as any)
    useProgressStore.setState({
      totalXP: 1250,
      jlptLevel: 'N5',
      streak: 7,
      userLevel: 3,
      isStreakFrozen: false,
    } as any)
  })

  it('renders "My Profile" nav item pointing to /profile in the navigation items', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Sidebar collapsed={false} onToggleCollapse={() => {}} />
      </MemoryRouter>
    )

    // Check for "My Profile" in the navigation
    const profileLinks = screen.getAllByRole('link', { name: /my profile/i })
    expect(profileLinks.length).toBeGreaterThanOrEqual(1)
    expect(profileLinks[0].getAttribute('href')).toBe('/profile')
  })

  it('renders user details and avatar card linking to /profile at the bottom of the sidebar', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Sidebar collapsed={false} onToggleCollapse={() => {}} />
      </MemoryRouter>
    )

    expect(screen.getByText('Sakura Learner')).toBeDefined()
    expect(screen.getByText(/Lv\.3 Adventurer/)).toBeDefined()
    expect(screen.getByText('1,250')).toBeDefined()

    const bottomCard = screen.getByTitle(/View your profile & achievements/i)
    expect(bottomCard.getAttribute('href')).toBe('/profile')
  })

  it('renders collapsed state with avatar and tooltip for My Profile', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Sidebar collapsed={true} onToggleCollapse={() => {}} />
      </MemoryRouter>
    )

    // Collapsed bottom profile button
    const collapsedBottom = screen.getByTitle(/Sakura Learner · Lv\.3/i)
    expect(collapsedBottom).toBeDefined()
    expect(collapsedBottom.getAttribute('href')).toBe('/profile')
  })

  it('renders mobile drawer with close button when isMobileDrawer is true', () => {
    const onClose = vi.fn()
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Sidebar isMobileDrawer={true} onClose={onClose} />
      </MemoryRouter>
    )

    const closeBtn = screen.getByRole('button', { name: /close menu/i })
    expect(closeBtn).toBeDefined()
    fireEvent.click(closeBtn)
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})

describe('Sidebar progressive disclosure', () => {
  const renderSidebar = () =>
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Sidebar collapsed={false} onToggleCollapse={() => {}} />
      </MemoryRouter>
    )
  const paths = () => [...document.querySelectorAll('nav a')].map((a) => a.getAttribute('href'))

  beforeEach(() => {
    useAuthStore.setState({ profile: { id: 'u1', username: 'new', display_name: 'New Learner' } } as any)
    useReadingStore.setState({ progressMap: {} } as any)
  })

  it('shows only essentials to a brand-new learner, with a toggle for the rest', () => {
    useProgressStore.setState({ totalXP: 0, kanjiLearned: 0, vocabLearned: 0, kanaLearned: 0, streak: 0, userLevel: 1 } as any)
    renderSidebar()
    expect(paths()).toEqual(expect.arrayContaining(['/dashboard', '/kana', '/reading', '/review', '/profile', '/settings']))
    expect(paths()).not.toContain('/koe-lab')
    expect(paths()).not.toContain('/league')

    fireEvent.click(screen.getByRole('button', { name: /show all features/i }))
    expect(paths()).toEqual(expect.arrayContaining(['/koe-lab', '/league', '/kanji', '/listening']))
  })

  it('shows every section to a learner who has made progress, with no toggle', () => {
    useProgressStore.setState({ totalXP: 800, vocabLearned: 12, streak: 3, userLevel: 2 } as any)
    renderSidebar()
    expect(paths()).toEqual(expect.arrayContaining(['/koe-lab', '/league', '/kanji', '/listening', '/dictionary']))
    expect(screen.queryByRole('button', { name: /show all features/i })).toBeNull()
  })
})
