import React from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import KoeTips from '../KoeTips'
import enUi from '../../../locales/en/ui.json'
import taUi from '../../../locales/ta/ui.json'

const tips = [{ errorType: 'sokuon', title: 'Hold the pause', tip: 'Pause one beat before the next sound.', language: 'en' }]

describe('KoeTips — unreviewed tips are never presented as authoritative (G2 follow-up 2)', () => {
  it('shows the beta label and note when `reviewed` is omitted (default false)', () => {
    render(<KoeTips tips={tips} />)
    expect(screen.getByTestId('koe-tips-beta')).toBeInTheDocument()
    expect(screen.getByText(enUi.koe.tips_beta_label)).toBeInTheDocument()
    expect(screen.getByTestId('koe-tips')).toHaveAttribute('data-tips-reviewed', 'false')
    expect(screen.getByText('Hold the pause')).toBeInTheDocument() // tips are still shown
  })

  it('shows the beta label for any non-true value (undefined, null, "true" string)', () => {
    for (const value of [undefined, null, 'true', 1] as unknown[]) {
      const { unmount } = render(<KoeTips tips={tips} reviewed={value as never} />)
      expect(screen.getByTestId('koe-tips-beta')).toBeInTheDocument()
      unmount()
    }
  })

  it('hides the beta label only when reviewed === true', () => {
    render(<KoeTips tips={tips} reviewed={true} />)
    expect(screen.queryByTestId('koe-tips-beta')).not.toBeInTheDocument()
    expect(screen.getByTestId('koe-tips')).toHaveAttribute('data-tips-reviewed', 'true')
  })

  it('renders nothing when there are no tips', () => {
    const { container } = render(<KoeTips tips={[]} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('has translated (non-English) beta strings, so the label is localized', () => {
    expect(taUi.koe.tips_beta_label).not.toBe(enUi.koe.tips_beta_label)
    expect(taUi.koe.tips_beta_note).not.toBe(enUi.koe.tips_beta_note)
  })
})
