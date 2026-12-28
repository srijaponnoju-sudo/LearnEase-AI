import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpenCheck, Globe2, GraduationCap, ShieldCheck, Sparkles } from 'lucide-react';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { useApp } from '../context/AppContext';
import { apiRequest, ApiError } from '../lib/api';

interface AuthResponse {
  access_token: string;
  refresh_token: string;
  user: {
    id: number;
    email: string;
    full_name: string;
    role: 'student' | 'teacher' | 'parent' | 'admin';
    onboarding_completed: boolean;
    preferred_language: 'en' | 'te' | 'hi';
  };
}

export const AuthPage: React.FC = () => {
  const { loginSuccess, notify, t, language, setLanguage } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset'>(() =>
    searchParams.get('mode') === 'login' ? 'login' : 'register',
  );

  useEffect(() => {
    const m = searchParams.get('mode');
    if (m === 'login' || m === 'register') setMode(m);
  }, [searchParams]);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [role, setRole] = useState<'student' | 'teacher' | 'parent'>('student');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const pwChecks = [
    { label: 'Exactly 8 characters', ok: password.length === 8 },
    { label: 'At least 1 uppercase letter (A-Z)', ok: /[A-Z]/.test(password) },
    { label: 'At least 1 lowercase letter (a-z)', ok: /[a-z]/.test(password) },
    { label: 'At least 1 number (0-9)', ok: /\d/.test(password) },
    { label: 'At least 1 symbol (e.g. !@#$%)', ok: /[^A-Za-z0-9]/.test(password) },
  ];
  const pwValid = pwChecks.every((c) => c.ok);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (mode === 'forgot') {
      setSubmitting(true);
      try {
        const res = await apiRequest<{ message: string }>('/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setInfoMsg(res.message);
        setMode('reset');
      } catch (err) {
        setErrorMsg(err instanceof ApiError ? err.message : 'Unable to request reset code.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'reset') {
      if (!pwValid) {
        setErrorMsg('Please satisfy all 5 password requirements before resetting.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await apiRequest<{ message: string }>('/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ email, code: resetCode.trim(), new_password: password }),
        });
        setInfoMsg(res.message);
        setPassword('');
        setResetCode('');
        setMode('login');
      } catch (err) {
        setErrorMsg(err instanceof ApiError ? err.message : 'Unable to reset password.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'register' && !pwValid) {
      setErrorMsg('Please satisfy all 5 password requirements before creating your account.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = mode === 'register' ? '/auth/register' : '/auth/login';
      const body =
        mode === 'register'
          ? { email, full_name: fullName, password, role, preferred_language: language }
          : { email, password };
      const data = await apiRequest<AuthResponse>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      loginSuccess(data.access_token, data.refresh_token, data.user);
      notify(
        mode === 'register'
          ? 'Account created! Start learning right away or personalise your path — no school or degree required.'
          : 'Signed in successfully.',
        'success',
      );
      navigate(data.user.onboarding_completed ? '/dashboard' : '/onboarding');
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to connect to server.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-bg text-ink-main flex flex-col">
      {/* Top Bar with instant Theme & Language Controls */}
      <header className="border-b border-[var(--color-border)] bg-surface-card/90 backdrop-blur px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
        <Link to="/" className="flex items-center gap-2.5">
          <img src="/icons/learnease-icon.svg" alt="LearnEase AI" className="w-9 h-9 rounded-xl" />
          <div>
            <div className="font-bold text-base leading-tight">LearnEase AI</div>
            <div className="text-[11px] text-ink-secondary hidden sm:block">{t.tagline}</div>
          </div>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeSwitcher />
          <select
            aria-label="Choose welcome language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as 'en' | 'te' | 'hi')}
            className="px-2.5 py-1.5 rounded-xl border border-[var(--color-border)] text-xs sm:text-sm font-medium"
          >
            <option value="te">తెలుగు (TE)</option>
            <option value="en">English (EN)</option>
            <option value="hi">हिन्दी (HI)</option>
          </select>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-5xl grid lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Hero Showcase */}
          <section className="lg:col-span-7 card-surface p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden">
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full tint-teal text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-brand-teal" />
                Adaptive, Multilingual & Offline-First Learning Ecosystem
              </div>

              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                Understand in your language.{' '}
                <span className="text-brand-blue">Learn at your pace.</span>
              </h1>

              <p className="text-sm sm:text-base text-ink-secondary leading-relaxed">
                Open to every learner — whether you are studying at <strong>your own pace</strong>, preparing for{' '}
                <strong>competitive examinations</strong>, returning to study, upskilling at work, or enrolled in{' '}
                <strong>Nursery to Class 10 (SSC & CBSE)</strong>, <strong>Intermediate</strong>,{' '}
                <strong>Diploma</strong>, or <strong>B.Tech Engineering</strong>.
              </p>

              <div className="grid sm:grid-cols-2 gap-3 pt-2">
                <div className="p-3.5 rounded-xl border border-[var(--color-border)] bg-surface-muted/60 space-y-1">
                  <div className="font-semibold text-sm flex items-center gap-2">
                    <Globe2 className="w-4 h-4 text-brand-teal" /> Telugu, Hindi & English Bridge
                  </div>
                  <p className="text-xs text-ink-secondary">
                    Ask in Telugu or Hindi over English textbooks with page-verified citations.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-[var(--color-border)] bg-surface-muted/60 space-y-1">
                  <div className="font-semibold text-sm flex items-center gap-2">
                    <GraduationCap className="w-4 h-4 text-brand-blue" /> Any Background Welcome
                  </div>
                  <p className="text-xs text-ink-secondary">
                    Self-taught, professional, school, or college — start immediately with zero academic prerequisites.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-[var(--color-border)] bg-surface-muted/60 space-y-1">
                  <div className="font-semibold text-sm flex items-center gap-2">
                    <BookOpenCheck className="w-4 h-4 text-brand-teal" /> Mistake Detective & Teach-Back
                  </div>
                  <p className="text-xs text-ink-secondary">
                    Identifies misconceptions, evaluates explanations, and schedules smart revision.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-[var(--color-border)] bg-surface-muted/60 space-y-1">
                  <div className="font-semibold text-sm flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-brand-blue" /> Offline PWA & Student Privacy
                  </div>
                  <p className="text-xs text-ink-secondary">
                    Study downloaded packs offline; personal books and records stay strictly private.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-[var(--color-border)] flex flex-wrap gap-2 text-[11px] text-ink-secondary">
              <span className="px-2.5 py-1 rounded-lg bg-surface-muted">Self-Directed</span>
              <span className="px-2.5 py-1 rounded-lg bg-surface-muted">Start from Zero</span>
              <span className="px-2.5 py-1 rounded-lg bg-surface-muted">Competitive Exams</span>
              <span className="px-2.5 py-1 rounded-lg bg-surface-muted">School (Nursery–10th)</span>
              <span className="px-2.5 py-1 rounded-lg bg-surface-muted">Inter / Diploma / B.Tech</span>
            </div>
          </section>

          {/* Right Auth Card */}
          <section className="lg:col-span-5 card-surface p-6 sm:p-8 flex flex-col justify-center">
            <div className="flex gap-1.5 mb-6 p-1 rounded-xl bg-surface-muted" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => setMode('register')}
                className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  mode === 'register' ? 'bg-surface-card shadow-sm text-ink-main' : 'text-ink-secondary'
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => setMode('login')}
                className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  mode === 'login' ? 'bg-surface-card shadow-sm text-ink-main' : 'text-ink-secondary'
                }`}
              >
                Sign In
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {mode === 'register' && (
                <>
                  <div>
                    <label htmlFor="auth-name" className="block text-sm font-medium mb-1">
                      Full Name
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      required
                      minLength={2}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Ponnoju Srija"
                      className="w-full px-3.5 py-2.5 rounded-xl border"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-role" className="block text-sm font-medium mb-1">
                      Account Role
                    </label>
                    <select
                      id="auth-role"
                      value={role}
                      onChange={(e) => setRole(e.target.value as 'student' | 'teacher' | 'parent')}
                      className="w-full px-3.5 py-2.5 rounded-xl border"
                    >
                      <option value="student">Learner (Self-Directed, Student, or Professional)</option>
                      <option value="teacher">Teacher / Mentor</option>
                      <option value="parent">Parent / Guardian</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="auth-pref-lang" className="block text-sm font-medium mb-1">
                      Preferred Explanation Language (Optional)
                    </label>
                    <select
                      id="auth-pref-lang"
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as 'en' | 'te' | 'hi')}
                      className="w-full px-3.5 py-2.5 rounded-xl border"
                    >
                      <option value="te">తెలుగు (Telugu)</option>
                      <option value="en">English</option>
                      <option value="hi">हिन्दी (Hindi)</option>
                    </select>
                  </div>
                </>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-sm font-medium mb-1">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="learner@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border"
                />
              </div>

              {mode === 'reset' && (
                <div>
                  <label htmlFor="auth-reset-code" className="block text-sm font-medium mb-1">
                    6-Digit Reset Code
                  </label>
                  <input
                    id="auth-reset-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="123456"
                    className="w-full px-3.5 py-2.5 rounded-xl border tracking-widest"
                  />
                </div>
              )}

              {mode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="auth-password" className="block text-sm font-medium">
                      {mode === 'reset'
                        ? 'New Password (exactly 8 characters)'
                        : mode === 'register'
                          ? 'Password (exactly 8 characters)'
                          : 'Password'}
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg('');
                          setInfoMsg('');
                          setMode('forgot');
                        }}
                        className="text-xs font-semibold text-brand-blue hover:underline"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    maxLength={mode === 'login' ? 128 : 8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl border"
                  />
                  {(mode === 'register' || mode === 'reset') && (
                    <ul className="mt-2 space-y-1 text-xs" aria-live="polite" aria-label="Strength checklist">
                      {pwChecks.map((c) => (
                        <li
                          key={c.label}
                          className={c.ok ? 'text-status-success font-medium' : 'text-ink-secondary'}
                        >
                          {c.ok ? '✓' : '○'} {c.label}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {infoMsg && (
                <div
                  role="status"
                  className="p-3 rounded-xl tint-teal border border-brand-teal text-brand-teal text-sm font-medium"
                >
                  {infoMsg}
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-xl tint-red border border-status-error text-status-error text-sm font-medium"
                >
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-brand-blue text-white font-semibold hover:opacity-95 disabled:opacity-60 shadow-sm min-h-[44px]"
              >
                {submitting
                  ? 'Please wait...'
                  : mode === 'register'
                    ? 'Create Account & Personalize'
                    : mode === 'forgot'
                      ? 'Send 6-Digit Reset Code'
                      : mode === 'reset'
                        ? 'Reset Password & Sign Out Old Sessions'
                        : 'Sign In'}
              </button>

              {(mode === 'forgot' || mode === 'reset') && (
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setInfoMsg('');
                    setMode('login');
                  }}
                  className="w-full py-2 text-xs font-semibold text-brand-blue hover:underline"
                >
                  Back to Sign In
                </button>
              )}
            </form>
          </section>
        </div>
      </main>
    </div>
  );
};
