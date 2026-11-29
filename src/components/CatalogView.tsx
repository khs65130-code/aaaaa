import React, { useMemo, useState } from 'react';
import { Bookmark, CheckCircle2, Coins, Lock, Play, Search } from 'lucide-react';
import { useLibrary } from '../contexts/LibraryContext';
import { toggleBookBookmark } from '../lib/libraryService';
import { Audiobook } from '../types/library';
import { formatDurationMinutes } from '../utils/formatters';
import { BookCover } from './BookCover';

interface CatalogViewProps {
  initialFilter?: 'all' | 'free' | 'paid';
  onSelectBook: (audiobookId: string) => void;
  onPlayBook: (book: Audiobook) => void;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  initialFilter = 'all',
  onSelectBook,
  onPlayBook,
}) => {
  const { authUser, audiobooks, bookmarks, isBookUnlocked, isBookBookmarked, getBookHistory } = useLibrary();
  const [filter, setFilter] = useState<'all' | 'free' | 'paid'>(initialFilter);
  const [category, setCategory] = useState<string>('전체');
  const [search, setSearch] = useState('');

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

  const categories = useMemo(() => {
    const set = new Set<string>(['전체']);
    audiobooks.forEach((b) => set.add(b.category));
    return Array.from(set);
  }, [audiobooks]);

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return audiobooks.filter((b) => {
      if (filter === 'free' && !b.isFree) return false;
      if (filter === 'paid' && b.isFree) return false;
      if (category !== '전체' && b.category !== category) return false;
      if (
        q &&
        !b.title.toLowerCase().includes(q) &&
        !b.author.toLowerCase().includes(q) &&
        !b.narrator.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [audiobooks, filter, category, search]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif-kr text-2xl font-bold text-[#122338]">오디오북 도서관</h1>
        <p className="text-sm text-slate-500 mt-1">
          무료 작품과 포인트 구매 작품을 탐색하고 바로 감상하세요.
        </p>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div className="inline-flex p-1 bg-slate-200/70 rounded-xl w-full sm:w-auto">
          {[
            { key: 'all', label: '전체 작품' },
            { key: 'free', label: '무료 오디오북' },
            { key: 'paid', label: '포인트 구매' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key as 'all' | 'free' | 'paid')}
              className={`flex-1 sm:flex-initial min-h-[40px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                filter === tab.key
                  ? 'bg-white text-[#122338] shadow-sm'
                  : 'text-slate-600 hover:text-[#122338]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="제목, 저자, 낭독자 검색"
            className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#122338]"
          />
        </div>
      </div>

      {/* Category Filter Buttons */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
              category === cat
                ? 'bg-[#122338] text-white border-[#122338]'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filteredBooks.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          조건에 맞는 오디오북이 없습니다.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredBooks.map((book) => {
            const unlocked = isBookUnlocked(book);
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
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">{book.category}</span>
                      {book.isFree ? (
                        <span className="font-semibold text-emerald-700">무료 이용</span>
                      ) : unlocked ? (
                        <span className="font-semibold text-emerald-700 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          소장 중
                        </span>
                      ) : (
                        <span className="font-semibold text-[#9A741B] inline-flex items-center gap-1 tabular-nums">
                          <Coins className="w-3.5 h-3.5" />
                          {book.pointPrice.toLocaleString()} P
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectBook(book.audiobookId)}
                      className="mt-1.5 text-left font-bold text-base text-[#122338] hover:underline line-clamp-1"
                    >
                      {book.title}
                    </button>
                    <p className="mt-1 text-xs text-slate-500">
                      {book.author} · 낭독 {book.narrator} · {formatDurationMinutes(book.duration)}
                    </p>
                    <p className="mt-2 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {book.description}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectBook(book.audiobookId)}
                      className="flex-1 min-h-[44px] rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      상세 보기
                    </button>
                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => onPlayBook(book)}
                        className="flex-1 min-h-[44px] rounded-xl bg-[#122338] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#1D3557]"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        재생
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelectBook(book.audiobookId)}
                        className="flex-1 min-h-[44px] rounded-xl bg-[#C59B38] text-[#122338] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#D4AD4C]"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        구매
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleToggleBookmark(book)}
                      aria-label={isBookBookmarked(book.audiobookId) ? `${book.title} 책갈피 해제` : `${book.title} 책갈피 체크`}
                      className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
                        isBookBookmarked(book.audiobookId)
                          ? 'bg-[#FFFBEB] border-[#C59B38] text-[#C59B38]'
                          : 'bg-white border-slate-200 text-slate-400 hover:text-[#C59B38]'
                      }`}
                    >
                      <Bookmark
                        className={`w-4 h-4 ${isBookBookmarked(book.audiobookId) ? 'fill-[#C59B38]' : ''}`}
                      />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
