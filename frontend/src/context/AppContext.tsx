import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { TRANSLATIONS, type LangCode } from '../i18n/translations';
import { apiRequest, clearTokens, getAccessToken, setTokens } from '../lib/api';
import { clearSyncedEvents, getQueuedSyncEvents, setLastSyncedAt } from '../lib/offlineDb';

export interface UserSummary {
  id: number;
  email: string;
  full_name: string;
  role: 'student' | 'teacher' | 'parent' | 'admin';
  onboarding_completed: boolean;
  preferred_language: LangCode;
}

export interface LearnerProfile {
  preferred_name?: string | null;
  preferred_language: LangCode;
  additional_languages: string[];
  learner_identity?: string | null;
  education_level_id?: string | null;
  education_level?: string | null;
  board_id?: string | null;
  class_or_year?: string | null;
  stream_id?: string | null;
  selected_subjects: string[];
  subject_goal: string;
  topics_of_interest: string[];
  short_term_goal?: string | null;
  long_term_goal?: string | null;
  existing_knowledge?: string | null;
  reading_complexity: 'beginner' | 'intermediate' | 'advanced';
  learning_pace: 'relaxed' | 'moderate' | 'intensive';
  knowledge_level: 'start_from_zero' | 'beginner' | 'intermediate' | 'advanced' | 'assess_my_level';
  teaching_preferences: string[];
  preferred_teaching_mode: 'patient' | 'visual' | 'exam_coach' | 'socratic' | 'practical';
  daily_study_minutes: number;
  exam_date?: string | null;
  local_context_preference: string;
  onboarding_path?: 'quick_start' | 'personalised' | null;
  onboarding_completed: boolean;
  diagnostic_skipped: boolean;
  diagnostic_score?: number | null;
}

export interface AccessibilityState {
  text_to_speech: boolean;
  larger_fonts: boolean;
  font_scale: number;
  line_spacing: number;
  high_contrast: boolean;
  dark_mode: boolean;
  reduced_motion: boolean;
  screen_reader_friendly: boolean;
  captions: boolean;
  simplified_reading_mode: boolean;
}

const DEFAULT_A11Y: AccessibilityState = {
  text_to_speech: false,
  larger_fonts: false,
  font_scale: 100,
  line_spacing: 1.6,
  high_contrast: false,
  dark_mode: false,
  reduced_motion: false,
  screen_reader_friendly: true,
  captions: true,
  simplified_reading_mode: false,
};

interface ToastItem {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  message: string;
}

