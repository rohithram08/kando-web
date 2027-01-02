import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import VocabUnitsPage from '../VocabUnitsPage'
import * as vocabUnitsApi from '../../api/vocabUnits'
import {useSettingsStore} from '../../store/settingsStore'
import { useAuthStore } from '../../store/authStore'
import { useProgressStore } from '../../store/progressStore'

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
        { id: 'w1', word: '私', reading: 'わたし', meaning: 'I / me', pos: 'pronoun', level: 'N5', example: { jp: '私は学生です。', en: 'I am a student.' }, source: 'Kando', license: 'CC BY-SA 4.0', sourceId: 'w1', retrievedAt: '2026-12-12' },
        { id: 'w2', word: 'あなた', reading: 'あなた', meaning: 'you', pos: 'pronoun', level: 'N5', example: { jp: 'あなたの名前は何ですか。', en: 'What is your name?' }, source: 'Kando', license: 'CC BY-SA 4.0', sourceId: 'w2', retrievedAt: '2026-12-12' },
        { id: 'w3', word: '彼', reading: 'かれ', meaning: 'he', pos: 'pronoun', level: 'N5', example: { jp: '彼は医者です。', en: 'He is a doctor.' }, source: 'Kando', license: 'CC BY-SA 4.0', sourceId: 'w3', retrievedAt: '2026-12-12' },
        { id: 'w4', word: '彼女', reading: 'かのじょ', meaning: 'she', pos: 'pronoun', level: 'N5', example: { jp: '彼女は先生です。', en: 'She is a teacher.' }, source: 'Kando', license: 'CC BY-SA 4.0', sourceId: 'w4', retrievedAt: '2026-12-12' },
      ],
    },
  ],
}

