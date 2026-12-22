import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Settings, Trash2 } from 'lucide-react';
import { useApp, type LearnerProfile } from '../context/AppContext';
import { apiRequest } from '../lib/api';

const TEACHING_PREFS = [
  ['simple_explanations', 'Simple explanations'],
  ['detailed_explanations', 'Detailed explanations'],
  ['visual_explanations', 'Visual explanations'],
  ['practical_examples', 'Practical examples'],
  ['step_by_step', 'Step-by-step teaching'],
  ['question_based', 'Question-based teaching'],
] as const;

export const SettingsPage: React.FC = () => {
  const { user, logout, notify, t, setLanguage, refreshUser } = useApp();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<LearnerProfile | null>(null);
  const [topicsDraft, setTopicsDraft] = useState('');
  const [aiStatus, setAiStatus] = useState<{
    active_mode: string;
    configured_providers: Record<string, boolean>;
  } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    Promise.all([
      apiRequest<LearnerProfile>('/profile'),
      apiRequest<{ active_mode: string; configured_providers: Record<string, boolean> }>('/tutor/status'),
    ])
      .then(([p, s]) => {
        setProfile(p);
        setTopicsDraft((p.topics_of_interest || []).join(', '));
        setAiStatus(s);
      })
      .catch(() => undefined);
  }, []);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const topicsList = topicsDraft
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    const updated = await apiRequest<LearnerProfile>('/profile/preferences', {
      method: 'PATCH',
      body: JSON.stringify({
        preferred_name: profile.preferred_name,
        preferred_language: profile.preferred_language,
        additional_languages: profile.additional_languages,
        learner_identity: profile.learner_identity || null,
        education_level_id: profile.education_level_id || null,
        education_level: profile.education_level || null,
        subject_goal: profile.subject_goal,
        topics_of_interest: topicsList,
        short_term_goal: profile.short_term_goal || null,
        long_term_goal: profile.long_term_goal || null,
        existing_knowledge: profile.existing_knowledge || null,
        reading_complexity: profile.reading_complexity,
        learning_pace: profile.learning_pace,
        knowledge_level: profile.knowledge_level,
        teaching_preferences: profile.teaching_preferences,
        daily_study_minutes: profile.daily_study_minutes,
        local_context_preference: profile.local_context_preference,
      }),
    });
    setProfile(updated);
    setLanguage(updated.preferred_language);
    await refreshUser();
    notify('Universal learner preferences saved.', 'success');
  };

  const toggleTeachingPref = (prefId: string) => {
    if (!profile) return;
    const current = profile.teaching_preferences || [];
    const next = current.includes(prefId)
      ? current.filter((x) => x !== prefId)
      : [...current, prefId];
    setProfile({ ...profile, teaching_preferences: next });
  };

  const handleDeleteAccount = async () => {
    await apiRequest('/users/me', { method: 'DELETE' });
    logout();
    navigate('/auth');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Settings className="w-6 h-6 text-brand-navy dark:text-white" /> {t.nav.settings}
        </h1>
        <p className="text-sm text-ink-secondary">
          Manage your identity, language, starting comfort level, optional academic background, AI status, or personal data.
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
        <form onSubmit={saveProfile} className="card-surface p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-base">Universal Learner Profile ({user?.email})</h2>
            <button
              type="button"
              onClick={() => navigate('/onboarding')}
              className="text-xs font-semibold text-brand-blue hover:underline"
            >
              Open Full Onboarding Setup →
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-pref-name" className="block text-xs font-medium mb-1">
                Preferred Display Name
              </label>
              <input
                id="set-pref-name"
                value={profile.preferred_name || ''}
                onChange={(e) => setProfile({ ...profile, preferred_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
              />
            </div>

            <div>
              <label htmlFor="set-identity" className="block text-xs font-medium mb-1">
                Learning Identity (Optional)
              </label>
              <select
                id="set-identity"
                value={profile.learner_identity || ''}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    learner_identity: e.target.value || null,
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
              >
                <option value="">Open / Prefer not to specify</option>
                <option value="self_directed">Self-directed learner</option>
                <option value="school">School student</option>
                <option value="intermediate">Intermediate student</option>
                <option value="diploma">Diploma student</option>
                <option value="undergraduate">Undergraduate student</option>
                <option value="postgraduate">Postgraduate student</option>
                <option value="working_professional">Working professional</option>
                <option value="competitive_exam">Competitive examination learner</option>
                <option value="other">Other / Returning learner</option>
              </select>
            </div>

            <div>
              <label htmlFor="set-lang" className="block text-xs font-medium mb-1">
                Primary Language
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
              <label htmlFor="set-klevel" className="block text-xs font-medium mb-1">
                Initial Knowledge-Level Preference
              </label>
              <select
                id="set-klevel"
                value={profile.knowledge_level || 'beginner'}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    knowledge_level: e.target.value as LearnerProfile['knowledge_level'],
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
              >
                <option value="start_from_zero">Start from Zero</option>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="assess_my_level">Let LearnEase assess my level</option>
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
              <label htmlFor="set-pace" className="block text-xs font-medium mb-1">
                Learning Pace
              </label>
              <select
                id="set-pace"
                value={profile.learning_pace || 'moderate'}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    learning_pace: e.target.value as LearnerProfile['learning_pace'],
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
              >
                <option value="relaxed">Relaxed & Gentle</option>
                <option value="moderate">Moderate</option>
                <option value="intensive">Intensive Daily</option>
              </select>
            </div>

            <div>
              <label htmlFor="set-edu" className="block text-xs font-medium mb-1">
                Academic Background (Optional)
              </label>
              <select
                id="set-edu"
                value={profile.education_level || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  const stageMap: Record<string, string | null> = {
                    '': null,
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
                    education_level: val || null,
                    education_level_id: stageMap[val] ?? profile.education_level_id ?? null,
                  });
                }}
                className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
              >
                <option value="">None / Self-Directed Learning</option>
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
            </div>

            <div>
              <label htmlFor="set-goal" className="block text-xs font-medium mb-1">
                Primary Learning Goal
              </label>
              <input
                id="set-goal"
                value={profile.subject_goal}
                onChange={(e) => setProfile({ ...profile, subject_goal: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
              />
            </div>

            <div>
              <label htmlFor="set-topics" className="block text-xs font-medium mb-1">
                Topics of Interest (comma-separated)
              </label>
              <input
                id="set-topics"
                value={topicsDraft}
                onChange={(e) => setTopicsDraft(e.target.value)}
                placeholder="Python, Mathematics, Communication"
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

          <div className="space-y-2">
            <span className="block text-xs font-medium">Preferred Explanation Methods</span>
            <div className="flex flex-wrap gap-2">
              {TEACHING_PREFS.map(([id, label]) => {
                const active = (profile.teaching_preferences || []).includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggleTeachingPref(id)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-semibold ${
                      active ? 'bg-brand-teal text-white border-brand-teal' : 'border-[var(--color-border)]'
                    }`}
                  >
                    {active ? '✓ ' : '+ '}
                    {label}
                  </button>
                );
              })}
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
