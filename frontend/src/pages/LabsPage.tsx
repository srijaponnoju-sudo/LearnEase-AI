import React, { useEffect, useState } from 'react';
import { Briefcase, Code2, FlaskConical, Play, Timer } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest, ApiError } from '../lib/api';

interface CodingChallenge {
  id: string;
  title: string;
  difficulty: string;
  topic: string;
  prompt: string;
  starter_code: string;
  hint: string;
}

interface ScienceExperiment {
  id: string;
  title: string;
  subject: string;
  formula: string;
  description: string;
  params: Array<{ name: string; label: string; min: number; max: number; default: number }>;
}

interface ExamTrack {
  id: string;
  title: string;
  stage_id: string;
  subjects: string[];
  time_limit_minutes: number;
  career_skills: string[];
}

interface MockQuestion {
  question_id: string;
  subject: string;
  topic: string;
  question_text: string;
  options: string[];
  hint: string;
}

export const LabsPage: React.FC = () => {
  const { notify } = useApp();
  const [tab, setTab] = useState<'coding' | 'science' | 'exam'>('coding');

  // Coding Lab state
  const [challenges, setChallenges] = useState<CodingChallenge[]>([]);
  const [selectedChallenge, setSelectedChallenge] = useState<CodingChallenge | null>(null);
  const [code, setCode] = useState('');
  const [codeResult, setCodeResult] = useState<{
    ok: boolean;
    stdout: string;
    stderr: string;
    blocked_reason?: string | null;
    passed_tests?: boolean;
    xp_awarded?: number;
  } | null>(null);
  const [runningCode, setRunningCode] = useState(false);

  // Science Lab state
  const [experiments, setExperiments] = useState<ScienceExperiment[]>([]);
  const [selectedExp, setSelectedExp] = useState<ScienceExperiment | null>(null);
  const [expParams, setExpParams] = useState<Record<string, number>>({});
  const [simResult, setSimResult] = useState<{
    outputs: Record<string, unknown>;
    step_by_step: string[];
    accessible_summary: string;
  } | null>(null);

  // Exam & Career Prep state
  const [tracks, setTracks] = useState<ExamTrack[]>([]);
  const [selectedTrackId, setSelectedTrackId] = useState('ssc_cbse_10');
  const [mockQuestions, setMockQuestions] = useState<MockQuestion[]>([]);
  const [mockAnswers, setMockAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [mockResult, setMockResult] = useState<{
    overall_pct: number;
    total_correct: number;
    total_questions: number;
    topic_breakdown: Array<{ topic: string; correct: number; total: number; score_pct: number }>;
    xp_awarded: number;
    career_skills: string[];
  } | null>(null);

  useEffect(() => {
    Promise.all([
      apiRequest<CodingChallenge[]>('/labs/coding/challenges'),
      apiRequest<ScienceExperiment[]>('/labs/science/experiments'),
      apiRequest<ExamTrack[]>('/labs/exam-prep/tracks'),
    ])
      .then(([cList, sList, tList]) => {
        setChallenges(cList);
        if (cList.length > 0) {
          setSelectedChallenge(cList[0]);
          setCode(cList[0].starter_code);
        }
        setExperiments(sList);
        if (sList.length > 0) {
          setSelectedExp(sList[0]);
          const init: Record<string, number> = {};
          sList[0].params.forEach((p) => {
            init[p.name] = p.default;
          });
          setExpParams(init);
        }
        setTracks(tList);
      })
      .catch(() => {
        notify('Labs & Career Prep requires online connection.', 'warning');
      });
  }, []);

  useEffect(() => {
    if (secondsLeft === null || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s !== null && s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [secondsLeft]);

  const runCode = async () => {
    setRunningCode(true);
    try {
      const res = await apiRequest<typeof codeResult>('/labs/coding/run', {
        method: 'POST',
        body: JSON.stringify({ code, challenge_id: selectedChallenge?.id || null }),
      });
      setCodeResult(res);
      if (res?.passed_tests) {
        notify(`All test cases passed! ${res.xp_awarded ? `+${res.xp_awarded} XP awarded!` : ''}`, 'success');
      }
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Code execution failed.', 'error');
    } finally {
      setRunningCode(false);
    }
  };

  const runSimulation = async (exp: ScienceExperiment, params: Record<string, number>) => {
    try {
      const res = await apiRequest<typeof simResult>('/labs/science/simulate', {
        method: 'POST',
        body: JSON.stringify({ experiment_id: exp.id, params }),
      });
      setSimResult(res);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Simulation failed.', 'error');
    }
  };

  const startMockExam = async () => {
    try {
      const res = await apiRequest<{
        time_limit_minutes: number;
        questions: MockQuestion[];
      }>(`/labs/exam-prep/mock-exam?track_id=${encodeURIComponent(selectedTrackId)}`);
      setMockQuestions(res.questions);
      setMockAnswers({});
      setMockResult(null);
      setSecondsLeft(res.time_limit_minutes * 60);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Could not start mock exam.', 'error');
    }
  };

  const submitMockExam = async () => {
    try {
      const res = await apiRequest<typeof mockResult>('/labs/exam-prep/submit-mock', {
        method: 'POST',
        body: JSON.stringify({ track_id: selectedTrackId, answers: mockAnswers }),
      });
      setMockResult(res);
      setSecondsLeft(null);
      notify(`Mock exam graded: ${res?.overall_pct}%!`, 'success');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Could not submit mock exam.', 'error');
    }
  };

  const activeTrack = tracks.find((t) => t.id === selectedTrackId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Labs &amp; Career Preparation</h1>
        <p className="text-sm text-ink-secondary">
          Hands-on Coding Lab (safe Python sandbox), interactive Science Lab, and timed Exam &amp; Career Prep.
        </p>
      </div>

      <div role="tablist" aria-label="Stage 9 Extensions" className="flex flex-wrap gap-2 border-b border-[var(--color-border)] pb-3">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'coding'}
          onClick={() => setTab('coding')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold min-h-[40px] ${
            tab === 'coding' ? 'bg-brand-navy text-white' : 'bg-surface-card border border-[var(--color-border)]'
          }`}
        >
          <Code2 className="w-4 h-4" /> 1. Coding Lab
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'science'}
          onClick={() => setTab('science')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold min-h-[40px] ${
            tab === 'science' ? 'bg-brand-navy text-white' : 'bg-surface-card border border-[var(--color-border)]'
          }`}
        >
          <FlaskConical className="w-4 h-4" /> 2. Science Lab
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'exam'}
          onClick={() => setTab('exam')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold min-h-[40px] ${
            tab === 'exam' ? 'bg-brand-navy text-white' : 'bg-surface-card border border-[var(--color-border)]'
          }`}
        >
          <Briefcase className="w-4 h-4" /> 3. Exam &amp; Career Prep
        </button>
      </div>

      {/* 1. Coding Lab */}
      {tab === 'coding' && (
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="card-surface p-4 space-y-2">
            <h2 className="font-bold text-sm">Python Challenges</h2>
            {challenges.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setSelectedChallenge(ch);
                  setCode(ch.starter_code);
                  setCodeResult(null);
                }}
                className={`w-full text-left p-3 rounded-xl border text-xs transition-colors ${
                  selectedChallenge?.id === ch.id
                    ? 'border-brand-blue tint-blue font-semibold'
                    : 'border-[var(--color-border)]'
                }`}
              >
                <div>{ch.title}</div>
                <div className="text-[11px] text-ink-secondary mt-0.5">
                  {ch.difficulty} · {ch.topic}
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-2 card-surface p-5 space-y-3">
            {selectedChallenge && (
              <>
                <div className="font-bold text-base">{selectedChallenge.title}</div>
                <p className="text-sm text-ink-secondary">{selectedChallenge.prompt}</p>
                <div className="text-xs text-ink-secondary">Hint: {selectedChallenge.hint}</div>
              </>
            )}
            <label htmlFor="coding-editor" className="block text-xs font-semibold">
              Python Code (Safe Isolated Sandbox)
            </label>
            <textarea
              id="coding-editor"
              rows={9}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full p-3 rounded-xl border border-[var(--color-border)] bg-surface-muted font-mono text-xs"
            />
            <button
              type="button"
              disabled={runningCode || !code.trim()}
              onClick={() => void runCode()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-teal text-white text-sm font-semibold disabled:opacity-50"
            >
              <Play className="w-4 h-4" /> {runningCode ? 'Running...' : 'Run & Verify Tests'}
            </button>

            {codeResult && (
              <div className="p-3.5 rounded-xl border border-[var(--color-border)] bg-surface-subtle space-y-2 text-xs">
                <div className="font-bold">
                  {codeResult.blocked_reason
                    ? `Blocked: ${codeResult.blocked_reason}`
                    : codeResult.passed_tests
                    ? 'All Challenge Tests Passed!'
                    : codeResult.ok
                    ? 'Executed (Some tests failed)'
                    : 'Execution Error'}
                </div>
                {codeResult.stdout && (
                  <pre className="p-2 rounded bg-surface-card overflow-x-auto">{codeResult.stdout}</pre>
                )}
                {codeResult.stderr && (
                  <pre className="p-2 rounded tint-amber text-status-warning overflow-x-auto">{codeResult.stderr}</pre>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. Science Lab */}
      {tab === 'science' && (
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="card-surface p-4 space-y-2">
            <h2 className="font-bold text-sm">Interactive Experiments</h2>
            {experiments.map((exp) => (
              <button
                key={exp.id}
                type="button"
                onClick={() => {
                  setSelectedExp(exp);
                  const init: Record<string, number> = {};
                  exp.params.forEach((p) => {
                    init[p.name] = p.default;
                  });
                  setExpParams(init);
                  setSimResult(null);
                }}
                className={`w-full text-left p-3 rounded-xl border text-xs ${
                  selectedExp?.id === exp.id ? 'border-brand-blue tint-blue font-semibold' : 'border-[var(--color-border)]'
                }`}
              >
                <div>{exp.title}</div>
                <div className="text-[11px] text-ink-secondary mt-0.5">{exp.subject}</div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-2 card-surface p-5 space-y-4">
            {selectedExp && (
              <>
                <div>
                  <h2 className="font-bold text-base">{selectedExp.title}</h2>
                  <p className="text-xs text-ink-secondary mt-0.5">{selectedExp.description}</p>
                  <div className="text-xs font-mono mt-2 px-2.5 py-1 rounded bg-surface-muted inline-block">
                    Formula: {selectedExp.formula}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  {selectedExp.params.map((p) => (
                    <div key={p.name}>
                      <label htmlFor={`param-${p.name}`} className="block text-xs font-semibold mb-1">
                        {p.label}: <strong>{expParams[p.name] ?? p.default}</strong>
                      </label>
                      <input
                        id={`param-${p.name}`}
                        type="range"
                        min={p.min}
                        max={p.max}
                        value={expParams[p.name] ?? p.default}
                        onChange={(e) =>
                          setExpParams((prev) => ({ ...prev, [p.name]: Number(e.target.value) }))
                        }
                        className="w-full"
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => void runSimulation(selectedExp, expParams)}
                  className="px-4 py-2 rounded-xl bg-brand-blue text-white text-sm font-semibold"
                >
                  Run Simulation
                </button>

                {simResult && (
                  <div className="p-4 rounded-xl border border-[var(--color-border)] bg-surface-subtle space-y-2 text-xs">
                    <div className="font-bold text-brand-teal">{simResult.accessible_summary}</div>
                    <ul className="list-disc pl-4 space-y-1 text-ink-secondary">
                      {simResult.step_by_step.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* 3. Exam & Career Prep */}
      {tab === 'exam' && (
        <div className="space-y-4">
          <section className="card-surface p-5 space-y-3">
            <div className="flex flex-wrap items-end gap-4">
              <div className="flex-1 min-w-[220px]">
                <label htmlFor="exam-track" className="block text-xs font-semibold mb-1">
                  Select Exam / Career Track
                </label>
                <select
                  id="exam-track"
                  value={selectedTrackId}
                  onChange={(e) => setSelectedTrackId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
                >
                  {tracks.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.title} ({tr.time_limit_minutes} mins)
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => void startMockExam()}
                className="px-4 py-2.5 rounded-xl bg-brand-navy text-white text-sm font-semibold"
              >
                Start Timed Mock Exam
              </button>
            </div>

            {activeTrack && (
              <div className="flex flex-wrap gap-1.5 text-xs">
                <span className="font-semibold text-ink-secondary">Career Skills Covered:</span>
                {activeTrack.career_skills.map((sk) => (
                  <span key={sk} className="px-2 py-0.5 rounded-full bg-surface-muted border border-[var(--color-border)]">
                    {sk}
                  </span>
                ))}
              </div>
            )}
          </section>

          {mockQuestions.length > 0 && (
            <section className="card-surface p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-base">Mock Exam ({mockQuestions.length} Questions)</h2>
                {secondsLeft !== null && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full tint-amber">
                    <Timer className="w-3.5 h-3.5" />
                    {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
                  </span>
                )}
              </div>

              {mockQuestions.map((q, idx) => (
                <div key={q.question_id} className="p-3.5 rounded-xl border border-[var(--color-border)] space-y-2 text-xs">
                  <div className="font-semibold text-sm">
                    {idx + 1}. [{q.topic}] {q.question_text}
                  </div>
                  {q.options.length > 0 ? (
                    <div className="grid sm:grid-cols-2 gap-2">
                      {q.options.map((opt) => (
                        <label
                          key={opt}
                          className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer ${
                            mockAnswers[q.question_id] === opt ? 'border-brand-blue tint-blue font-semibold' : 'border-[var(--color-border)]'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`mock-${q.question_id}`}
                            checked={mockAnswers[q.question_id] === opt}
                            onChange={() => setMockAnswers((prev) => ({ ...prev, [q.question_id]: opt }))}
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <input
                      value={mockAnswers[q.question_id] || ''}
                      onChange={(e) => setMockAnswers((prev) => ({ ...prev, [q.question_id]: e.target.value }))}
                      placeholder="Type your answer..."
                      className="w-full px-3 py-2 rounded-lg border"
                    />
                  )}
                </div>
              ))}

              <button
                type="button"
                disabled={Object.keys(mockAnswers).length === 0}
                onClick={() => void submitMockExam()}
                className="px-5 py-2.5 rounded-xl bg-brand-teal text-white text-sm font-semibold disabled:opacity-50"
              >
                Submit Mock Exam
              </button>
            </section>
          )}

          {mockResult && (
            <section className="card-surface p-5 space-y-3">
              <div className="font-bold text-base">
                Mock Exam Score: {mockResult.overall_pct}% ({mockResult.total_correct}/{mockResult.total_questions}) · +{mockResult.xp_awarded} XP
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {mockResult.topic_breakdown.map((tb) => (
                  <div key={tb.topic} className="p-3 rounded-xl border border-[var(--color-border)]">
                    <div className="font-semibold">{tb.topic}</div>
                    <div className="text-ink-secondary">
                      {tb.correct}/{tb.total} correct ({tb.score_pct}%)
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
