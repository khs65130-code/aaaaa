import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load firebase-applet-config.json safely
let firebaseProjectId = '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    firebaseProjectId = typeof raw.projectId === 'string' ? raw.projectId : '';
  }
} catch (err) {
  console.error('Failed to read firebase-applet-config.json:', err);
}

if (firebaseProjectId && firebaseProjectId !== 'remixed-project-id') {
  if (!getApps().length) {
    initializeApp({ projectId: firebaseProjectId });
  } else {
    getApp();
  }
}

const HMAC_SECRET =
  process.env.LISTENING_HMAC_SECRET && process.env.LISTENING_HMAC_SECRET.length >= 16
    ? process.env.LISTENING_HMAC_SECRET
    : crypto.randomBytes(32).toString('hex');

const ADMIN_EMAIL = 'khs65130@gmail.com';
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

interface ActiveSession {
  sessionId: string;
  uid: string;
  audiobookId: string;
  pointsPerMinute: number;
  startedAtMs: number;
  lastHeartbeatMs: number;
  wallClockBudgetMs: number;
  verifiedSecondsInSession: number;
  uncreditedSeconds: number;
  earnedPointsInSession: number;
}

const activeSessions = new Map<string, ActiveSession>();

// Ambient audio synthesis cache (per book key, 60-second stereo-feel 16-bit PCM WAV, loopable & seekable)
const wavCache = new Map<string, Buffer>();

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

function getOrCreateWavBuffer(audiobookId: string): Buffer {
  const cached = wavCache.get(audiobookId);
  if (cached) return cached;

  const sampleRate = 22050;
  const durationSec = 120; // 2-minute crisp ambient harmonic stream
  const numSamples = sampleRate * durationSec;
  const dataSize = numSamples * 2; // 16-bit mono
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF WAV header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM
  buffer.writeUInt16LE(1, 20); // linear PCM
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  const freqs = BOOK_CHORDS[audiobookId] ?? [220.0, 277.18, 329.63, 440.0];
  const twoPi = Math.PI * 2;
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    // Gentle 8-second breathing envelope + gentle arpeggio swells
    const breath = 0.45 + 0.35 * Math.sin(twoPi * 0.125 * t);
    const pulse = 0.5 + 0.5 * Math.sin(twoPi * 0.25 * t + 0.5);
    let sample = 0;
    sample += 0.38 * Math.sin(twoPi * freqs[0] * t);
    sample += 0.26 * Math.sin(twoPi * freqs[1] * t) * pulse;
    sample += 0.22 * Math.sin(twoPi * freqs[2] * t);
    sample += 0.14 * Math.sin(twoPi * freqs[3] * t) * (1 - pulse * 0.6);

    // Smooth fade-in and fade-out at edges to eliminate clicks
    let edge = 1;
    if (t < 0.8) edge = t / 0.8;
    else if (t > durationSec - 0.8) edge = (durationSec - t) / 0.8;

    const val = Math.max(-1, Math.min(1, sample * breath * edge * 0.32));
    buffer.writeInt16LE(Math.round(val * 32767), 44 + i * 2);
  }

  wavCache.set(audiobookId, buffer);
  return buffer;
}

interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyBearerToken(req: Request): Promise<VerifiedUser | null> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;

  try {
    const decoded = await getAuth().verifyIdToken(token);
    return {
      uid: decoded.uid,
      email: typeof decoded.email === 'string' ? decoded.email : '',
      emailVerified: Boolean(decoded.email_verified),
    };
  } catch (err) {
    console.warn('ID token verification failed:', err instanceof Error ? err.message : err);
    return null;
  }
}

