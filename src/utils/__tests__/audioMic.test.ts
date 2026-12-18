import { describe, it, expect, vi, afterEach } from 'vitest';
import { acquireMicStream, listAudioInputDevices } from '../audioMic';

describe('audioMic utilities', () => {
  const originalMediaDevices = navigator.mediaDevices;

  afterEach(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: originalMediaDevices,
    });
  });

  it('lists only audioinput devices and falls back to numbered labels', async () => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        enumerateDevices: vi.fn().mockResolvedValue([
          { kind: 'audioinput', deviceId: 'd1', label: 'Headset Mic' },
          { kind: 'audioinput', deviceId: 'd2', label: '' },
          { kind: 'videoinput', deviceId: 'v1', label: 'Webcam' },
        ]),
      },
    });

    const list = await listAudioInputDevices();
    expect(list).toEqual([
      { deviceId: 'd1', label: 'Headset Mic' },
      { deviceId: 'd2', label: 'Microphone 2' },
    ]);
  });

  it('requests noiseSuppression/echoCancellation and optional exact deviceId', async () => {
    const mockTrack = {
      stop: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      readyState: 'live',
    };
    const mockStream = {
      getAudioTracks: () => [mockTrack],
      getTracks: () => [mockTrack],
    };
    const getUserMedia = vi.fn().mockResolvedValue(mockStream);

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });

    const handle = await acquireMicStream(undefined, 'd1');
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        deviceId: { exact: 'd1' },
      },
    });
    handle.release();
    expect(mockTrack.stop).toHaveBeenCalled();
  });
});
