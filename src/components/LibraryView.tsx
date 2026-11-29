import React, { useState } from 'react';
import { Bookmark as BookmarkIcon, CheckCircle2, Play, Trash2 } from 'lucide-react';
import { useLibrary } from '../contexts/LibraryContext';
import { deleteBookmarkRecord } from '../lib/libraryService';
import { Audiobook } from '../types/library';
import { formatClock, formatDurationMinutes, formatListeningHoursMinutes } from '../utils/formatters';
import { BookCover } from './BookCover';

export type ShelfTab = 'free' | 'purchased' | 'recent' | 'resume' | 'bookmarks' | 'completed';

interface LibraryViewProps {
  initialTab?: ShelfTab;
  onSelectBook: (audiobookId: string) => void;
  onPlayBook: (book: Audiobook, startPosition?: number) => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  initialTab,
  onSelectBook,
  onPlayBook,
}) => {
  const { freeAudiobooks, audiobooks, purchases, histories, bookmarks, getBookHistory } =
    useLibrary();

  const purchasedBooks = audiobooks.filter((b) =>
    purchases.some((p) => p.audiobookId === b.audiobookId && p.status === 'completed'),
  );

  const recentBooks = histories
    .map((h) => audiobooks.find((b) => b.audiobookId === h.audiobookId))
    .filter((b): b is Audiobook => Boolean(b));

  // 이어듣기: 이용했던 모든 작품을 이용 위치까지 표시하고 이어들을 수 있도록 전체 청취 기록 노출
  const resumeBooks = recentBooks;

  const completedBooks = histories
    .filter((h) => h.completed)
    .map((h) => audiobooks.find((b) => b.audiobookId === h.audiobookId))
    .filter((b): b is Audiobook => Boolean(b));

  const [tab, setTab] = useState<ShelfTab>(
    () => initialTab || (histories.length > 0 ? 'recent' : purchasedBooks.length > 0 ? 'purchased' : 'free'),
  );

  const shelfTabs: { key: ShelfTab; label: string; count: number }[] = [
    { key: 'recent', label: '최근 청취 작품', count: recentBooks.length },
    { key: 'resume', label: '이어 듣기', count: resumeBooks.length },
    { key: 'bookmarks', label: '책갈피 목록', count: bookmarks.length },
    { key: 'completed', label: '청취 완료 작품', count: completedBooks.length },
    { key: 'purchased', label: '구매한 오디오북', count: purchasedBooks.length },
    { key: 'free', label: '무료 오디오북', count: freeAudiobooks.length },
  ];

  const renderBookList = (books: Audiobook[], emptyMsg: string, mode: ShelfTab) => {
    if (books.length === 0) {
      return (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          {emptyMsg}
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {books.map((book) => {
          const hist = getBookHistory(book.audiobookId);
          const pos = hist?.lastPosition ?? 0;
          const pct = Math.min(100, Math.round((pos / book.duration) * 100));
          const isFinishedPos = pos >= book.duration - 3;
          const startPos = mode === 'completed' || isFinishedPos ? 0 : pos;

          return (
            <div
              key={book.audiobookId}
              className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-4"
            >
              <button type="button" onClick={() => onSelectBook(book.audiobookId)} className="shrink-0">
                <BookCover book={book} className="w-20 h-28 rounded-xl" />
              </button>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span>{book.isFree ? '무료' : '구매 소장'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatDurationMinutes(book.duration)}</span>
                  {hist?.completed && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-700 font-semibold">청취 완료</span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onSelectBook(book.audiobookId)}
                  className="mt-1 text-left text-sm sm:text-base font-bold text-[#122338] hover:underline truncate block w-full"
                >
                  {book.title}
                </button>
                <p className="text-xs text-slate-500 truncate mt-0.5">
                  {book.author} · 낭독 {book.narrator}
                </p>

                <div className="mt-2.5 space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>
                      {mode === 'resume' ? `이용한 위치 ${pct}%` : `진행률 ${pct}%`}
                      {hist && hist.actualListeningSeconds > 0
                        ? ` · 청취 ${formatListeningHoursMinutes(hist.actualListeningSeconds)}`
                        : ''}
                    </span>
                    <span className="font-mono-num">
                      {formatClock(pos)} / {formatClock(book.duration)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-[#10B981]" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-emerald-700 font-medium tabular-nums">
                    적립 {hist?.earnedPoints ?? 0} P
                  </span>
                  <button
                    type="button"
                    onClick={() => onPlayBook(book, startPos)}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#122338] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#1D3557] whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    {mode === 'completed' || isFinishedPos
                      ? '다시 듣기'
                      : pos > 0
                        ? `${formatClock(pos)} 이어 듣기`
                        : '재생'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif-kr text-2xl font-bold text-[#122338]">내 서재</h1>
        <p className="text-sm text-slate-500 mt-1">
          소장 중인 오디오북, 청취 진행률, 책갈피를 한곳에서 관리하세요.
        </p>
      </div>

      {/* 6 Menu Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {shelfTabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border tabular-nums ${
              tab === item.key
                ? 'bg-[#122338] text-white border-[#122338]'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
            }`}
          >
            {item.label} ({item.count})
          </button>
        ))}
      </div>

      {tab === 'free' &&
        renderBookList(freeAudiobooks, '이용 가능한 무료 오디오북이 없습니다.', 'free')}
      {tab === 'purchased' &&
        renderBookList(purchasedBooks, '아직 포인트로 구매한 오디오북이 없습니다.', 'purchased')}
      {tab === 'recent' &&
        renderBookList(recentBooks, '최근 청취한 오디오북이 없습니다.', 'recent')}
      {tab === 'resume' &&
        renderBookList(resumeBooks, '이용했던 오디오북이 아직 없습니다.', 'resume')}
      {tab === 'completed' &&
        (completedBooks.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
            <CheckCircle2 className="w-6 h-6 text-slate-400" />
            <span>청취를 완료한 오디오북이 아직 없습니다.</span>
          </div>
        ) : (
          renderBookList(completedBooks, '', 'completed')
        ))}

      {tab === 'bookmarks' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          {bookmarks.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
              <BookmarkIcon className="w-6 h-6 text-slate-400" />
              <span>저장된 책갈피가 없습니다. 도서 카드나 상세 화면, 플레이어에서 책갈피를 체크해 보세요.</span>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {bookmarks.map((bm) => {
                const book = audiobooks.find((b) => b.audiobookId === bm.audiobookId);
                return (
                  <div key={bm.bookmarkId} className="p-4 sm:px-6 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      {book && (
                        <button
                          type="button"
                          onClick={() => onSelectBook(book.audiobookId)}
                          className="shrink-0"
                        >
                          <BookCover book={book} className="w-12 h-16 rounded-lg" />
                        </button>
                      )}
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => book && onSelectBook(book.audiobookId)}
                          className="text-sm font-bold text-[#122338] truncate block text-left w-full hover:underline"
                        >
                          {bm.audiobookTitle}
                        </button>
                        {book && (
                          <p className="text-[11px] text-slate-500 truncate">
                            {book.author} · 낭독 {book.narrator}
                          </p>
                        )}
                        <p className="text-xs text-slate-600 mt-1 truncate">
                          저장 위치 <strong className="font-mono-num text-[#122338]">{formatClock(bm.playbackPosition)}</strong>
                          {bm.note ? ` · ${bm.note}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {book && (
                        <button
                          type="button"
                          onClick={() => onPlayBook(book, bm.playbackPosition)}
                          className="min-h-[40px] px-3.5 rounded-xl bg-[#122338] text-white text-xs font-semibold hover:bg-[#1D3557] whitespace-nowrap"
                        >
                          이어 듣기
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void deleteBookmarkRecord(bm.bookmarkId)}
                        aria-label="책갈피 삭제"
                        className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
