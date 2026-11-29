import crypto from 'node:crypto';
import express from 'express';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { onRequest } from 'firebase-functions/v2/https';

initializeApp();

const app = express();
app.use(express.json({ limit: '2mb' }));

// CORS for GitHub Pages static origin
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

const HMAC_SECRET = process.env.LISTENING_HMAC_SECRET || crypto.randomBytes(32).toString('hex');
const sessions = new Map();

async function verifyBearer(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  try {
    return await getAuth().verifyIdToken(header.slice(7).trim());
  } catch {
    return null;
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, mode: 'firebase-functions' });
});

app.post('/api/listening/session/start', async (req, res) => {
  const user = await verifyBearer(req);
  if (!user) return res.status(401).json({ error: '인증이 필요합니다.' });

  const audiobookId = typeof req.body?.audiobookId === 'string' ? req.body.audiobookId : '';
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(audiobookId)) {
    return res.status(400).json({ error: '유효하지 않은 오디오북 ID입니다.' });
  }

  const initialUncredited =
    typeof req.body?.uncreditedSeconds === 'number' &&
    req.body.uncreditedSeconds >= 0 &&
    req.body.uncreditedSeconds < 60
      ? Math.floor(req.body.uncreditedSeconds)
      : 0;

  const sessionId = crypto.randomUUID();
  const now = Date.now();
  sessions.set(sessionId, {
    uid: user.uid,
    audiobookId,
    pointsPerMinute: 10, // All audiobooks earn 10P/min
    lastHeartbeatMs: now,
    wallClockBudgetMs: 1500,
    uncreditedSeconds: initialUncredited,
    verifiedSecondsInSession: 0,
    earnedPointsInSession: 0,
  });

  res.json({ sessionId, uncreditedSeconds: initialUncredited, pointsPerMinute: 10 });
});

app.post('/api/listening/session/heartbeat', async (req, res) => {
  const user = await verifyBearer(req);
  if (!user) return res.status(401).json({ error: '인증이 필요합니다.' });

  const session = sessions.get(req.body?.sessionId);
  if (!session || session.uid !== user.uid) {
    return res.status(404).json({ error: '청취 세션을 찾을 수 없습니다.' });
  }

  const now = Date.now();
  const rawElapsedMs = Math.max(0, now - session.lastHeartbeatMs);
  session.lastHeartbeatMs = now;

  const isPlaying = Boolean(req.body?.isPlaying);
  const didSeek = Boolean(req.body?.didSeek);
  const requestedDeltaSec =
    typeof req.body?.clientDeltaSec === 'number' && Number.isFinite(req.body.clientDeltaSec)
      ? Math.max(0, Math.min(60, Math.floor(req.body.clientDeltaSec)))
      : null;

  let creditedDeltaSec = 0;
  if (!didSeek && rawElapsedMs > 0 && (isPlaying || (requestedDeltaSec !== null && requestedDeltaSec > 0))) {
    session.wallClockBudgetMs = Math.min(session.wallClockBudgetMs + Math.min(rawElapsedMs, 15000), 60000);
    const maxAllowedSec = Math.floor(session.wallClockBudgetMs / 1000);
    creditedDeltaSec = requestedDeltaSec !== null ? Math.min(requestedDeltaSec, maxAllowedSec) : maxAllowedSec;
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
    const mins = Math.floor(session.uncreditedSeconds / 60);
    earnedPointsDelta = mins * 10;
    session.uncreditedSeconds %= 60;
    session.earnedPointsInSession += earnedPointsDelta;
  }

  const verificationSig =
    earnedPointsDelta > 0
      ? crypto
          .createHmac('sha256', HMAC_SECRET)
          .update(`${user.uid}:${session.audiobookId}:${earnedPointsDelta}:${now}`)
          .digest('hex')
          .slice(0, 32)
      : '';

  res.json({
    creditedDeltaSec,
    verifiedSecondsInSession: session.verifiedSecondsInSession,
    uncreditedSeconds: session.uncreditedSeconds,
    secondsUntilNextPoint: 60 - session.uncreditedSeconds,
    pointsPerMinute: 10,
    earnedPointsDelta,
    earnedPointsInSession: session.earnedPointsInSession,
    verificationSig,
  });
});

app.post('/api/listening/session/stop', async (req, res) => {
  const user = await verifyBearer(req);
  if (!user) return res.status(401).json({ error: '인증이 필요합니다.' });
  sessions.delete(req.body?.sessionId);
  res.json({ ok: true });
});

app.post('/api/payments/mock-verify', async (req, res) => {
  const user = await verifyBearer(req);
  if (!user) return res.status(401).json({ error: '인증이 필요합니다.' });

  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  res.json({
    paymentStatus: 'mock_completed',
    transactionNumber: `MOCK-${datePart}-${randPart}`,
    verifiedAt: new Date().toISOString(),
  });
});

export const api = onRequest({ region: 'asia-northeast3' }, app);
