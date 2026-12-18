import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Info, SkipForward } from 'lucide-react';
import type { CurriculumStage } from '../components/CurriculumBrowser';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { useApp } from '../context/AppContext';
import type { LangCode } from '../i18n/translations';
import { apiRequest } from '../lib/api';

interface DiagnosticQuestion {
  question_id: string;
  topic: string;
  subject: string;
  difficulty: number;
  question_text: string;
  options: string[];
}

export const OnboardingPage: React.FC = () => {
  const { setLanguage, updateA11y, refreshUser, notify, t } = useApp();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [preferredLanguage, setPreferredLanguage] = useState<LangCode>('te');
  const [catalog, setCatalog] = useState<CurriculumStage[]>([]);
  const [selectedStageId, setSelectedStageId] = useState('btech');
  const [selectedBranchId, setSelectedBranchId] = useState('btech_cse');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [customGoal, setCustomGoal] = useState('');

  const [readingComplexity, setReadingComplexity] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [localContext, setLocalContext] = useState('everyday_life');
  const [dailyMinutes, setDailyMinutes] = useState(45);
  const [prefs, setPrefs] = useState({
    text_to_speech: false,
    larger_fonts: false,
    high_contrast: false,
    dark_mode: false,
    reduced_motion: false,
    screen_reader_friendly: true,
    captions: true,
    simplified_reading_mode: false,
  });

  const [diagQuestions, setDiagQuestions] = useState<DiagnosticQuestion[]>([]);
  const [diagAnswers, setDiagAnswers] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiRequest<CurriculumStage[]>('/curriculum/catalog')
      .then((list) => {
        setCatalog(list);
        const def = list.find((s) => s.stage_id === 'btech') || list[0];
        if (def) {
          setSelectedStageId(def.stage_id);
          if (def.branches[0]) {
            setSelectedBranchId(def.branches[0].branch_id);
            setSelectedSubjects(def.branches[0].subjects.slice(0, 3));
          }
        }
      })
      .catch(() => setCatalog([]));
  }, []);

  useEffect(() => {
    apiRequest<DiagnosticQuestion[]>(`/assessments/diagnostic?stage_id=${selectedStageId}`)
      .then((qs) => {
        setDiagQuestions(qs);
        setDiagAnswers({});
      })
      .catch(() => setDiagQuestions([]));
  }, [selectedStageId]);

  const currentStage = catalog.find((s) => s.stage_id === selectedStageId);
  const currentBranch = currentStage?.branches.find((b) => b.branch_id === selectedBranchId) || currentStage?.branches[0];

  const handleLanguagePick = (lang: LangCode) => {
    setPreferredLanguage(lang);
    setLanguage(lang);
  };

  const toggleSubject = (subj: string) => {
    setSelectedSubjects((prev) =>
      prev.includes(subj) ? prev.filter((s) => s !== subj) : [...prev, subj],
    );
  };

  const handleFinish = async (skipDiagnostic: boolean) => {
    setSaving(true);
    try {
      const eduLabel = currentBranch ? `${currentStage?.name} — ${currentBranch.name}` : selectedStageId;
      const goalSummary =
        customGoal.trim() ||
        (selectedSubjects.length > 0 ? selectedSubjects.join(', ') : currentBranch?.name || 'Core Learning');

      await apiRequest('/profile/onboarding', {
        method: 'PUT',
        body: JSON.stringify({
          preferred_language: preferredLanguage,
          education_level: eduLabel.slice(0, 50),
          subject_goal: goalSummary.slice(0, 120),
          reading_complexity: readingComplexity,
          daily_study_minutes: dailyMinutes,
          local_context_preference: localContext,
          ...prefs,
        }),
      });

      await updateA11y(prefs);

      if (!skipDiagnostic) {
        const answeredItems = diagQuestions.filter((q) => diagAnswers[q.question_id]);
        if (answeredItems.length > 0) {
          const bank = await apiRequest<Array<{ question_id: string; expected_answer: string; source_page?: number }>>(
            `/assessments/practice-bank?stage_id=${selectedStageId}`,
          );
          const expectedMap = new Map(bank.map((b) => [b.question_id, b]));
          await apiRequest('/assessments/submit', {
            method: 'POST',
            body: JSON.stringify({
              assessment_type: 'diagnostic',
              subject: currentBranch?.name || 'General',
              topic: 'Diagnostic Baseline',
              difficulty: 1,
              answers: answeredItems.map((q) => ({
                question_id: q.question_id,
                topic: q.topic,
                question_text: q.question_text,
                student_answer: diagAnswers[q.question_id],
                expected_answer: expectedMap.get(q.question_id)?.expected_answer || diagAnswers[q.question_id],
                source_page: expectedMap.get(q.question_id)?.source_page,
              })),
            }),
          });
        }
      }

      await apiRequest(`/documents/demo-seed?stage_id=${selectedStageId}`, { method: 'POST' });
      await refreshUser();
      notify(`Profile ready for ${currentBranch?.name || selectedStageId}!`, 'success');
      navigate('/');
    } catch {
      notify('Could not save onboarding profile. Please retry.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-bg text-ink-main">
      <header className="border-b border-[var(--color-border)] bg-surface-card px-4 sm:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img src="/icons/learnease-icon.svg" alt="" className="w-8 h-8 rounded-lg" />
          <span className="font-bold text-base">LearnEase AI Setup</span>
        </div>
        <ThemeSwitcher />
      </header>

      <div className="max-w-3xl mx-auto py-8 px-4">
        <div className="card-surface p-6 sm:p-8 space-y-6">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h1 className="text-xl sm:text-2xl font-bold">{t.onboarding.title}</h1>
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-surface-muted">Step {step} of 7</span>
            </div>
            <p className="text-xs text-ink-secondary mb-3">
              These 7 quick choices customize your language, board/engineering branch, reading comfort, and starter materials. Nothing is permanent — you can change anything later.
            </p>
            <div
              className="w-full h-2.5 rounded-full bg-surface-muted overflow-hidden"
              role="progressbar"
              aria-valuenow={step}
              aria-valuemin={1}
              aria-valuemax={7}
            >
              <div className="h-full bg-brand-teal transition-all" style={{ width: `${(step / 7) * 100}%` }} />
            </div>
          </div>

          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">1. {t.onboarding.stepLang}</h2>
              <div className="grid sm:grid-cols-3 gap-3">
                {(
                  [
                    { code: 'te', name: 'తెలుగు (Telugu)', desc: 'Explanations in Telugu while keeping English technical terms clear' },
                    { code: 'en', name: 'English', desc: 'Simple, structured English explanations' },
                    { code: 'hi', name: 'हिन्दी (Hindi)', desc: 'Hindi explanations with preserved technical terminology' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => handleLanguagePick(item.code)}
                    className={`p-4 rounded-xl border text-left transition-all ${
                      preferredLanguage === item.code
                        ? 'border-brand-blue tint-blue font-semibold'
                        : 'border-[var(--color-border)] bg-surface-card hover:bg-surface-muted'
                    }`}
                  >
                    <div className="font-bold text-sm">{item.name}</div>
                    <div className="text-xs text-ink-secondary mt-1 font-normal">{item.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">2. Choose Your Class, Board, or Branch</h2>
              <p className="text-xs text-ink-secondary">
                Select your category so LearnEase loads matching subjects, guides, and questions instead of generic samples.
              </p>

              <div className="grid sm:grid-cols-2 gap-2.5">
                {catalog.map((st) => (
                  <button
                    key={st.stage_id}
                    type="button"
                    onClick={() => {
                      setSelectedStageId(st.stage_id);
                      if (st.branches[0]) {
                        setSelectedBranchId(st.branches[0].branch_id);
                        setSelectedSubjects(st.branches[0].subjects.slice(0, 3));
                      }
                    }}
                    className={`p-3.5 rounded-xl border text-left transition-colors ${
                      selectedStageId === st.stage_id
                        ? 'border-brand-blue tint-blue font-semibold'
                        : 'border-[var(--color-border)] hover:bg-surface-muted'
                    }`}
                  >
                    <div className="text-sm font-bold">{st.name}</div>
                    <div className="text-[11px] text-ink-secondary mt-0.5 font-normal">
                      {st.boards.join(' · ')}
                    </div>
                  </button>
                ))}
              </div>

              {currentStage && currentStage.branches.length > 0 && (
                <div className="pt-2 space-y-2">
                  <label htmlFor="branch-select" className="block text-sm font-semibold">
                    Select Specific Board / Stream / Branch
                  </label>
                  <select
                    id="branch-select"
                    value={currentBranch?.branch_id || ''}
                    onChange={(e) => {
                      const bid = e.target.value;
                      setSelectedBranchId(bid);
                      const br = currentStage.branches.find((b) => b.branch_id === bid);
                      if (br) setSelectedSubjects(br.subjects.slice(0, 3));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
                  >
                    {currentStage.branches.map((br) => (
                      <option key={br.branch_id} value={br.branch_id}>
                        {br.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">3. Pick Your Subjects & Everyday Example Style</h2>
              {currentBranch && (
                <div className="space-y-2">
                  <div className="text-xs font-medium text-ink-secondary">
                    Subjects in {currentBranch.name} (click to toggle):
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {currentBranch.subjects.map((subj) => {
                      const active = selectedSubjects.includes(subj);
                      return (
                        <button
                          key={subj}
                          type="button"
                          onClick={() => toggleSubject(subj)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                            active
                              ? 'bg-brand-blue text-white border-brand-blue'
                              : 'bg-surface-muted border-[var(--color-border)] text-ink-main'
                          }`}
                        >
                          {active ? '✓ ' : '+ '}
                          {subj}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="goal-input" className="block text-xs font-semibold mb-1">
                  Custom Goal or Exam Target (Optional)
                </label>
                <input
                  id="goal-input"
                  value={customGoal}
                  onChange={(e) => setCustomGoal(e.target.value)}
                  placeholder="e.g., Prepare B.Tech DSA + DBMS, or Class 10 SSC Maths"
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
                />
              </div>

              <div>
                <label htmlFor="context-select" className="block text-xs font-semibold mb-1">
                  Preferred Real-World Examples
                </label>
                <select
                  id="context-select"
                  value={localContext}
                  onChange={(e) => setLocalContext(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
                >
                  <option value="everyday_life">Everyday Life</option>
                  <option value="local_tech">Phones, Apps & Technology</option>
                  <option value="household">Household Activities</option>
                  <option value="markets">Markets & Shopping</option>
                  <option value="agriculture">Agriculture & Nature</option>
                  <option value="transportation">Vehicles & Transportation</option>
                </select>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">4. {t.onboarding.stepReading}</h2>
              <div className="space-y-2.5">
                {(
                  [
                    { id: 'beginner', label: 'Beginner — Short simple sentences, gentle pace, bilingual glossary' },
                    { id: 'intermediate', label: 'Intermediate — Balanced explanations with real examples' },
                    { id: 'advanced', label: 'Advanced — Concise academic/engineering depth and exam precision' },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setReadingComplexity(c.id)}
                    className={`w-full p-4 rounded-xl border text-left text-sm font-medium ${
                      readingComplexity === c.id
                        ? 'border-brand-blue tint-blue font-semibold'
                        : 'border-[var(--color-border)] hover:bg-surface-muted'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-3">
              <h2 className="text-lg font-semibold">5. Visual & Accessibility Comfort</h2>
              <p className="text-xs text-ink-secondary">
                Choose Light or Dark theme, larger text, or speech support. LearnEase never infers disabilities automatically.
              </p>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {(
                  [
                    ['dark_mode', 'Dark Theme (Eye-comfort slate UI)'],
                    ['high_contrast', 'High-Contrast Borders & Text'],
                    ['larger_fonts', 'Larger Fonts (>= 120% scale)'],
                    ['text_to_speech', 'Text-to-Speech Read-Aloud Controls'],
                    ['reduced_motion', 'Reduced Motion (No animations)'],
                    ['simplified_reading_mode', 'Simplified Reading Spacing'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center gap-3 p-3.5 rounded-xl border border-[var(--color-border)] bg-surface-muted/40 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={prefs[key]}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setPrefs((p) => ({ ...p, [key]: checked }));
                        if (key === 'dark_mode' || key === 'high_contrast') {
                          void updateA11y({ [key]: checked });
                        }
                      }}
                      className="w-4 h-4"
                    />
                    <span className="text-sm font-medium">{label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">6. {t.onboarding.stepTime}</h2>
              <label htmlFor="daily-minutes" className="block text-sm font-medium">
                Available Daily Study Time: <strong>{dailyMinutes} minutes/day</strong>
              </label>
              <input
                id="daily-minutes"
                type="range"
                min={15}
                max={180}
                step={15}
                value={dailyMinutes}
                onChange={(e) => setDailyMinutes(Number(e.target.value))}
                className="w-full"
              />
            </div>
          )}

          {step === 7 && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl tint-blue border border-brand-blue/30 flex items-start gap-2.5 text-xs">
                <Info className="w-4 h-4 text-brand-blue shrink-0 mt-0.5" />
                <div>
                  <strong>Why these 3 questions?</strong> These are matched specifically to{' '}
                  <strong>{currentBranch?.name || selectedStageId}</strong> to calibrate your starting mastery.
                  If you prefer a completely blank dashboard with zero pre-logged topics, click{' '}
                  <strong>“Skip Check & Open Home”</strong> below.
                </div>
              </div>

              <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {diagQuestions.map((q) => (
                  <fieldset key={q.question_id} className="p-4 rounded-xl border border-[var(--color-border)] space-y-2.5">
                    <legend className="text-sm font-semibold px-1">
                      [{q.subject} · {q.topic}] {q.question_text}
                    </legend>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {q.options.map((opt) => (
                        <label
                          key={opt}
                          className={`flex items-center gap-2 p-2.5 rounded-xl border text-sm cursor-pointer ${
                            diagAnswers[q.question_id] === opt
                              ? 'border-brand-blue tint-blue font-semibold'
                              : 'border-[var(--color-border)]'
                          }`}
                        >
                          <input
                            type="radio"
                            name={q.question_id}
                            value={opt}
                            checked={diagAnswers[q.question_id] === opt}
                            onChange={() => setDiagAnswers((prev) => ({ ...prev, [q.question_id]: opt }))}
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-[var(--color-border)]">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--color-border)] text-sm font-medium disabled:opacity-40"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>

            {step < 7 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(7, s + 1))}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-brand-blue text-white text-sm font-semibold shadow-sm"
              >
                Next <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleFinish(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--color-border)] text-sm font-semibold hover:bg-surface-muted disabled:opacity-50"
                >
                  <SkipForward className="w-4 h-4" /> Skip Check & Open Home
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleFinish(false)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-status-success text-white text-sm font-semibold disabled:opacity-50 shadow-sm"
                >
                  <CheckCircle2 className="w-4 h-4" /> {saving ? 'Saving...' : 'Complete Setup'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
