import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  ChevronDown,
  ChevronUp,
  Flame,
  Gamepad2,
  MessageSquareText,
  Send,
  Sparkles,
  Trophy,
  UploadCloud,
  WifiOff,
} from 'lucide-react';
import { CurriculumBrowser } from '../components/CurriculumBrowser';
import { triggerContextualTutor } from '../components/FloatingTutorAgent';
import { StatRing } from '../components/StatRing';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { getOfflinePacks } from '../lib/offlineDb';

interface DashboardData {
  analytics: {
    is_empty: boolean;
    summary: {
      documents_uploaded: number;
      assessments_completed: number;
      teach_backs_completed: number;
      games_completed: number;
      pending_study_tasks: number;
      lessons_completed?: number;
      misconceptions_resolved?: number;
      average_estimated_mastery: number;
      weak_areas: string[];
      strong_areas: string[];
    };
    subject_progress?: Array<{ subject: string; avg_mastery_pct: number; topic_count: number }>;
    recent_assessments?: Array<{ id: number; subject: string; topic: string; score: number; max_score: number; submitted_at: string }>;
    recent_resources?: Array<{ id: number; title: string; resource_type: string; created_at: string }>;
    topic_mastery_chart: Array<{ topic: string; mastery_pct: number; shuhari: string }>;
  };
  gamification: {
    xp: number;
    level: number;
    next_level_xp: number;
    coins: number;
    current_streak: number;
    badges: Array<{ code: string; title: string }>;
    daily_missions: Array<{
      code: string;
      title: string;
      progress_count: number;
      target_count: number;
      xp_reward: number;
      completed: boolean;
    }>;
  };
  recommendations: {
    recommendations: Array<{
      title: string;
      reason: string;
      topic: string;
      action_route: string;
    }>;
    kaizen: {
      weakest_topic: string | null;
      micro_target: string;
      trend_note: string;
    };
  };
  revisions: Array<{ topic: string; subject: string; is_due_now: boolean; next_revision_at: string }>;
  docs: Array<{ id: number; title: string; subject: string; is_sample_demo: boolean }>;
  profile: {
    preferred_name?: string | null;
    learner_identity?: string | null;
    education_level?: string | null;
    subject_goal: string;
    knowledge_level?: string;
    learning_pace?: string;
    daily_study_minutes: number;
    onboarding_path?: string | null;
  };
}

const IDENTITY_LABELS: Record<string, string> = {
  self_directed: 'Self-Directed Learner',
  school: 'School Student',
  intermediate: 'Intermediate Student',
  diploma: 'Diploma Student',
  undergraduate: 'Undergraduate Student',
  postgraduate: 'Postgraduate Student',
  working_professional: 'Working Professional',
  competitive_exam: 'Competitive Exam Learner',
  other: 'Independent Learner',
};

const KNOWLEDGE_LABELS: Record<string, string> = {
  start_from_zero: 'Starting from Zero',
  beginner: 'Beginner Comfort',
  intermediate: 'Intermediate Comfort',
  advanced: 'Advanced Comfort',
  assess_my_level: 'Adaptive Assessment Mode',
};

const TOPIC_SUGGESTIONS = [
  'Teach me mathematics from zero.',
  'I want to learn Python programming.',
  'Explain artificial intelligence in simple language.',
  'Teach me English grammar.',
  'Help me understand physics.',
  'I want to prepare for competitive examinations.',
  'Explain a topic from my uploaded textbook.',
];

