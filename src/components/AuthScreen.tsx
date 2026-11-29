import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { BookOpen, Headphones, Coins, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { ensureUserProfile } from '../lib/libraryService';
import { PWAInstallButton } from './PWAInstallButton';

type AuthMode = 'login' | 'signup' | 'reset';

function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return '올바른 이메일 주소 형식을 입력해 주세요.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return '이메일 또는 비밀번호가 올바르지 않습니다.';
    case 'auth/email-already-in-use':
      return '이미 가입된 이메일 주소입니다. 로그인해 주세요.';
    case 'auth/weak-password':
      return '비밀번호는 6자 이상으로 설정해 주세요.';
    case 'auth/operation-not-allowed':
      return 'Firebase Console에서 이메일/비밀번호 로그인 방식이 아직 활성화되지 않았습니다. Firebase Console > Authentication > Sign-in method에서 이메일/비밀번호를 활성화하거나 아래 Google 로그인을 이용해 주세요.';
    case 'auth/popup-closed-by-user':
      return 'Google 로그인 창이 닫혔습니다. 다시 시도해 주세요.';
    case 'auth/too-many-requests':
      return '잠시 후 다시 시도해 주세요. 요청이 일시적으로 제한되었습니다.';
    default:
      return err instanceof Error ? err.message : '인증 처리 중 오류가 발생했습니다.';
  }
}

export const AuthScreen: React.FC = () => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [nickname, setNickname] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedEmail = email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setErrorMsg('올바른 이메일 주소를 입력해 주세요.');
      return;
    }

    if (mode === 'reset') {
      setLoading(true);
      try {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setSuccessMsg('비밀번호 재설정 안내 메일을 발송했습니다. 메일함을 확인해 주세요.');
      } catch (err) {
        setErrorMsg(mapAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!password || password.length < 6) {
      setErrorMsg('비밀번호는 6자 이상 입력해 주세요.');
      return;
    }

    if (mode === 'signup') {
      if (!nickname.trim()) {
        setErrorMsg('닉네임을 입력해 주세요.');
        return;
      }
      if (password !== passwordConfirm) {
        setErrorMsg('비밀번호와 비밀번호 확인이 일치하지 않습니다.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      } else {
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await updateProfile(cred.user, { displayName: nickname.trim() });
        await ensureUserProfile(cred.user.uid, trimmedEmail, nickname.trim());
      }
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm items-stretch">
        {/* Left Editorial Library Panel */}
        <div className="lg:col-span-6 bg-[#122338] text-white p-8 sm:p-10 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#C59B38] flex items-center justify-center text-[#122338]">
                <BookOpen className="w-5 h-5" />
              </div>
              <span className="font-serif-kr text-lg font-bold tracking-tight">
                오디오북 포인트 도서관
              </span>
            </div>

            <h1 className="mt-8 font-serif-kr text-2xl sm:text-3xl font-bold leading-snug text-white [text-wrap:balance]">
              듣는 시간이 곧 책이 되는
              <br />
              나만의 리워드 도서관
            </h1>
            <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed">
              가입 즉시 엄선된 무료 오디오북 5편을 감상할 수 있습니다. 오디오북을 1분
              청취할 때마다 10P가 적립되며, 모은 포인트로 유료 오디오북을 영구 소장해 보세요.
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-white/15 space-y-4">
            <div className="flex items-start gap-3">
              <Headphones className="w-5 h-5 text-[#C59B38] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-white">무료 오디오북 5선 즉시 청취</p>
                <p className="text-xs text-slate-300 mt-0.5">
                  어린왕자·노인과 바다·마흔에 읽는 다산 등 대표작 무료 제공
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Coins className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-white">오디오북 청취 1분당 10P 자동 적립</p>
                <p className="text-xs text-slate-300 mt-0.5">
                  60초 미만 누적 저장 · 배속과 무관한 공정 적립 시스템
                </p>
              </div>
            </div>
            <div className="pt-2">
              <PWAInstallButton compact />
            </div>
          </div>
        </div>

        {/* Right Auth Form Panel */}
        <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-center">
          <div className="flex items-center justify-between">
            <div>
              {mode !== 'login' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#122338] mb-3 min-h-[40px]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  로그인으로 돌아가기
                </button>
              )}
              <h2 className="text-xl sm:text-2xl font-bold text-[#122338]">
                {mode === 'login' && '도서관 로그인'}
                {mode === 'signup' && '신규 회원 가입'}
                {mode === 'reset' && '비밀번호 찾기'}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {mode === 'login' && '이메일 계정으로 로그인하고 이어 듣기를 시작하세요.'}
                {mode === 'signup' && '회원가입 후 무료 오디오북 5선과 포인트 적립을 이용해 보세요.'}
                {mode === 'reset' && '가입한 이메일을 입력하면 재설정 링크를 보내드립니다.'}
              </p>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mt-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800 leading-relaxed"
            >
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="mt-5 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 leading-relaxed"
            >
              {successMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                이메일 주소
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@email.com"
                className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-4 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#122338]"
              />
            </div>

            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-nickname" className="block text-sm font-medium text-slate-700 mb-1.5">
                  닉네임
                </label>
                <input
                  id="auth-nickname"
                  type="text"
                  required
                  maxLength={40}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="도서관에서 사용할 닉네임"
                  className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-4 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#122338]"
                />
              </div>
            )}

            {mode !== 'reset' && (
              <div>
                <label htmlFor="auth-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                  비밀번호
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="6자 이상 입력"
                    className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-4 pr-12 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#122338]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? '비밀번호 숨기기' : '비밀번호 보기'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-password-confirm" className="block text-sm font-medium text-slate-700 mb-1.5">
                  비밀번호 확인
                </label>
                <input
                  id="auth-password-confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                  placeholder="비밀번호를 한 번 더 입력"
                  className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-4 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#122338]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] rounded-xl bg-[#122338] text-white font-semibold text-sm hover:bg-[#1D3557] disabled:opacity-60 transition-colors"
            >
              {loading
                ? '처리 중...'
                : mode === 'login'
                  ? '로그인'
                  : mode === 'signup'
                    ? '회원가입 완료'
                    : '재설정 메일 보내기'}
            </button>
          </form>

          {mode === 'login' && (
            <>
              <div className="mt-4 flex items-center justify-between text-sm">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setErrorMsg(null);
                  }}
                  className="font-semibold text-[#122338] hover:underline min-h-[40px]"
                >
                  회원가입
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('reset');
                    setErrorMsg(null);
                  }}
                  className="text-slate-500 hover:text-slate-800 hover:underline min-h-[40px]"
                >
                  비밀번호 찾기
                </button>
              </div>

              <div className="relative my-5">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="bg-white px-3 text-slate-400">또는 간편 로그인</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleGoogleLogin()}
                disabled={loading}
                className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 transition-colors flex items-center justify-center gap-2.5"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                Google 계정으로 로그인
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
