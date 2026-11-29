import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { auth } from '../lib/firebase';
import { saveListeningProgressAndPoints } from '../lib/libraryService';
import { Audiobook } from '../types/library';
import { getApiUrl, getOrCreateAmbientBlobUrl, resolveAssetUrl } from '../utils/assets';
import { useLibrary } from './LibraryContext';

export type SleepTimerMode = null | 15 | 30 | 45 | 60 | 'chapter';

interface AudioPlayerContextValue {
  currentBook: Audiobook | null;
  isPlaying: boolean;
  positionSec: number;
  maxReachedPos: number;
  playbackRate: number;
  sleepTimerMode: SleepTimerMode;
  sleepRemainingSec: number | null;
  sessionSeconds: number;
  bookListenedSeconds: number;
  uncreditedSeconds: number;
  secondsUntilNextPoint: number;
  pointsPerMinute: number;
  bookEarnedPoints: number;
  pendingEarnedPoints: number;
  audioError: string | null;
  statusBanner: string | null;
  playAudiobook: (book: Audiobook, startPosition?: number) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  pausePlayback: () => Promise<void>;
  seekTo: (seconds: number) => void;
  skipBy: (deltaSec: number) => void;
  setPlaybackRate: (rate: number) => void;
  setSleepTimer: (mode: SleepTimerMode) => void;
  clearStatusBanner: () => void;
}

const AudioPlayerContext = createContext<AudioPlayerContextValue | null>(null);