export const DashboardPage: React.FC = () => {
  const { user, profile: ctxProfile, language, t, notify } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [data, setData] = useState<DashboardData | null>(null);
  const [offlineCount, setOfflineCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [learnInput, setLearnInput] = useState(() => searchParams.get('welcomeTopic') || '');
  const [showPathwayExplorer, setShowPathwayExplorer] = useState(false);
  const [roadmapGoal, setRoadmapGoal] = useState('');
  const [roadmapSubject, setRoadmapSubject] = useState('Mathematics');
  const [roadmapData, setRoadmapData] = useState<{
    milestones: Array<{ phase: string; detail: string; checkpoint: string }>;
    note: string;
  } | null>(null);
  const [savingRoadmap, setSavingRoadmap] = useState(false);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [analytics, gamification, recommendations, revisions, docs, profile, packs] = await Promise.all([
        apiRequest<DashboardData['analytics']>('/analytics/overview'),
        apiRequest<DashboardData['gamification']>('/gamification/summary'),
        apiRequest<DashboardData['recommendations']>('/recommendations'),
        apiRequest<DashboardData['revisions']>('/revision/due'),
        apiRequest<DashboardData['docs']>('/documents'),
        apiRequest<DashboardData['profile']>('/profile'),
        getOfflinePacks().catch(() => []),
      ]);
      setData({ analytics, gamification, recommendations, revisions, docs, profile });
      setOfflineCount(packs.length);
    } catch {
      const packs = await getOfflinePacks().catch(() => []);
      setOfflineCount(packs.length);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-32 rounded-2xl bg-surface-muted animate-pulse" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-surface-muted animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="card-surface p-6 space-y-3">
        <div className="flex items-center gap-2 font-semibold text-status-warning">
          <WifiOff className="w-5 h-5" /> Offline Mode Active
        </div>
        <p className="text-sm text-ink-secondary">
          Live dashboard records could not be reached, but you have <strong>{offlineCount}</strong> downloaded offline learning pack(s) ready.
        </p>
        <Link
          to="/offline"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-blue text-white text-sm font-semibold"
        >
          Open Offline Learning <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const { analytics, gamification, recommendations, revisions, docs, profile } = data;
  const dueNow = revisions.filter((r) => r.is_due_now);
  const masteryPct = Math.round(analytics.summary.average_estimated_mastery * 100);
  const missionsDone = gamification.daily_missions.filter((m) => m.completed).length;
  const missionPct = Math.round((missionsDone / Math.max(1, gamification.daily_missions.length)) * 100);
  const displayName = profile.preferred_name || ctxProfile?.preferred_name || user?.full_name || 'Learner';
  const contextBadge =
    profile.education_level ||
    (profile.learner_identity && IDENTITY_LABELS[profile.learner_identity]) ||
    'Open & Self-Directed Learning';
  const knowledgeBadge =
    (profile.knowledge_level && KNOWLEDGE_LABELS[profile.knowledge_level]) || 'Flexible Learning Level';

  const handleLearnTodaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = (learnInput.trim() || profile.subject_goal || '').trim();
    if (!q) {
      notify('Please enter a topic or question (or click one of the example suggestions below).', 'warning');
      return;
    }
    navigate(`/tutor?prompt=${encodeURIComponent(q)}`);
  };

  return (
    <div className="space-y-6">
      {/* Polished Universal Welcome Banner */}
      <section className="card-surface p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-gradient-to-br from-[#14213D] via-[#1C305C] to-[#0F4C5C] text-white border-none">
        <div className="space-y-2.5 max-w-2xl">
          <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-[11px] font-semibold">
            <span>{contextBadge}</span>
            <span>·</span>
            <span>{knowledgeBadge}</span>
            <span>·</span>
            <span>{profile.daily_study_minutes} mins/day</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {t.dashboard.greeting}, {displayName}
          </h1>
          <p className="text-sm text-slate-200 line-clamp-2">
            Current focus: <strong>{profile.subject_goal || 'Open Learning'}</strong>
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <Link
              to="/tutor"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-teal text-white text-sm font-semibold hover:opacity-95 shadow-sm"
            >
              <Sparkles className="w-4 h-4" /> Open AI Tutor
            </Link>
            <Link
              to="/library"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 text-white text-sm font-semibold hover:bg-white/25"
            >
              <UploadCloud className="w-4 h-4" /> Upload Study Material
            </Link>
            <Link
              to="/onboarding"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-white/25 text-xs font-semibold hover:bg-white/10"
            >
              Personalise Preferences
            </Link>
          </div>
        </div>

        {/* Visual Progress Rings */}
        <div className="flex flex-wrap sm:flex-nowrap gap-5 bg-black/20 p-4 rounded-2xl border border-white/15">
          <StatRing
            value={masteryPct}
            label="Mastery Est."
            sublabel={`${analytics.topic_mastery_chart.length} topic(s)`}
            color="#2DD4BF"
          />
          <StatRing
            value={missionPct}
            label="Daily Missions"
            sublabel={`${missionsDone}/${gamification.daily_missions.length} done`}
            color="#60A5FA"
          />
        </div>
      </section>

      {/* Primary First-Use Action: What Would You Like To Learn Today? */}
      <section className="card-surface p-5 sm:p-6 space-y-4 border-l-4 border-l-brand-teal" aria-label="Start learning prompt">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-bold flex items-center gap-2">
              <MessageSquareText className="w-5 h-5 text-brand-teal" />
              {t.dashboard.learnTodayTitle || 'What would you like to learn today?'}
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Enter any question, concept, or skill — from foundational basics to university and exam topics.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              triggerContextualTutor({
                prompt: learnInput.trim() || `Help me get started with ${profile.subject_goal || 'my learning goals'}.`,
              })
            }
            className="text-xs font-semibold text-brand-blue hover:underline shrink-0 text-left sm:text-right"
          >
            Quick-Ask in Side Assistant →
          </button>
        </div>

        <form onSubmit={handleLearnTodaySubmit} className="flex flex-col sm:flex-row gap-2.5">
          <label htmlFor="learn-today-input" className="sr-only">
            What would you like to learn today?
          </label>
          <input
            id="learn-today-input"
            value={learnInput}
            onChange={(e) => setLearnInput(e.target.value)}
            placeholder="Type any topic or question (e.g., Teach me Python from zero, Explain Newton's laws in Telugu...)"
            className="flex-1 px-4 py-3 rounded-xl border text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-brand-blue text-white text-sm font-semibold shadow-sm hover:opacity-95 shrink-0"
          >
            <Send className="w-4 h-4" /> Learn with AI Tutor
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {TOPIC_SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => setLearnInput(suggestion)}
              className={`px-3 py-1.5 rounded-full text-xs border transition-colors text-left ${
                learnInput === suggestion
                  ? 'border-brand-blue tint-blue font-semibold'
                  : 'border-[var(--color-border)] bg-surface-muted/60 hover:border-brand-blue'
              }`}
            >
              {suggestion}
            </button>
          ))}
        </div>
      </section>

      {/* Honest Empty State Notice */}
      {analytics.is_empty && (
        <section className="card-surface p-5 border-l-4 border-l-brand-blue tint-blue flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-bold text-sm">Clean Starting Slate — Real Progress Only</h2>
            <p className="text-xs text-ink-secondary mt-1">{t.dashboard.emptyNotice}</p>
          </div>
          <Link
            to="/practice"
            className="px-4 py-2 rounded-xl bg-brand-blue text-white text-xs font-semibold shrink-0"
          >
            Try Practice & Teach-Back
          </Link>
        </section>
      )}

      {/* 4 KPI Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Progress summary">
        <div className="card-interactive card-colorful-indigo p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-secondary">
            <span>XP & Level</span>
            <span className="p-1.5 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
              <Trophy className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold">Level {gamification.level}</div>
          <div className="text-xs text-ink-secondary mt-1">
            {gamification.xp} / {gamification.next_level_xp} XP · {gamification.coins} Coins
          </div>
        </div>

        <div className="card-interactive card-colorful-amber p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-secondary">
            <span>Study Streak</span>
            <span className="p-1.5 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-300">
              <Flame className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold">{gamification.current_streak} day(s)</div>
          <div className="text-xs text-ink-secondary mt-1">{gamification.badges.length} badge(s) earned</div>
        </div>

        <div className="card-interactive card-colorful-teal p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-secondary">
            <span>{t.dashboard.topicMastery}</span>
            <span className="p-1.5 rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-300">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold">{masteryPct}%</div>
          <div className="text-xs text-ink-secondary mt-1">
            {analytics.summary.assessments_completed} quiz(zes) · {analytics.summary.teach_backs_completed} teach-back(s)
          </div>
        </div>

        <div className="card-interactive card-colorful-rose p-4">
          <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
            <span>{t.dashboard.offlineStatus}</span>
            <BookOpen className="w-4 h-4 text-status-success" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-extrabold">{offlineCount} pack(s)</div>
          <Link to="/offline" className="text-xs text-brand-blue font-semibold hover:underline mt-1 inline-block">
            Manage offline downloads →
          </Link>
        </div>
      </section>

      {/* Optional Academic & Curriculum Explorer */}
      <section className="card-surface p-4 sm:p-5 space-y-3">
        <button
          type="button"
          onClick={() => setShowPathwayExplorer((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left"
          aria-expanded={showPathwayExplorer}
        >
          <div>
            <div className="font-bold text-sm">Explore Optional Structured Pathways (School, Inter, Diploma & B.Tech)</div>
            <div className="text-xs text-ink-secondary">
              Browse sample curricula and discipline guides anytime — not required for self-directed study.
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-blue shrink-0">
            {showPathwayExplorer ? (
              <>
                Hide <ChevronUp className="w-4 h-4" />
              </>
            ) : (
              <>
                Browse <ChevronDown className="w-4 h-4" />
              </>
            )}
          </span>
        </button>

        {showPathwayExplorer && (
          <CurriculumBrowser
            onLoadSampleChapter={async (stageId, branchName) => {
              await apiRequest(`/documents/demo-seed?stage_id=${stageId}`, { method: 'POST' });
              notify(`Loaded sample study guide for ${branchName}!`, 'success');
              void loadDashboard();
            }}
            onSelectSubject={(stageId, _branchName, subject) => {
              navigate(`/practice?stage_id=${stageId}&topic=${encodeURIComponent(subject)}`);
            }}
          />
        )}
      </section>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Personalised Learning Strategy */}
          <section className="card-surface p-5 space-y-3" aria-label="Personalised Learning Strategy">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-base">Your Learning Strategy</h2>
                <p className="text-xs text-ink-secondary">
                  Understand → Diagnose → Learn → Practise → Evaluate → Revise → Master
                </p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-full bg-surface-muted font-semibold">
                {profile.daily_study_minutes} mins/day · {masteryPct}% overall
              </span>
            </div>
            {analytics.is_empty ? (
              <div className="p-3.5 rounded-xl border border-[var(--color-border)] bg-surface-muted/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-semibold text-sm">Current Stage: Understand & Diagnose</div>
                  <p className="text-ink-secondary mt-0.5">
                    We do not have enough learning activity yet to rank weak topics. Start with a short diagnostic or ask the AI Tutor any topic above.
                  </p>
                </div>
                <Link
                  to="/practice"
                  className="px-3.5 py-2 rounded-lg bg-brand-teal text-white font-semibold shrink-0 text-center"
                >
                  Start Short Diagnostic
                </Link>
              </div>
            ) : (
              <div className="grid sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded-xl border border-[var(--color-border)] bg-surface-muted/40">
                  <div className="font-bold text-ink-secondary uppercase text-[10px]">1. Goal & Focus</div>
                  <div className="font-semibold mt-1">{profile.subject_goal || 'Open Learning'}</div>
                  <div className="text-ink-secondary mt-0.5">
                    {analytics.summary.weak_areas.length > 0
                      ? `Priority gap: ${analytics.summary.weak_areas[0]}`
                      : 'Building foundational fluency'}
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-[var(--color-border)] bg-surface-muted/40">
                  <div className="font-bold text-ink-secondary uppercase text-[10px]">2. Next Action</div>
                  <div className="font-semibold mt-1">
                    {dueNow.length > 0
                      ? `Revise ${dueNow[0].topic}`
                      : recommendations.recommendations[0]?.title || 'Continue Learning'}
                  </div>
                  <div className="text-ink-secondary mt-0.5">
                    {dueNow.length > 0
                      ? `${dueNow.length} topic(s) due for spaced repetition`
                      : recommendations.recommendations[0]?.reason || 'Based on your recent activity'}
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-[var(--color-border)] bg-surface-muted/40">
                  <div className="font-bold text-ink-secondary uppercase text-[10px]">3. Evidence Snapshot</div>
                  <div className="font-semibold mt-1">
                    {analytics.summary.assessments_completed} quiz(zes) · {analytics.summary.teach_backs_completed} teach-back(s)
                  </div>
                  <div className="text-ink-secondary mt-0.5">
                    {analytics.summary.strong_areas.length > 0
                      ? `Strongest: ${analytics.summary.strong_areas[0]}`
                      : 'Complete a practice check to build confidence'}
                  </div>
                </div>
              </div>
            )}

            {/* Adjustable Goal Roadmap Form */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const goalText = (roadmapGoal.trim() || profile.subject_goal || `Master ${roadmapSubject}`).trim();
                setSavingRoadmap(true);
                try {
                  const res = await apiRequest<{
                    milestones: Array<{ phase: string; detail: string; checkpoint: string }>;
                    note: string;
                  }>('/learning/roadmap', {
                    method: 'POST',
                    body: JSON.stringify({
                      target_goal: goalText,
                      target_subject: roadmapSubject,
                      current_level: profile.knowledge_level || 'beginner',
                      preferred_language: language || 'en',
                      daily_minutes: Math.max(10, Math.min(240, profile.daily_study_minutes || 30)),
                      target_weeks: 4,
                    }),
                  });
                  setRoadmapData(res);
                  notify('Personalised roadmap updated and saved to Revision Planner.', 'success');
                } catch {
                  notify('Could not generate roadmap right now.', 'error');
                } finally {
                  setSavingRoadmap(false);
                }
              }}
              className="pt-2 border-t border-[var(--color-border)] flex flex-col sm:flex-row gap-2 items-stretch sm:items-center"
            >
              <input
                aria-label="Roadmap learning goal"
                value={roadmapGoal}
                onChange={(e) => setRoadmapGoal(e.target.value)}
                placeholder="Adjust goal (e.g., Master Java Arrays, Prepare for SSC)"
                className="flex-1 px-3 py-1.5 rounded-lg border text-xs bg-surface-card"
              />
              <select
                aria-label="Roadmap target subject"
                value={roadmapSubject}
                onChange={(e) => setRoadmapSubject(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border text-xs bg-surface-card"
              >
                <option value="Mathematics">Mathematics</option>
                <option value="Programming">Programming</option>
                <option value="Physics">Physics</option>
                <option value="Chemistry">Chemistry</option>
                <option value="English Grammar">English Grammar</option>
                <option value="Data Science & AI">Data Science & AI</option>
                <option value="General Aptitude & Reasoning">General Aptitude</option>
              </select>
              <button
                type="submit"
                disabled={savingRoadmap}
                className="px-3.5 py-1.5 rounded-lg bg-brand-navy text-white dark:bg-brand-blue text-xs font-semibold shrink-0 disabled:opacity-50"
              >
                {savingRoadmap ? 'Updating...' : 'Update Roadmap'}
              </button>
            </form>

            {roadmapData && (
              <div className="space-y-2 pt-2 text-xs">
                <div className="grid sm:grid-cols-3 gap-2">
                  {roadmapData.milestones.map((m) => (
                    <div key={m.phase} className="p-2.5 rounded-lg border border-[var(--color-border)] bg-surface-muted/30">
                      <div className="font-bold text-brand-blue">{m.phase}</div>
                      <div className="text-ink-secondary mt-0.5">{m.detail}</div>
                      <div className="mt-1 font-semibold">Checkpoint: {m.checkpoint}</div>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-ink-secondary">{roadmapData.note}</p>
              </div>
            )}
          </section>

          {/* Kaizen Daily Target */}
          <section className="card-surface p-5 border-l-4 border-l-brand-teal">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 className="font-bold text-base">Kaizen AI — Today’s Micro-Improvement</h2>
              {recommendations.kaizen.weakest_topic && (
                <span className="text-xs px-2.5 py-1 rounded-full tint-teal font-semibold">
                  Focus: {recommendations.kaizen.weakest_topic}
                </span>
              )}
            </div>
            <p className="text-sm leading-relaxed">{recommendations.kaizen.micro_target}</p>
            <p className="text-xs text-ink-secondary mt-2">{recommendations.kaizen.trend_note}</p>
          </section>

          {/* Recommended Activities */}
          <section className="card-surface p-5">
            <h2 className="font-bold text-base mb-3">{t.dashboard.recommended}</h2>
            <div className="space-y-2.5">
              {recommendations.recommendations.slice(0, 4).map((rec, i) => (
                <div
                  key={`${rec.topic}-${i}`}
                  className="p-3.5 rounded-xl border border-[var(--color-border)] bg-surface-muted/40 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-sm">{rec.title}</div>
                    <div className="text-xs text-ink-secondary mt-0.5">{rec.reason}</div>
                  </div>
                  <Link
                    to={rec.action_route}
                    className="px-3.5 py-1.5 rounded-lg bg-brand-blue text-white text-xs font-semibold shrink-0 hover:opacity-95"
                  >
                    Open
                  </Link>
                </div>
              ))}
            </div>
          </section>

          {/* Continue Learning & Recent Activity */}
          <section className="card-surface p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base">{t.dashboard.continueLearning} & Recent Activity</h2>
              <Link to="/library" className="text-xs font-semibold text-brand-blue hover:underline">
                Open Library →
              </Link>
            </div>
            {docs.length === 0 ? (
              <p className="text-sm text-ink-secondary">
                No textbooks loaded yet. Use the Curriculum Explorer above or upload your PDF/PPTX/DOCX in Library.
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {docs.slice(0, 4).map((d) => (
                  <Link key={d.id} to="/tutor" className="card-interactive p-3.5 block">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm truncate">{d.title}</span>
                      {d.is_sample_demo && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full tint-amber font-bold shrink-0">
                          SAMPLE
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-ink-secondary mt-1">{d.subject}</div>
                  </Link>
                ))}
              </div>
            )}

            {/* Subject-wise progress & recent assessments */}
            {analytics.subject_progress && analytics.subject_progress.length > 0 && (
              <div className="pt-3 border-t border-[var(--color-border)] space-y-2">
                <div className="text-xs font-bold uppercase tracking-wide text-ink-secondary">
                  Subject-Wise Progress
                </div>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {analytics.subject_progress.map((sp) => (
                    <div key={sp.subject} className="p-2.5 rounded-xl bg-surface-muted/60 border border-[var(--color-border)]">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="truncate">{sp.subject}</span>
                        <span>{sp.avg_mastery_pct}%</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-surface-muted mt-1.5 overflow-hidden">
                        <div className="h-full bg-brand-teal" style={{ width: `${sp.avg_mastery_pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {analytics.recent_assessments && analytics.recent_assessments.length > 0 && (
              <div className="pt-3 border-t border-[var(--color-border)] space-y-1.5 text-xs">
                <div className="font-bold uppercase tracking-wide text-ink-secondary">Recent Assessments</div>
                {analytics.recent_assessments.slice(0, 3).map((ra) => (
                  <div key={ra.id} className="flex items-center justify-between py-1">
                    <span>{ra.subject} · {ra.topic}</span>
                    <span className="font-semibold text-brand-blue">{ra.score}/{ra.max_score}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Rail */}
        <div className="space-y-6">
          <section className="card-surface p-5">
            <h2 className="font-bold text-base mb-3">{t.dashboard.missions}</h2>
            <div className="space-y-3">
              {gamification.daily_missions.map((m) => (
                <div key={m.code} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs sm:text-sm gap-2">
                    <span className={m.completed ? 'line-through text-ink-secondary' : 'font-medium'}>
                      {m.title}
                    </span>
                    <span className="text-xs font-bold text-brand-teal shrink-0">+{m.xp_reward} XP</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-surface-muted overflow-hidden">
                    <div
                      className={`h-full ${m.completed ? 'bg-status-success' : 'bg-brand-blue'}`}
                      style={{ width: `${Math.min(100, (m.progress_count / m.target_count) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="card-surface p-5">
            <div className="flex items-center gap-2 font-bold text-base mb-3">
              <AlertTriangle className="w-4 h-4 text-status-warning" aria-hidden="true" />
              <h2>{t.dashboard.weakTopics}</h2>
            </div>
            {analytics.summary.weak_areas.length === 0 ? (
              <p className="text-xs text-ink-secondary">No weak areas flagged yet.</p>
            ) : (
              <ul className="space-y-2">
                {analytics.summary.weak_areas.map((w) => (
                  <li key={w} className="flex items-center justify-between text-sm p-2.5 rounded-xl bg-surface-muted">
                    <span className="font-medium">{w}</span>
                    <Link to="/practice" className="text-xs text-brand-blue font-semibold hover:underline">
                      Practise
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card-surface p-5">
            <div className="flex items-center gap-2 font-bold text-base mb-2">
              <CalendarCheck className="w-4 h-4 text-brand-teal" aria-hidden="true" />
              <h2>{t.dashboard.revisionDue}</h2>
            </div>
            <p className="text-xs text-ink-secondary mb-3">
              {dueNow.length} topic(s) due for spaced-repetition review now.
            </p>
            <div className="flex gap-2">
              <Link
                to="/revision"
                className="flex-1 text-center py-2 rounded-xl bg-surface-muted text-xs font-semibold hover:opacity-90"
              >
                Revision Planner
              </Link>
              <Link
                to="/games"
                className="flex-1 inline-flex items-center justify-center gap-1 py-2 rounded-xl bg-brand-blue text-white text-xs font-semibold hover:opacity-95"
              >
                <Gamepad2 className="w-3.5 h-3.5" /> Play Games
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
