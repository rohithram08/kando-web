import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../../../App'

vi.mock('../../../store/authStore', () => ({
  useAuthStore: () => ({
    user: null,
    loading: false,
    initialized: true,
    initialize: vi.fn(),
  }),
}))

vi.mock('../../../hooks/useAuth', () => ({
  useAuth: () => ({
    user: null,
    loading: false,
  }),
}))

vi.mock('../../../components/auth/LoginPage', () => ({
  default: () => <div data-testid="login-page">Sign In Page</div>,
}))

vi.mock('../../../components/layout/Layout', () => ({
  default: () => <div data-testid="app-layout">App Shell</div>,
}))

describe('RouteAuthProtection — unauthenticated access to learning routes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it.each(['/reading', '/listening', '/grammar', '/kanji', '/kana', '/dictionary'])(
    'redirects unauthenticated visitor from %s to /login without rendering app layout',
    async (route) => {
      render(
        <MemoryRouter initialEntries={[route]}>
          <App />
        </MemoryRouter>
      )

      await waitFor(() => {
        expect(screen.getByTestId('login-page')).toBeTruthy()
      })
      expect(screen.queryByTestId('app-layout')).toBeNull()
    }
  )
})
