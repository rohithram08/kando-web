import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import ReadingZigZagPath from '../ReadingZigZagPath'
import StoryCard, { ReadingNode } from '../StoryCard'
import ReadingPage from '../../../pages/ReadingPage'

const mockSpeak = vi.fn()

vi.mock('../../../services/audioService', () => ({
  audioService: {
    speak: (...args: any[]) => mockSpeak(...args),
  },
}))

vi.mock('../../../api/vocabUnits', () => ({
  fetchUnitsByLevel: vi.fn().mockResolvedValue({
    units: [
      {
        id: 'u1',
        words: [
          { id: 'w1', example: { jp: '水を飲みます。', reading: 'みずをのみます。', en: 'I drink water.' } },
          { id: 'w2', example: { jp: '本を読みます。', reading: 'ほんをよみます。', en: 'I read a book.' } },
          { id: 'w3', example: { jp: '学校へ行きます。', reading: 'がっこうへいきます。', en: 'I go to school.' } },
          { id: 'w4', example: { jp: 'パンを食べます。', reading: 'パンをたべます。', en: 'I eat bread.' } },
          { id: 'w5', example: { jp: '友達と話します。', reading: 'ともだちとはなします。', en: 'I talk with a friend.' } },
          { id: 'w6', example: { jp: '日本語を勉強します。', reading: 'にほんごをべんきょうします。', en: 'I study Japanese.' } },
        ],
      },
    ],
  }),
}))

vi.mock('../../../data/reading/loader', () => ({
  useReadingStories: (levels: string[]) => ({
    stories: levels.length
      ? [
          {
            id: 'story_n5_1',
            title: '学生の一日',
            titleFurigana: '学生の一日',
            englishTitle: "A Student's Day",
            level: 'N5',
            estimatedMinutes: 11,
            sentences: [{ jp: '朝起きます。' }],
          },
          {
            id: 'story_n5_2',
            title: '喫茶店へ行く',
            titleFurigana: '喫茶店へ行く',
            englishTitle: 'Going to a Cafe',
            level: 'N5',
            estimatedMinutes: 8,
            sentences: [{ jp: 'コーヒーを飲みます。' }],
          },
        ]
      : [],
    loading: false,
    error: false,
    retry: vi.fn(),
  }),
  getStoryByIdAsync: vi.fn().mockResolvedValue(null),
}))

vi.mock('../../../store/authStore', () => ({
  useAuthStore: (selector?: (s: any) => any) => {
    const state = {
      user: { id: 'u1', studyLevel: 'N5' },
      profile: { id: 'u1', studyLevel: 'N5' },
    }
    return selector ? selector(state) : state
  },
}))

vi.mock('../../../hooks/useStudyLevel', () => ({
  useStudyLevel: () => ({
    studyLevel: 'N5',
    unlocked: ['N5'],
    isUnlocked: (lvl: string) => lvl === 'N5',
  }),
}))

vi.mock('../../../store/readingStore', () => ({
  useReadingStore: (selector?: (s: any) => any) => {
    const state = {
      progressMap: {},
      loading: false,
      loadAllProgress: vi.fn().mockResolvedValue(undefined),
    }
    return selector ? selector(state) : state
  },
}))

