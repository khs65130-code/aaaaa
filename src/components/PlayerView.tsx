import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark as BookmarkIcon,
  Clock,
  Gauge,
  Lock,
  Moon,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import { SleepTimerMode, useAudioPlayer } from '../contexts/AudioPlayerContext';
import { useLibrary } from '../contexts/LibraryContext';
import { addBookmarkRecord, deleteBookmarkRecord } from '../lib/libraryService';
import { formatClock, formatListeningHoursMinutes } from '../utils/formatters';
import { BookCover } from './BookCover';

interface PlayerViewProps {
  audiobookId: string;
  onBack: () => void;
}

const SPEED_OPTIONS = [0.8, 1.0, 1.25, 1.5, 1.75, 2.0];

export const PlayerView: React.FC<PlayerViewProps> = ({ audiobookId, onBack }) => {
  const { authUser, audiobooks, bookmarks, getBookHistory, userProfile } = useLibrary();
  const {
    currentBook,
    isPlaying,
    positionSec,
    maxReachedPos,
    playbackRate,
    sleepTimerMode,
    sleepRemainingSec,
    bookListenedSeconds,
    secondsUntilNextPoint,
    pointsPerMinute,
    bookEarnedPoints,
    pendingEarnedPoints,
    audioError,
    playAudiobook,
    togglePlayPause,
    seekTo,
    skipBy,
    setPlaybackRate,
    setSleepTimer,
  } = useAudioPlayer();

  const [showSpeedModal, setShowSpeedModal] = useState(false);
  const [showSleepModal, setShowSleepModal] = useState(false);
  const [bookmarkNote, setBookmarkNote] = useState('');
  const [savingBm, setSavingBm] = useState(false);
  const [bmFeedback, setBmFeedback] = useState<string | null>(null);

  const targetBook = audiobooks.find((b) => b.audiobookId === audiobookId) || currentBook;

  useEffect(() => {
    if (targetBook && currentBook?.audiobookId !== targetBook.audiobookId) {
      void playAudiobook(targetBook);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetBook?.audiobookId]);

  if (!targetBook) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
        <p className="text-sm text-slate-600">재생할 오디오북을 찾을 수 없습니다.</p>
        <button
          onClick={onBack}
          className="mt-4 min-h-[44px] px-5 rounded-xl bg-[#122338] text-white text-sm font-medium"
        >
          돌아가기
        </button>
      </div>
    );
  }

  const hist = getBookHistory(targetBook.audiobookId);
  const isViewingActiveBook = currentBook?.audiobookId === targetBook.audiobookId;
  const displayPos = isViewingActiveBook ? positionSec : (hist?.lastPosition ?? 0);
  const displayMaxReached = isViewingActiveBook
    ? maxReachedPos
    : hist?.completed
      ? targetBook.duration
      : (hist?.lastPosition ?? 0);
  const displayListenedSeconds = isViewingActiveBook
    ? bookListenedSeconds
    : (hist?.actualListeningSeconds ?? 0);
  const displayEarnedPoints = isViewingActiveBook ? bookEarnedPoints : (hist?.earnedPoints ?? 0);
  const displayNextPointSec = isViewingActiveBook
    ? secondsUntilNextPoint
    : 60 - (displayListenedSeconds % 60);
  const displayTotalUserPoints =
    (userProfile?.currentPoints ?? 0) + (isViewingActiveBook ? pendingEarnedPoints : 0);

  const progressPct = targetBook.duration > 0 ? Math.min(100, (displayPos / targetBook.duration) * 100) : 0;
  const maxReachedPct =
    targetBook.duration > 0 ? Math.min(100, (displayMaxReached / targetBook.duration) * 100) : 0;
  const canSkipForward = displayPos < Math.floor(displayMaxReached);

  const bookBookmarks = bookmarks.filter((bm) => bm.audiobookId === targetBook.audiobookId);
  const currentChapter = targetBook.chapters?.find(
    (c) => displayPos >= c.startSec && displayPos < c.endSec,
  );

  const handleAddBookmark = async () => {
    if (!authUser) return;
    setSavingBm(true);
    try {
      await addBookmarkRecord({
        uid: authUser.uid,
        audiobook: targetBook,
        playbackPosition: positionSec,
        note: bookmarkNote.trim() || `${formatClock(positionSec)} 위치 책갈피`,
      });
      setBookmarkNote('');
      setBmFeedback(`${formatClock(positionSec)} 위치에 책갈피를 저장했습니다.`);
      window.setTimeout(() => setBmFeedback(null), 3000);
    } catch (err) {
      setBmFeedback(err instanceof Error ? err.message : '책갈피 저장 중 오류가 발생했습니다.');
    } finally {
      setSavingBm(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#122338] min-h-[44px]"
        >
          <ArrowLeft className="w-4 h-4" />
          뒤로 가기
        </button>

        <div className="text-xs font-medium text-slate-600 tabular-nums">
          보유 포인트 <strong className="text-[#122338]">{displayTotalUserPoints.toLocaleString()} P</strong>
        </div>
      </div>

      {/* Main Player Card */}
      <div className="bg-[#122338] text-white rounded-3xl p-6 sm:p-8 shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 flex justify-center">
            <BookCover
              book={targetBook}
              className="w-56 sm:w-64 aspect-[3/4] rounded-2xl shadow-lg border border-white/10"
            />
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div>
              <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
                <span>
                  {hist?.completed
                    ? '청취 완료 작품'
                    : isPlaying
                      ? '재생 중 · 포인트 적립 활성화'
                      : '일시정지 · 적립 대기 중'}
                </span>
                {sleepRemainingSec !== null && (
                  <span className="text-[#C59B38] font-mono-num tabular-nums inline-flex items-center gap-1">
                    <Moon className="w-3.5 h-3.5" />
                    취침 {formatClock(sleepRemainingSec)}
                  </span>
                )}
              </div>
              <h1 className="mt-2 font-serif-kr text-2xl sm:text-3xl font-bold text-white">
                {targetBook.title}
              </h1>
              <p className="mt-1.5 text-sm text-slate-300">
                {targetBook.author} · 낭독 {targetBook.narrator}
              </p>
              {currentChapter && (
                <p className="mt-1 text-xs text-[#C59B38]">{currentChapter.title}</p>
              )}
            </div>

            {audioError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-950/70 border border-rose-400/40 px-4 py-3 text-xs text-rose-100"
              >
                {audioError}
              </div>
            )}

            {/* Real-time Point Earning Box (Requirement 7-4) */}
            <div className="grid grid-cols-3 gap-3 rounded-2xl bg-white/10 border border-white/10 p-4">
              <div>
                <p className="text-[11px] text-slate-300">현재 적립 포인트</p>
                <p className="mt-1 font-mono-num text-base sm:text-lg font-bold text-[#C59B38] tabular-nums">
                  {displayEarnedPoints.toLocaleString()} P
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-300">이번 작품 청취 시간</p>
                <p className="mt-1 font-mono-num text-base sm:text-lg font-bold text-white tabular-nums">
                  {formatListeningHoursMinutes(displayListenedSeconds)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-300">다음 {pointsPerMinute}P 적립까지</p>
                <p className="mt-1 font-mono-num text-base sm:text-lg font-bold text-[#10B981] tabular-nums">
                  {displayNextPointSec}초
                </p>
              </div>
            </div>

            {/* Locked Read-only Progress Bar (Anti-Abuse) */}
            <div className="space-y-2">
              <div
                role="progressbar"
                aria-label="재생 진행률 (임의 조작 불가)"
                aria-valuemin={0}
                aria-valuemax={targetBook.duration}
                aria-valuenow={displayPos}
                aria-readonly="true"
                className="relative w-full h-2.5 rounded-full bg-white/15 overflow-hidden pointer-events-none select-none"
              >
                <div
                  className="absolute inset-y-0 left-0 bg-white/25 rounded-full transition-[width] duration-200"
                  style={{ width: `${maxReachedPct}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-[#C59B38] rounded-full transition-[width] duration-150"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-slate-300 font-mono-num tabular-nums">
                <span>{formatClock(displayPos)}</span>
                <span>{formatClock(targetBook.duration)}</span>
              </div>
              <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <Lock className="w-3 h-3 shrink-0 text-[#C59B38]" />
                <span>어뷰징 방지를 위해 재생바 직접 조작이 제한되며, 청취한 구간 내에서만 이동할 수 있습니다.</span>
              </p>
            </div>

            {/* Primary Playback Controls */}
            <div className="flex items-center justify-center gap-6">
              <button
                type="button"
                onClick={() => skipBy(-30)}
                disabled={displayPos <= 0}
                aria-label="30초 뒤로 이동"
                className="min-w-[52px] min-h-[52px] rounded-2xl bg-white/10 hover:bg-white/20 disabled:opacity-40 disabled:cursor-not-allowed flex flex-col items-center justify-center text-white transition-colors"
              >
                <RotateCcw className="w-5 h-5" />
                <span className="text-[10px] mt-0.5 tabular-nums">30초</span>
              </button>

              <button
                type="button"
                onClick={() => void togglePlayPause()}
                aria-label={isPlaying ? '일시정지' : '재생'}
                className="w-16 h-16 rounded-full bg-[#C59B38] hover:bg-[#D4AD4C] text-[#122338] flex items-center justify-center shadow-lg transition-transform active:scale-95"
              >
                {isPlaying ? <Pause className="w-7 h-7 fill-current" /> : <Play className="w-7 h-7 fill-current ml-0.5" />}
              </button>

              <button
                type="button"
                onClick={() => skipBy(30)}
                disabled={!canSkipForward}
                title={canSkipForward ? '30초 앞으로 이동' : '미청취 구간 앞으로 이동 할 수 없습니다'}
                aria-label="30초 앞으로 이동"
                className="min-w-[52px] min-h-[52px] rounded-2xl bg-white/10 hover:bg-white/20 disabled:opacity-35 disabled:cursor-not-allowed flex flex-col items-center justify-center text-white transition-colors"
              >
                <RotateCw className="w-5 h-5" />
                <span className="text-[10px] mt-0.5 tabular-nums">30초</span>
              </button>
            </div>

            {/* Secondary Controls: Speed, Bookmark, Sleep Timer */}
            <div className="grid grid-cols-3 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowSpeedModal(true)}
                className="min-h-[46px] rounded-xl bg-white/10 hover:bg-white/15 px-3 flex items-center justify-center gap-2 text-xs font-medium text-white"
              >
                <Gauge className="w-4 h-4 text-[#C59B38]" />
                <span className="tabular-nums">{playbackRate.toFixed(2).replace(/\.00$/, '.0')}배속</span>
              </button>

              <button
                type="button"
                onClick={() => void handleAddBookmark()}
                disabled={savingBm}
                className="min-h-[46px] rounded-xl bg-white/10 hover:bg-white/15 px-3 flex items-center justify-center gap-2 text-xs font-medium text-white"
              >
                <BookmarkIcon className="w-4 h-4 text-[#10B981]" />
                <span>책갈피 등록</span>
              </button>

              <button
                type="button"
                onClick={() => setShowSleepModal(true)}
                className="min-h-[46px] rounded-xl bg-white/10 hover:bg-white/15 px-3 flex items-center justify-center gap-2 text-xs font-medium text-white"
              >
                <Clock className="w-4 h-4 text-[#C59B38]" />
                <span>{sleepTimerMode ? '타이머 켜짐' : '취침 타이머'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {bmFeedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
          {bmFeedback}
        </div>
      )}

      {/* Bookmarks Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-bold text-[#122338]">이 작품의 책갈피 ({bookBookmarks.length})</h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={bookmarkNote}
              onChange={(e) => setBookmarkNote(e.target.value)}
              maxLength={120}
              placeholder="책갈피 메모 입력 (선택)"
              className="flex-1 sm:w-56 min-h-[40px] rounded-xl border border-slate-300 px-3 text-xs text-slate-900"
            />
            <button
              type="button"
              onClick={() => void handleAddBookmark()}
              disabled={savingBm}
              className="min-h-[40px] px-4 rounded-xl bg-[#122338] text-white text-xs font-semibold hover:bg-[#1D3557] whitespace-nowrap"
            >
              현재 위치 저장
            </button>
          </div>
        </div>

        {bookBookmarks.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">
            등록된 책갈피가 없습니다. 기억하고 싶은 구절에서 책갈피를 눌러 저장해 보세요.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {bookBookmarks.map((bm) => (
              <div key={bm.bookmarkId} className="py-3 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => seekTo(bm.playbackPosition)}
                  className="flex-1 text-left min-h-[44px] flex items-center gap-3 hover:text-[#122338]"
                >
                  <span className="font-mono-num text-xs font-bold text-[#122338] bg-slate-100 px-2.5 py-1 rounded-lg tabular-nums">
                    {formatClock(bm.playbackPosition)}
                  </span>
                  <span className="text-sm text-slate-700 truncate">{bm.note || '저장된 위치'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void deleteBookmarkRecord(bm.bookmarkId)}
                  aria-label="책갈피 삭제"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Speed Modal */}
      {showSpeedModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#122338]">재생 배속 선택</h3>
              <button
                onClick={() => setShowSpeedModal(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500 mb-3">
              배속을 변경해도 포인트는 실제 청취 경과 시간(1분당 10P) 기준으로 적립됩니다.
            </p>
            <div className="grid grid-cols-3 gap-2">
              {SPEED_OPTIONS.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => {
                    setPlaybackRate(rate);
                    setShowSpeedModal(false);
                  }}
                  className={`min-h-[46px] rounded-xl text-sm font-semibold tabular-nums border transition-colors ${
                    playbackRate === rate
                      ? 'bg-[#122338] text-white border-[#122338]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Sleep Timer Modal */}
      {showSleepModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#122338]">취침 타이머 설정</h3>
              <button
                onClick={() => setShowSleepModal(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2">
              {(
                [
                  { mode: 15, label: '15분 후 일시정지' },
                  { mode: 30, label: '30분 후 일시정지' },
                  { mode: 45, label: '45분 후 일시정지' },
                  { mode: 60, label: '60분 후 일시정지' },
                  { mode: 'chapter', label: '현재 챕터 종료 시 일시정지' },
                ] as { mode: SleepTimerMode; label: string }[]
              ).map((item) => (
                <button
                  key={String(item.mode)}
                  type="button"
                  onClick={() => {
                    setSleepTimer(item.mode);
                    setShowSleepModal(false);
                  }}
                  className={`w-full min-h-[46px] px-4 rounded-xl text-sm font-medium text-left border transition-colors ${
                    sleepTimerMode === item.mode
                      ? 'bg-[#122338] text-white border-[#122338]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}

              {sleepTimerMode !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setSleepTimer(null);
                    setShowSleepModal(false);
                  }}
                  className="w-full min-h-[46px] px-4 rounded-xl text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100"
                >
                  취침 타이머 취소
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
