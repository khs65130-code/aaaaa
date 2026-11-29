import React from 'react';
import { Bookmark, ChevronRight, Coins, Play, Lock, CheckCircle2 } from 'lucide-react';
import { useAudioPlayer } from '../contexts/AudioPlayerContext';
import { useLibrary } from '../contexts/LibraryContext';
import { toggleBookBookmark } from '../lib/libraryService';
import { Audiobook } from '../types/library';
import { formatDurationMinutes, formatClock } from '../utils/formatters';
import { BookCover } from './BookCover';

interface HomeViewProps {
  onSelectBook: (audiobookId: string) => void;
  onPlayBook: (book: Audiobook) => void;
  onGoCharge: () => void;
  onGoCatalog: (filter: 'all' | 'free' | 'paid') => void;
  onGoPoints: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  onSelectBook,
  onPlayBook,
  onGoCharge,
  onGoCatalog,
  onGoPoints,
}) => {
  const {
    authUser,
    userProfile,
    freeAudiobooks,
    paidAudiobooks,
    audiobooks,
    histories,
    bookmarks,
    isBookUnlocked,
    isBookBookmarked,
    getBookHistory,
  } = useLibrary();
  const { currentBook, isPlaying } = useAudioPlayer();

  const handleToggleBookmark = (book: Audiobook) => {
    if (!authUser) return;
    const existingIds = bookmarks
      .filter((bm) => bm.audiobookId === book.audiobookId)
      .map((bm) => bm.bookmarkId);
    const hist = getBookHistory(book.audiobookId);
    void toggleBookBookmark({
      uid: authUser.uid,
      audiobook: book,
      existingBookmarkIds: existingIds,
      playbackPosition: hist?.lastPosition ?? 0,
    });
  };

  const recentHistories = histories.slice(0, 4);
  const currentPoints = userProfile?.currentPoints ?? 0;
  const todayPoints = userProfile?.todayEarnedPoints ?? 0;

  return (
    <div className="space-y-8">
      {/* Greeting & Wallet Banner */}
      <section className="rounded-3xl bg-[#122338] text-white p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div>
            <p className="text-sm text-slate-300">
              안녕하세요, <strong className="text-white font-semibold">{userProfile?.nickname || '회원'}</strong>님! 반갑습니다.
            </p>
            <h1 className="mt-2 font-serif-kr text-2xl sm:text-3xl font-bold tracking-tight [text-wrap:balance]">
              오늘도 오디오북과 함께 포인트를 모아보세요
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-slate-300">
              오디오북 청취 시 1분당 10P 적립 · 무료 도서 5선 자유 청취 가능
            </p>
          </div>

          <div className="rounded-2xl bg-white/10 border border-white/15 p-5 sm:min-w-[300px]">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>현재 보유 포인트</span>
              <span className="text-[#10B981] font-medium tabular-nums">오늘 +{todayPoints.toLocaleString()} P</span>
            </div>
            <div className="mt-1.5 flex items-baseline justify-between gap-4">
              <span className="font-mono-num text-2xl sm:text-3xl font-bold text-[#C59B38] tabular-nums">
                {currentPoints.toLocaleString('ko-KR')} P
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={onGoPoints}
                  className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors whitespace-nowrap"
                >
                  내역
                </button>
                <button
                  onClick={onGoCharge}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#C59B38] hover:bg-[#D4AD4C] text-xs font-semibold text-[#122338] transition-colors whitespace-nowrap"
                >
                  충전하기
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Free Audiobooks 5 */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-serif-kr text-xl font-bold text-[#122338]">무료 오디오북 5선</h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              가입 회원 누구나 결제 없이 바로 청취하고 1분당 10P를 적립할 수 있습니다.
            </p>
          </div>
          <button
            onClick={() => onGoCatalog('free')}
            className="inline-flex items-center gap-1 text-sm font-medium text-[#122338] hover:underline min-h-[40px] whitespace-nowrap shrink-0"
          >
            전체 보기
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {freeAudiobooks.slice(0, 5).map((book) => {
            const isActivePlaying = currentBook?.audiobookId === book.audiobookId && isPlaying;
            const bookmarked = isBookBookmarked(book.audiobookId);
            return (
              <article
                key={book.audiobookId}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onSelectBook(book.audiobookId)}
                  className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#122338]"
                >
                  <BookCover book={book} className="w-full aspect-[3/4]" />
                </button>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-1 text-xs text-emerald-700 font-semibold">
                      <div className="flex items-center gap-1.5">
                        <span>무료 이용</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-500 font-normal tabular-nums">
                          {formatDurationMinutes(book.duration)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleBookmark(book)}
                        aria-label={bookmarked ? `${book.title} 책갈피 해제` : `${book.title} 책갈피 체크`}
                        className="p-1.5 -mr-1.5 rounded-lg text-slate-400 hover:text-[#C59B38] hover:bg-slate-50"
                      >
                        <Bookmark className={`w-4 h-4 ${bookmarked ? 'fill-[#C59B38] text-[#C59B38]' : ''}`} />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectBook(book.audiobookId)}
                      className="mt-1.5 text-left font-bold text-sm text-[#122338] hover:underline line-clamp-2"
                    >
                      {book.title}
                    </button>
                    <p className="mt-1 text-xs text-slate-500 truncate">
                      {book.author} · 낭독 {book.narrator}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onPlayBook(book)}
                    className={`mt-4 w-full min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                      isActivePlaying
                        ? 'bg-emerald-700 text-white'
                        : 'bg-[#122338] text-white hover:bg-[#1D3557]'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    {isActivePlaying ? '재생 중' : '재생하기'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Recently Listened */}
      {recentHistories.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif-kr text-xl font-bold text-[#122338]">최근 청취한 오디오북</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recentHistories.map((hist) => {
              const book = audiobooks.find((b) => b.audiobookId === hist.audiobookId);
              if (!book) return null;
              const pct = Math.min(100, Math.round((hist.lastPosition / book.duration) * 100));
              return (
                <div
                  key={hist.historyId}
                  className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-4"
                >
                  <BookCover book={book} className="w-16 h-20 rounded-xl shrink-0" />
                  <div className="flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectBook(book.audiobookId)}
                      className="text-sm font-bold text-[#122338] truncate block hover:underline text-left w-full"
                    >
                      {book.title}
                    </button>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      이어 듣기 {formatClock(hist.lastPosition)} / {formatClock(book.duration)} · 적립 {hist.earnedPoints}P
                    </p>
                    <div className="mt-2 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-[#10B981]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPlayBook(book)}
                    aria-label={`${book.title} 이어 듣기`}
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-[#122338] text-white flex items-center justify-center hover:bg-[#1D3557] shrink-0"
                  >
                    <Play className="w-4 h-4 fill-current" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Paid Point Audiobooks */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-serif-kr text-xl font-bold text-[#122338]">포인트로 구매 가능한 오디오북</h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              청취로 모은 포인트 또는 충전 포인트로 구매하여 영구 소장하세요.
            </p>
          </div>
          <button
            onClick={() => onGoCatalog('paid')}
            className="inline-flex items-center gap-1 text-sm font-medium text-[#122338] hover:underline min-h-[40px] whitespace-nowrap shrink-0"
          >
            전체 보기
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {paidAudiobooks.slice(0, 5).map((book) => {
            const unlocked = isBookUnlocked(book);
            const bookmarked = isBookBookmarked(book.audiobookId);
            const hist = getBookHistory(book.audiobookId);
            return (
              <article
                key={book.audiobookId}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onSelectBook(book.audiobookId)}
                  className="text-left"
                >
                  <BookCover book={book} className="w-full aspect-[3/4]" />
                </button>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-1 text-xs font-semibold">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {unlocked ? (
                          <span className="text-emerald-700 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            소장 중
                          </span>
                        ) : (
                          <span className="text-[#9A741B] inline-flex items-center gap-1 tabular-nums">
                            <Coins className="w-3.5 h-3.5" />
                            {book.pointPrice.toLocaleString()} P
                          </span>
                        )}
                        <span aria-hidden="true" className="text-slate-400">·</span>
                        <span className="text-slate-500 font-normal tabular-nums">
                          {formatDurationMinutes(book.duration)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleBookmark(book)}
                        aria-label={bookmarked ? `${book.title} 책갈피 해제` : `${book.title} 책갈피 체크`}
                        className="p-1.5 -mr-1.5 rounded-lg text-slate-400 hover:text-[#C59B38] hover:bg-slate-50 shrink-0"
                      >
                        <Bookmark className={`w-4 h-4 ${bookmarked ? 'fill-[#C59B38] text-[#C59B38]' : ''}`} />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectBook(book.audiobookId)}
                      className="mt-1.5 text-left font-bold text-sm text-[#122338] hover:underline line-clamp-2"
                    >
                      {book.title}
                    </button>
                    <p className="mt-1 text-xs text-slate-500 truncate">
                      {book.author} · 낭독 {book.narrator}
                    </p>
                    {hist && (
                      <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                        누적 적립 {hist.earnedPoints}P
                      </p>
                    )}
                  </div>

                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => onPlayBook(book)}
                      className="mt-4 w-full min-h-[44px] rounded-xl bg-[#122338] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#1D3557]"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      재생하기
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectBook(book.audiobookId)}
                      className="mt-4 w-full min-h-[44px] rounded-xl border border-[#C59B38] bg-[#FFFBEB] text-[#7A5B12] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#FEF3C7]"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      {book.pointPrice.toLocaleString()}P 구매하기
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
