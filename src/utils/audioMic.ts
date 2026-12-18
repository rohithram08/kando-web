export type MicErrorCode =
  | 'NOT_ALLOWED'
  | 'NOT_FOUND'
  | 'IN_USE'
  | 'OVERCONSTRAINED'
  | 'DEVICE_UNPLUGGED'
  | 'UNSUPPORTED'
  | 'NETWORK'
  | 'UNKNOWN';

export interface ClassifiedMicError {
  code: MicErrorCode;
  i18nKey: string;
  fallback: string;
}

export function classifyMicError(err: unknown): ClassifiedMicError {
  const rawName =
    typeof err === 'string'
      ? err
      : (err as { name?: string; error?: string })?.name ||
        (err as { error?: string })?.error ||
        '';
  const name = String(rawName).trim();

  if (
    name === 'NotAllowedError' ||
    name === 'PermissionDeniedError' ||
    name === 'not-allowed' ||
    name === 'service-not-allowed'
  ) {
    return {
      code: 'NOT_ALLOWED',
      i18nKey: 'audio.err_not_allowed',
      fallback: 'Microphone permission was denied. Allow access in browser settings or switch to text-only mode.',
    };
  }

  if (
    name === 'NotFoundError' ||
    name === 'DevicesNotFoundError' ||
    name === 'audio-capture'
  ) {
    return {
      code: 'NOT_FOUND',
      i18nKey: 'audio.err_not_found',
      fallback: 'No microphone was found. Connect a microphone or switch to text-only mode.',
    };
  }

  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return {
      code: 'IN_USE',
      i18nKey: 'audio.err_in_use',
      fallback: 'Microphone is in use by another app (such as Zoom, Meet, or Teams). Close the other call or use text-only mode.',
    };
  }

  if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
    return {
      code: 'OVERCONSTRAINED',
      i18nKey: 'audio.err_overconstrained',
      fallback: 'Microphone does not support the requested audio settings. Try another mic or use text-only mode.',
    };
  }

  if (name === 'device_unplugged' || name === 'DEVICE_UNPLUGGED') {
    return {
      code: 'DEVICE_UNPLUGGED',
      i18nKey: 'audio.err_device_unplugged',
      fallback: 'Microphone was disconnected or changed. Reconnect your mic and tap Retry.',
    };
  }

  if (name === 'unsupported' || name === 'UNSUPPORTED') {
    return {
      code: 'UNSUPPORTED',
      i18nKey: 'audio.err_unsupported',
      fallback: 'Voice input is not supported in this browser. Please use text-only mode.',
    };
  }

  if (name === 'network') {
    return {
      code: 'NETWORK',
      i18nKey: 'audio.err_network',
      fallback: 'Speech service network error. Check your connection or type instead.',
    };
  }

  return {
    code: 'UNKNOWN',
    i18nKey: 'audio.err_unknown',
    fallback: 'Could not start microphone. Please retry or use text-only mode.',
  };
}

export interface AcquiredMicHandle {
  stream: MediaStream;
  release: () => void;
}

export interface AudioInputOption {
  deviceId: string;
  label: string;
}

export async function listAudioInputDevices(): Promise<AudioInputOption[]> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
    return [];
  }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === 'audioinput')
      .map((d, idx) => ({
        deviceId: d.deviceId,
        label: d.label?.trim() || `Microphone ${idx + 1}`,
      }));
  } catch {
    return [];
  }
}

export async function acquireMicStream(
  onDeviceLost?: () => void,
  deviceId?: string
): Promise<AcquiredMicHandle> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw Object.assign(new Error('Unsupported'), { name: 'UNSUPPORTED' });
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
    },
  });
  let released = false;

  const handleTrackEnded = () => {
    if (!released) onDeviceLost?.();
  };

  const handleDeviceChange = () => {
    if (released) return;
    const tracks = stream.getAudioTracks?.() ?? [];
    if (tracks.length === 0 || tracks.every((t) => t.readyState === 'ended')) {
      onDeviceLost?.();
    }
  };

  const tracks = stream.getAudioTracks?.() ?? [];
  tracks.forEach((t) => t.addEventListener?.('ended', handleTrackEnded));
  navigator.mediaDevices.addEventListener?.('devicechange', handleDeviceChange);

  const release = () => {
    if (released) return;
    released = true;
    tracks.forEach((t) => {
      t.removeEventListener?.('ended', handleTrackEnded);
      try {
        t.stop();
      } catch {
        // ignore stop errors
      }
    });
    stream.getTracks?.().forEach((t) => {
      try {
        t.stop();
      } catch {
        // ignore
      }
    });
    navigator.mediaDevices?.removeEventListener?.('devicechange', handleDeviceChange);
  };

  return { stream, release };
}