describe('VocabUnitsPage (G3 interactive + level locks + stars + XP)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    useProgressStore.getState().reset()
    useAuthStore.setState((s) => ({
      ...s,
      profile: { ...(s.profile || {}), studyLevel: 'N4' } as any,
    }))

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
    vi.spyOn(vocabUnitsApi, 'fetchUnitProgress').mockResolvedValue([])
  })

  it('locks higher JLPT levels (N3-N1) for an N4 user while allowing N5/N4 and hiding inline license banner', async () => {
    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/vocabulary']}>
          <Routes>
            <Route path="/vocabulary" element={<VocabUnitsPage />} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>,
    )

    await waitFor(() => {
      expect(screen.getByText('N4 Actions & Society')).toBeDefined()
    })

    // Inline attribution line above cards was removed
    expect(screen.queryByText(/View data credits/i)).toBeNull()

    // N3 is locked (aria-disabled=true)
    const n3Tab = screen.getByRole('tab', { name: 'N3' })
    expect(n3Tab.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(n3Tab)
    expect(screen.getByText('N4 Actions & Society')).toBeDefined()

    // N5 is unlocked
    const n5Tab = screen.getByRole('tab', { name: 'N5' })
    expect(n5Tab.getAttribute('aria-disabled')).toBe('false')
    fireEvent.click(n5Tab)
    await waitFor(() => {
      expect(screen.getByText('People & Pronouns')).toBeDefined()
    })

    // Instant word search filters matching units & shows word preview chip
    const searchInput = screen.getByLabelText(/Search N5 units or words/i)
    fireEvent.change(searchInput, { target: { value: 'かのじょ' } })
    expect(screen.getByText('彼女 • she')).toBeDefined()
    fireEvent.change(searchInput, { target: { value: 'nonexistent-xyz' } })
    expect(screen.getByText(/No units or words match/i)).toBeDefined()
    fireEvent.click(screen.getAllByRole('button', { name: /Clear search/i })[0])
    expect(screen.getByText('People & Pronouns')).toBeDefined()
  })

  it.each(['en','ta'])('grades %s answers using canonical meanings and preserves XP and stars', async (language) => {
    const tamil = ['நான்','நீங்கள்','அவன்','அவள்']
    useSettingsStore.setState({displayLanguage:language})
    vi.mocked(vocabUnitsApi.fetchUnitsByLevel).mockResolvedValue({
      ...MOCK_BUNDLE,
      units: MOCK_BUNDLE.units.map(unit => ({
        ...unit,words:unit.words.map((word,i)=>({...word,translations:{ta:{meaning:tamil[i]}}})),
      })),
    })
    useAuthStore.setState((s) => ({
      ...s,
      profile: { ...(s.profile || {}), studyLevel: 'N5' } as any,
    }))

    const completeSpy = vi.spyOn(vocabUnitsApi, 'completeVocabUnit').mockResolvedValue({
      unit: { unitId: 'n5-u01', status: 'completed', bestScore: 100, stars: 3, wordsMastered: 4, attempts: 1 },
      attemptScore: 100,
      attemptStars: 3,
      awardedXp: 12,
      duplicateXp: false,
      totalXP: 12,
      userLevel: 1,
      streakDays: 1,
    })

    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/vocabulary']}>
          <Routes>
            <Route path="/vocabulary" element={<VocabUnitsPage />} />
            <Route path="/vocabulary/:unitId" element={<VocabUnitsPage />} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>,
    )

    await waitFor(() => {
      expect(screen.getByText('People & Pronouns')).toBeDefined()
    })

    // Open unit -> Flip card mode
    fireEvent.click(screen.getByText('People & Pronouns'))
    await waitFor(() => {
      expect(screen.getByText(/Card 1 of 4/i)).toBeDefined()
    })

    // Start quiz
    fireEvent.click(screen.getByRole('button', { name: /Start Quiz/i }))
    expect(screen.getByText(/Question 1 \/ 4/i)).toBeDefined()

    // Answer each question cleanly by matching the displayed word/meaning
    const meaningMap: Record<string, string> = {
      '私': 'I / me',
      'あなた': 'you',
      '彼': 'he',
      '彼女': 'she',
    }
    const wordMap: Record<string, string> = {
      'I / me': '私 (わたし)',
      'you': 'あなた (あなた)',
      'he': '彼 (かれ)',
      'she': '彼女 (かのじょ)',
    }

    if (language==='ta') {
      MOCK_BUNDLE.units[0].words.forEach((w,i)=>{
        meaningMap[w.word]=tamil[i]
        wordMap[tamil[i]]=wordMap[w.meaning]
        delete wordMap[w.meaning]
      })
    }
    for (let i = 0; i < 4; i++) {
      let targetChoice = ''
      const isJpToEn = screen.queryByText(/Choose the meaning/i) !== null
      if (isJpToEn) {
        for (const [jp, en] of Object.entries(meaningMap)) {
          if (screen.queryAllByText(jp).length > 0) {
            targetChoice = en
            break
          }
        }
      } else {
        for (const [en, jpLabel] of Object.entries(wordMap)) {
          if (screen.queryAllByText(en).length > 0) {
            targetChoice = jpLabel
            break
          }
        }
      }
      const btn = screen
        .getAllByRole('button')
        .find((b) => b.querySelectorAll('span')[1]?.textContent === targetChoice)
      expect(btn).toBeDefined()
      fireEvent.click(btn!)
      const nextBtn = screen.getByRole('button', { name: i < 3 ? /Next Word/i : /Finish Unit/i })
      fireEvent.click(nextBtn)
    }

    await waitFor(() => {
      expect(screen.getByText(/Unit 1 Complete!/i)).toBeDefined()
    })
    expect(completeSpy).toHaveBeenCalledTimes(1)
    const [unit, payload] = completeSpy.mock.calls[0]
    expect(unit).toBe('n5-u01')
    expect(Object.keys(payload)).toEqual(['answers'])
    expect(new Set(payload.answers.map(a => a.wordId)).size).toBe(4)
    for (const [i, answer] of payload.answers.entries()) {
      const word = MOCK_BUNDLE.units[0].words.find(w => w.id === answer.wordId)!
      expect(answer.choice).toBe(i % 2 === 0 ? word.meaning : `${word.word} (${word.reading})`)
    }
    expect(screen.getByText(/\+12 WAVE XP/i)).toBeDefined()
    expect(useProgressStore.getState().totalXP).toBe(12)

    // Back to grid preserves 3 stars and Best: 100% without losing progress
    fireEvent.click(screen.getByRole('button', { name: /Back to Units/i }))
    await waitFor(() => {
      expect(screen.getByText('Best: 100%')).toBeDefined()
    })
    expect(screen.getByLabelText('3 of 3 stars')).toBeDefined()
    useSettingsStore.setState({displayLanguage:'en'})
  })

  it('switches into Interactive Mnemonics studio and supports inline flip-card mnemonics', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input)
      if (url.includes('/api/mnemonics/art')) {
        return new Response(
          JSON.stringify({
            'bust-in-silhouette': '<circle cx="36" cy="36" r="20"/>',
            'water-wave': '<circle cx="36" cy="36" r="20"/>',
            sun: '<circle cx="36" cy="36" r="20"/>',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }
      const match = url.match(/\/api\/mnemonics\/vocabulary\/(N[1-5])/)
      const deckLevel = match?.[1] || 'N5'
      const sampleCards = MOCK_BUNDLE.units[0].words.map((w, idx) => ({
        id: w.id,
        word: w.word,
        level: deckLevel,
        index: idx,
        meaning: w.meaning,
        reading: w.reading,
        beats: idx === 0 ? ['わ', 'た', 'し'] : ['あ', 'な', 'た'],
        scene: ['bust-in-silhouette', 'water-wave', 'sun', 'water-wave', 'sun', 'water-wave'],
        keys: ['bust-in-silhouette', 'water-wave', 'sun'],
        clue: ['wa', 'ta', 'shi'],
        cue: 'bust-in-silhouette',
        example: w.example ? [w.example.jp, w.example.en, w.id] : undefined,
      }))
      return new Response(JSON.stringify(sampleCards), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    })

    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/vocabulary']}>
          <Routes>
            <Route path="/vocabulary" element={<VocabUnitsPage />} />
            <Route path="/vocabulary/:unitId" element={<VocabUnitsPage />} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>,
    )

    await waitFor(() => {
      expect(screen.getByText('N4 Actions & Society')).toBeDefined()
    })

    // Switch to Interactive Mnemonics studio tab
    fireEvent.click(screen.getByRole('tab', { name: /Interactive Mnemonics/i }))
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /Sound Builder/i })).toBeDefined()
    })

    // Switch to Picture -> Word inside studio
    fireEvent.click(screen.getByRole('tab', { name: /Picture → Word/i }))
    expect(screen.getByText(/Which Japanese word matches this visual mnemonic\?/i)).toBeDefined()

    // Switch back to Themed Units and check inline mnemonic on Flip Card
    fireEvent.click(screen.getByRole('tab', { name: /Themed Units/i }))
    await waitFor(() => {
      expect(screen.getByText('N4 Actions & Society')).toBeDefined()
    })
    fireEvent.click(screen.getByText('N4 Actions & Society'))
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Show Visual & Sound Mnemonic/i })).toBeDefined()
    })
    fireEvent.click(screen.getByRole('button', { name: /Show Visual & Sound Mnemonic/i }))
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Hide Visual Mnemonic/i })).toBeDefined()
    })
  })
})