export const AudioPlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { authUser, getBookHistory, isBookUnlocked, pushNotification } = useLibrary();

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const didSeekRef = useRef(false);
  const positionRef = useRef(0);
  const maxReachedPosRef = useRef(0);
  const isPlayingRef = useRef(false);
  const currentBookRef = useRef<Audiobook | null>(null);
  const loadingBookIdRef = useRef<string | null>(null);
  const uncreditedRef = useRef(0);
  const pendingFlushSecRef = useRef(0);
  const unsavedLocalSecRef = useRef(0);
  const unsavedLocalPointsRef = useRef(0);
  const boundaryRetryTimerRef = useRef<number | null>(null);
  const liveListenedRef = useRef(0);
  const pendingEarnedRef = useRef(0);
  const lastSyncedEarnedRef = useRef(0);
  const lastTickAtRef = useRef<number>(Date.now());
  const tickMsCarryRef = useRef<number>(0);
  const apiUnavailableRef = useRef<boolean>(false);

  const [currentBook, setCurrentBook] = useState<Audiobook | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [positionSec, setPositionSec] = useState(0);
  const [maxReachedPos, setMaxReachedPos] = useState(0);
  const [playbackRate, setPlaybackRateState] = useState(1.0);
  const [sleepTimerMode, setSleepTimerMode] = useState<SleepTimerMode>(null);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const [bookListenedSeconds, setBookListenedSeconds] = useState(0);
  const [uncreditedSeconds, setUncreditedSeconds] = useState(0);
  const [pendingEarnedPoints, setPendingEarnedPoints] = useState(0);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const clearStatusBanner = () => setStatusBanner(null);

  const stopServerSession = useCallback(async () => {
    const sid = sessionIdRef.current;
    sessionIdRef.current = null;
    if (!sid || !auth.currentUser || apiUnavailableRef.current) return;
    try {
      const token = await auth.currentUser.getIdToken();
      await fetch(getApiUrl('/api/listening/session/stop'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ sessionId: sid }),
      });
    } catch {
      // ignore network stop error in static mode
    }
  }, []);

  const persistSnapshot = useCallback(
    async (opts: {
      creditedDeltaSec: number;
      newUncreditedSec: number;
      earnedPointsDelta: number;
      verificationSig?: string;
      completed?: boolean;
    }): Promise<boolean> => {
      const book = currentBookRef.current;
      const user = auth.currentUser;
      if (!book || !user) return false;
      const usageType = book.isFree ? 'free' : 'purchased';
      try {
        await saveListeningProgressAndPoints({
          uid: user.uid,
          audiobook: book,
          usageType,
          creditedDeltaSec: opts.creditedDeltaSec,
          newUncreditedSec: opts.newUncreditedSec,
          earnedPointsDelta: opts.earnedPointsDelta,
          lastPosition: positionRef.current,
          completed: Boolean(opts.completed),
          verificationSig: opts.verificationSig,
        });
        setAudioError(null);
        if (opts.earnedPointsDelta > 0) {
          const msg = `${book.title} 청취로 +${opts.earnedPointsDelta}P가 적립되었습니다.`;
          setStatusBanner(msg);
          pushNotification('청취 포인트 적립', msg);
        }
        return true;
      } catch (err) {
        console.error('Failed to persist listening progress:', err);
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
          setAudioError('청취 기록 저장 권한 오류가 발생했습니다. 다시 로그인한 후 시도해 주세요.');
        }
        return false;
      }
    },
    [pushNotification],
  );

  const startServerSession = useCallback(async (book: Audiobook, initialUncredited: number) => {
    if (!auth.currentUser || apiUnavailableRef.current) return;
    try {
      const token = await auth.currentUser.getIdToken();
      const resp = await fetch(getApiUrl('/api/listening/session/start'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          audiobookId: book.audiobookId,
          isFree: book.isFree,
          uncreditedSeconds: initialUncredited,
        }),
      });
      const contentType = resp.headers.get('content-type') || '';
      if (resp.ok && contentType.includes('application/json')) {
        const data = (await resp.json()) as { sessionId: string };
        sessionIdRef.current = data.sessionId;
      } else if (resp.status === 404 || resp.status === 405 || !contentType.includes('application/json')) {
        apiUnavailableRef.current = true;
      }
    } catch {
      apiUnavailableRef.current = true;
    }
  }, []);

  const flushLocalFallback = useCallback(
    async (book: Audiobook) => {
      const flushSec = unsavedLocalSecRef.current;
      const flushPts = Math.min(50, unsavedLocalPointsRef.current);
      if (flushSec <= 0 && flushPts <= 0) return;

      unsavedLocalSecRef.current = Math.max(0, unsavedLocalSecRef.current - flushSec);
      unsavedLocalPointsRef.current = Math.max(0, unsavedLocalPointsRef.current - flushPts);
      const completed = positionRef.current >= book.duration - 3;

      const ok = await persistSnapshot({
        creditedDeltaSec: flushSec,
        newUncreditedSec: uncreditedRef.current,
        earnedPointsDelta: flushPts,
        verificationSig: apiUnavailableRef.current ? `static-${book.audiobookId}-${Date.now()}` : undefined,
        completed,
      });
      if (!ok) {
        unsavedLocalSecRef.current += flushSec;
        unsavedLocalPointsRef.current += flushPts;
      }
    },
    [persistSnapshot],
  );

  const sendHeartbeat = useCallback(async () => {
    const sid = sessionIdRef.current;
    const book = currentBookRef.current;
    if (!book || !auth.currentUser) return;

    if (apiUnavailableRef.current) {
      await flushLocalFallback(book);
      return;
    }

    if (!sid) {
      void startServerSession(book, liveListenedRef.current % 60);
      await flushLocalFallback(book);
      return;
    }

    const wasSeeking = didSeekRef.current;
    didSeekRef.current = false;

    const deltaSecToSend = unsavedLocalSecRef.current;
    const deltaPtsToSend = Math.min(50, unsavedLocalPointsRef.current);
    unsavedLocalSecRef.current = Math.max(0, unsavedLocalSecRef.current - deltaSecToSend);
    unsavedLocalPointsRef.current = Math.max(0, unsavedLocalPointsRef.current - deltaPtsToSend);

    try {
      const token = await auth.currentUser.getIdToken();
      const resp = await fetch(getApiUrl('/api/listening/session/heartbeat'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          sessionId: sid,
          isPlaying: isPlayingRef.current,
          playbackRate,
          currentPosition: positionRef.current,
          didSeek: wasSeeking,
          clientDeltaSec: deltaSecToSend,
        }),
      });
      const contentType = resp.headers.get('content-type') || '';
      if (!resp.ok || !contentType.includes('application/json')) {
        unsavedLocalSecRef.current += deltaSecToSend;
        unsavedLocalPointsRef.current += deltaPtsToSend;
        if (resp.status === 404 || resp.status === 405 || !contentType.includes('application/json')) {
          sessionIdRef.current = null;
          if (!contentType.includes('application/json')) {
            apiUnavailableRef.current = true;
          } else {
            void startServerSession(book, liveListenedRef.current % 60);
          }
        }
        await flushLocalFallback(book);
        return;
      }

      const data = (await resp.json()) as {
        creditedDeltaSec: number;
        uncreditedSeconds: number;
        earnedPointsDelta: number;
        verificationSig?: string;
      };

      const uncreditedDeltaSec = Math.max(0, deltaSecToSend - data.creditedDeltaSec);
      const uncreditedDeltaPts = Math.max(0, deltaPtsToSend - data.earnedPointsDelta);
      unsavedLocalSecRef.current += uncreditedDeltaSec;
      unsavedLocalPointsRef.current += uncreditedDeltaPts;
      pendingFlushSecRef.current += data.creditedDeltaSec;

      // If client crossed a 60s minute mark but server wall-clock budget was slightly shy, retry 350ms later
      if (unsavedLocalPointsRef.current > 0 && data.earnedPointsDelta === 0 && isPlayingRef.current) {
        if (boundaryRetryTimerRef.current !== null) {
          window.clearTimeout(boundaryRetryTimerRef.current);
        }
        boundaryRetryTimerRef.current = window.setTimeout(() => {
          boundaryRetryTimerRef.current = null;
          void sendHeartbeat();
        }, 350);
      }

      if (data.earnedPointsDelta > 0 || pendingFlushSecRef.current > 0) {
        const flushSec = pendingFlushSecRef.current;
        pendingFlushSecRef.current = 0;
        const completed = positionRef.current >= book.duration - 3;
        const ok = await persistSnapshot({
          creditedDeltaSec: flushSec,
          newUncreditedSec: liveListenedRef.current % 60,
          earnedPointsDelta: data.earnedPointsDelta,
          verificationSig: data.verificationSig,
          completed,
        });
        if (!ok) {
          unsavedLocalSecRef.current += flushSec;
          unsavedLocalPointsRef.current += data.earnedPointsDelta;
        }
      }
    } catch {
      unsavedLocalSecRef.current += deltaSecToSend;
      unsavedLocalPointsRef.current += deltaPtsToSend;
      await flushLocalFallback(book);
    }
  }, [flushLocalFallback, playbackRate, persistSnapshot, startServerSession]);

  // Create singleton HTMLAudioElement
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.crossOrigin = 'anonymous';
    audio.onerror = () => {
      setAudioError('오디오 파일 재생 중 오류가 발생했습니다. 네트워크 또는 음원 연결을 확인해 주세요.');
      isPlayingRef.current = false;
      setIsPlaying(false);
    };
    audioRef.current = audio;
    return () => {
      audio.pause();
      audio.src = '';
    };
  }, []);

  // Stop playback on logout
  useEffect(() => {
    if (!authUser && isPlayingRef.current) {
      audioRef.current?.pause();
      isPlayingRef.current = false;
      setIsPlaying(false);
      void stopServerSession();
    }
  }, [authUser, stopServerSession]);

  const pausePlayback = useCallback(async (forceCompleted = false) => {
    const audio = audioRef.current;
    if (audio) audio.pause();
    isPlayingRef.current = false;
    setIsPlaying(false);
    tickMsCarryRef.current = 0;
    if (boundaryRetryTimerRef.current !== null) {
      window.clearTimeout(boundaryRetryTimerRef.current);
      boundaryRetryTimerRef.current = null;
    }

    await sendHeartbeat();
    const book = currentBookRef.current;
    if (book) {
      const flushSec = pendingFlushSecRef.current + unsavedLocalSecRef.current;
      const flushPts = Math.min(50, unsavedLocalPointsRef.current);
      pendingFlushSecRef.current = 0;
      unsavedLocalSecRef.current = 0;
      unsavedLocalPointsRef.current = Math.max(0, unsavedLocalPointsRef.current - flushPts);
      const isComplete = forceCompleted || positionRef.current >= book.duration - 3;
      if (flushSec > 0 || flushPts > 0 || isComplete) {
        const ok = await persistSnapshot({
          creditedDeltaSec: flushSec,
          newUncreditedSec: uncreditedRef.current,
          earnedPointsDelta: flushPts,
          completed: isComplete,
        });
        if (!ok) {
          unsavedLocalSecRef.current += flushSec;
          unsavedLocalPointsRef.current += flushPts;
        }
      }
    }
  }, [persistSnapshot, sendHeartbeat]);

  const playAudiobook = useCallback(
    async (book: Audiobook, startPosition?: number) => {
      if (!isBookUnlocked(book)) {
        setAudioError('포인트로 구매 후 청취할 수 있는 작품입니다.');
        return;
      }

      if (loadingBookIdRef.current === book.audiobookId) {
        return;
      }
      loadingBookIdRef.current = book.audiobookId;

      setAudioError(null);
      const isSameBook = currentBookRef.current?.audiobookId === book.audiobookId;
      if (!isSameBook && currentBookRef.current) {
        await pausePlayback();
        await stopServerSession();
      }

      const hist = getBookHistory(book.audiobookId);
      const maxAllowedStart = hist?.completed
        ? book.duration
        : Math.max(hist?.lastPosition ?? 0, isSameBook ? maxReachedPosRef.current : 0);

      const requestedPos =
        typeof startPosition === 'number'
          ? Math.max(0, Math.min(startPosition, maxAllowedStart, book.duration))
          : hist?.lastPosition && hist.lastPosition < book.duration - 5
            ? hist.lastPosition
            : 0;

      const baseListened = hist?.actualListeningSeconds ?? 0;
      const initialUncredited = baseListened % 60;

      currentBookRef.current = book;
      setCurrentBook(book);
      positionRef.current = requestedPos;
      setPositionSec(requestedPos);

      const nextMaxReached = Math.max(
        hist?.completed ? book.duration : (hist?.lastPosition ?? 0),
        requestedPos,
        isSameBook ? maxReachedPosRef.current : 0,
      );
      maxReachedPosRef.current = nextMaxReached;
      setMaxReachedPos(Math.floor(nextMaxReached));

      if (!isSameBook) {
        setSessionSeconds(0);
        liveListenedRef.current = baseListened;
        setBookListenedSeconds(baseListened);
        uncreditedRef.current = initialUncredited;
        setUncreditedSeconds(initialUncredited);
        lastSyncedEarnedRef.current = hist?.earnedPoints ?? 0;
        pendingEarnedRef.current = 0;
        setPendingEarnedPoints(0);
        unsavedLocalSecRef.current = 0;
        unsavedLocalPointsRef.current = 0;
        pendingFlushSecRef.current = 0;
        tickMsCarryRef.current = 0;
      }

      // Immediately create/update listening history in Firestore so MyPage & Library reflect this book right away
      void persistSnapshot({
        creditedDeltaSec: 0,
        newUncreditedSec: uncreditedRef.current,
        earnedPointsDelta: 0,
        completed: requestedPos >= book.duration - 3,
      });

      const audio = audioRef.current;
      if (audio) {
        const targetSrc = book.audioFile
          ? resolveAssetUrl(book.audioFile)
          : getOrCreateAmbientBlobUrl(book.audiobookId);
        const resolvedHref = new URL(targetSrc, window.location.href).href;
        const srcChanged = !isSameBook || audio.src !== resolvedHref;
        if (srcChanged) {
          audio.src = targetSrc;
          audio.loop = book.audioStatus !== 'attached';
        }
        audio.playbackRate = playbackRate;

        const applyInitialSeek = () => {
          if (book.audioStatus === 'attached') {
            const maxDur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : book.duration;
            audio.currentTime = Math.min(requestedPos, Math.max(0, maxDur - 0.5));
          } else {
            audio.currentTime = requestedPos % 120;
          }
        };

        if (audio.readyState >= 1) {
          applyInitialSeek();
        } else {
          const onMeta = () => {
            applyInitialSeek();
            audio.removeEventListener('loadedmetadata', onMeta);
          };
          audio.addEventListener('loadedmetadata', onMeta);
        }

        try {
          await audio.play();
          lastTickAtRef.current = Date.now();
          isPlayingRef.current = true;
          setIsPlaying(true);
        } catch {
          setAudioError('브라우저 자동 재생 제한으로 일시정지되었습니다. 재생 버튼을 눌러 시작해 주세요.');
          isPlayingRef.current = false;
          setIsPlaying(false);
        }
      }

      if (!sessionIdRef.current) {
        await startServerSession(book, uncreditedRef.current);
      }

      if (loadingBookIdRef.current === book.audiobookId) {
        loadingBookIdRef.current = null;
      }

      // Update OS MediaSession lockscreen metadata
      if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: book.title,
          artist: `${book.author} · 낭독 ${book.narrator}`,
          album: '오디오북 포인트 도서관',
          artwork: book.coverImage
            ? [{ src: resolveAssetUrl(book.coverImage), sizes: '512x512', type: 'image/jpeg' }]
            : [{ src: resolveAssetUrl('/pwa-512x512.png'), sizes: '512x512', type: 'image/png' }],
        });
        navigator.mediaSession.setActionHandler('play', () => {
          void togglePlayPause();
        });
        navigator.mediaSession.setActionHandler('pause', () => {
          void pausePlayback();
        });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [getBookHistory, isBookUnlocked, pausePlayback, playbackRate, startServerSession, stopServerSession],
  );

  const togglePlayPause = useCallback(async () => {
    const book = currentBookRef.current;
    const audio = audioRef.current;
    if (!book || !audio) return;

    if (isPlayingRef.current) {
      await pausePlayback();
    } else {
      setAudioError(null);
      try {
        await audio.play();
        lastTickAtRef.current = Date.now();
        tickMsCarryRef.current = 0;
        isPlayingRef.current = true;
        setIsPlaying(true);
        if (!sessionIdRef.current) {
          await startServerSession(book, uncreditedRef.current);
        }
      } catch {
        setAudioError('음원 재생을 시작할 수 없습니다. 다시 시도해 주세요.');
      }
    }
  }, [pausePlayback, startServerSession]);

  const seekTo = useCallback((seconds: number) => {
    const book = currentBookRef.current;
    const audio = audioRef.current;
    if (!book) return;

    const hist = getBookHistory(book.audiobookId);
    const allowedCeiling = hist?.completed
      ? book.duration
      : Math.max(positionRef.current, maxReachedPosRef.current);

    // Strictly prevent seeking forward past already-listened audio
    const clamped = Math.max(0, Math.min(Math.floor(seconds), Math.floor(allowedCeiling), book.duration));

    // Only flag didSeek if someone tried to move forward beyond normal playback tolerance
    if (clamped > positionRef.current + 2) {
      didSeekRef.current = true;
    }

    positionRef.current = clamped;
    setPositionSec(clamped);
    if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime =
        book.audioStatus === 'attached' ? Math.min(clamped, audio.duration) : clamped % audio.duration;
    }
    void persistSnapshot({
      creditedDeltaSec: 0,
      newUncreditedSec: uncreditedRef.current,
      earnedPointsDelta: 0,
      completed: clamped >= book.duration - 3,
    });
  }, [getBookHistory, persistSnapshot]);

  const skipBy = useCallback(
    (deltaSec: number) => {
      seekTo(positionRef.current + deltaSec);
    },
    [seekTo],
  );

  const setPlaybackRate = useCallback((rate: number) => {
    setPlaybackRateState(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  }, []);

  const sleepRemainingRef = useRef<number | null>(null);
  const tickCountRef = useRef(0);

  const setSleepTimer = useCallback(
    (mode: SleepTimerMode) => {
      setSleepTimerMode(mode);
      if (mode === null) {
        sleepRemainingRef.current = null;
        setSleepRemainingSec(null);
        return;
      }
      let sec = 0;
      if (mode === 'chapter') {
        const book = currentBookRef.current;
        const pos = positionRef.current;
        const chapter = book?.chapters?.find((c) => pos >= c.startSec && pos < c.endSec);
        const targetEnd = chapter ? chapter.endSec : book?.duration || pos + 600;
        sec = Math.max(5, Math.ceil((targetEnd - pos) / playbackRate));
      } else {
        sec = mode * 60;
      }
      sleepRemainingRef.current = sec;
      setSleepRemainingSec(sec);
    },
    [playbackRate],
  );

  // Reconcile optimistic earned points & listened seconds whenever Firestore listeningHistory updates
  const currentHistory = currentBook ? getBookHistory(currentBook.audiobookId) : undefined;
  useEffect(() => {
    if (!currentBook || !currentHistory) return;

    const syncedEarned = currentHistory.earnedPoints ?? 0;
    if (syncedEarned > lastSyncedEarnedRef.current) {
      const delta = syncedEarned - lastSyncedEarnedRef.current;
      lastSyncedEarnedRef.current = syncedEarned;
      pendingEarnedRef.current = Math.max(0, pendingEarnedRef.current - delta);
      setPendingEarnedPoints(pendingEarnedRef.current);
    } else if (syncedEarned < lastSyncedEarnedRef.current) {
      lastSyncedEarnedRef.current = syncedEarned;
    }

    if ((currentHistory.actualListeningSeconds ?? 0) > liveListenedRef.current) {
      liveListenedRef.current = currentHistory.actualListeningSeconds;
      setBookListenedSeconds(currentHistory.actualListeningSeconds);
      const syncedUncred = currentHistory.actualListeningSeconds % 60;
      uncreditedRef.current = syncedUncred;
      setUncreditedSeconds(syncedUncred);
    }

    const histReach = currentHistory.completed ? currentBook.duration : (currentHistory.lastPosition ?? 0);
    if (histReach > maxReachedPosRef.current) {
      maxReachedPosRef.current = histReach;
      setMaxReachedPos(Math.floor(histReach));
    }
  }, [
    currentBook,
    currentHistory?.actualListeningSeconds,
    currentHistory?.completed,
    currentHistory?.earnedPoints,
    currentHistory?.lastPosition,
  ]);

  // 100ms high-precision playback & millisecond-carry point ticker + 5-second server heartbeat
  useEffect(() => {
    if (!isPlaying) return;
    lastTickAtRef.current = Date.now();

    const audioEl = audioRef.current;
    const onAudioPlaying = () => {
      lastTickAtRef.current = Date.now();
    };
    audioEl?.addEventListener('playing', onAudioPlaying);

    const timer = window.setInterval(() => {
      const book = currentBookRef.current;
      if (!book || !isPlayingRef.current) return;

      const audio = audioRef.current;
      let nextPos = positionRef.current;
      let audioEnded = false;

      if (book.audioStatus === 'attached' && audio) {
        const realDur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : book.duration;
        if (audio.ended && (audio.currentTime >= realDur - 3 || positionRef.current >= book.duration - 3)) {
          nextPos = book.duration;
          audioEnded = true;
        } else if (audio.ended) {
          // Stream ended unexpectedly early (e.g. network hiccup)
          setAudioError('네트워크 연결이 일시 중단되어 재생이 멈췄습니다. 재생 버튼을 눌러 이어서 들어주세요.');
          void pausePlayback(false);
          return;
        } else if (Number.isFinite(audio.currentTime) && audio.currentTime >= 0 && !audio.paused) {
          // Guard against manual DevTools audio.currentTime jumps past genuinely reached audio
          const maxJumpAllowance = maxReachedPosRef.current + Math.max(3, playbackRate * 2);
          if (audio.currentTime > maxJumpAllowance) {
            audio.currentTime = maxReachedPosRef.current;
            nextPos = maxReachedPosRef.current;
          } else {
            nextPos = Math.min(book.duration, audio.currentTime);
            if (nextPos > maxReachedPosRef.current) {
              maxReachedPosRef.current = nextPos;
              setMaxReachedPos(Math.floor(nextPos));
            }
          }
        }
      }

      const now = Date.now();
      const deltaMs = Math.max(0, Math.min(2000, now - lastTickAtRef.current));
      lastTickAtRef.current = now;

      const audioActivelyPlaying =
        !audio || (!audio.paused && !audio.seeking && audio.readyState >= 2);
      if (audioActivelyPlaying) {
        tickMsCarryRef.current += deltaMs;
      }

      const wholeSeconds = Math.floor(tickMsCarryRef.current / 1000);
      if (wholeSeconds > 0) {
        tickMsCarryRef.current -= wholeSeconds * 1000;

        if (book.audioStatus !== 'attached') {
          nextPos = Math.min(book.duration, positionRef.current + wholeSeconds * playbackRate);
          if (nextPos > maxReachedPosRef.current) {
            maxReachedPosRef.current = nextPos;
            setMaxReachedPos(Math.floor(nextPos));
          }
        }

        const prevTick = tickCountRef.current;
        tickCountRef.current += wholeSeconds;

        setSessionSeconds((s) => s + wholeSeconds);
        const prevListened = liveListenedRef.current;
        const nextListened = prevListened + wholeSeconds;
        liveListenedRef.current = nextListened;
        setBookListenedSeconds(nextListened);
        unsavedLocalSecRef.current += wholeSeconds;

        const newlyEarnedMinutes = Math.max(
          0,
          Math.floor(nextListened / 60) - Math.floor(prevListened / 60),
        );
        const nextLocalUncredited = nextListened % 60;
        uncreditedRef.current = nextLocalUncredited;
        setUncreditedSeconds(nextLocalUncredited);

        if (newlyEarnedMinutes > 0) {
          const ppm = 10;
          const addedPts = newlyEarnedMinutes * ppm;
          pendingEarnedRef.current += addedPts;
          setPendingEarnedPoints(pendingEarnedRef.current);
          unsavedLocalPointsRef.current += addedPts;
        }

        if (sleepRemainingRef.current !== null) {
          const nextSleep = sleepRemainingRef.current - wholeSeconds;
          if (nextSleep <= 0) {
            sleepRemainingRef.current = null;
            setSleepRemainingSec(null);
            setSleepTimerMode(null);
            setStatusBanner('취침 타이머가 종료되어 재생을 일시정지했습니다.');
            void pausePlayback();
            return;
          } else {
            sleepRemainingRef.current = nextSleep;
            setSleepRemainingSec(nextSleep);
          }
        }

        const crossedHeartbeatBoundary =
          Math.floor(tickCountRef.current / 5) > Math.floor(prevTick / 5) || newlyEarnedMinutes > 0;

        if (crossedHeartbeatBoundary && !audioEnded && nextPos < book.duration - 1) {
          void sendHeartbeat();
        }
      }

      positionRef.current = nextPos;
      setPositionSec(Math.floor(nextPos));

      if (audioEnded || nextPos >= book.duration - 1) {
        positionRef.current = book.duration;
        setPositionSec(book.duration);
        maxReachedPosRef.current = book.duration;
        setMaxReachedPos(book.duration);
        setStatusBanner(`'${book.title}' 청취를 완료하여 청취 완료 작품에 저장되었습니다.`);
        pushNotification('오디오북 청취 완료', `${book.title} 완독을 축하합니다!`);
        void pausePlayback(true);
      }
    }, 100);

    return () => {
      window.clearInterval(timer);
      audioEl?.removeEventListener('playing', onAudioPlaying);
    };
  }, [isPlaying, playbackRate, pausePlayback, persistSnapshot, pushNotification, sendHeartbeat, startServerSession]);

  // Flush listening progress when page is hidden / minimized
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden' && currentBookRef.current && isPlayingRef.current) {
        void sendHeartbeat();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [sendHeartbeat]);

  // Listen directly to HTMLAudioElement ended event for real MP3 files
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onEnded = () => {
      const book = currentBookRef.current;
      if (!book || book.audioStatus !== 'attached') return;
      const realDur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : book.duration;
      if (audio.currentTime < realDur - 3 && positionRef.current < book.duration - 3) {
        setAudioError('네트워크 연결이 일시 중단되어 재생이 멈췄습니다. 재생 버튼을 눌러 이어서 들어주세요.');
        void pausePlayback(false);
        return;
      }
      positionRef.current = book.duration;
      setPositionSec(book.duration);
      maxReachedPosRef.current = book.duration;
      setMaxReachedPos(book.duration);
      setStatusBanner(`'${book.title}' 청취를 완료하여 청취 완료 작품에 저장되었습니다.`);
      pushNotification('오디오북 청취 완료', `${book.title} 완독을 축하합니다!`);
      void pausePlayback(true);
    };
    audio.addEventListener('ended', onEnded);
    return () => audio.removeEventListener('ended', onEnded);
  }, [pausePlayback, pushNotification]);

  const bookEarnedPoints = (currentHistory?.earnedPoints ?? 0) + pendingEarnedPoints;
  const secondsUntilNextPoint = 60 - (bookListenedSeconds % 60);
  const pointsPerMinute = 10;

  return (
    <AudioPlayerContext.Provider
      value={{
        currentBook,
        isPlaying,
        positionSec,
        maxReachedPos,
        playbackRate,
        sleepTimerMode,
        sleepRemainingSec,
        sessionSeconds,
        bookListenedSeconds,
        uncreditedSeconds,
        secondsUntilNextPoint,
        pointsPerMinute,
        bookEarnedPoints,
        pendingEarnedPoints,
        audioError,
        statusBanner,
        playAudiobook,
        togglePlayPause,
        pausePlayback,
        seekTo,
        skipBy,
        setPlaybackRate,
        setSleepTimer,
        clearStatusBanner,
      }}
    >
      {children}
    </AudioPlayerContext.Provider>
  );
};

export function useAudioPlayer() {
  const ctx = useContext(AudioPlayerContext);
  if (!ctx) throw new Error('useAudioPlayer must be used inside AudioPlayerProvider');
  return ctx;
}
