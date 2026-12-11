import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const updateProfileMock = vi.fn().mockResolvedValue({})
vi.mock('../../api/users', async () => {
  const actual = await vi.importActual<any>('../../api/users')
  return { ...actual, updateProfile: (...a: any[]) => updateProfileMock(...a) }
})

vi.mock('../../api/upload', () => ({
  uploadAvatar: vi.fn(),
  deleteAvatar: vi.fn(),
}))

vi.mock('../../api/progress', () => ({
  getProgress: vi.fn().mockResolvedValue({
    lessonsCompleted: 10,
    kanjiLearned: 50,
    vocabLearned: 150,
    cardsMastered: 40,
  }),
  getStreakHistory: vi.fn().mockResolvedValue([]),
}))

import { toast } from 'react-hot-toast'
import { uploadAvatar } from '../../api/upload'
import ProfilePage from '../ProfilePage'
import { useAuthStore } from '../../store/authStore'
import { useProgressStore } from '../../store/progressStore'

const baseUser = {
  id: 'u1',
  email: 'learner@example.com',
  username: 'KenjiLearner',
  avatarId: 'avatar-1',
  avatarUrl: null,
  nativeLanguage: 'English',
  currentLevel: 'N5',
}

beforeEach(() => {
  updateProfileMock.mockClear()
  useAuthStore.setState({
    user: baseUser,
    profile: baseUser,
    refreshProfile: vi.fn().mockResolvedValue(undefined),
  } as any)
  useProgressStore.setState({
    totalXP: 500,
    streak: 5,
    jlptLevel: 'N5',
  } as any)
})

afterEach(() => {
  cleanup()
})

describe('ProfilePage — Direct In-Place Profile Customization', () => {
  it('opens the Edit Profile modal when clicking "Edit Profile" button', async () => {
    render(
      <MemoryRouter initialEntries={['/profile']}>
        <ProfilePage />
      </MemoryRouter>
    )

    expect(screen.queryByText(/Customize your public learner identity/i)).toBeNull()

    const editBtns = screen.getAllByRole('button', { name: /Edit Profile/i })
    fireEvent.click(editBtns[0])

    await waitFor(() => {
      expect(screen.getByText(/Customize your public learner identity/i)).toBeTruthy()
      expect(screen.getByPlaceholderText(/Your username/i)).toBeTruthy()
    })
  })

  it('automatically opens the modal when ?edit=true is present in the URL', async () => {
    render(
      <MemoryRouter initialEntries={['/profile?edit=true']}>
        <ProfilePage />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByText(/Customize your public learner identity/i)).toBeTruthy()
    })
  })

  it('validates username format and blocks submission if invalid', async () => {
    render(
      <MemoryRouter initialEntries={['/profile?edit=true']}>
        <ProfilePage />
      </MemoryRouter>
    )

    const input = screen.getByPlaceholderText(/Your username/i) as HTMLInputElement
    fireEvent.change(input, { target: { value: 'bad username with spaces' } })

    const saveBtn = screen.getByRole('button', { name: /Save Changes/i })
    fireEvent.click(saveBtn)

    await waitFor(() => {
      expect(updateProfileMock).not.toHaveBeenCalled()
    })
  })

  it('saves valid username changes directly from My Profile while level is protected', async () => {
    render(
      <MemoryRouter initialEntries={['/profile?edit=true']}>
        <ProfilePage />
      </MemoryRouter>
    )

    const input = screen.getByPlaceholderText(/Your username/i) as HTMLInputElement
    fireEvent.change(input, { target: { value: 'KenjiMaster' } })

    expect(screen.getByText(/Current Study Level/i)).toBeTruthy()
    expect(screen.getByText(/Automatically updated via placement test/i)).toBeTruthy()

    const saveBtn = screen.getByRole('button', { name: /Save Changes/i })
    fireEvent.click(saveBtn)

    await waitFor(() => {
      expect(updateProfileMock).toHaveBeenCalledWith(
        expect.objectContaining({
          username: 'KenjiMaster',
        })
      )
    })
  })

  it('shows a translated unavailable notice when avatar upload returns 501 UPLOAD_UNAVAILABLE', async () => {
    const toastSpy = vi.spyOn(toast, 'error').mockImplementation(() => 'toast-id' as any)
    ;(uploadAvatar as any).mockRejectedValueOnce(
      Object.assign(new Error('Photo uploads are not available on this deployment yet.'), {
        status: 501,
        code: 'UPLOAD_UNAVAILABLE',
      })
    )

    const { container } = render(
      <MemoryRouter initialEntries={['/profile?edit=true']}>
        <ProfilePage />
      </MemoryRouter>
    )

    fireEvent.click(screen.getByRole('button', { name: /Change Avatar/i }))
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement
    expect(fileInput).toBeTruthy()
    const file = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'avatar.png', { type: 'image/png' })
    fireEvent.change(fileInput, { target: { files: [file] } })

    await waitFor(() => {
      expect(toastSpy).toHaveBeenCalledWith(
        'Photo uploads are not available on this deployment yet. Please choose a preset or custom cartoon avatar.'
      )
    })
    toastSpy.mockRestore()
  })
})