describe('Graded Reader Zig-Zag Path & Unified Studio', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('alternates zigzag rows left/right and marks node progression states', () => {
    const { container } = render(
      <ReadingZigZagPath>
        <ReadingNode number={1} stars={3} index={0} onClick={() => {}}>
          <strong>Node 1</strong>
        </ReadingNode>
        <ReadingNode number={2} stars={0} index={1} isNextUp onClick={() => {}}>
          <strong>Node 2</strong>
        </ReadingNode>
        <StoryCard
          number={3}
          index={2}
          story={{
            id: 's3',
            title: '東京の電車',
            englishTitle: 'Tokyo Trains',
            level: 'N5',
            estimatedMinutes: 6,
          }}
          progress={{ status: 'not_started' }}
          onSelect={() => {}}
        />
      </ReadingZigZagPath>,
    )

    const rows = Array.from(container.querySelectorAll('.zigzag-row'))
    expect(rows.map((r) => r.getAttribute('data-zigzag-side'))).toEqual(['left', 'right', 'left'])

    const circles = Array.from(container.querySelectorAll('[data-zigzag-circle]'))
    expect(circles.map((c) => c.getAttribute('data-zigzag-state'))).toEqual(['mastered', 'active', 'upcoming'])

    // Verify audio preview button works cleanly outside the primary node button
    fireEvent.click(screen.getByRole('button', { name: 'Listen' }))
    expect(mockSpeak).toHaveBeenCalledWith('東京の電車', expect.objectContaining({ lang: 'ja-JP' }))
  })

  it('draws SVG S-joints connecting adjacent measured circles cleanly', () => {
    const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains('zigzag-trail')) {
        return { left: 0, top: 0, width: 600, height: 300, right: 600, bottom: 300, x: 0, y: 0, toJSON: () => {} }
      }
      if (this.hasAttribute('data-zigzag-circle')) {
        const idx = this.textContent?.includes('2') ? 1 : 0
        const left = idx === 0 ? 40 : 500
        const top = idx === 0 ? 20 : 140
        return { left, top, width: 64, height: 64, right: left + 64, bottom: top + 64, x: left, y: top, toJSON: () => {} }
      }
      return { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0, x: 0, y: 0, toJSON: () => {} }
    })

    const { container } = render(
      <ReadingZigZagPath>
        <ReadingNode number={1} stars={2} index={0} onClick={() => {}}>
          <strong>First</strong>
        </ReadingNode>
        <ReadingNode number={2} stars={0} index={1} isNextUp onClick={() => {}}>
          <strong>Second</strong>
        </ReadingNode>
      </ReadingZigZagPath>,
    )

    const paths = container.querySelectorAll('.zigzag-joint-path')
    expect(paths).toHaveLength(1)
    expect(paths[0].getAttribute('data-state')).toBe('active')
    expect(paths[0].getAttribute('d')).toContain('M 72.0 52.0 C 72.0 118.0, 532.0 106.0, 532.0 172.0')
    rectSpy.mockRestore()
  })

  it('unifies Level Practice and Original Stories in a single header without disjoint banners', async () => {
    render(
      <MemoryRouter initialEntries={['/reading']}>
        <Routes>
          <Route path="/reading" element={<ReadingPage />} />
        </Routes>
      </MemoryRouter>,
    )

    const firstSet = await screen.findByRole('button', { name: /Sentences 1 .* 5/i })
    expect(firstSet).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Open original stories/i })).toBeInTheDocument()

    // Enter drill, play 1 sentence, and check interactive Listen + feedback UI
    fireEvent.click(firstSet)
    expect(screen.getByText(/Read aloud, then choose the meaning\./i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Listen' }))
    expect(mockSpeak).toHaveBeenCalled()

    const firstChoice = document.querySelector('article .grid button') as HTMLButtonElement
    const sentence = screen.getByText('水を飲みます。', { selector: 'p' })
    expect(sentence).toHaveFocus()
    fireEvent.keyDown(sentence, { key: 'a', ctrlKey: true })
    fireEvent.keyDown(sentence, { key: '1', repeat: true })
    fireEvent.keyDown(sentence, { key: '1', isComposing: true })
    expect(firstChoice).toBeEnabled()
    fireEvent.click(firstChoice)
    expect(screen.getByRole('button', { name: /Next sentence/i })).toHaveFocus()

    // Return to path and switch cleanly to Original Stories view
    fireEvent.click(screen.getByRole('button', { name: /Back to path/i }))
    expect(screen.getByRole('button', { name: /Sentences 1 .* 5/i })).toHaveFocus()
    fireEvent.click(screen.getByRole('button', { name: /Open original stories/i }))

    await waitFor(() => {
      expect(screen.getByText('Graded Japanese Reader')).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: /Back to level practice/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Open original stories/i })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /A Student's Day.*Start.*0 of 3 stars/i })).toBeInTheDocument()
    const search = screen.getByPlaceholderText(/Search stories/)
    fireEvent.change(search, { target: { value: '  cafe  ' } })
    expect(screen.queryByText("A Student's Day")).not.toBeInTheDocument()
    expect(screen.getByText('Going to a Cafe')).toBeInTheDocument()
  })
})
