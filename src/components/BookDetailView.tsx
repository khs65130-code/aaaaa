import React, { useState } from 'react';
import {
  ArrowLeft,
  Bookmark as BookmarkIcon,
  CheckCircle2,
  Coins,
  Headphones,
  Lock,
  Play,
  Volume2,
} from 'lucide-react';
import { useLibrary } from '../contexts/LibraryContext';
import { purchaseAudiobookWithPoints, toggleBookBookmark } from '../lib/libraryService';
import { Audiobook } from '../types/library';
import { formatClock, formatDurationMinutes } from '../utils/formatters';
import { BookCover } from './BookCover';

interface BookDetailViewProps {
  audiobookId: string;
  onBack: () => void;
  onPlayBook: (book: Audiobook, startPos?: number) => void;
  onGoCharge: () => void;
  onGoLibrary?: (tab?: 'purchased' | 'bookmarks') => void;
}

export const BookDetailView: React.FC<BookDetailViewProps> = ({
  audiobookId,
  onBack,
  onPlayBook,
  onGoCharge,
  onGoLibrary,
}) => {
  const {
    authUser,
    userProfile,
    audiobooks,
    bookmarks,
    isBookUnlocked,
    isBookBookmarked,
    getBookHistory,
    pushNotification,
  } = useLibrary();

  const [showPurchaseModal, setShowPurchaseModal] = useState(false);
  const [purchasing, setPurchasing] = useState(false);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);
  const [insufficientModal, setInsufficientModal] = useState(false);
  const [purchaseDoneMsg, setPurchaseDoneMsg] = useState<string | null>(null);
  const [togglingBm, setTogglingBm] = useState(false);

  const book = audiobooks.find((b) => b.audiobookId === audiobookId);
  if (!book) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
        <p className="text-sm text-slate-600">요청하신 오디오북을 찾을 수 없습니다.</p>
        <button
          onClick={onBack}
          className="mt-4 min-h-[44px] px-5 rounded-xl bg-[#122338] text-white text-sm font-medium"
        >
          돌아가기
        </button>
      </div>
    );
  }

  const unlocked = isBookUnlocked(book);
  const bookmarked = isBookBookmarked(book.audiobookId);
  const bookBookmarkIds = bookmarks
    .filter((bm) => bm.audiobookId === book.audiobookId)
    .map((bm) => bm.bookmarkId);
  const hist = getBookHistory(book.audiobookId);
  const currentPoints = userProfile?.currentPoints ?? 0;

  const handleToggleBookmark = async () => {
    if (!authUser) return;
    setTogglingBm(true);
    try {
      const added = await toggleBookBookmark({
        uid: authUser.uid,
        audiobook: book,
        existingBookmarkIds: bookBookmarkIds,
        playbackPosition: hist?.lastPosition ?? 0,
      });
      pushNotification(
        added ? '책갈피 추가' : '책갈피 해제',
        added
          ? `'${book.title}' 작품이 내 서재 책갈피 목록에 추가되었습니다.`
          : `'${book.title}' 책갈피를 해제했습니다.`,
      );
    } finally {
      setTogglingBm(false);
    }
  };

  const handleConfirmPurchase = async () => {
    if (!authUser) return;
    setPurchaseError(null);

    if (currentPoints < book.pointPrice) {
      setShowPurchaseModal(false);
      setInsufficientModal(true);
      return;
    }

    setPurchasing(true);
    try {
      await purchaseAudiobookWithPoints(authUser.uid, book);
      setShowPurchaseModal(false);
      setPurchaseDoneMsg(`'${book.title}' 구매가 완료되어 내 서재에 등록되었습니다.`);
      pushNotification('오디오북 구매 완료', `${book.title} (${book.pointPrice}P 사용)`);
    } catch (err) {
      if (err instanceof Error && err.message === 'INSUFFICIENT_POINTS') {
        setShowPurchaseModal(false);
        setInsufficientModal(true);
      } else {
        setPurchaseError(err instanceof Error ? err.message : '구매 처리 중 오류가 발생했습니다.');
      }
    } finally {
      setPurchasing(false);
    }
  };

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#122338] min-h-[44px]"
      >
        <ArrowLeft className="w-4 h-4" />
        목록으로 돌아가기
      </button>

      {purchaseDoneMsg && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{purchaseDoneMsg}</span>
          </div>
          {onGoLibrary && (
            <button
              type="button"
              onClick={() => onGoLibrary('purchased')}
              className="min-h-[36px] px-3.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 whitespace-nowrap"
            >
              구매한 오디오북 보기
            </button>
          )}
        </div>
      )}

      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-4">
            <BookCover book={book} className="w-full max-w-[280px] mx-auto aspect-[3/4] rounded-2xl shadow-sm" />
          </div>

          <div className="md:col-span-8 space-y-5">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>{book.category}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">총 재생시간 {formatDurationMinutes(book.duration)}</span>
                <span aria-hidden="true">·</span>
                {book.isFree ? (
                  <span className="text-emerald-700 font-semibold">무료 이용</span>
                ) : unlocked ? (
                  <span className="text-emerald-700 font-semibold">구매 완료 · 내 서재 소장</span>
                ) : (
                  <span className="text-[#9A741B] font-semibold tabular-nums">
                    판매 포인트 {book.pointPrice.toLocaleString()} P
                  </span>
                )}
              </div>

              <h1 className="mt-2 font-serif-kr text-2xl sm:text-3xl font-bold text-[#122338]">
                {book.title}
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                저자 <strong className="text-slate-900">{book.author}</strong>
                <span className="mx-2 text-slate-300">|</span>
                낭독 <strong className="text-slate-900">{book.narrator}</strong>
              </p>
            </div>

            <p className="text-sm sm:text-base text-slate-700 leading-relaxed">{book.description}</p>

            {/* Audio Attachment Connection Status (Requirement 12-3) */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-600 flex items-center gap-2.5">
              <Volume2 className="w-4 h-4 text-[#122338] shrink-0" />
              <span>
                {book.audioStatus === 'attached'
                  ? '전용 낭독 음원 파일이 연결되어 있습니다.'
                  : '테스트용 오디오 스트림이 연결되어 있습니다. (관리자 화면에서 실제 MP3/M4A 음원으로 교체 가능)'}
              </span>
            </div>

            {hist && (
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 px-4 py-3 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
                <span>
                  마지막 청취 위치: <strong className="tabular-nums">{formatClock(hist.lastPosition)}</strong>
                </span>
                <span className="tabular-nums">
                  이 작품 누적 적립: <strong>{hist.earnedPoints} P</strong>
                </span>
              </div>
            )}

            {/* Primary CTA */}
            <div className="pt-2 flex flex-col sm:flex-row gap-3">
              {unlocked ? (
                <button
                  type="button"
                  onClick={() => onPlayBook(book)}
                  className="flex-1 min-h-[50px] rounded-xl bg-[#122338] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#1D3557] transition-colors"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {hist && hist.lastPosition > 0 && hist.lastPosition < book.duration - 3
                    ? `이어 듣기 (${formatClock(hist.lastPosition)})`
                    : '오디오북 재생하기'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (currentPoints < book.pointPrice) {
                      setInsufficientModal(true);
                    } else {
                      setShowPurchaseModal(true);
                    }
                  }}
                  className="flex-1 min-h-[50px] rounded-xl bg-[#C59B38] text-[#122338] text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#D4AD4C] transition-colors"
                >
                  <Coins className="w-4 h-4" />
                  {book.pointPrice.toLocaleString()}P로 구매하기 (보유 {currentPoints.toLocaleString()}P)
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleToggleBookmark()}
                disabled={togglingBm}
                className={`min-h-[50px] px-4 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                  bookmarked
                    ? 'bg-[#FFFBEB] border-[#C59B38] text-[#7A5B12]'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <BookmarkIcon className={`w-4 h-4 ${bookmarked ? 'fill-[#C59B38] text-[#C59B38]' : ''}`} />
                {bookmarked ? '책갈피 저장됨' : '책갈피 체크'}
              </button>
            </div>
          </div>
        </div>

        {/* Chapters List */}
        {book.chapters && book.chapters.length > 0 && (
          <div className="mt-8 pt-6 border-t border-slate-200">
            <h2 className="text-base font-bold text-[#122338] mb-3 flex items-center gap-2">
              <Headphones className="w-4 h-4 text-[#122338]" />
              목차 및 챕터
            </h2>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
              {book.chapters.map((ch) => {
                const maxListenedPos = hist?.completed ? book.duration : (hist?.lastPosition ?? 0);
                const chapterReachable = unlocked && (ch.index === 1 || ch.startSec <= maxListenedPos);
                return (
                  <button
                    key={ch.index}
                    type="button"
                    disabled={!chapterReachable}
                    onClick={() => onPlayBook(book, ch.startSec)}
                    className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50 disabled:opacity-55 disabled:cursor-not-allowed transition-colors"
                  >
                    <span className="text-sm font-medium text-slate-800">{ch.title}</span>
                    <span className="text-xs text-slate-500 font-mono-num tabular-nums flex items-center gap-2">
                      {formatClock(ch.startSec)} ~ {formatClock(ch.endSec)}
                      {!chapterReachable && <Lock className="w-3.5 h-3.5 text-slate-400" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Purchase Confirmation Modal */}
      {showPurchaseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
            <h3 className="text-lg font-bold text-[#122338]">오디오북 구매 확인</h3>
            <p className="mt-2 text-sm text-slate-600">
              <strong>{book.title}</strong> 작품을 포인트로 구매하시겠습니까? 구매 후 내 서재에서
              기간 제한 없이 반복 청취할 수 있습니다.
            </p>

            <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">현재 보유 포인트</span>
                <span className="font-semibold tabular-nums">{currentPoints.toLocaleString()} P</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">차감 포인트</span>
                <span className="font-semibold text-rose-600 tabular-nums">
                  -{book.pointPrice.toLocaleString()} P
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between">
                <span className="font-semibold text-[#122338]">구매 후 잔액</span>
                <span className="font-bold text-[#122338] tabular-nums">
                  {(currentPoints - book.pointPrice).toLocaleString()} P
                </span>
              </div>
            </div>

            {purchaseError && (
              <p className="mt-3 text-xs text-rose-600">{purchaseError}</p>
            )}

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => setShowPurchaseModal(false)}
                disabled={purchasing}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmPurchase()}
                disabled={purchasing}
                className="flex-1 min-h-[44px] rounded-xl bg-[#122338] text-white text-sm font-semibold hover:bg-[#1D3557] disabled:opacity-60"
              >
                {purchasing ? '구매 처리 중...' : '구매 확정'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Insufficient Points Modal */}
      {insufficientModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
            <h3 className="text-lg font-bold text-[#122338]">포인트가 부족합니다</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              이 작품을 구매하려면 <strong>{book.pointPrice.toLocaleString()} P</strong>가 필요하지만
              현재 보유 포인트는 <strong>{currentPoints.toLocaleString()} P</strong>입니다.
              무료 오디오북을 청취해 포인트를 모으거나 포인트 충전을 이용해 주세요.
            </p>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => setInsufficientModal(false)}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                닫기
              </button>
              <button
                type="button"
                onClick={() => {
                  setInsufficientModal(false);
                  onGoCharge();
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-[#C59B38] text-[#122338] text-sm font-bold hover:bg-[#D4AD4C]"
              >
                포인트 충전하기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
