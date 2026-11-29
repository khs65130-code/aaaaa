import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  FileAudio,
  Image as ImageIcon,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useLibrary } from '../contexts/LibraryContext';
import { auth } from '../lib/firebase';
import {
  deleteAudiobookAdmin,
  fetchAllAdminOverview,
  saveAudiobookAdmin,
  savePointPackagesAdmin,
  syncInitialCatalogToFirestore,
} from '../lib/libraryService';
import {
  Audiobook,
  ListeningHistory,
  PaymentRecord,
  PointPackage,
  UserProfile,
} from '../types/library';
import { formatKrw, formatTimestamp } from '../utils/formatters';
import { getApiUrl } from '../utils/assets';

interface AdminViewProps {
  onBack: () => void;
}

export const AdminView: React.FC<AdminViewProps> = ({ onBack }) => {
  const { audiobooks, pointPackages } = useLibrary();
  const [tab, setTab] = useState<'books' | 'packages' | 'users' | 'records'>('books');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Overview data
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [histories, setHistories] = useState<ListeningHistory[]>([]);

  // Book editor
  const [editingBook, setEditingBook] = useState<Omit<Audiobook, 'createdAt' | 'updatedAt'> | null>(
    null,
  );
  const [isNewBook, setIsNewBook] = useState(false);

  // Packages editor
  const [packagesDraft, setPackagesDraft] = useState<PointPackage[]>(pointPackages);

  useEffect(() => {
    setPackagesDraft(pointPackages);
  }, [pointPackages]);

  const loadOverview = async () => {
    setLoading(true);
    try {
      const data = await fetchAllAdminOverview();
      setUsers(data.users);
      setPayments(data.payments);
      setHistories(data.histories);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '관리자 데이터를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'users' || tab === 'records') {
      void loadOverview();
    }
  }, [tab]);

  const handleSyncInitial = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setLoading(true);
    try {
      await syncInitialCatalogToFirestore();
      setStatusMsg('초기 무료 5편 + 유료 5편 및 포인트 상품이 Firestore에 동기화되었습니다.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '동기화 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleMediaUpload = async (
    file: File,
    audiobookId: string,
    targetField: 'audioFile' | 'coverImage',
  ) => {
    setErrorMsg(null);
    setStatusMsg(null);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) throw new Error('인증이 필요합니다.');
        const resp = await fetch(getApiUrl('/api/admin/upload-media'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            filename: `${audiobookId}_${file.name}`,
            dataBase64: String(reader.result || ''),
          }),
        });
        const contentType = resp.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          throw new Error(
            '정적 호스팅(GitHub Pages) 환경에서는 서버 파일 업로드를 사용할 수 없습니다. [수정] 버튼을 눌러 Firebase Storage 또는 외부 음원/표지 URL을 직접 입력해 주세요.',
          );
        }
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || '업로드 실패');

        const targetBook = audiobooks.find((b) => b.audiobookId === audiobookId);
        if (targetBook) {
          await saveAudiobookAdmin(
            {
              ...targetBook,
              [targetField]: data.url,
              audioStatus: targetField === 'audioFile' ? 'attached' : targetBook.audioStatus,
            },
            false,
          );
        }
        setStatusMsg(`${file.name} 파일이 '${audiobookId}' 작품에 연결되었습니다.`);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : '파일 업로드 중 오류가 발생했습니다.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveBookForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBook) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await saveAudiobookAdmin(editingBook, isNewBook);
      setEditingBook(null);
      setStatusMsg('오디오북 작품 정보가 저장되었습니다.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '작품 저장에 실패했습니다.');
    }
  };

  const handleSavePackages = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await savePointPackagesAdmin(packagesDraft);
      setStatusMsg('포인트 충전 상품 설정이 저장되었습니다.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '상품 저장에 실패했습니다.');
    }
  };

  const booksNeedingRealAudio = audiobooks.filter((b) => b.audioStatus !== 'attached');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#122338] min-h-[44px] self-start"
        >
          <ArrowLeft className="w-4 h-4" />
          마이페이지로 돌아가기
        </button>

        <button
          type="button"
          onClick={() => void handleSyncInitial()}
          disabled={loading}
          className="min-h-[42px] px-4 rounded-xl bg-[#122338] text-white text-xs font-semibold inline-flex items-center gap-2 hover:bg-[#1D3557]"
        >
          <RefreshCw className="w-4 h-4" />
          초기 데이터 Firestore 동기화
        </button>
      </div>

      <div>
        <h1 className="font-serif-kr text-2xl font-bold text-[#122338]">도서관 관리자 콘솔</h1>
        <p className="text-sm text-slate-500 mt-1">
          작품 등록·수정·음원 연결, 포인트 상품, 회원 및 결제 내역을 관리합니다.
        </p>
      </div>

      {statusMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Admin Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { key: 'books', label: `작품 및 음원 관리 (${audiobooks.length})` },
          { key: 'packages', label: '포인트 상품 설정' },
          { key: 'users', label: '회원 및 포인트' },
          { key: 'records', label: '결제 및 청취 기록' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as typeof tab)}
            className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 ${
              tab === t.key
                ? 'bg-[#122338] text-white border-[#122338]'
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'books' && (
        <div className="space-y-6">
          {booksNeedingRealAudio.length > 0 && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5 space-y-2">
              <h2 className="text-sm font-bold text-amber-900">
                실제 낭독 음원 파일 연결이 필요한 작품 ({booksNeedingRealAudio.length}권)
              </h2>
              <p className="text-xs text-amber-800 leading-relaxed">
                현재 아래 작품들은 테스트용 오디오 스트림으로 연결되어 있습니다. 아래 목록에서 작품별
                MP3/M4A 음원 또는 표지 이미지를 업로드하면 파일명에 맞춰 자동 연결됩니다.
              </p>
              <p className="text-xs font-medium text-amber-900">
                대상: {booksNeedingRealAudio.map((b) => `${b.title}(${b.audiobookId})`).join(', ')}
              </p>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setIsNewBook(true);
                setEditingBook({
                  audiobookId: `book-${Date.now()}`,
                  title: '',
                  author: '',
                  narrator: '',
                  description: '',
                  coverImage: '',
                  audioFile: '',
                  duration: 1800,
                  category: '에세이',
                  isFree: true,
                  pointPrice: 0,
                  isActive: true,
                  audioStatus: 'test_stream',
                });
              }}
              className="min-h-[42px] px-4 rounded-xl bg-[#C59B38] text-[#122338] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              새 오디오북 등록
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {audiobooks.map((b) => (
              <div key={b.audiobookId} className="p-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono-num">{b.audiobookId}</span>
                    <span>·</span>
                    <span>{b.isFree ? '무료' : `${b.pointPrice}P 유료`}</span>
                    <span>·</span>
                    <span className={b.audioStatus === 'attached' ? 'text-emerald-700 font-semibold' : 'text-amber-700'}>
                      {b.audioStatus === 'attached' ? '실제 음원 연결됨' : '테스트 스트림'}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-[#122338]">{b.title}</p>
                  <p className="text-xs text-slate-500">
                    {b.author} · 낭독 {b.narrator} · {Math.round(b.duration / 60)}분
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="min-h-[38px] px-3 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer">
                    <FileAudio className="w-3.5 h-3.5" />
                    음원 업로드
                    <input
                      type="file"
                      accept=".mp3,.m4a,.wav,.ogg"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleMediaUpload(file, b.audiobookId, 'audioFile');
                      }}
                    />
                  </label>

                  <label className="min-h-[38px] px-3 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer">
                    <ImageIcon className="w-3.5 h-3.5" />
                    표지 업로드
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleMediaUpload(file, b.audiobookId, 'coverImage');
                      }}
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setIsNewBook(false);
                      setEditingBook({ ...b });
                    }}
                    className="min-h-[38px] px-3 rounded-xl bg-slate-100 text-xs font-semibold text-[#122338] hover:bg-slate-200"
                  >
                    수정
                  </button>

                  <button
                    type="button"
                    onClick={() => void deleteAudiobookAdmin(b.audiobookId)}
                    className="min-h-[38px] px-3 rounded-xl text-rose-600 hover:bg-rose-50 inline-flex items-center"
                    aria-label="삭제"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'packages' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-[#122338]">포인트 충전 상품 금액 및 지급 포인트 설정</h2>
          <div className="space-y-3">
            {packagesDraft.map((pkg, idx) => (
              <div key={pkg.id} className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <input
                  type="text"
                  value={pkg.name}
                  onChange={(e) => {
                    const next = [...packagesDraft];
                    next[idx] = { ...pkg, name: e.target.value };
                    setPackagesDraft(next);
                  }}
                  className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold"
                />
                <input
                  type="number"
                  value={pkg.amountKrw}
                  onChange={(e) => {
                    const next = [...packagesDraft];
                    next[idx] = { ...pkg, amountKrw: Number(e.target.value) };
                    setPackagesDraft(next);
                  }}
                  className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-mono-num"
                />
                <input
                  type="number"
                  value={pkg.points}
                  onChange={(e) => {
                    const next = [...packagesDraft];
                    next[idx] = { ...pkg, points: Number(e.target.value) };
                    setPackagesDraft(next);
                  }}
                  className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-mono-num"
                />
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void handleSavePackages()}
            className="min-h-[44px] px-5 rounded-xl bg-[#122338] text-white text-sm font-semibold"
          >
            상품 설정 저장
          </button>
        </div>
      )}

      {tab === 'users' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          {loading ? (
            <p className="p-6 text-sm text-slate-500">불러오는 중...</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4">닉네임</th>
                  <th className="py-3 px-4">이메일</th>
                  <th className="py-3 px-4">보유 포인트</th>
                  <th className="py-3 px-4">누적 적립</th>
                  <th className="py-3 px-4">총 사용</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.userId}>
                    <td className="py-3 px-4 font-semibold text-[#122338]">{u.nickname}</td>
                    <td className="py-3 px-4 text-slate-600">{u.email}</td>
                    <td className="py-3 px-4 font-mono-num font-bold tabular-nums">
                      {u.currentPoints.toLocaleString()} P
                    </td>
                    <td className="py-3 px-4 font-mono-num text-emerald-700 tabular-nums">
                      {u.totalEarnedPoints.toLocaleString()} P
                    </td>
                    <td className="py-3 px-4 font-mono-num text-slate-600 tabular-nums">
                      {u.totalUsedPoints.toLocaleString()} P
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'records' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-[#122338] mb-3">모의 결제 내역 ({payments.length})</h3>
            <div className="divide-y divide-slate-100 text-xs">
              {payments.map((p) => (
                <div key={p.paymentId} className="py-2.5 flex justify-between">
                  <span>
                    {p.packageName} ({p.payerLabel}) · {formatTimestamp(p.createdAt)}
                  </span>
                  <strong className="font-mono-num tabular-nums">{formatKrw(p.paymentAmount)}</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-[#122338] mb-3">청취 기록 ({histories.length})</h3>
            <div className="divide-y divide-slate-100 text-xs">
              {histories.map((h) => (
                <div key={h.historyId} className="py-2.5 flex justify-between">
                  <span>{h.audiobookTitle}</span>
                  <strong className="font-mono-num tabular-nums">
                    {Math.floor(h.actualListeningSeconds / 60)}분 / +{h.earnedPoints}P
                  </strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Book Editor Modal */}
      {editingBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveBookForm}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-3 max-h-[90vh] overflow-y-auto"
          >
            <h3 className="text-base font-bold text-[#122338]">
              {isNewBook ? '새 오디오북 등록' : '오디오북 수정'}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">작품 ID</label>
                <input
                  type="text"
                  required
                  disabled={!isNewBook}
                  value={editingBook.audiobookId}
                  onChange={(e) => setEditingBook({ ...editingBook, audiobookId: e.target.value })}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">카테고리</label>
                <input
                  type="text"
                  required
                  value={editingBook.category}
                  onChange={(e) => setEditingBook({ ...editingBook, category: e.target.value })}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">작품 제목</label>
              <input
                type="text"
                required
                value={editingBook.title}
                onChange={(e) => setEditingBook({ ...editingBook, title: e.target.value })}
                className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">저자</label>
                <input
                  type="text"
                  required
                  value={editingBook.author}
                  onChange={(e) => setEditingBook({ ...editingBook, author: e.target.value })}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">낭독자</label>
                <input
                  type="text"
                  required
                  value={editingBook.narrator}
                  onChange={(e) => setEditingBook({ ...editingBook, narrator: e.target.value })}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">작품 소개</label>
              <textarea
                rows={3}
                required
                value={editingBook.description}
                onChange={(e) => setEditingBook({ ...editingBook, description: e.target.value })}
                className="w-full rounded-xl border border-slate-300 p-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">재생 시간(초)</label>
                <input
                  type="number"
                  required
                  min={60}
                  value={editingBook.duration}
                  onChange={(e) => setEditingBook({ ...editingBook, duration: Number(e.target.value) })}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">이용 구분</label>
                <select
                  value={editingBook.isFree ? 'free' : 'paid'}
                  onChange={(e) =>
                    setEditingBook({
                      ...editingBook,
                      isFree: e.target.value === 'free',
                      pointPrice: e.target.value === 'free' ? 0 : Math.max(1000, editingBook.pointPrice),
                    })
                  }
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm"
                >
                  <option value="free">무료</option>
                  <option value="paid">포인트 구매</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">판매 포인트</label>
                <input
                  type="number"
                  min={0}
                  disabled={editingBook.isFree}
                  value={editingBook.pointPrice}
                  onChange={(e) => setEditingBook({ ...editingBook, pointPrice: Number(e.target.value) })}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm disabled:bg-slate-100"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">표지 이미지 URL / 경로</label>
                <input
                  type="text"
                  placeholder="/assets/aistudio/... 또는 https://..."
                  value={editingBook.coverImage}
                  onChange={(e) => setEditingBook({ ...editingBook, coverImage: e.target.value })}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">음원 파일 URL / 경로</label>
                <input
                  type="text"
                  placeholder="/assets/aistudio/...mp3 또는 https://..."
                  value={editingBook.audioFile}
                  onChange={(e) =>
                    setEditingBook({
                      ...editingBook,
                      audioFile: e.target.value,
                      audioStatus: e.target.value.trim() ? 'attached' : 'test_stream',
                    })
                  }
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingBook(null)}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-300 text-sm font-medium"
              >
                취소
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-xl bg-[#122338] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Upload className="w-4 h-4" />
                저장
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
