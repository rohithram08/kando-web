import { describe, it, expect } from 'vitest'
import { cn } from '../utils'

describe('cn with design-system tokens', () => {
  it('lets a semantic radius override a built-in one (last wins)', () => {
    expect(cn('rounded-md', 'rounded-control')).toBe('rounded-control')
    expect(cn('rounded-card', 'rounded-xl')).toBe('rounded-xl')
  })

  it('treats text-2xs as a size, not a colour', () => {
    expect(cn('text-2xs', 'text-primary')).toBe('text-2xs text-primary')
    expect(cn('text-sm', 'text-3xs')).toBe('text-3xs')
  })

  it('resolves duration and z-index token conflicts', () => {
    expect(cn('duration-200', 'duration-fast')).toBe('duration-fast')
    expect(cn('z-10', 'z-modal')).toBe('z-modal')
  })
})
