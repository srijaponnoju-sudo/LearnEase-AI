import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Settings, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';

export const SettingsPage: React.FC = () => {
  const { user, logout, notify, t, setLanguage, refreshUser } = useApp();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<{
    preferred_name?: string;
    preferred_language: 'te' | 'en' | 'hi';
    additional_languages?: string[];
    education_level_id?: string | null;
    education_level: string;
    board_id?: string | null;
    class_or_year?: string | null;
    stream_id?: string | null;
    selected_subjects?: string[];
    subject_goal: string;
    reading_complexity: 'beginner' | 'intermediate' | 'advanced';
    daily_study_minutes: number;
    exam_date?: string | null;
    local_context_preference: string;
  } | null>(null);
  const [aiStatus, setAiStatus] = useState<{
    active_mode: string;
    configured_providers: Record<string, boolean>;
  } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    Promise.all([
      apiRequest<typeof profile>('/profile'),
      apiRequest<{ active_mode: string; configured_providers: Record<string, boolean> }>('/tutor/status'),
    ])
      .then(([p, s]) => {
        setProfile(p);
        setAiStatus(s);
      })
      .catch(() => undefined);
  }, []);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    await apiRequest('/profile/onboarding', {
      method: 'PUT',
      body: JSON.stringify(profile),
    });
    setLanguage(profile.preferred_language);
    await refreshUser();
    notify('Profile preferences saved.', 'success');
  };

  const handleDeleteAccount = async () => {
    await apiRequest('/users/me', { method: 'DELETE' });
    logout();
    navigate('/auth');
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Settings className="w-6 h-6 text-brand-navy dark:text-white" /> {t.nav.settings}
        </h1>
        <p className="text-sm text-ink-secondary">
          Manage learner preferences, check AI provider availability, or permanently delete your personal account data.
        </p>
      </div>

      {aiStatus && (
        <section className="card-surface p-5 space-y-2 text-sm">
          <h2 className="font-bold">AI Provider Status</h2>
          <div>
            Active Mode:{' '}
            <strong className="uppercase">{aiStatus.active_mode.replace('_', ' ')}</strong>
          </div>
          <div className="text-xs text-ink-secondary">
            Gemini key configured: {aiStatus.configured_providers.gemini ? 'Yes' : 'No (using deterministic fallback)'} · Groq key configured:{' '}
            {aiStatus.configured_providers.groq ? 'Yes' : 'No'}
          </div>
        </section>
      )}

      {profile && (
        <form onSubmit={saveProfile} className="card-surface p-5 space-y-4">
          <h2 className="font-bold text-base">Learning Preferences ({user?.email})</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-lang" className="block text-xs font-medium mb-1">
                Preferred Language
              </label>
              <select
                id="set-lang"
                value={profile.preferred_language}
                onChange={(e) => setProfile({ ...profile, preferred_language: e.target.value as 'te' | 'en' | 'hi' })}
                className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
              >
                <option value="te">తెలుగు (Telugu)</option>
                <option value="en">English</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </select>
            </div>
            <div>
              <label htmlFor="set-level" className="block text-xs font-medium mb-1">
                Reading Complexity
              </label>
              <select
                id="set-level"
                value={profile.reading_complexity}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    reading_complexity: e.target.value as 'beginner' | 'intermediate' | 'advanced',
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
            <div>
              <label htmlFor="set-edu" className="block text-xs font-medium mb-1">
                Education Level / Board / Branch
              </label>
              <select
                id="set-edu"
                value={profile.education_level}
                onChange={(e) => {
                  const val = e.target.value;
                  const stageMap: Record<string, string> = {
                    'Nursery to Class 5': 'nursery_primary',
                    'Class 6 to 10 (SSC)': 'school_6_10',
                    'Class 6 to 10 (CBSE)': 'school_6_10',
                    'Intermediate MPC': 'intermediate',
                    'Intermediate BiPC': 'intermediate',
                    'Intermediate CEC / MEC': 'intermediate',
                    'Diploma CSE / ECE / EEE / Mech / Civil': 'diploma',
                    'B.Tech CSE / IT / AI-DS': 'btech',
                    'B.Tech ECE / EEE / Mech / Civil': 'btech',
                    'Postgraduate / Independent': 'postgraduate',
                  };
                  setProfile({
                    ...profile,
                    education_level: val,
                    education_level_id: stageMap[val] ?? profile.education_level_id ?? null,
                  });
                }}
                className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] text-sm"
              >
                <option value="Nursery to Class 5">Nursery to Class 5 (Primary)</option>
                <option value="Class 6 to 10 (SSC)">Class 6–10 SSC State Board</option>
                <option value="Class 6 to 10 (CBSE)">Class 6–10 CBSE / NCERT</option>
                <option value="Intermediate MPC">Intermediate MPC</option>
                <option value="Intermediate BiPC">Intermediate BiPC</option>
                <option value="Intermediate CEC / MEC">Intermediate CEC / MEC</option>
                <option value="Diploma CSE / ECE / EEE / Mech / Civil">Diploma / Polytechnic (All Branches)</option>
                <option value="B.Tech CSE / IT / AI-DS">B.Tech CSE / IT / AI & Data Science</option>
                <option value="B.Tech ECE / EEE / Mech / Civil">B.Tech Core Engineering (ECE/EEE/Mech/Civil)</option>
                <option value="Postgraduate / Independent">Postgraduate / Independent</option>
              </select>
              <button
                type="button"
                onClick={() => navigate('/onboarding')}
                className="mt-1.5 text-xs text-[var(--color-accent)] hover:underline font-medium"
              >
                Need to switch stream, class, or subject checkboxes? Re-run Guided Stream Setup
              </button>
            </div>
            <div>
              <label htmlFor="set-goal" className="block text-xs font-medium mb-1">
                Subject Goal
              </label>
              <input
                id="set-goal"
                value={profile.subject_goal}
                onChange={(e) => setProfile({ ...profile, subject_goal: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
              />
            </div>
            <div>
              <label htmlFor="set-ctx" className="block text-xs font-medium mb-1">
                Local Context Examples
              </label>
              <select
                id="set-ctx"
                value={profile.local_context_preference}
                onChange={(e) => setProfile({ ...profile, local_context_preference: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
              >
                <option value="everyday_life">Everyday Life</option>
                <option value="household">Household</option>
                <option value="agriculture">Agriculture</option>
                <option value="markets">Markets</option>
                <option value="transportation">Transportation</option>
                <option value="local_tech">Local Tech</option>
              </select>
            </div>
          </div>
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-brand-blue text-white text-sm font-semibold">
            Save Changes
          </button>
        </form>
      )}

      {/* Personal Data Deletion */}
      <section className="card-surface p-5 border border-status-error/50 space-y-3">
        <h2 className="font-bold text-base text-status-error flex items-center gap-2">
          <Trash2 className="w-4 h-4" /> Personal Data Removal
        </h2>
        <p className="text-xs text-ink-secondary">
          Removes your personal identifiers and deactivates your account immediately.
        </p>
        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="px-4 py-2 rounded-xl border border-status-error text-status-error text-xs font-semibold"
          >
            Delete My Personal Data
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleDeleteAccount()}
              className="px-4 py-2 rounded-xl bg-status-error text-white text-xs font-semibold"
            >
              Confirm Permanent Deletion
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="px-4 py-2 rounded-xl border border-[var(--color-border)] text-xs"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
