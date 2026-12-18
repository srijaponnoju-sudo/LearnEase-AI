import React, { useEffect, useState } from 'react';
import { ShieldCheck, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';

interface TeacherEntry {
  id: number;
  full_name: string;
  consented: boolean;
}

interface ConsentedStudent {
  student_id: number;
  student_name: string;
  avg_mastery: number;
  weak_topics: string[];
  active_misconceptions: Array<{ id: number; topic: string; category: string; evidence: string }>;
}

interface AssignmentItem {
  id: number;
  title: string;
  subject: string;
  topic: string;
  instructions: string;
  language: string;
}

export const TeacherPage: React.FC = () => {
  const { user, language, notify, t } = useApp();
  const [teachers, setTeachers] = useState<TeacherEntry[]>([]);
  const [students, setStudents] = useState<ConsentedStudent[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('Biology');
  const [topic, setTopic] = useState('Photosynthesis');
  const [instructions, setInstructions] = useState('');

  const loadData = async () => {
    try {
      const [tDir, aList] = await Promise.all([
        apiRequest<TeacherEntry[]>('/teachers/directory'),
        apiRequest<AssignmentItem[]>('/teachers/assignments'),
      ]);
      setTeachers(tDir);
      setAssignments(aList);
      if (user?.role === 'teacher' || user?.role === 'admin') {
        const sList = await apiRequest<ConsentedStudent[]>('/teachers/students');
        setStudents(sList);
      }
    } catch {
      notify('Teacher space requires online connection.', 'warning');
    }
  };

  useEffect(() => {
    void loadData();
  }, [user?.role]);

  const toggleConsent = async (teacherId: number, consented: boolean) => {
    await apiRequest('/teachers/consent', {
      method: 'POST',
      body: JSON.stringify({ teacher_id: teacherId, consented }),
    });
    notify(consented ? 'Consent granted to mentor.' : 'Consent revoked.', 'info');
    void loadData();
  };

  const createAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/teachers/assignments', {
      method: 'POST',
      body: JSON.stringify({ title, subject, topic, instructions, language }),
    });
    setTitle('');
    setInstructions('');
    notify('Assignment created!', 'success');
    void loadData();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t.nav.teacher}</h1>
        <p className="text-sm text-ink-secondary">
          Consent-based mentor visibility and assignments. Student records and misconceptions are shared ONLY after explicit student consent.
        </p>
      </div>

      {/* Student Consent Controls */}
      {user?.role === 'student' && (
        <section className="card-surface p-5 space-y-3">
          <h2 className="font-bold text-base flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-status-success" /> Mentor Progress Sharing Consent
          </h2>
          {teachers.length === 0 ? (
            <p className="text-sm text-ink-secondary">No registered mentors found yet.</p>
          ) : (
            teachers.map((tr) => (
              <div key={tr.id} className="p-3 rounded-xl border border-[var(--color-border)] flex items-center justify-between">
                <span className="font-medium text-sm">{tr.full_name}</span>
                <button
                  type="button"
                  onClick={() => void toggleConsent(tr.id, !tr.consented)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
                    tr.consented ? 'bg-status-success text-white' : 'bg-surface-muted'
                  }`}
                >
                  {tr.consented ? 'Consent Granted (Click to Revoke)' : 'Grant Consent'}
                </button>
              </div>
            ))
          )}
        </section>
      )}

      {/* Teacher / Admin View */}
      {(user?.role === 'teacher' || user?.role === 'admin') && (
        <div className="grid lg:grid-cols-2 gap-6">
          <section className="card-surface p-5 space-y-3">
            <h2 className="font-bold text-base flex items-center gap-2">
              <Users className="w-4 h-4 text-brand-blue" /> Consented Students ({students.length})
            </h2>
            {students.length === 0 ? (
              <p className="text-sm text-ink-secondary">No students have granted consent yet.</p>
            ) : (
              students.map((s) => (
                <div key={s.student_id} className="p-3.5 rounded-xl border border-[var(--color-border)] space-y-1 text-sm">
                  <div className="font-bold">
                    {s.student_name} · Avg Mastery: {Math.round(s.avg_mastery * 100)}%
                  </div>
                  <div className="text-xs text-ink-secondary">
                    Weak topics: {s.weak_topics.join(', ') || 'None flagged'}
                  </div>
                  <div className="text-xs text-status-warning">
                    Active misconceptions: {s.active_misconceptions.length}
                  </div>
                </div>
              ))
            )}
          </section>

          <section className="card-surface p-5 space-y-3">
            <h2 className="font-bold text-base">Create Guided Assignment</h2>
            <form onSubmit={createAssignment} className="space-y-3">
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Assignment Title"
                className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject"
                  className="px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
                />
                <input
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Topic"
                  className="px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
                />
              </div>
              <textarea
                required
                rows={3}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Instructions & Teach-Back prompt..."
                className="w-full p-3 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-brand-blue text-white text-sm font-semibold">
                Publish Assignment
              </button>
            </form>
          </section>
        </div>
      )}

      {/* Assignments Feed */}
      <section className="card-surface p-5 space-y-3">
        <h2 className="font-bold text-base">Assignments ({assignments.length})</h2>
        {assignments.length === 0 ? (
          <p className="text-sm text-ink-secondary">No assignments published yet.</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {assignments.map((a) => (
              <div key={a.id} className="p-3.5 rounded-xl border border-[var(--color-border)] space-y-1">
                <div className="font-semibold text-sm">{a.title}</div>
                <div className="text-xs text-ink-secondary">
                  {a.subject} · {a.topic} · {a.language.toUpperCase()}
                </div>
                <p className="text-xs mt-1">{a.instructions}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
