import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SenseiPage from '../SenseiPage';
import { senseiApi } from '../../api';
import { useSenseiStore } from '../../store/senseiStore';

describe('SenseiPage Component', () => {
  it('renders SenseiPage with top action bar docked outside the 3D stage', () => {
    render(
      <MemoryRouter>
        <SenseiPage />
      </MemoryRouter>
    );
    const stage = screen.getByLabelText('3D Hana-sensei Stage');
    const actionsBtn = screen.getByTitle(/Action Studio/i);
    expect(stage.contains(actionsBtn)).toBe(false);
  });

  it('fetchHistory handles object { history: [] } payloads safely without throwing reverse errors', async () => {
    const spy = vi.spyOn(senseiApi, 'getHistory').mockResolvedValueOnce({ history: [{ id: '1', role: 'user', content: 'hi' }] } as any);
    await expect(useSenseiStore.getState().fetchHistory()).resolves.toBeUndefined();
    spy.mockRestore();
  });
});
