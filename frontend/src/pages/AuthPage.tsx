import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpenCheck, Globe2, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest, ApiError } from '../lib/api';

interface AuthResponse {
  access_token: string;
  refresh_token: string;
  user: {
    id: number;
    email: string;
    full_name: string;
    role: 'student' | 'teacher' | 'admin';
    onboarding_completed: boolean;
    preferred_language: 'en' | 'te' | 'hi';
  };
}

export const AuthPage: React.FC = () => {
  const { loginSuccess, notify, t, language, setLanguage } = useApp();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'student' | 'teacher'>('student');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const endpoint = mode === 'register' ? '/auth/register' : '/auth/login';
      const body =
        mode === 'register'
          ? { email, full_name: fullName, password, role }
          : { email, password };
      const data = await apiRequest<AuthResponse>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      loginSuccess(data.access_token, data.refresh_token, data.user);
      notify(mode === 'register' ? 'Account created! Let us personalize your learning profile.' : 'Signed in successfully.', 'success');
      navigate(data.user.onboarding_completed ? '/' : '/onboarding');
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to connect to server.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-bg flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid md:grid-cols-2 gap-6 items-stretch">
        {/* Product Story Panel */}
        <section className="card-surface p-6 sm:p-8 flex flex-col justify-between bg-brand-navy text-white border-none">
          <div>
            <div className="flex items-center gap-3 mb-6">
              <img src="/icons/learnease-icon.svg" alt="LearnEase AI" className="w-10 h-10 rounded-xl" />
              <span className="text-xl font-bold tracking-tight">LearnEase AI</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold leading-snug mb-3">
              Understand in your language. Learn at your pace.
            </h1>
            <p className="text-sm text-slate-200 leading-relaxed mb-6">
              {t.tagline} Designed for Telugu, Hindi, and English learners to grasp English-medium materials with verified page citations, misconception diagnosis, Teach-Back feedback, and offline learning packs.
            </p>
            <ul className="space-y-3 text-sm text-slate-100">
              <li className="flex items-start gap-2.5">
                <Globe2 className="w-4 h-4 text-teal-300 mt-0.5 shrink-0" />
                <span>Ask questions in Telugu or Hindi over English textbooks with real source citations.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <BookOpenCheck className="w-4 h-4 text-teal-300 mt-0.5 shrink-0" />
                <span>Works cleanly even without paid API keys or constant internet via offline packs.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-teal-300 mt-0.5 shrink-0" />
                <span>Strict privacy: your uploaded textbooks and progress remain private unless consented.</span>
              </li>
            </ul>
          </div>

          <div className="mt-8 pt-4 border-t border-white/20 flex items-center justify-between gap-2 text-xs text-slate-200">
            <span>Interface Language:</span>
            <select
              aria-label="Choose welcome language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as 'en' | 'te' | 'hi')}
              className="px-2.5 py-1.5 rounded-lg bg-white/10 border border-white/25 text-white"
            >
              <option value="te" className="text-slate-900">తెలుగు (Telugu)</option>
              <option value="en" className="text-slate-900">English</option>
              <option value="hi" className="text-slate-900">हिन्दी (Hindi)</option>
            </select>
          </div>
        </section>

        {/* Auth Form Panel */}
        <section className="card-surface p-6 sm:p-8 flex flex-col justify-center">
          <div className="flex gap-2 mb-6 p-1 rounded-xl bg-surface-muted" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => setMode('register')}
              className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-colors ${
                mode === 'register' ? 'bg-surface-card shadow-sm text-brand-navy dark:text-white' : 'text-ink-secondary'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => setMode('login')}
              className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-colors ${
                mode === 'login' ? 'bg-surface-card shadow-sm text-brand-navy dark:text-white' : 'text-ink-secondary'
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
                    placeholder="e.g., Kavya / Srija"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] bg-surface-card"
                  />
                </div>
                <div>
                  <label htmlFor="auth-role" className="block text-sm font-medium mb-1">
                    Account Role
                  </label>
                  <select
                    id="auth-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as 'student' | 'teacher')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] bg-surface-card"
                  >
                    <option value="student">Student / Independent Learner</option>
                    <option value="teacher">Teacher / Mentor</option>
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
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] bg-surface-card"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-sm font-medium mb-1">
                Password (min 8 characters)
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] bg-surface-card"
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-status-error text-status-error text-sm"
              >
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-brand-blue text-white font-semibold hover:opacity-95 disabled:opacity-60"
            >
              {submitting ? 'Please wait...' : mode === 'register' ? 'Register & Start Onboarding' : 'Sign In'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