function signReceipt(payload: string): string {
  return crypto.createHmac('sha256', HMAC_SECRET).update(payload).digest('hex').slice(0, 32);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, projectId: firebaseProjectId });
  });

  // Stream seekable ambient sample audio for each audiobook
  app.get('/api/audio/sample/:audiobookId', (req: Request, res: Response) => {
    const id = String(req.params.audiobookId || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!id) {
      res.status(400).json({ error: 'Invalid audiobook ID' });
      return;
    }
    const wav = getOrCreateWavBuffer(id);
    const total = wav.length;
    const range = req.headers.range;

    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=3600');

    if (range) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(range);
      if (match) {
        const start = Number(match[1]);
        const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
        if (start >= total || start > end) {
          res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
          return;
        }
        const chunk = wav.subarray(start, end + 1);
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', chunk.length);
        res.end(chunk);
        return;
      }
    }

    res.setHeader('Content-Length', total);
    res.end(wav);
  });

  // Serve uploaded media files safely
  app.get('/uploads/:filename', (req: Request, res: Response) => {
    const rawName = path.basename(String(req.params.filename || ''));
    const resolved = path.resolve(UPLOADS_DIR, rawName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'File not found' });
      return;
    }
    res.sendFile(resolved);
  });

  // Start verified listening session
  app.post('/api/listening/session/start', async (req: Request, res: Response) => {
    const user = await verifyBearerToken(req);
    if (!user) {
      res.status(401).json({ error: '인증이 필요합니다.' });
      return;
    }
    const audiobookId = typeof req.body?.audiobookId === 'string' ? req.body.audiobookId : '';
    const initialUncredited =
      typeof req.body?.uncreditedSeconds === 'number' &&
      req.body.uncreditedSeconds >= 0 &&
      req.body.uncreditedSeconds < 60
        ? Math.floor(req.body.uncreditedSeconds)
        : 0;

    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(audiobookId)) {
      res.status(400).json({ error: '유효하지 않은 오디오북 ID입니다.' });
      return;
    }

    // All audiobooks (both free and purchased/owned) award 10 points per minute.
    const pointsPerMinute = 10;

    const sessionId = crypto.randomUUID();
    const now = Date.now();
    activeSessions.set(sessionId, {
      sessionId,
      uid: user.uid,
      audiobookId,
      pointsPerMinute,
      startedAtMs: now,
      lastHeartbeatMs: now,
      wallClockBudgetMs: 1500,
      verifiedSecondsInSession: 0,
      uncreditedSeconds: initialUncredited,
      earnedPointsInSession: 0,
    });

    res.json({ sessionId, uncreditedSeconds: initialUncredited, pointsPerMinute });
  });

  // Heartbeat: verifies real wall-clock playback seconds (anti-seek & anti-speed-cheat)
  app.post('/api/listening/session/heartbeat', async (req: Request, res: Response) => {
    const user = await verifyBearerToken(req);
    if (!user) {
      res.status(401).json({ error: '인증이 필요합니다.' });
      return;
    }

    const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId : '';
    const isPlaying = Boolean(req.body?.isPlaying);
    const didSeek = Boolean(req.body?.didSeek);
    const session = activeSessions.get(sessionId);

    if (!session || session.uid !== user.uid) {
      res.status(404).json({ error: '청취 세션을 찾을 수 없습니다.' });
      return;
    }

    const now = Date.now();
    const rawElapsedMs = Math.max(0, now - session.lastHeartbeatMs);
    session.lastHeartbeatMs = now;

    const hasClientDelta =
      typeof req.body?.clientDeltaSec === 'number' && Number.isFinite(req.body.clientDeltaSec);
    const requestedDeltaSec = hasClientDelta
      ? Math.max(0, Math.min(60, Math.floor(req.body.clientDeltaSec)))
      : null;

    // Anti-cheat: verify wall-clock elapsed time covers requested playback seconds
    let creditedDeltaSec = 0;
    if (!didSeek && rawElapsedMs > 0 && (isPlaying || (requestedDeltaSec !== null && requestedDeltaSec > 0))) {
      session.wallClockBudgetMs = Math.min(
        session.wallClockBudgetMs + Math.min(rawElapsedMs, 15000),
        60000,
      );
      const maxAllowedSec = Math.floor(session.wallClockBudgetMs / 1000);
      creditedDeltaSec =
        requestedDeltaSec !== null ? Math.min(requestedDeltaSec, maxAllowedSec) : maxAllowedSec;
      session.wallClockBudgetMs = isPlaying
        ? Math.min(2500, Math.max(0, session.wallClockBudgetMs - creditedDeltaSec * 1000))
        : 0;
    } else {
      session.wallClockBudgetMs = 0;
    }

    session.verifiedSecondsInSession += creditedDeltaSec;
    session.uncreditedSeconds += creditedDeltaSec;

    let earnedPointsDelta = 0;
    if (session.uncreditedSeconds >= 60) {
      const earnedMinutes = Math.floor(session.uncreditedSeconds / 60);
      earnedPointsDelta = earnedMinutes * session.pointsPerMinute;
      session.uncreditedSeconds = session.uncreditedSeconds % 60;
      session.earnedPointsInSession += earnedPointsDelta;
    }

    const receiptPayload = `${user.uid}:${session.audiobookId}:${earnedPointsDelta}:${now}`;
    const verificationSig = earnedPointsDelta > 0 ? signReceipt(receiptPayload) : '';

    res.json({
      creditedDeltaSec,
      verifiedSecondsInSession: session.verifiedSecondsInSession,
      uncreditedSeconds: session.uncreditedSeconds,
      secondsUntilNextPoint: 60 - session.uncreditedSeconds,
      pointsPerMinute: session.pointsPerMinute,
      earnedPointsDelta,
      earnedPointsInSession: session.earnedPointsInSession,
      verificationSig,
    });
  });

  app.post('/api/listening/session/stop', async (req: Request, res: Response) => {
    const user = await verifyBearerToken(req);
    if (!user) {
      res.status(401).json({ error: '인증이 필요합니다.' });
      return;
    }
    const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId : '';
    const session = activeSessions.get(sessionId);
    if (session && session.uid === user.uid) {
      activeSessions.delete(sessionId);
      res.json({
        ok: true,
        uncreditedSeconds: session.uncreditedSeconds,
        verifiedSecondsInSession: session.verifiedSecondsInSession,
      });
      return;
    }
    res.json({ ok: true, uncreditedSeconds: 0, verifiedSecondsInSession: 0 });
  });

  // Mock payment verification (never stores card numbers or bank account credentials)
  app.post('/api/payments/mock-verify', async (req: Request, res: Response) => {
    const user = await verifyBearerToken(req);
    if (!user) {
      res.status(401).json({ error: '인증이 필요합니다.' });
      return;
    }

    const packageName = typeof req.body?.packageName === 'string' ? req.body.packageName.slice(0, 40) : '';
    const paymentMethod = req.body?.paymentMethod;
    const payerLabel = typeof req.body?.payerLabel === 'string' ? req.body.payerLabel.trim().slice(0, 60) : '';
    const paymentAmount = Number(req.body?.paymentAmount);
    const chargedPoints = Number(req.body?.chargedPoints);

    if (
      !packageName ||
      (paymentMethod !== 'bank_transfer' && paymentMethod !== 'credit_card') ||
      !payerLabel ||
      !Number.isInteger(paymentAmount) ||
      !Number.isInteger(chargedPoints) ||
      paymentAmount < 100 ||
      chargedPoints < 100 ||
      chargedPoints > 100000
    ) {
      res.status(400).json({ error: '결제 입력 정보를 확인해 주세요.' });
      return;
    }

    const now = new Date();
    const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
    const randPart = crypto.randomBytes(3).toString('hex').toUpperCase();
    const transactionNumber = `MOCK-${datePart}-${randPart}`;

    res.json({
      paymentStatus: 'mock_completed',
      transactionNumber,
      verifiedAt: now.toISOString(),
      notice: '모의 결제 완료 (실제 금융 거래가 발생하지 않았습니다)',
    });
  });

  // Admin: list uploaded files and match status
  app.get('/api/admin/uploads', async (req: Request, res: Response) => {
    const user = await verifyBearerToken(req);
    if (!user || !(user.email === ADMIN_EMAIL && user.emailVerified)) {
      res.status(403).json({ error: '관리자 권한이 필요합니다.' });
      return;
    }

    const files = fs.readdirSync(UPLOADS_DIR).map((name) => {
      const stat = fs.statSync(path.join(UPLOADS_DIR, name));
      return {
        filename: name,
        url: `/uploads/${encodeURIComponent(name)}`,
        size: stat.size,
        ext: path.extname(name).toLowerCase(),
      };
    });
    res.json({ files });
  });

  // Admin: upload real MP3/M4A audio or JPG/PNG/WebP cover image
  app.post('/api/admin/upload-media', async (req: Request, res: Response) => {
    const user = await verifyBearerToken(req);
    if (!user || !(user.email === ADMIN_EMAIL && user.emailVerified)) {
      res.status(403).json({ error: '관리자 권한이 필요합니다.' });
      return;
    }

    const rawFilename = typeof req.body?.filename === 'string' ? req.body.filename : '';
    const dataBase64 = typeof req.body?.dataBase64 === 'string' ? req.body.dataBase64 : '';

    const cleanName = path.basename(rawFilename).replace(/[^a-zA-Z0-9가-힣._-]/g, '_');
    const ext = path.extname(cleanName).toLowerCase();
    const allowedExts = new Set(['.mp3', '.m4a', '.wav', '.ogg', '.jpg', '.jpeg', '.png', '.webp']);

    if (!cleanName || !allowedExts.has(ext) || !dataBase64) {
      res.status(400).json({ error: '지원하지 않는 파일 형식입니다. (음원: MP3/M4A/WAV, 이미지: JPG/PNG/WebP)' });
      return;
    }

    const base64Clean = dataBase64.includes(',') ? dataBase64.split(',')[1] : dataBase64;
    const buffer = Buffer.from(base64Clean, 'base64');
    if (buffer.length === 0 || buffer.length > 15 * 1024 * 1024) {
      res.status(400).json({ error: '파일 크기는 최대 15MB까지 업로드 가능합니다.' });
      return;
    }

    const targetPath = path.resolve(UPLOADS_DIR, cleanName);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: '잘못된 파일 경로입니다.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    res.json({
      filename: cleanName,
      url: `/uploads/${encodeURIComponent(cleanName)}`,
      mediaType: ['.mp3', '.m4a', '.wav', '.ogg'].includes(ext) ? 'audio' : 'image',
    });
  });

  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(__dirname, 'dist'));
  if (isProd) {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Audiobook Point Library server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
