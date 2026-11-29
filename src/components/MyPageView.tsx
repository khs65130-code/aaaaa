import React, { useState } from 'react';
import { deleteUser, updatePassword } from 'firebase/auth';
import {
  CheckCircle2,
  ChevronRight,
  FileText,
  Headphones,
  KeyRound,
  LogOut,
  Mail,
  Play,
  ShieldCheck,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { useLibrary } from '../contexts/LibraryContext';
import { deleteUserAccountData, updateNickname } from '../lib/libraryService';
import { Audiobook } from '../types/library';
import { formatClock, formatListeningHoursMinutes } from '../utils/formatters';
import { BookCover } from './BookCover';
import { PWAInstallButton } from './PWAInstallButton';

interface MyPageViewProps {
  onGoPoints: () => void;
  onGoAdmin: () => void;
  onSelectBook: (audiobookId: string) => void;
  onPlayBook: (book: Audiobook, startPosition?: number) => void;
}

export const MyPageView: React.FC<MyPageViewProps> = ({
  onGoPoints,
  onGoAdmin,
  onSelectBook,
  onPlayBook,
}) => {
  const { authUser, userProfile, isAdmin, histories, audiobooks, signOut } = useLibrary();

  const [nicknameInput, setNicknameInput] = useState(userProfile?.nickname || '');
  const [editingNick, setEditingNick] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [showPwModal, setShowPwModal] = useState(false);
  const [legalModal, setLegalModal] = useState<'terms' | 'privacy' | null>(null);
  const [withdrawModal, setWithdrawModal] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isPasswordProvider = authUser?.providerData.some((p) => p.providerId === 'password');

  const handleSaveNickname = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser) return;
    setErrorMsg(null);
    setFeedback(null);
    try {
      await updateNickname(authUser.uid, nicknameInput);
      setEditingNick(false);
      setFeedback('닉네임이 변경되었습니다.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '닉네임 변경 중 오류가 발생했습니다.');
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser) return;
    setErrorMsg(null);
    setFeedback(null);
    if (newPassword.length < 6) {
      setErrorMsg('새 비밀번호는 6자 이상이어야 합니다.');
      return;
    }
    try {
      await updatePassword(authUser, newPassword);
      setShowPwModal(false);
      setNewPassword('');
      setFeedback('비밀번호가 성공적으로 변경되었습니다.');
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/requires-recent-login') {
        setErrorMsg('보안을 위해 다시 로그인한 후 비밀번호를 변경해 주세요.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : '비밀번호 변경에 실패했습니다.');
      }
    }
  };

  const handleWithdraw = async () => {
    if (!authUser) return;
    setErrorMsg(null);
    try {
      await deleteUserAccountData(authUser.uid);
      await deleteUser(authUser);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/requires-recent-login') {
        setWithdrawModal(false);
        setErrorMsg('보안을 위해 로그아웃 후 다시 로그인하여 회원탈퇴를 진행해 주세요.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : '회원탈퇴 처리 중 오류가 발생했습니다.');
      }
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif-kr text-2xl font-bold text-[#122338]">마이페이지</h1>
        <p className="text-sm text-slate-500 mt-1">회원정보와 계정 보안, 이용약관을 확인하세요.</p>
      </div>

      {feedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Member Info Card */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500">회원 정보</p>
            <h2 className="mt-1 text-lg font-bold text-[#122338]">
              {userProfile?.nickname || '도서관 회원'}
            </h2>
            <p className="mt-1 text-sm text-slate-600 flex items-center gap-1.5">
              <Mail className="w-4 h-4 text-slate-400" />
              {userProfile?.email || authUser?.email}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setNicknameInput(userProfile?.nickname || '');
              setEditingNick((v) => !v);
            }}
            className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 self-start sm:self-center"
          >
            {editingNick ? '취소' : '닉네임 수정'}
          </button>
        </div>

        {editingNick && (
          <form onSubmit={handleSaveNickname} className="pt-3 border-t border-slate-100 flex gap-2">
            <input
              type="text"
              value={nicknameInput}
              onChange={(e) => setNicknameInput(e.target.value)}
              maxLength={40}
              required
              placeholder="새 닉네임"
              className="flex-1 min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
            />
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl bg-[#122338] text-white text-sm font-semibold hover:bg-[#1D3557]"
            >
              저장
            </button>
          </form>
        )}

        <div className="pt-2">
          <PWAInstallButton />
        </div>
      </section>

      {/* Admin Console Entry */}
      {isAdmin && (
        <section className="bg-[#122338] text-white rounded-2xl p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-6 h-6 text-[#C59B38] shrink-0" />
            <div>
              <p className="text-sm font-bold">관리자 콘솔</p>
              <p className="text-xs text-slate-300">작품 등록/음원 연결·회원 포인트·결제 관리</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoAdmin}
            className="min-h-[42px] px-4 rounded-xl bg-[#C59B38] text-[#122338] text-xs font-bold hover:bg-[#D4AD4C] whitespace-nowrap"
          >
            관리자 열기
          </button>
        </section>
      )}

      {/* Audiobook Listening History Section (오디오북 이용내역) */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Headphones className="w-4 h-4 text-[#122338]" />
            <h2 className="text-base font-bold text-[#122338]">
              오디오북 이용내역 ({histories.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onGoPoints}
            className="text-xs font-semibold text-[#122338] hover:underline whitespace-nowrap"
          >
            전체 내역 보기
          </button>
        </div>

        {histories.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            아직 청취한 오디오북이 없습니다. 무료 오디오북을 재생하면 이용내역이 자동으로 기록됩니다.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {histories.map((h) => {
              const book = audiobooks.find((b) => b.audiobookId === h.audiobookId);
              const duration = book?.duration || Math.max(h.lastPosition, 60);
              const pct = Math.min(100, Math.round((h.lastPosition / duration) * 100));
              const resumePos = h.lastPosition >= duration - 3 ? 0 : h.lastPosition;

              return (
                <div key={h.historyId} className="p-4 sm:px-5 flex items-center gap-4">
                  {book && (
                    <button
                      type="button"
                      onClick={() => onSelectBook(book.audiobookId)}
                      className="shrink-0"
                    >
                      <BookCover book={book} className="w-14 h-20 rounded-xl" />
                    </button>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <span>{h.usageType === 'free' ? '무료' : '구매 소장'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{h.listeningDate}</span>
                      {h.completed && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-700 font-semibold inline-flex items-center gap-0.5">
                            <CheckCircle2 className="w-3 h-3" />
                            청취 완료
                          </span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => book && onSelectBook(book.audiobookId)}
                      className="mt-0.5 text-sm font-bold text-[#122338] truncate block text-left w-full hover:underline"
                    >
                      {h.audiobookTitle}
                    </button>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      청취 시간 {formatListeningHoursMinutes(h.actualListeningSeconds)} · 위치{' '}
                      {formatClock(h.lastPosition)} / {formatClock(duration)} · +{h.earnedPoints.toLocaleString()}P
                    </p>
                    <div className="mt-2 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-[#10B981]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  {book && (
                    <button
                      type="button"
                      onClick={() => onPlayBook(book, resumePos)}
                      className="min-h-[40px] px-3 rounded-xl bg-[#122338] text-white text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#1D3557] shrink-0 whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      {h.lastPosition > 0 && h.lastPosition < duration - 3 ? '이어 듣기' : '재생'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Menu List */}
      <section className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
        <button
          type="button"
          onClick={onGoPoints}
          className="w-full min-h-[56px] px-5 flex items-center justify-between text-left hover:bg-slate-50"
        >
          <span className="flex items-center gap-3 text-sm font-medium text-slate-800">
            <UserCheck className="w-4 h-4 text-slate-500" />
            포인트 이용내역 및 결제 내역
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        {isPasswordProvider && (
          <button
            type="button"
            onClick={() => setShowPwModal(true)}
            className="w-full min-h-[56px] px-5 flex items-center justify-between text-left hover:bg-slate-50"
          >
            <span className="flex items-center gap-3 text-sm font-medium text-slate-800">
              <KeyRound className="w-4 h-4 text-slate-500" />
              비밀번호 변경
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setLegalModal('terms')}
          className="w-full min-h-[56px] px-5 flex items-center justify-between text-left hover:bg-slate-50"
        >
          <span className="flex items-center gap-3 text-sm font-medium text-slate-800">
            <FileText className="w-4 h-4 text-slate-500" />
            이용약관
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => setLegalModal('privacy')}
          className="w-full min-h-[56px] px-5 flex items-center justify-between text-left hover:bg-slate-50"
        >
          <span className="flex items-center gap-3 text-sm font-medium text-slate-800">
            <FileText className="w-4 h-4 text-slate-500" />
            개인정보 처리방침
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => void signOut()}
          className="w-full min-h-[56px] px-5 flex items-center justify-between text-left hover:bg-slate-50"
        >
          <span className="flex items-center gap-3 text-sm font-medium text-slate-800">
            <LogOut className="w-4 h-4 text-slate-500" />
            로그아웃
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => setWithdrawModal(true)}
          className="w-full min-h-[56px] px-5 flex items-center justify-between text-left hover:bg-rose-50"
        >
          <span className="flex items-center gap-3 text-sm font-medium text-rose-700">
            <UserX className="w-4 h-4 text-rose-600" />
            회원탈퇴
          </span>
          <ChevronRight className="w-4 h-4 text-rose-400" />
        </button>
      </section>

      {/* Password Change Modal */}
      {showPwModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handlePasswordChange}
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#122338]">비밀번호 변경</h3>
              <button
                type="button"
                onClick={() => setShowPwModal(false)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="새 비밀번호 (6자 이상)"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
            />
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#122338] text-white text-sm font-semibold hover:bg-[#1D3557]"
            >
              비밀번호 변경하기
            </button>
          </form>
        </div>
      )}

      {/* Terms / Privacy Modal */}
      {legalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#122338]">
                {legalModal === 'terms' ? '서비스 이용약관' : '개인정보 처리방침'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-xs sm:text-sm text-slate-600 leading-relaxed max-h-72 overflow-y-auto space-y-2">
              {legalModal === 'terms' ? (
                <>
                  <p>1. 본 서비스(오디오북 포인트 도서관)는 오디오북 청취 시간에 비례해 포인트를 적립하고 콘텐츠를 구매하는 리워드형 도서관 플랫폼입니다.</p>
                  <p>2. 모든 오디오북(무료 및 구매 소장 작품)은 실제 청취 1분(60초)당 10P가 적립되며, 일시정지 및 탐색 구간은 적립에서 제외됩니다.</p>
                  <p>3. 포인트 충전은 테스트용 모의 결제 시스템으로 운영되며 실제 금융거래가 발생하지 않습니다.</p>
                </>
              ) : (
                <>
                  <p>1. 수집 항목: 이메일 주소, 닉네임, 청취 기록, 책갈피, 구매 및 모의 결제 내역.</p>
                  <p>2. 모의 결제 시 입력하는 카드번호 및 계좌정보 등 민감한 금융정보는 서버 및 데이터베이스에 일절 저장하지 않습니다.</p>
                  <p>3. 회원은 마이페이지 내 회원탈퇴 기능을 통해 언제든지 계정과 데이터를 삭제할 수 있습니다.</p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setLegalModal(null)}
              className="w-full min-h-[44px] rounded-xl bg-[#122338] text-white text-sm font-semibold"
            >
              확인
            </button>
          </div>
        </div>
      )}

      {/* Withdraw Confirmation Modal */}
      {withdrawModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4">
            <h3 className="text-base font-bold text-rose-700">회원탈퇴 확인</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              탈퇴 시 보유 포인트, 구매한 오디오북, 청취 내역 및 책갈피가 모두 삭제되며 복구할 수 없습니다.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setWithdrawModal(false)}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-300 text-sm font-medium text-slate-700"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => void handleWithdraw()}
                className="flex-1 min-h-[44px] rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700"
              >
                탈퇴 진행
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
