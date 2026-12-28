import React, { useEffect, useState } from 'react';
import { ShieldCheck, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';

interface TeacherEntry {
  id: number;
  full_name: string;
  role?: string;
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

interface CustomCourseItem {
  id: number;
  stage_id: string;
  board_or_branch: string;
  subject: string;
  chapter_title: string;
  concept_title: string;
  status: 'draft' | 'approved';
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
  const [courses, setCourses] = useState<CustomCourseItem[]>([]);
  const [cStage, setCStage] = useState('school_6_10');
  const [cSubject, setCSubject] = useState('Mathematics');
  const [cChapter, setCChapter] = useState('');
  const [cConcept, setCConcept] = useState('');
  const [cContent, setCContent] = useState('');

  const loadData = async () => {
    try {
      const [tDir, aList, cList] = await Promise.all([
        apiRequest<TeacherEntry[]>('/teachers/directory'),
        apiRequest<AssignmentItem[]>('/teachers/assignments'),
        apiRequest<CustomCourseItem[]>('/curriculum/courses').catch(() => []),
      ]);
      setTeachers(tDir);
      setAssignments(aList);
      setCourses(cList);
      if (user?.role === 'teacher' || user?.role === 'parent' || user?.role === 'admin') {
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
              <div key={tr.id} className="p-3 rounded-xl border border-[var(--color-border)] flex items-center justify-between gap-2">
                <span className="font-medium text-sm">
                  {tr.full_name}{' '}
                  <span className="text-xs text-ink-secondary capitalize">({tr.role || 'teacher'})</span>
                </span>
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

      {/* Teacher / Parent / Admin View */}
      {(user?.role === 'teacher' || user?.role === 'parent' || user?.role === 'admin') && (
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

      {/* Dynamic Course & Concept Builder (Stage 2) */}
      {(user?.role === 'teacher' || user?.role === 'admin') && (
        <section className="card-surface p-5 space-y-4">
          <h2 className="font-bold text-base">Syllabus Builder — Draft & Approve Courses</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!cChapter.trim() || !cConcept.trim() || !cContent.trim()) return;
              await apiRequest('/curriculum/courses', {
                method: 'POST',
                body: JSON.stringify({
                  stage_id: cStage,
                  subject: cSubject,
                  chapter_title: cChapter.trim(),
                  concept_title: cConcept.trim(),
                  lesson_content: cContent.trim(),
                }),
              });
              notify('Course draft created! Approve it below for students to see.', 'success');
              setCChapter('');
              setCConcept('');
              setCContent('');
              void loadData();
            }}
            className="grid sm:grid-cols-2 gap-3 text-xs"
          >
            <select value={cStage} onChange={(e) => setCStage(e.target.value)} className="px-3 py-2 rounded-xl border">
              <option value="nursery_primary">Nursery – Class 5</option>
              <option value="school_6_10">Class 6 – 10</option>
              <option value="intermediate">Intermediate</option>
              <option value="diploma">Diploma</option>
              <option value="btech">B.Tech</option>
            </select>
            <input
              value={cSubject}
              onChange={(e) => setCSubject(e.target.value)}
              placeholder="Subject (e.g., Mathematics)"
              className="px-3 py-2 rounded-xl border"
            />
            <input
              value={cChapter}
              onChange={(e) => setCChapter(e.target.value)}
              placeholder="Chapter title"
              className="px-3 py-2 rounded-xl border"
              required
            />
            <input
              value={cConcept}
              onChange={(e) => setCConcept(e.target.value)}
              placeholder="Concept title"
              className="px-3 py-2 rounded-xl border"
              required
            />
            <textarea
              rows={2}
              value={cContent}
              onChange={(e) => setCContent(e.target.value)}
              placeholder="Lesson explanation..."
              className="sm:col-span-2 px-3 py-2 rounded-xl border"
              required
            />
            <button type="submit" className="btn-primary sm:w-fit">
              Save Course Draft
            </button>
          </form>

          {courses.length > 0 && (
            <div className="space-y-2 text-xs">
              {courses.map((c) => (
                <div key={c.id} className="p-3 rounded-xl border border-[var(--color-border)] flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold">
                      {c.subject}: {c.chapter_title} — {c.concept_title}
                    </div>
                    <div className="text-ink-secondary uppercase">{c.stage_id} · {c.status}</div>
                  </div>
                  {c.status === 'draft' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/curriculum/courses/${c.id}/approve`, { method: 'PATCH' });
                        notify('Course approved and live for students!', 'success');
                        void loadData();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-brand-teal text-white font-semibold"
                    >
                      Approve
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
