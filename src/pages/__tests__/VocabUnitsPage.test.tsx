import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import VocabUnitsPage from '../VocabUnitsPage'
import * as vocabUnitsApi from '../../api/vocabUnits'

vi.mock('../../services/audioService', () => ({
  audioService: { speak: vi.fn() },
}))

const MOCK_BUNDLE: vocabUnitsApi.VocabUnitsBundle = {
  version: '1.0.0',
  level: 'N5',
  levelAccuracy: 'approximate',
  generatedAt: '2026-12-12',
  license: 'CC BY-SA 4.0',
  unitCount: 1,
  totalWords: 4,
  units: [
    {
      id: 'n5-u01',
      order: 1,
      level: 'N5',
      levelAccuracy: 'approximate',
      title: 'People & Pronouns',
      goal: 'Refer to people naturally.',
      estMinutes: 5,
      wordCount: 4,
      words: [
        { id: 'w1', word: '私', reading: 'わたし', meaning: 'I / me', pos: 'pronoun', level: 'N5', source: 'Kando', license: 'CC BY-SA 4.0', sourceId: 'w1', retrievedAt: '2026-12-12' },
        { id: 'w2', word: 'あなた', reading: 'あなた', meaning: 'you', pos: 'pronoun', level: 'N5', source: 'Kando', license: 'CC BY-SA 4.0', sourceId: 'w2', retrievedAt: '2026-12-12' },
        { id: 'w3', word: '彼', reading: 'かれ', meaning: 'he', pos: 'pronoun', level: 'N5', source: 'Kando', license: 'CC BY-SA 4.0', sourceId: 'w3', retrievedAt: '2026-12-12' },
        { id: 'w4', word: '彼女', reading: 'かのじょ', meaning: 'she', pos: 'pronoun', level: 'N5', source: 'Kando', license: 'CC BY-SA 4.0', sourceId: 'w4', retrievedAt: '2026-12-12' },
      ],
    },
  ],
}

describe('VocabUnitsPage (G3)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(vocabUnitsApi, 'fetchUnitsByLevel').mockImplementation(async (lvl = 'N5') => ({
      ...MOCK_BUNDLE,
      level: lvl,
      units: MOCK_BUNDLE.units.map((u) => ({
        ...u,
        id: `${lvl.toLowerCase()}-u01`,
        level: lvl,
        title: lvl === 'N4' ? 'N4 Actions & Society' : u.title,
      })),
    }))
    vi.spyOn(vocabUnitsApi, 'fetchUnitProgress').mockResolvedValue([
      { unitId: 'n5-u01', status: 'completed', bestScore: 100, stars: 3, wordsMastered: 4, attempts: 1 },
    ])
  })

  it('switches JLPT levels N5 -> N4 and loads the corresponding units', async () => {
    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/vocab-units']}>
          <Routes>
            <Route path="/vocabulary" element={<VocabUnitsPage />} />
            <Route path="/vocabulary/:unitId" element={<VocabUnitsPage />} />
            <Route path="/vocab-units" element={<VocabUnitsPage />} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>,
    )

    await waitFor(() => {
      expect(screen.getByText('People & Pronouns')).toBeDefined()
    })

    fireEvent.click(screen.getByRole('tab', { name: 'N4' }))
    await waitFor(() => {
      expect(screen.getByText('N4 Actions & Society')).toBeDefined()
    })
  })

  it('renders unit grid with CC BY-SA 4.0 attribution, opens unit detail, and runs quiz flow', async () => {
    const completeSpy = vi.spyOn(vocabUnitsApi, 'completeVocabUnit').mockResolvedValue({
      unit: { unitId: 'n5-u01', status: 'completed', bestScore: 100, stars: 3, wordsMastered: 4, attempts: 2 },
      attemptScore: 100,
      attemptStars: 3,
    })

    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/vocab-units']}>
          <Routes>
            <Route path="/vocabulary" element={<VocabUnitsPage />} />
            <Route path="/vocabulary/:unitId" element={<VocabUnitsPage />} />
            <Route path="/vocab-units" element={<VocabUnitsPage />} />
            <Route path="/vocab-units/:unitId" element={<VocabUnitsPage />} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>,
    )

    await waitFor(() => {
      expect(screen.getByText('People & Pronouns')).toBeDefined()
    })
    expect(screen.getByText(/CC BY-SA 4.0/i)).toBeDefined()

    // Open unit detail
    fireEvent.click(screen.getByText('People & Pronouns'))
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Start Quick Quiz/i })).toBeDefined()
    })

    // Start quiz
    fireEvent.click(screen.getByRole('button', { name: /Start Quick Quiz/i }))
    expect(screen.getByText(/Question 1 \/ 4/i)).toBeDefined()

    // Answer all 4 questions
    for (let i = 0; i < 4; i++) {
      const choiceButtons = screen.getAllByRole('button').filter((b) =>
        ['I / me', 'you', 'he', 'she'].includes(b.textContent || ''),
      )
      fireEvent.click(choiceButtons[0])
      const nextBtn = screen.getByRole('button', { name: i < 3 ? /Next Word/i : /Finish Unit/i })
      fireEvent.click(nextBtn)
    }

    await waitFor(() => {
      expect(screen.getByText(/Unit 1 Complete!/i)).toBeDefined()
    })
    expect(completeSpy).toHaveBeenCalledWith('n5-u01', expect.objectContaining({ totalCount: 4 }))
  })
})