interface AppContextValue {
  user: UserSummary | null;
  profile: LearnerProfile | null;
  loadingAuth: boolean;
  language: LangCode;
  setLanguage: (lang: LangCode) => void;
  t: (typeof TRANSLATIONS)['en'];
  a11y: AccessibilityState;
  updateA11y: (patch: Partial<AccessibilityState>) => Promise<void>;
  isOnline: boolean;
  pendingSyncCount: number;
  refreshPendingSyncCount: () => Promise<void>;
  syncNow: () => Promise<{ applied: number; duplicates_skipped: number } | null>;
  loginSuccess: (access: string, refresh: string, user: UserSummary) => void;
  refreshUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  logout: () => void;
  toasts: ToastItem[];
  notify: (message: string, type?: ToastItem['type']) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [profile, setProfile] = useState<LearnerProfile | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [language, setLanguageState] = useState<LangCode>(
    () => (localStorage.getItem('learnease_lang') as LangCode) || 'te',
  );
  const [a11y, setA11y] = useState<AccessibilityState>(() => {
    try {
      const saved = localStorage.getItem('learnease_a11y');
      return saved ? { ...DEFAULT_A11Y, ...JSON.parse(saved) } : DEFAULT_A11Y;
    } catch {
      return DEFAULT_A11Y;
    }
  });
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  // Apply accessibility classes and CSS tokens to document root
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', a11y.dark_mode);
    root.classList.toggle('high-contrast', a11y.high_contrast);
    root.classList.toggle('reduced-motion', a11y.reduced_motion);
    root.classList.toggle('simplified-reading', a11y.simplified_reading_mode);
    const effectiveScale = a11y.larger_fonts && a11y.font_scale < 120 ? 120 : a11y.font_scale;
    root.style.setProperty('--font-scale', `${effectiveScale}%`);
    root.style.setProperty('--line-spacing', String(a11y.line_spacing));
    localStorage.setItem('learnease_a11y', JSON.stringify(a11y));
  }, [a11y]);

  const setLanguage = useCallback((lang: LangCode) => {
    setLanguageState(lang);
    localStorage.setItem('learnease_lang', lang);
    document.documentElement.lang = lang;
  }, []);

  const refreshPendingSyncCount = useCallback(async () => {
    try {
      const queued = await getQueuedSyncEvents();
      setPendingSyncCount(queued.length);
    } catch {
      setPendingSyncCount(0);
    }
  }, []);

  const syncNow = useCallback(async () => {
    if (!navigator.onLine || !getAccessToken()) return null;
    const queued = await getQueuedSyncEvents();
    if (queued.length === 0) return { applied: 0, duplicates_skipped: 0 };
    const result = await apiRequest<{ applied: number; duplicates_skipped: number; errors: unknown[] }>(
      '/offline/sync',
      { method: 'POST', body: JSON.stringify({ events: queued }) },
    );
    await clearSyncedEvents(queued.map((e) => e.client_event_id));
    await setLastSyncedAt(new Date().toISOString());
    await refreshPendingSyncCount();
    notify(`Synced ${result.applied} offline activity record(s).`, 'success');
    return result;
  }, [notify, refreshPendingSyncCount]);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      notify('Internet connection restored — checking offline sync queue.', 'info');
      void syncNow();
    };
    const onOffline = () => {
      setIsOnline(false);
      notify('You are offline. Downloaded packs and quizzes remain available.', 'warning');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    void refreshPendingSyncCount();
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [notify, refreshPendingSyncCount, syncNow]);

  const refreshProfile = useCallback(async () => {
    if (!getAccessToken()) {
      setProfile(null);
      return;
    }
    try {
      const p = await apiRequest<LearnerProfile>('/profile');
      setProfile(p);
    } catch {
      // keep non-fatal when offline or test mocks omit /profile
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setProfile(null);
      setLoadingAuth(false);
      return;
    }
    try {
      const me = await apiRequest<UserSummary>('/users/me');
      setUser(me);
      if (me.preferred_language) setLanguage(me.preferred_language);
      const [prefs, prof] = await Promise.all([
        apiRequest<AccessibilityState>('/accessibility'),
        apiRequest<LearnerProfile>('/profile').catch(() => null),
      ]);
      setA11y(prefs);
      if (prof) setProfile(prof);
    } catch {
      clearTokens();
      setUser(null);
      setProfile(null);
    } finally {
      setLoadingAuth(false);
    }
  }, [setLanguage]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const updateA11y = useCallback(
    async (patch: Partial<AccessibilityState>) => {
      setA11y((prev) => ({ ...prev, ...patch }));
      if (getAccessToken() && navigator.onLine) {
        try {
          const saved = await apiRequest<AccessibilityState>('/accessibility', {
            method: 'PATCH',
            body: JSON.stringify(patch),
          });
          setA11y(saved);
        } catch {
          notify('Accessibility setting applied locally; sync pending.', 'warning');
        }
      }
    },
    [notify],
  );

  const loginSuccess = useCallback(
    (access: string, refresh: string, nextUser: UserSummary) => {
      setTokens(access, refresh);
      setUser(nextUser);
      if (nextUser.preferred_language) setLanguage(nextUser.preferred_language);
      void refreshUser();
    },
    [refreshUser, setLanguage],
  );

  const logout = useCallback(() => {
    clearTokens();
    setUser(null);
    setProfile(null);
    notify('Signed out safely.', 'info');
  }, [notify]);

  return (
    <AppContext.Provider
      value={{
        user,
        profile,
        loadingAuth,
        language,
        setLanguage,
        t: TRANSLATIONS[language],
        a11y,
        updateA11y,
        isOnline,
        pendingSyncCount,
        refreshPendingSyncCount,
        syncNow,
        loginSuccess,
        refreshUser,
        refreshProfile,
        logout,
        toasts,
        notify,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
