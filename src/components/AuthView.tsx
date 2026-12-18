import { FormEvent, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { ensureMemberAccount } from '../lib/memberService';

interface AuthViewProps {
  mode: 'login' | 'signup';
  currentUser: User | null;
  onNavigate: (path: string) => void;
}

export function AuthView({ mode, currentUser, onNavigate }: AuthViewProps) {
  const isSignup = mode === 'signup';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setMessage('');
    setIsError(false);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await ensureMemberAccount(cred.user);
      onNavigate('/');
    } catch (error) {
      setIsError(true);
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setMessage('로그인 창이 닫혔습니다. 다시 시도해 주세요.');
      } else if (code === 'auth/popup-blocked') {
        setMessage('브라우저 팝업이 차단되었습니다. 팝업 허용 후 다시 시도해 주세요.');
      } else {
        setMessage('Google 로그인 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setMessage('');
    setIsError(false);

    const normalizedEmail = email.trim();
    if (!normalizedEmail || !password) {
      setIsError(true);
      setMessage('이메일과 비밀번호를 입력해 주세요.');
      return;
    }
    if (isSignup && name.trim().length < 2) {
      setIsError(true);
      setMessage('이름을 2자 이상 입력해 주세요.');
      return;
    }
    if (password.length < 6) {
      setIsError(true);
      setMessage('비밀번호는 6자 이상이어야 합니다.');
      return;
    }

    setBusy(true);
    try {
      if (isSignup) {
        const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
        await updateProfile(cred.user, { displayName: name.trim() });
        await sendEmailVerification(cred.user);
        setMessage(
          '인증 메일을 발송했습니다. 메일함의 인증 링크를 클릭한 뒤 아래 "이메일 인증 확인" 버튼을 눌러 주세요.',
        );
      } else {
        const cred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
        if (cred.user.emailVerified) {
          await ensureMemberAccount(cred.user);
          onNavigate('/');
        } else {
          setMessage('이메일 인증이 필요합니다. 인증 링크를 확인한 뒤 인증 확인 버튼을 눌러 주세요.');
        }
      }
    } catch (error) {
      setIsError(true);
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setMessage(
          '이메일/비밀번호 로그인은 Firebase Console > Authentication > Sign-in method에서 Email/Password를 활성화하면 사용할 수 있습니다. 지금 바로 이용하시려면 위의 Google 로그인을 이용해 주세요.',
        );
      } else if (code === 'auth/email-already-in-use') {
        setMessage('이미 가입된 이메일입니다. 로그인 탭에서 로그인해 주세요.');
      } else if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setMessage('이메일 또는 비밀번호가 올바르지 않습니다.');
      } else if (code === 'auth/too-many-requests') {
        setMessage('요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.');
      } else {
        setMessage('인증 처리 중 오류가 발생했습니다. 입력 정보를 확인해 주세요.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!currentUser) return;
    setBusy(true);
    setMessage('');
    setIsError(false);
    try {
      await currentUser.reload();
      if (auth.currentUser?.emailVerified) {
        await ensureMemberAccount(auth.currentUser, name.trim() || undefined);
        onNavigate('/');
      } else {
        setIsError(true);
        setMessage('아직 이메일 인증이 완료되지 않았습니다. 메일함의 링크를 먼저 확인해 주세요.');
      }
    } catch {
      setIsError(true);
      setMessage('인증 상태를 확인하지 못했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!currentUser) return;
    setBusy(true);
    setMessage('');
    setIsError(false);
    try {
      await sendEmailVerification(currentUser);
      setMessage('인증 메일을 다시 발송했습니다.');
    } catch {
      setIsError(true);
      setMessage('잠시 후 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#FAF9F6] text-[#1C1B19] flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 text-sm text-[#57524C] hover:text-[#1C1B19] mb-8 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          스토어로 돌아가기
        </button>

        <div className="bg-white border border-[#E5DFD5] p-8 sm:p-10">
          <p className="text-xs tracking-[0.14em] uppercase text-[#756F67] mb-2">
            멍득템 멤버십
          </p>
          <h1
            className="text-3xl font-medium tracking-tight mb-2"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {isSignup ? '회원가입' : '로그인'}
          </h1>
          <p className="text-sm text-[#57524C] mb-6 leading-relaxed">
            가입 즉시 3,000P가 적립되며, 첫 결제 금액의 5%가 포인트로 적립됩니다.
          </p>

          {currentUser && !currentUser.emailVerified && (
            <div className="border border-[#E5DFD5] bg-[#FAF9F6] p-4 mb-6">
              <div className="flex items-start gap-2.5 mb-3">
                <ShieldCheck className="w-4 h-4 text-[#9A4329] shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed text-[#3D3935]">
                  <strong className="block text-[#1C1B19] mb-1">이메일 인증 대기 중</strong>
                  <span>{currentUser.email} 주소로 발송된 링크를 클릭해 인증을 완료해 주세요.</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRefreshVerification}
                  className="px-3.5 py-2 bg-[#1C1B19] text-white text-xs font-medium hover:bg-[#33312E] disabled:opacity-50 cursor-pointer"
                >
                  이메일 인증 확인
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleResendVerification}
                  className="px-3.5 py-2 border border-[#D4CCC0] text-xs font-medium text-[#1C1B19] hover:bg-white disabled:opacity-50 cursor-pointer"
                >
                  인증 메일 재발송
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => signOut(auth)}
                  className="px-3.5 py-2 text-xs text-[#756F67] hover:text-[#1C1B19] cursor-pointer"
                >
                  다른 계정 사용
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleSignIn}
            className="w-full py-3 px-4 border border-[#1C1B19] bg-[#1C1B19] text-white text-sm font-medium hover:bg-[#33312E] transition-colors flex items-center justify-center gap-2.5 disabled:opacity-50 cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            Google 계정으로 계속하기
          </button>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#EAE4DB]" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-3 text-[#756F67]">또는 이메일 계정</span>
            </div>
          </div>

          <div className="grid grid-cols-2 border-b border-[#EAE4DB] mb-5">
            <button
              type="button"
              onClick={() => {
                setMessage('');
                onNavigate('/login');
              }}
              className={`py-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
                !isSignup
                  ? 'border-[#1C1B19] text-[#1C1B19]'
                  : 'border-transparent text-[#756F67] hover:text-[#1C1B19]'
              }`}
            >
              이메일 로그인
            </button>
            <button
              type="button"
              onClick={() => {
                setMessage('');
                onNavigate('/signup');
              }}
              className={`py-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
                isSignup
                  ? 'border-[#1C1B19] text-[#1C1B19]'
                  : 'border-transparent text-[#756F67] hover:text-[#1C1B19]'
              }`}
            >
              이메일 회원가입
            </button>
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-4">
            {isSignup && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-[#57524C] mb-1.5">
                  이름
                </label>
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="보호자 성함"
                  className="w-full px-3.5 py-2.5 border border-[#D9D2C7] text-sm bg-[#FAF9F6] focus:bg-white focus:border-[#1C1B19] outline-none transition-colors"
                />
              </div>
            )}
            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-[#57524C] mb-1.5">
                이메일
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-3.5 py-2.5 border border-[#D9D2C7] text-sm bg-[#FAF9F6] focus:bg-white focus:border-[#1C1B19] outline-none transition-colors"
              />
            </div>
            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-[#57524C] mb-1.5">
                비밀번호
              </label>
              <input
                id="auth-password"
                name="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="6자 이상 입력"
                className="w-full px-3.5 py-2.5 border border-[#D9D2C7] text-sm bg-[#FAF9F6] focus:bg-white focus:border-[#1C1B19] outline-none transition-colors"
              />
            </div>

            {message && (
              <p
                role="status"
                className={`text-xs leading-relaxed p-3 border ${
                  isError
                    ? 'bg-[#FDF4F2] border-[#E7C2B8] text-[#9A4329]'
                    : 'bg-[#F5F7F2] border-[#D4DEC9] text-[#2F4B26]'
                }`}
              >
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 px-4 bg-[#9A4329] text-white text-sm font-medium hover:bg-[#823620] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {busy ? '처리 중...' : isSignup ? '이메일로 회원가입' : '이메일로 로그인'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#EAE4DB] text-center">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="text-xs text-[#756F67] hover:text-[#1C1B19] underline underline-offset-4 cursor-pointer"
            >
              비회원으로 둘러보기
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
