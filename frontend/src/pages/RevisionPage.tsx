import React, { useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';

interface PlanTask {
  id: number;
  subject: string;
  topic: string;
  task_type: string;
  scheduled_date: string;
  estimated_minutes: number;
  status: string;
  reason: string;
}

interface RevisionItem {
  topic: string;
  subject: string;
  estimated_mastery: number;
  next_revision_at: string;
  is_due_now: boolean;
}

export const RevisionPage: React.FC = () => {
  const { notify, t } = useApp();
  const [tasks, setTasks] = useState<PlanTask[]>([]);
  const [revisions, setRevisions] = useState<RevisionItem[]>([]);
  const [subject, setSubject] = useState('All');
  const [dailyMinutes, setDailyMinutes] = useState(30);

  const loadAll = async () => {
    try {
      const [plan, revs] = await Promise.all([
        apiRequest<PlanTask[]>('/learning/study-plan'),
        apiRequest<RevisionItem[]>('/revision/due'),
      ]);
      setTasks(plan);
      setRevisions(revs);
    } catch {
      notify('Study planner requires online connection.', 'warning');
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const generatePlan = async () => {
    await apiRequest('/learning/study-plan/generate', {
      method: 'POST',
      body: JSON.stringify({ subject, daily_minutes: dailyMinutes }),
    });
    notify('7-day smart study plan generated!', 'success');
    void loadAll();
  };

  const reschedule = async () => {
    await apiRequest('/learning/study-plan/reschedule', { method: 'POST' });
    notify('Missed tasks rescheduled realistically.', 'info');
    void loadAll();
  };

  const completeTask = async (id: number) => {
    await apiRequest(`/learning/study-plan/${id}/complete`, { method: 'PATCH' });
    notify('Study task completed!', 'success');
    void loadAll();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t.nav.revision} & Forgetting Predictor</h1>
        <p className="text-sm text-ink-secondary">
          Spaced-repetition review schedule and realistic weekly study planner that adapts when tasks are missed.
        </p>
      </div>

      {/* Study Plan Generator */}
      <section className="card-surface p-5 flex flex-wrap items-end gap-4">
        <div>
          <label htmlFor="plan-subj" className="block text-xs font-medium mb-1">
            Focus Subject
          </label>
          <select
            id="plan-subj"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
          >
            <option value="All">All Subjects</option>
            <option value="Biology">Biology</option>
            <option value="Physics">Physics</option>
            <option value="Mathematics">Mathematics</option>
            <option value="Computer Science">Computer Science</option>
          </select>
        </div>
        <div>
          <label htmlFor="plan-mins" className="block text-xs font-medium mb-1">
            Daily Available Time (mins)
          </label>
          <input
            id="plan-mins"
            type="number"
            min={15}
            max={180}
            value={dailyMinutes}
            onChange={(e) => setDailyMinutes(Number(e.target.value))}
            className="w-32 px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
          />
        </div>
        <button
          type="button"
          onClick={() => void generatePlan()}
          className="px-4 py-2.5 rounded-xl bg-brand-blue text-white text-sm font-semibold"
        >
          Generate Smart Study Plan
        </button>
        <button
          type="button"
          onClick={() => void reschedule()}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--color-border)] text-sm font-medium"
        >
          <RefreshCw className="w-4 h-4" /> Reschedule Missed Tasks
        </button>
      </section>

      <div className="grid lg:grid-cols-2 gap-6">
        <section className="card-surface p-5 space-y-3">
          <h2 className="font-bold text-base flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-brand-blue" /> Study Schedule ({tasks.length})
          </h2>
          {tasks.length === 0 ? (
            <p className="text-sm text-ink-secondary">Click “Generate Smart Study Plan” above to create a 7-day schedule.</p>
          ) : (
            tasks.map((task) => (
              <div key={task.id} className="p-3.5 rounded-xl border border-[var(--color-border)] flex items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-sm">
                    {task.topic} ({task.task_type})
                  </div>
                  <div className="text-xs text-ink-secondary">
                    {task.scheduled_date} · {task.estimated_minutes} min · {task.reason}
                  </div>
                </div>
                {task.status === 'completed' ? (
                  <span className="text-xs font-semibold text-status-success">Completed</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => void completeTask(task.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-status-success text-white text-xs font-semibold shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Done
                  </button>
                )}
              </div>
            ))
          )}
        </section>

        <section className="card-surface p-5 space-y-3">
          <h2 className="font-bold text-base">Spaced-Repetition Queue ({revisions.length})</h2>
          {revisions.length === 0 ? (
            <p className="text-sm text-ink-secondary">Complete any practice quiz to schedule forgetting-predictor revision dates.</p>
          ) : (
            revisions.map((r) => (
              <div key={r.topic} className="p-3.5 rounded-xl border border-[var(--color-border)] flex items-center justify-between">
                <div>
                  <div className="font-semibold text-sm">{r.topic}</div>
                  <div className="text-xs text-ink-secondary">
                    Mastery: {Math.round(r.estimated_mastery * 100)}% · Due: {r.next_revision_at.slice(0, 10)}
                  </div>
                </div>
                <span
                  className={`text-xs px-2.5 py-1 rounded-full font-semibold ${
                    r.is_due_now ? 'bg-amber-100 text-amber-900' : 'bg-surface-muted'
                  }`}
                >
                  {r.is_due_now ? 'Due Now' : 'Scheduled'}
                </span>
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  );
};
