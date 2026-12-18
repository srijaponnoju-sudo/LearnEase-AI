import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  Flame,
  Gamepad2,
  Sparkles,
  Target,
  Trophy,
  WifiOff,
} from 'lucide-react';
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
      average_estimated_mastery: number;
      weak_areas: string[];
      strong_areas: string[];
    };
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
}

export const DashboardPage: React.FC = () => {
  const { user, t, notify } = useApp();
  const [data, setData] = useState<DashboardData | null>(null);
  const [offlineCount, setOfflineCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [dailyGoalMin, setDailyGoalMin] = useState(30);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [analytics, gamification, recommendations, revisions, docs, profile, packs] = await Promise.all([
        apiRequest<DashboardData['analytics']>('/analytics/overview'),
        apiRequest<DashboardData['gamification']>('/gamification/summary'),
        apiRequest<DashboardData['recommendations']>('/recommendations'),
        apiRequest<DashboardData['revisions']>('/revision/due'),
        apiRequest<DashboardData['docs']>('/documents'),
        apiRequest<{ daily_study_minutes: number }>('/profile'),
        getOfflinePacks().catch(() => []),
      ]);
      setData({ analytics, gamification, recommendations, revisions, docs });
      setDailyGoalMin(profile.daily_study_minutes);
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

  const handleSeedDemo = async () => {
    try {
      await apiRequest('/documents/demo-seed', { method: 'POST' });
      notify('Sample Foundation Textbook added (clearly labeled Sample Demo Content).', 'success');
      void loadDashboard();
    } catch {
      notify('Could not seed sample textbook right now.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-24 rounded-2xl bg-surface-muted animate-pulse" />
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
        <Link to="/offline" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-blue text-white text-sm font-semibold">
          Open Offline Learning <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const { analytics, gamification, recommendations, revisions, docs } = data;
  const dueNow = revisions.filter((r) => r.is_due_now);

  return (
    <div className="space-y-6">
      {/* Greeting Banner */}
      <section className="card-surface p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-brand-navy to-slate-800 text-white border-none">
        <div>
          <h1 className="text-2xl font-bold">
            {t.dashboard.greeting}, {user?.full_name}
          </h1>
          <p className="text-sm text-slate-200 mt-1">
            {t.dashboard.dailyGoal}: <strong>{dailyGoalMin} mins</strong> · Current focus:{' '}
            <strong>{docs[0]?.subject || 'Get started with your first textbook'}</strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/tutor"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-teal text-white text-sm font-semibold hover:opacity-95"
          >
            <Sparkles className="w-4 h-4" /> Ask AI Tutor
          </Link>
          <Link
            to="/practice"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 text-white text-sm font-semibold hover:bg-white/25"
          >
            <Target className="w-4 h-4" /> Practice & Teach-Back
          </Link>
        </div>
      </section>

      {/* Honest Empty State for First-Time Learners */}
      {analytics.is_empty && (
        <section className="card-surface p-5 border-l-4 border-l-brand-blue flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold text-base">No Fabricated Metrics — Real Learning Tracking Only</h2>
            <p className="text-sm text-ink-secondary mt-1">{t.dashboard.emptyNotice}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleSeedDemo()}
            className="px-4 py-2.5 rounded-xl bg-brand-blue text-white text-sm font-semibold shrink-0"
          >
            Load Sample Chapter (Demo)
          </button>
        </section>
      )}

      {/* Top Real-Data Stat Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Progress summary">
        <div className="card-surface p-4">
          <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
            <span>XP & Level</span>
            <Trophy className="w-4 h-4 text-brand-blue" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-bold">Level {gamification.level}</div>
          <div className="text-xs text-ink-secondary mt-1">
            {gamification.xp} XP · {gamification.coins} Coins
          </div>
        </div>

        <div className="card-surface p-4">
          <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
            <span>Study Streak</span>
            <Flame className="w-4 h-4 text-status-warning" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-bold">{gamification.current_streak} day(s)</div>
          <div className="text-xs text-ink-secondary mt-1">
            {gamification.badges.length} badge(s) earned
          </div>
        </div>

        <div className="card-surface p-4">
          <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
            <span>{t.dashboard.topicMastery}</span>
            <Sparkles className="w-4 h-4 text-brand-teal" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-bold">
            {Math.round(analytics.summary.average_estimated_mastery * 100)}%
          </div>
          <div className="text-xs text-ink-secondary mt-1">
            Estimate across {analytics.topic_mastery_chart.length} topic(s)
          </div>
        </div>

        <div className="card-surface p-4">
          <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
            <span>{t.dashboard.offlineStatus}</span>
            <BookOpen className="w-4 h-4 text-status-success" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-bold">{offlineCount} pack(s)</div>
          <Link to="/offline" className="text-xs text-brand-blue underline mt-1 inline-block">
            Manage offline downloads
          </Link>
        </div>
      </section>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Kaizen, Recommendations, Continue Learning */}
        <div className="lg:col-span-2 space-y-6">
          {/* Kaizen Daily Target */}
          <section className="card-surface p-5">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-bold text-base">Kaizen AI — Today’s Micro-Improvement</h2>
              {recommendations.kaizen.weakest_topic && (
                <span className="text-xs px-2.5 py-1 rounded-full bg-surface-muted font-medium">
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
            <div className="space-y-3">
              {recommendations.recommendations.slice(0, 4).map((rec, i) => (
                <div
                  key={`${rec.topic}-${i}`}
                  className="p-3.5 rounded-xl border border-[var(--color-border)] flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-sm">{rec.title}</div>
                    <div className="text-xs text-ink-secondary mt-0.5">{rec.reason}</div>
                  </div>
                  <Link
                    to={rec.action_route}
                    className="px-3 py-1.5 rounded-lg bg-surface-muted hover:bg-brand-blue hover:text-white text-xs font-semibold shrink-0"
                  >
                    Open
                  </Link>
                </div>
              ))}
            </div>
          </section>

          {/* Continue Learning / Recent Textbooks */}
          <section className="card-surface p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-base">{t.dashboard.continueLearning}</h2>
              <Link to="/library" className="text-xs font-semibold text-brand-blue underline">
                Open Library
              </Link>
            </div>
            {docs.length === 0 ? (
              <p className="text-sm text-ink-secondary">
                No textbooks uploaded yet. Upload a PDF, PPTX, DOCX, or load the Sample Demo Chapter in Library.
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {docs.slice(0, 4).map((d) => (
                  <Link
                    key={d.id}
                    to="/tutor"
                    className="p-3.5 rounded-xl border border-[var(--color-border)] hover:border-brand-blue block"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm truncate">{d.title}</span>
                      {d.is_sample_demo && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold shrink-0">
                          SAMPLE
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-ink-secondary mt-1">{d.subject}</div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Col: Today's Missions, Weak Topics, Revisions */}
        <div className="space-y-6">
          <section className="card-surface p-5">
            <h2 className="font-bold text-base mb-3">{t.dashboard.missions}</h2>
            <div className="space-y-3">
              {gamification.daily_missions.map((m) => (
                <div key={m.code} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className={m.completed ? 'line-through text-ink-secondary' : 'font-medium'}>
                      {m.title}
                    </span>
                    <span className="text-xs font-semibold text-brand-teal">+{m.xp_reward} XP</span>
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
              <p className="text-xs text-ink-secondary">No weak areas flagged yet from completed quizzes.</p>
            ) : (
              <ul className="space-y-2">
                {analytics.summary.weak_areas.map((w) => (
                  <li key={w} className="flex items-center justify-between text-sm p-2 rounded-lg bg-surface-muted">
                    <span>{w}</span>
                    <Link to="/practice" className="text-xs text-brand-blue font-semibold">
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
            <p className="text-sm text-ink-secondary mb-3">
              {dueNow.length} topic(s) due for spaced-repetition review now.
            </p>
            <div className="flex gap-2">
              <Link to="/revision" className="flex-1 text-center py-2 rounded-xl bg-surface-muted text-xs font-semibold">
                Revision Planner
              </Link>
              <Link
                to="/games"
                className="flex-1 inline-flex items-center justify-center gap-1 py-2 rounded-xl bg-brand-navy text-white text-xs font-semibold"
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
