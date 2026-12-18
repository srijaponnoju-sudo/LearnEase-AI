import React, { useEffect, useState } from 'react';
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
    average_estimated_mastery: number;
    weak_areas: string[];
    strong_areas: string[];
  };
  quiz_trend: Array<{ label: string; score_pct: number }>;
  topic_mastery_chart: Array<{ topic: string; mastery_pct: number; accuracy_pct: number; shuhari: string }>;
  methodology_note: string;
}

export const AnalyticsPage: React.FC = () => {
  const { t } = useApp();
  const [data, setData] = useState<AnalyticsPayload | null>(null);

  useEffect(() => {
    apiRequest<AnalyticsPayload>('/analytics/overview')
      .then(setData)
      .catch(() => setData(null));
  }, []);

  if (!data) {
    return (
      <div className="card-surface p-6 text-sm text-ink-secondary">
        Analytics charts require online sync to read recorded performance history.
      </div>
    );
  }

  const tooltipStyle = {
    backgroundColor: 'var(--color-card)',
    borderColor: 'var(--color-border)',
    color: 'var(--color-text)',
    borderRadius: '0.75rem',
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t.nav.analytics}</h1>
        <p className="text-sm text-ink-secondary">{data.methodology_note}</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="card-interactive p-4">
          <div className="text-xs text-ink-secondary">Quizzes Completed</div>
          <div className="text-2xl font-extrabold mt-1">{data.summary.assessments_completed}</div>
        </div>
        <div className="card-interactive p-4">
          <div className="text-xs text-ink-secondary">Teach-Back Sessions</div>
          <div className="text-2xl font-extrabold mt-1">{data.summary.teach_backs_completed}</div>
        </div>
        <div className="card-interactive p-4">
          <div className="text-xs text-ink-secondary">Games Finished</div>
          <div className="text-2xl font-extrabold mt-1">{data.summary.games_completed}</div>
        </div>
        <div className="card-interactive p-4">
          <div className="text-xs text-ink-secondary">Documents Indexed</div>
          <div className="text-2xl font-extrabold mt-1">{data.summary.documents_uploaded}</div>
        </div>
      </div>

      {data.is_empty ? (
        <div className="card-surface p-8 text-center text-sm text-ink-secondary">
          No recorded activities yet — charts populate strictly from real quiz scores, Teach-Back sessions, and game completions.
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
    </div>
  );
};
