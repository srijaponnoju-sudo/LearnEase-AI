import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';

interface AnalyticsPayload {
  is_empty: boolean;
  summary: {
    documents_uploaded: number;
    assessments_completed: number;
    teach_backs_completed: number;
    games_completed: number;
    pending_study_tasks: number;
    lessons_completed?: number;
    misconceptions_resolved?: number;
    active_misconceptions?: number;
    average_estimated_mastery: number;
    weak_areas: string[];
    strong_areas: string[];
  };
  subject_progress?: Array<{ subject: string; avg_mastery_pct: number; topic_count: number }>;
  quiz_trend: Array<{ label: string; score_pct: number }>;
  topic_mastery_chart: Array<{ topic: string; subject?: string; mastery_pct: number; accuracy_pct: number; shuhari: string }>;
  methodology_note: string;
}

interface PilotComparisonPayload {
  has_pilot_data: boolean;
  average_gain_pct: number;
  comparisons: Array<{
    topic: string;
    subject: string;
    pre_test_pct: number;
    post_test_pct: number;
    gain_pct: number;
    attempts_count: number;
  }>;
  note: string;
}

export const AnalyticsPage: React.FC = () => {
  const { t } = useApp();
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [pilot, setPilot] = useState<PilotComparisonPayload | null>(null);

  useEffect(() => {
    apiRequest<AnalyticsPayload>('/analytics/overview')
      .then(setData)
      .catch(() => setData(null));
    apiRequest<PilotComparisonPayload>('/analytics/pilot-comparison')
      .then(setPilot)
      .catch(() => setPilot(null));
  }, []);

  if (!data) {
    return (
      <div className="card-surface p-6 text-sm text-ink-secondary">
        Executive Learning Report requires online sync to read persisted performance history.
      </div>
    );
  }

  const exportJsonReport = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `learnease_executive_report_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tooltipStyle = {
    backgroundColor: 'var(--color-card)',
    borderColor: 'var(--color-border)',
    color: 'var(--color-text)',
    borderRadius: '0.75rem',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t.nav.analytics} — Executive Learning Report</h1>
          <p className="text-sm text-ink-secondary">{data.methodology_note}</p>
        </div>
        <button
          type="button"
          onClick={exportJsonReport}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-blue text-white text-xs sm:text-sm font-semibold shrink-0"
        >
          <Download className="w-4 h-4" /> Export Report (JSON)
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="card-interactive p-4">
          <div className="text-xs text-ink-secondary">Quizzes Completed</div>
          <div className="text-2xl font-extrabold mt-1">{data.summary.assessments_completed}</div>
        </div>
        <div className="card-interactive p-4">
          <div className="text-xs text-ink-secondary">Teach-Back Sessions</div>
          <div className="text-2xl font-extrabold mt-1">{data.summary.teach_backs_completed}</div>
        </div>
        <div className="card-interactive p-4">
          <div className="text-xs text-ink-secondary">Misconceptions Resolved</div>
          <div className="text-2xl font-extrabold mt-1">{data.summary.misconceptions_resolved ?? 0}</div>
        </div>
        <div className="card-interactive p-4">
          <div className="text-xs text-ink-secondary">Lessons Completed</div>
          <div className="text-2xl font-extrabold mt-1">{data.summary.lessons_completed ?? 0}</div>
        </div>
        <div className="card-interactive p-4">
          <div className="text-xs text-ink-secondary">Documents Indexed</div>
          <div className="text-2xl font-extrabold mt-1">{data.summary.documents_uploaded}</div>
        </div>
      </div>

      {data.subject_progress && data.subject_progress.length > 0 && (
        <section className="card-surface p-5 space-y-3">
          <h2 className="font-bold text-base">Subject-Wise Progress Breakdown</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.subject_progress.map((sp) => (
              <div key={sp.subject} className="p-3.5 rounded-xl border border-[var(--color-border)] bg-surface-muted/50 space-y-1.5">
                <div className="flex justify-between text-xs font-bold">
                  <span>{sp.subject}</span>
                  <span className="text-brand-teal">{sp.avg_mastery_pct}%</span>
                </div>
                <div className="text-[11px] text-ink-secondary">{sp.topic_count} tracked topic(s)</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {data.is_empty ? (
        <div className="card-surface p-8 text-center text-sm text-ink-secondary">
          No recorded activities yet — charts and executive summaries populate strictly from persisted quiz scores, Teach-Back sessions, misconceptions, and game completions.
        </div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          <section className="card-surface p-5" aria-label="Topic Mastery Chart">
            <h2 className="font-bold text-base mb-4">Estimated Topic Mastery (%)</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.topic_mastery_chart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="topic" tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="mastery_pct" name="Mastery Estimate %" fill="var(--color-teal)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="card-surface p-5" aria-label="Assessment Trend Chart">
            <h2 className="font-bold text-base mb-4">Recent Quiz Score Trend (%)</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.quiz_trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey="score_pct" name="Score %" stroke="var(--color-blue)" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}

      {pilot && (
        <section className="card-surface p-5 space-y-3" aria-label="Pilot Pre-Test vs Post-Test Comparison">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-base">Pilot Pre-Test vs Post-Test Comparison</h2>
            {pilot.has_pilot_data && (
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full tint-teal text-status-success">
                Avg Gain: {pilot.average_gain_pct >= 0 ? '+' : ''}{pilot.average_gain_pct}%
              </span>
            )}
          </div>
          <p className="text-xs text-ink-secondary">{pilot.note}</p>
          {pilot.has_pilot_data && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {pilot.comparisons.map((c) => (
                <div key={c.topic} className="p-3 rounded-xl border border-[var(--color-border)] text-xs space-y-1">
                  <div className="font-semibold text-sm">{c.topic}</div>
                  <div className="text-ink-secondary">
                    Pre-Test: <strong>{c.pre_test_pct}%</strong> · Post-Test: <strong>{c.post_test_pct}%</strong>
                  </div>
                  <div className={c.gain_pct >= 0 ? 'text-status-success font-semibold' : 'text-status-warning font-semibold'}>
                    Gain: {c.gain_pct >= 0 ? '+' : ''}{c.gain_pct}% ({c.attempts_count} attempts)
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
