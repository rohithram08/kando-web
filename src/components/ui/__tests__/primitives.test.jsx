import React from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { Button } from '../button'
import { Badge } from '../Badge'
import { ProgressBar } from '../ProgressBar'
import { Card, CardTitle } from '../Card'

afterEach(() => cleanup())

describe('Button', () => {
  it('keeps the original default look and adds new variants', () => {
    render(<Button>Go</Button>)
    expect(screen.getByRole('button', { name: 'Go' }).className).toMatch(/bg-primary/)
    cleanup()
    render(<Button variant="success" size="xl" fullWidth>Done</Button>)
    const b = screen.getByRole('button', { name: 'Done' })
    expect(b.className).toMatch(/bg-success/)
    expect(b.className).toMatch(/rounded-control/)
    expect(b.className).toMatch(/w-full/)
  })

  it('loading disables the button, marks it busy and blocks clicks', () => {
    const onClick = vi.fn()
    render(<Button loading onClick={onClick}>Save</Button>)
    const b = screen.getByRole('button', { name: 'Save' })
    expect(b).toBeDisabled()
    expect(b.getAttribute('aria-busy')).toBe('true')
    fireEvent.click(b)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('still supports asChild (renders the child element)', () => {
    render(<Button asChild><a href="/x">Link</a></Button>)
    expect(screen.getByRole('link', { name: 'Link' }).getAttribute('href')).toBe('/x')
  })
})

describe('Badge', () => {
  it('uses token colours only (no hex) for every tone', () => {
    for (const tone of ['neutral', 'brand', 'success', 'warning', 'danger', 'info', 'xp', 'streak', 'gold']) {
      const { container } = render(<Badge tone={tone}>x</Badge>)
      expect(container.firstChild.className).not.toMatch(/#[0-9a-f]{3,6}/i)
      cleanup()
    }
  })
})

describe('ProgressBar', () => {
  it('exposes an accessible, clamped value', () => {
    render(<ProgressBar value={140} label="Level progress" />)
    const bar = screen.getByRole('progressbar', { name: 'Level progress' })
    expect(bar.getAttribute('aria-valuenow')).toBe('100')
  })

  it('treats bad input as 0', () => {
    render(<ProgressBar value={NaN} label="x" />)
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0')
  })
})

describe('Card', () => {
  it('renders themed surface classes and an interactive hover state on request', () => {
    const { container } = render(<Card interactive><CardTitle>Hi</CardTitle></Card>)
    expect(container.firstChild.className).toMatch(/bg-card/)
    expect(container.firstChild.className).toMatch(/hover:shadow-card-md/)
  })
})
