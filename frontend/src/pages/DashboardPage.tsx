import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
import { CurriculumBrowser } from '../components/CurriculumBrowser';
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
    education_level: string;
    subject_goal: string;
    daily_study_minutes: number;
  };
}

export const DashboardPage: React.FC = () => {
  const { user, t, notify } = useApp();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [offlineCount, setOfflineCount] = useState(0);
  const [loading, setLoading] = useState(true);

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

  return (
    <div className="space-y-6">
      {/* Polished Hero Banner */}
      <section className="card-surface p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-gradient-to-br from-[#14213D] via-[#1C305C] to-[#0F4C5C] text-white border-none">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-semibold">
            <span>{profile.education_level}</span>
            <span>·</span>
            <span>{profile.daily_study_minutes} mins/day goal</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {t.dashboard.greeting}, {user?.full_name}
          </h1>
          <p className="text-sm text-slate-200 line-clamp-2">
            Focus: <strong>{profile.subject_goal}</strong>
          </p>
          <div className="flex flex-wrap gap-2.5 pt-2">
            <Link
              to="/tutor"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-teal text-white text-sm font-semibold hover:opacity-95 shadow-sm"
            >
              <Sparkles className="w-4 h-4" /> Ask AI Tutor
            </Link>
            <Link
              to="/practice"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 text-white text-sm font-semibold hover:bg-white/25"
            >
              <Target className="w-4 h-4" /> Practice & Teach-Back
            </Link>
            <Link
              to="/onboarding"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-white/25 text-xs font-semibold hover:bg-white/10"
            >
              Change Stream / Onboarding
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

      {/* Honest Empty State Notice */}
      {analytics.is_empty && (
        <section className="card-surface p-5 border-l-4 border-l-brand-blue tint-blue flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-bold text-sm">Clean Starting Slate — Real Progress Only</h2>
            <p className="text-xs text-ink-secondary mt-1">{t.dashboard.emptyNotice}</p>
          </div>
          <Link
            to="/tutor"
            className="px-4 py-2 rounded-xl bg-brand-blue text-white text-xs font-semibold shrink-0"
          >
            Start Asking in AI Tutor
          </Link>
        </section>
      )}

      {/* 4 KPI Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Progress summary">
        <div className="card-interactive p-4">
          <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
            <span>XP & Level</span>
            <Trophy className="w-4 h-4 text-brand-blue" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-extrabold">Level {gamification.level}</div>
          <div className="text-xs text-ink-secondary mt-1">
            {gamification.xp} / {gamification.next_level_xp} XP · {gamification.coins} Coins
          </div>
        </div>

        <div className="card-interactive p-4">
          <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
            <span>Study Streak</span>
            <Flame className="w-4 h-4 text-status-warning" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-extrabold">{gamification.current_streak} day(s)</div>
          <div className="text-xs text-ink-secondary mt-1">{gamification.badges.length} badge(s) earned</div>
        </div>

        <div className="card-interactive p-4">
          <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
            <span>{t.dashboard.topicMastery}</span>
            <Sparkles className="w-4 h-4 text-brand-teal" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-extrabold">{masteryPct}%</div>
          <div className="text-xs text-ink-secondary mt-1">
            {analytics.summary.assessments_completed} quiz(zes) · {analytics.summary.teach_backs_completed} teach-back(s)
          </div>
        </div>

        <div className="card-interactive p-4">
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

      {/* Interactive All-India Curriculum Explorer (Nursery-10th, Inter, Diploma, B.Tech) */}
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

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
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
