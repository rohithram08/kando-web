import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup, act } from '@testing-library/react';
import SpeechInput from '../SpeechInput';

describe('Checkpoint D: SpeechInput Mic Reliability & Resource Cleanup', () => {
  let trackStopSpy: ReturnType<typeof vi.fn>;
  let trackListeners: Record<string, Array<() => void>>;
  let deviceChangeListeners: Array<() => void>;
  let audioCtxCloseSpy: ReturnType<typeof vi.fn>;
  let srStartSpy: ReturnType<typeof vi.fn>;
  let srAbortSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    trackStopSpy = vi.fn();
    trackListeners = {};
    deviceChangeListeners = [];
    audioCtxCloseSpy = vi.fn().mockResolvedValue(undefined);
    srStartSpy = vi.fn();
    srAbortSpy = vi.fn();

    const mockTrack = {
      readyState: 'live',
      stop: trackStopSpy,
      addEventListener: vi.fn((evt: string, cb: () => void) => {
        trackListeners[evt] = trackListeners[evt] || [];
        trackListeners[evt].push(cb);
      }),
      removeEventListener: vi.fn(),
    };

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getAudioTracks: () => [mockTrack],
          getTracks: () => [mockTrack],
        }),
        addEventListener: vi.fn((evt: string, cb: () => void) => {
          if (evt === 'devicechange') deviceChangeListeners.push(cb);
        }),
        removeEventListener: vi.fn(),
      },
    });

    (window as any).AudioContext = class MockAudioContext {
      createMediaStreamSource = vi.fn().mockReturnValue({ connect: vi.fn() });
      createAnalyser = vi.fn().mockReturnValue({
        fftSize: 256,
        smoothingTimeConstant: 0.8,
        frequencyBinCount: 4,
        getByteFrequencyData: vi.fn(),
      });
      close = audioCtxCloseSpy;
    };

    (window as any).SpeechRecognition = class MockSpeechRecognition {
      start = srStartSpy;
      stop = vi.fn();
      abort = srAbortSpy;
    };
  });

  afterEach(() => cleanup());

  it.each([
    ['NotAllowedError', /permission was denied/i],
    ['NotFoundError', /No microphone was found/i],
    ['NotReadableError', /Zoom, Meet, or Teams/i],
    ['OverconstrainedError', /requested audio settings/i],
  ])('handles %s with clear message, Retry button, and text-only fallback without starting SR', async (errName, expectedText) => {
    (navigator.mediaDevices.getUserMedia as any).mockRejectedValueOnce(
      Object.assign(new Error(errName), { name: errName }),
    );
    const onFallback = vi.fn();
    render(<SpeechInput onTranscript={vi.fn()} onTextOnlyFallback={onFallback} />);

    fireEvent.click(screen.getByRole('button', { name: /Start voice input/i }));

    await waitFor(() => expect(screen.getByRole('alert')).toBeDefined());
    expect(screen.getByText(expectedText)).toBeDefined();
    expect(screen.getByRole('button', { name: /Retry mic/i })).toBeDefined();
    expect(srStartSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Type instead/i }));
    expect(onFallback).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('stops cleanly without auto-restart loop on device unplug and releases tracks/AudioContext on unmount', async () => {
    const { unmount } = render(<SpeechInput onTranscript={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /Start voice input/i }));
    await waitFor(() => expect(srStartSpy).toHaveBeenCalledTimes(1));

    // Simulate mic unplugged mid-session (track ended)
    act(() => {
      (trackListeners['ended'] || []).forEach((cb) => cb());
    });

    await waitFor(() => expect(screen.getByText(/disconnected or changed/i)).toBeDefined());
    expect(srStartSpy).toHaveBeenCalledTimes(1); // Never auto-restarts
    expect(trackStopSpy).toHaveBeenCalled();
    expect(audioCtxCloseSpy).toHaveBeenCalled();

    unmount();
    expect(srAbortSpy).toHaveBeenCalled();
  });
});
