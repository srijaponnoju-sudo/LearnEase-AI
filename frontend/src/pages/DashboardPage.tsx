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
    topic_mastery_chart: Array<{ topic: string; subject?: string; mastery_pct: number; shuhari: string }>;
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
    selected_subjects?: string[];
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
  const [offlinePacks, setOfflinePacks] = useState<Array<{ document_id: number; title: string; subject: string }>>([]);
  const [recentSessions, setRecentSessions] = useState<Array<{ id: number; title: string; subject: string | null; topic?: string | null }>>([]);
  const [activeKpi, setActiveKpi] = useState<'xp' | 'streak' | 'mastery' | 'offline' | null>(null);
  const [loading, setLoading] = useState(true);
  const [learnInput, setLearnInput] = useState(() => searchParams.get('welcomeTopic') || '');
  const [showPathwayExplorer, setShowPathwayExplorer] = useState(false);
  const [roadmapGoal, setRoadmapGoal] = useState('');
  const [roadmapSubject, setRoadmapSubject] = useState('');
  const [roadmapData, setRoadmapData] = useState<{
    milestones: Array<{ phase: string; detail: string; checkpoint: string }>;
    note: string;
  } | null>(null);
  const [savingRoadmap, setSavingRoadmap] = useState(false);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [analytics, gamification, recommendations, revisions, docs, profile, packs, sessions] = await Promise.all([
        apiRequest<DashboardData['analytics']>('/analytics/overview'),
        apiRequest<DashboardData['gamification']>('/gamification/summary'),
        apiRequest<DashboardData['recommendations']>('/recommendations'),
        apiRequest<DashboardData['revisions']>('/revision/due'),
        apiRequest<DashboardData['docs']>('/documents'),
        apiRequest<DashboardData['profile']>('/profile'),
        getOfflinePacks().catch(() => []),
        apiRequest<Array<{ id: number; title: string; subject: string | null; topic?: string | null }>>('/tutor/sessions').catch(() => []),
      ]);
      setData({ analytics, gamification, recommendations, revisions, docs, profile });
      setOfflineCount(packs.length);
      setOfflinePacks(packs);
      setRecentSessions(sessions);
      const inferredSubj =
        profile.selected_subjects?.[0] ||
        sessions[0]?.subject ||
        analytics.subject_progress?.[0]?.subject ||
        profile.subject_goal ||
        'Computer Science';
      setRoadmapSubject((prev) => prev || inferredSubj);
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

      {/* 4 Interactive KPI Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Progress summary">
        <button
          type="button"
          onClick={() => setActiveKpi((k) => (k === 'xp' ? null : 'xp'))}
          aria-expanded={activeKpi === 'xp'}
          className={`card-interactive card-colorful-indigo p-4 text-left ${activeKpi === 'xp' ? 'ring-2 ring-indigo-500' : ''}`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-ink-secondary">
            <span>XP &amp; Level</span>
            <span className="p-1.5 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
              <Trophy className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold">Level {gamification.level}</div>
          <div className="text-xs text-ink-secondary mt-1">
            {gamification.xp} / {gamification.next_level_xp} XP · {gamification.coins} Coins
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveKpi((k) => (k === 'streak' ? null : 'streak'))}
          aria-expanded={activeKpi === 'streak'}
          className={`card-interactive card-colorful-amber p-4 text-left ${activeKpi === 'streak' ? 'ring-2 ring-amber-500' : ''}`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-ink-secondary">
            <span>Study Streak</span>
            <span className="p-1.5 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-300">
              <Flame className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold">{gamification.current_streak} day(s)</div>
          <div className="text-xs text-ink-secondary mt-1">{gamification.badges.length} badge(s) earned</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveKpi((k) => (k === 'mastery' ? null : 'mastery'))}
          aria-expanded={activeKpi === 'mastery'}
          className={`card-interactive card-colorful-teal p-4 text-left ${activeKpi === 'mastery' ? 'ring-2 ring-teal-500' : ''}`}
        >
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
        </button>

        <button
          type="button"
          onClick={() => setActiveKpi((k) => (k === 'offline' ? null : 'offline'))}
          aria-expanded={activeKpi === 'offline'}
          className={`card-interactive card-colorful-rose p-4 text-left ${activeKpi === 'offline' ? 'ring-2 ring-pink-500' : ''}`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-ink-secondary">
            <span>{t.dashboard.offlineStatus}</span>
            <span className="p-1.5 rounded-lg bg-pink-500/15 text-pink-600 dark:text-pink-300">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold">{offlineCount} pack(s)</div>
          <div className="text-xs text-brand-blue font-semibold mt-1">Click to inspect packs →</div>
        </button>
      </section>

      {/* Live Individual KPI Performance Drawer */}
      {activeKpi && (
        <section className="card-surface p-5 space-y-3" aria-label="KPI performance breakdown">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm">
              {activeKpi === 'xp' && `XP & Level ${gamification.level} Breakdown`}
              {activeKpi === 'streak' && `Study Streak (${gamification.current_streak} Day(s)) & Earned Badges`}
              {activeKpi === 'mastery' && `Topic Mastery Trends (${masteryPct}% Overall)`}
              {activeKpi === 'offline' && `Downloaded Offline Packs (${offlineCount})`}
            </h3>
            <button type="button" onClick={() => setActiveKpi(null)} className="text-xs font-semibold text-brand-blue">
              Close
            </button>
          </div>

          {activeKpi === 'xp' && (
            <div className="space-y-2 text-xs">
              <div className="w-full h-2.5 rounded-full bg-surface-muted overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-indigo-600 to-cyan-500"
                  style={{ width: `${Math.min(100, Math.round((gamification.xp / Math.max(1, gamification.next_level_xp)) * 100))}%` }}
                />
              </div>
              <p className="text-ink-secondary">
                {gamification.xp} XP earned · {Math.max(0, gamification.next_level_xp - gamification.xp)} XP needed for Level {gamification.level + 1} · {gamification.coins} Coins available.
              </p>
            </div>
          )}

          {activeKpi === 'streak' && (
            <div className="space-y-2 text-xs">
              <p className="text-ink-secondary">
                Active streak: <strong>{gamification.current_streak} day(s)</strong>. Badges earned:{' '}
                {gamification.badges.length > 0 ? gamification.badges.map((b) => b.title).join(', ') : 'Complete a quiz or Teach-Back to earn your first badge.'}
              </p>
            </div>
          )}

          {activeKpi === 'mastery' && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
              {analytics.topic_mastery_chart.length === 0 ? (
                <p className="text-ink-secondary">No assessed topics yet. Take a timed quiz in Practice Centre to see live trends.</p>
              ) : (
                analytics.topic_mastery_chart.map((tm) => (
                  <div key={tm.topic} className="p-2.5 rounded-xl border border-[var(--color-border)] bg-surface-muted/40">
                    <div className="flex justify-between font-semibold">
                      <span className="truncate">{tm.topic}</span>
                      <span>{tm.mastery_pct}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-surface-muted mt-1 overflow-hidden">
                      <div className="h-full bg-brand-teal" style={{ width: `${tm.mastery_pct}%` }} />
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeKpi === 'offline' && (
            <div className="space-y-2 text-xs">
              {offlinePacks.length === 0 ? (
                <p className="text-ink-secondary">No offline packs downloaded yet.</p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-2">
                  {offlinePacks.map((pk) => (
                    <div key={pk.document_id} className="p-2.5 rounded-xl border border-[var(--color-border)]">
                      <div className="font-semibold">{pk.title}</div>
                      <div className="text-ink-secondary">{pk.subject}</div>
                    </div>
                  ))}
                </div>
              )}
              <Link to="/offline" className="inline-block font-semibold text-brand-blue hover:underline">
                Manage Offline Packs &amp; Sync →
              </Link>
            </div>
          )}
        </section>
      )}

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
              <input
                aria-label="Roadmap target subject"
                value={roadmapSubject}
                onChange={(e) => setRoadmapSubject(e.target.value)}
                placeholder="Subject (e.g., Data Structures, Physics)"
                className="px-2.5 py-1.5 rounded-lg border text-xs bg-surface-card"
              />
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

          {/* Recommended Next (Strictly filtered to student's active working subjects/topics) */}
          <section className="card-surface p-5">
            <h2 className="font-bold text-base mb-3">{t.dashboard.recommended}</h2>
            {(() => {
              const activeTerms = new Set(
                [
                  ...(profile.selected_subjects || []),
                  ...(analytics.subject_progress || []).map((s) => s.subject),
                  ...(analytics.topic_mastery_chart || []).map((tItem) => tItem.topic),
                  ...recentSessions.map((s) => s.subject || ''),
                  ...recentSessions.map((s) => s.topic || ''),
                ]
                  .map((v) => v.trim().toLowerCase())
                  .filter(Boolean),
              );
              const matchedRecs = recommendations.recommendations.filter(
                (r) =>
                  activeTerms.size === 0 ||
                  activeTerms.has(r.topic.toLowerCase()) ||
                  [...activeTerms].some((term) => r.title.toLowerCase().includes(term) || r.reason.toLowerCase().includes(term)),
              );
              const displayRecs = (matchedRecs.length > 0 ? matchedRecs : recommendations.recommendations).slice(0, 4);
              return (
                <div className="space-y-2.5">
                  {displayRecs.map((rec, i) => (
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
              );
            })()}
          </section>

          {/* Continue Learning & Recent Activity (Real sessions + uploads + ways to improve) */}
          <section className="card-surface p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base">{t.dashboard.continueLearning} &amp; Recent Activity</h2>
              <Link to="/tutor" className="text-xs font-semibold text-brand-blue hover:underline">
                Open AI Tutor →
              </Link>
            </div>

            {recentSessions.length > 0 ? (
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wide text-ink-secondary">
                  Your Active AI Tutor Sessions
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  {recentSessions.slice(0, 4).map((s) => (
                    <Link
                      key={s.id}
                      to={`/tutor?prompt=${encodeURIComponent(s.title)}`}
                      className="card-interactive p-3.5 block"
                    >
                      <div className="font-semibold text-sm truncate">{s.title}</div>
                      <div className="text-xs text-ink-secondary mt-1">
                        {s.subject || 'General'} {s.topic ? `· ${s.topic}` : ''}
                      </div>
                    </Link>
                  ))}
                </div>
                <div className="p-3.5 rounded-xl border border-[var(--color-border)] bg-surface-muted/40 space-y-2">
                  <div className="text-xs font-bold">Ways to Improve Your Current Topic ({recentSessions[0]?.topic || recentSessions[0]?.subject || 'Active Study'})</div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to={`/tutor?prompt=${encodeURIComponent(`Explain ${recentSessions[0]?.topic || recentSessions[0]?.title} with a visual diagram and comparison table`)}`}
                      className="px-3 py-1 rounded-lg bg-brand-blue text-white text-xs font-semibold"
                    >
                      Visual Diagram
                    </Link>
                    <Link
                      to={`/tutor?prompt=${encodeURIComponent(`Explain ${recentSessions[0]?.topic || recentSessions[0]?.title} in simpler everyday words`)}`}
                      className="px-3 py-1 rounded-lg border border-[var(--color-border)] bg-surface-card text-xs font-semibold"
                    >
                      Simpler Explanation
                    </Link>
                    <Link
                      to={`/practice?topic=${encodeURIComponent(recentSessions[0]?.subject || recentSessions[0]?.topic || '')}`}
                      className="px-3 py-1 rounded-lg bg-brand-teal text-white text-xs font-semibold"
                    >
                      Timed Quiz
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              (() => {
                const realUploads = docs.filter((d) => !d.is_sample_demo);
                const shownDocs = realUploads.length > 0 ? realUploads : docs;
                return shownDocs.length === 0 ? (
                  <p className="text-sm text-ink-secondary">
                    No active sessions or textbooks yet. Ask the AI Tutor above or upload your own PDF/notes in My Library.
                  </p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {shownDocs.slice(0, 4).map((d) => (
                      <Link key={d.id} to={`/tutor?doc_id=${d.id}`} className="card-interactive p-3.5 block">
                        <div className="font-semibold text-sm truncate">{d.title}</div>
                        <div className="text-xs text-ink-secondary mt-1">{d.subject}</div>
                      </Link>
                    ))}
                  </div>
                );
              })()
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
            {(() => {
              const activeSet = new Set(
                [
                  ...(profile.selected_subjects || []),
                  ...(analytics.subject_progress || []).map((s) => s.subject),
                  ...recentSessions.map((s) => s.subject || ''),
                ]
                  .map((v) => v.trim().toLowerCase())
                  .filter(Boolean),
              );
              const matchedTopics = analytics.topic_mastery_chart
                .filter(
                  (tm) =>
                    tm.mastery_pct < 70 &&
                    (activeSet.size === 0 ||
                      activeSet.has((tm.subject || '').toLowerCase()) ||
                      activeSet.has(tm.topic.toLowerCase())),
                )
                .slice(0, 5);
              return matchedTopics.length === 0 ? (
                <p className="text-xs text-ink-secondary">
                  No weak areas flagged yet for your active subjects.
                </p>
              ) : (
                <ul className="space-y-2">
                  {matchedTopics.map((w) => (
                    <li key={w.topic} className="flex items-center justify-between text-sm p-2.5 rounded-xl bg-surface-muted">
                      <span className="font-medium">
                        {w.topic} <span className="text-xs text-ink-secondary">({w.mastery_pct}%)</span>
                      </span>
                      <Link
                        to={`/practice?topic=${encodeURIComponent(w.topic)}`}
                        className="text-xs text-brand-blue font-semibold hover:underline"
                      >
                        Practise
                      </Link>
                    </li>
                  ))}
                </ul>
              );
            })()}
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
