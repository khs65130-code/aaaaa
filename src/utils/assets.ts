const cachedAmbientUrls = new Map<string, string>();

/**
 * Resolves local public asset paths (e.g. '/assets/aistudio/foo.jpg')
 * against Vite's configured `import.meta.env.BASE_URL` so both root ('/')
 * and GitHub Pages subpath ('/<repo>/') deployments load images & MP3s cleanly.
 */
export function resolveAssetUrl(rawPath?: string | null): string {
  if (!rawPath) return '';
  const trimmed = rawPath.trim();
  if (!trimmed) return '';

  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }

  const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
  if (trimmed.startsWith('/uploads/') && apiBase) {
    return `${apiBase}${trimmed}`;
  }

  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;

  if (normalizedBase !== '/' && trimmed.startsWith(normalizedBase)) {
    return trimmed;
  }

  const cleanRel = trimmed.replace(/^\/+/, '');
  return `${normalizedBase}${cleanRel}`;
}

/**
 * Builds an API endpoint URL using optional `VITE_API_BASE_URL`
 * (e.g. Firebase Cloud Functions / Cloud Run URL) or same-origin `/api/...`.
 */
export function getApiUrl(path: string): string {
  const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return apiBase ? `${apiBase}${normalizedPath}` : normalizedPath;
}

const BOOK_CHORDS: Record<string, number[]> = {
  '7000832': [220.0, 277.18, 329.63, 415.3],
  '7001209': [196.0, 246.94, 293.66, 369.99],
  '7003606': [261.63, 329.63, 392.0, 493.88],
  '7033270': [174.61, 220.0, 261.63, 329.63],
  '7035860': [293.66, 349.23, 440.0, 523.25],
  '7033728': [246.94, 293.66, 369.99, 440.0],
  '7033083': [233.08, 293.66, 349.23, 440.0],
  '7012500': [261.63, 311.13, 392.0, 466.16],
  '7016465': [207.65, 261.63, 311.13, 392.0],
  '7016360': [164.81, 207.65, 246.94, 329.63],
};

/**
 * Generates an in-browser loopable PCM WAV Blob URL when a book uses
 * `test_stream` without a real MP3 file on static hosting (GitHub Pages).
 */
export function getOrCreateAmbientBlobUrl(audiobookId: string): string {
  const cached = cachedAmbientUrls.get(audiobookId);
  if (cached) return cached;

  const sampleRate = 16000;
  const durationSec = 12;
  const numSamples = sampleRate * durationSec;
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const freqs = BOOK_CHORDS[audiobookId] ?? [220.0, 277.18, 329.63, 440.0];
  const twoPi = Math.PI * 2;
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const breath = 0.45 + 0.35 * Math.sin(twoPi * (1 / 6) * t);
    const pulse = 0.5 + 0.5 * Math.sin(twoPi * (1 / 4) * t + 0.5);
    const sample =
      0.38 * Math.sin(twoPi * freqs[0] * t) +
      0.26 * Math.sin(twoPi * freqs[1] * t) * pulse +
      0.22 * Math.sin(twoPi * freqs[2] * t) +
      0.14 * Math.sin(twoPi * freqs[3] * t) * (1 - pulse * 0.6);

    let edge = 1;
    if (t < 0.4) edge = t / 0.4;
    else if (t > durationSec - 0.4) edge = (durationSec - t) / 0.4;

    const val = Math.max(-1, Math.min(1, sample * breath * edge * 0.28));
    view.setInt16(44 + i * 2, Math.round(val * 32767), true);
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  const blobUrl = URL.createObjectURL(blob);
  cachedAmbientUrls.set(audiobookId, blobUrl);
  return blobUrl;
}
