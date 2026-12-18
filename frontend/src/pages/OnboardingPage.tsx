import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Info, SkipForward } from 'lucide-react';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { useApp } from '../context/AppContext';
import type { LangCode } from '../i18n/translations';
import { apiRequest } from '../lib/api';

interface HierarchicalCatalogStage {
  stage_id: string;
  education_level_id: string;
  name: string;
  boards: string[];
  board_items?: Array<{ board_id: string; name: string }>;
  classes?: string[];
  branches: Array<{
    branch_id: string;
    stream_id?: string;
    name: string;
    applicable_classes?: string[];
    subjects: string[];
  }>;
}

interface DiagnosticQuestion {
  question_id: string;
  topic: string;
  subject: string;
  difficulty: number;
  question_text: string;
  options: string[];
}

export const OnboardingPage: React.FC = () => {
  const { user, setLanguage, updateA11y, refreshUser, notify, t } = useApp();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [preferredName, setPreferredName] = useState(user?.full_name || '');
  const [preferredLanguage, setPreferredLanguage] = useState<LangCode>('te');
  const [additionalLanguages, setAdditionalLanguages] = useState<string[]>(['en']);

  const [catalog, setCatalog] = useState<HierarchicalCatalogStage[]>([]);
  const [selectedStageId, setSelectedStageId] = useState('school_6_10');
  const [selectedBoardId, setSelectedBoardId] = useState('');
  const [selectedClassYear, setSelectedClassYear] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState('');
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
    apiRequest<HierarchicalCatalogStage[]>('/curriculum/catalog')
      .then((list) => {
        setCatalog(list);
        const def = list.find((s) => s.stage_id === 'school_6_10') || list[0];
        if (def) {
          setSelectedStageId(def.stage_id);
          setSelectedBoardId(def.board_items?.[0]?.board_id || '');
          const defClass = def.classes?.[0] || '';
          setSelectedClassYear(defClass);
          const matchingBranches = def.branches.filter(
            (b) => !b.applicable_classes || !defClass || b.applicable_classes.includes(defClass),
          );
          const defBr = matchingBranches[0] || def.branches[0];
          if (defBr) {
            setSelectedBranchId(defBr.branch_id);
            setSelectedSubjects(defBr.subjects.slice(0, 2));
          }
        }
      })
      .catch(() => setCatalog([]));
  }, []);

  const currentStage = catalog.find((s) => s.stage_id === selectedStageId);
  const filteredBranches =
    currentStage?.branches.filter(
      (b) => !b.applicable_classes || !selectedClassYear || b.applicable_classes.includes(selectedClassYear),
    ) || [];
  const currentBranch = filteredBranches.find((b) => b.branch_id === selectedBranchId) || filteredBranches[0];

  // Cascading handler: changing education level clears incompatible downstream selections
  const handleSelectStage = (stageId: string) => {
    setSelectedStageId(stageId);
    const st = catalog.find((s) => s.stage_id === stageId);
    if (st) {
      setSelectedBoardId(st.board_items?.[0]?.board_id || '');
      const firstClass = st.classes?.[0] || '';
      setSelectedClassYear(firstClass);
      const validBranches = st.branches.filter(
        (b) => !b.applicable_classes || !firstClass || b.applicable_classes.includes(firstClass),
      );
      const firstBr = validBranches[0] || st.branches[0];
      setSelectedBranchId(firstBr?.branch_id || '');
      setSelectedSubjects(firstBr ? firstBr.subjects.slice(0, 2) : []);
      setDiagAnswers({});
    }
  };

  const handleSelectClassYear = (cls: string) => {
    setSelectedClassYear(cls);
    if (!currentStage) return;
    const validBranches = currentStage.branches.filter(
      (b) => !b.applicable_classes || b.applicable_classes.includes(cls),
    );
    if (validBranches.length > 0 && !validBranches.some((b) => b.branch_id === selectedBranchId)) {
      setSelectedBranchId(validBranches[0].branch_id);
      setSelectedSubjects(validBranches[0].subjects.slice(0, 2));
    }
  };

  useEffect(() => {
    const subjParam = selectedSubjects[0] ? `&subject=${encodeURIComponent(selectedSubjects[0])}` : '';
    apiRequest<DiagnosticQuestion[]>(`/assessments/diagnostic?stage_id=${selectedStageId}${subjParam}`)
      .then((qs) => {
        setDiagQuestions(qs);
        setDiagAnswers({});
      })
      .catch(() => setDiagQuestions([]));
  }, [selectedStageId, selectedSubjects]);

  const handleLanguagePick = (lang: LangCode) => {
    setPreferredLanguage(lang);
    setLanguage(lang);
  };

  const toggleAdditionalLang = (code: string) => {
    setAdditionalLanguages((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));
  };

  const toggleSubject = (subj: string) => {
    setSelectedSubjects((prev) =>
      prev.includes(subj) ? prev.filter((s) => s !== subj) : [...prev, subj],
    );
  };

  const handleFinish = async (skipDiagnostic: boolean) => {
    setSaving(true);
    try {
      const eduLabel = currentBranch
        ? `${currentStage?.name} (${selectedClassYear || currentBranch.name})`
        : selectedStageId;
      const goalSummary =
        customGoal.trim() ||
        (selectedSubjects.length > 0 ? selectedSubjects.join(', ') : currentBranch?.name || 'Core Learning');

      await apiRequest('/profile/onboarding', {
        method: 'PUT',
        body: JSON.stringify({
          preferred_name: preferredName.trim() || user?.full_name,
          preferred_language: preferredLanguage,
          additional_languages: additionalLanguages,
          education_level_id: selectedStageId,
          education_level: eduLabel.slice(0, 80),
          board_id: selectedBoardId || null,
          class_or_year: selectedClassYear || null,
          stream_id: currentBranch?.branch_id || null,
          selected_subjects: selectedSubjects,
          subject_goal: goalSummary.slice(0, 200),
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
              subject: selectedSubjects[0] || currentBranch?.name || 'General',
              topic: answeredItems[0].topic,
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

      // Seed subject-accurate starter lesson matched strictly to chosen stream & subject
      const firstSubj = selectedSubjects[0] ? `&subject=${encodeURIComponent(selectedSubjects[0])}` : '';
      await apiRequest(`/documents/demo-seed?stage_id=${selectedStageId}${firstSubj}`, { method: 'POST' });
      await refreshUser();
      notify(`Profile ready for ${selectedClassYear || currentStage?.name}!`, 'success');
      navigate('/dashboard');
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
              Personalize your language, board/class/stream, subjects, and accessibility comfort. Changing your education level automatically resets incompatible downstream subjects.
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
              <h2 className="text-lg font-semibold">1. Name & Language Preferences</h2>
              <div>
                <label htmlFor="onb-pref-name" className="block text-xs font-semibold mb-1">
                  Preferred Name (How should LearnEase greet you?)
                </label>
                <input
                  id="onb-pref-name"
                  value={preferredName}
                  onChange={(e) => setPreferredName(e.target.value)}
                  placeholder="Your preferred name"
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
                />
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold">Primary Explanation Language</div>
                <div className="grid sm:grid-cols-3 gap-3">
                  {(
                    [
                      { code: 'te', name: 'తెలుగు (Telugu)', desc: 'Telugu explanations + English technical terms' },
                      { code: 'en', name: 'English', desc: 'Simple, structured English explanations' },
                      { code: 'hi', name: 'हिन्दी (Hindi)', desc: 'Hindi explanations + technical term glossary' },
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

              <div className="space-y-2">
                <div className="text-xs font-semibold">Additional Languages You Read / Accept</div>
                <div className="flex flex-wrap gap-2">
                  {[
                    ['en', 'English'],
                    ['te', 'Telugu (తెలుగు)'],
                    ['hi', 'Hindi (हिन्दी)'],
                  ].map(([code, label]) => (
                    <label key={code} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--color-border)] text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={additionalLanguages.includes(code)}
                        onChange={() => toggleAdditionalLang(code)}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">2. Education Level, Board, Class/Year & Stream</h2>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {catalog.map((st) => (
                  <button
                    key={st.stage_id}
                    type="button"
                    onClick={() => handleSelectStage(st.stage_id)}
                    className={`p-3.5 rounded-xl border text-left transition-colors ${
                      selectedStageId === st.stage_id
                        ? 'border-brand-blue tint-blue font-semibold'
                        : 'border-[var(--color-border)] hover:bg-surface-muted'
                    }`}
                  >
                    <div className="text-sm font-bold">{st.name}</div>
                    <div className="text-[11px] text-ink-secondary mt-0.5 font-normal">{st.boards.join(' · ')}</div>
                  </button>
                ))}
              </div>

              {currentStage && (
                <div className="grid sm:grid-cols-2 gap-3 pt-2">
                  {currentStage.board_items && (
                    <div>
                      <label htmlFor="onb-board" className="block text-xs font-semibold mb-1">
                        Board / Institution Type
                      </label>
                      <select
                        id="onb-board"
                        value={selectedBoardId}
                        onChange={(e) => setSelectedBoardId(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border text-sm"
                      >
                        {currentStage.board_items.map((b) => (
                          <option key={b.board_id} value={b.board_id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {currentStage.classes && (
                    <div>
                      <label htmlFor="onb-class" className="block text-xs font-semibold mb-1">
                        Class / Year
                      </label>
                      <select
                        id="onb-class"
                        value={selectedClassYear}
                        onChange={(e) => handleSelectClassYear(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border text-sm"
                      >
                        {currentStage.classes.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              {filteredBranches.length > 0 && (
                <div>
                  <label htmlFor="branch-select" className="block text-xs font-semibold mb-1">
                    Stream / Branch
                  </label>
                  <select
                    id="branch-select"
                    value={currentBranch?.branch_id || ''}
                    onChange={(e) => {
                      const bid = e.target.value;
                      setSelectedBranchId(bid);
                      const br = filteredBranches.find((b) => b.branch_id === bid);
                      if (br) setSelectedSubjects(br.subjects.slice(0, 2));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
                  >
                    {filteredBranches.map((br) => (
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
              <h2 className="text-lg font-semibold">3. Choose Your Subjects ({currentBranch?.name})</h2>
              {currentBranch && (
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
              )}

              <div>
                <label htmlFor="goal-input" className="block text-xs font-semibold mb-1">
                  Learning Goal (Optional)
                </label>
                <input
                  id="goal-input"
                  value={customGoal}
                  onChange={(e) => setCustomGoal(e.target.value)}
                  placeholder="e.g., Master Linear Equations or B.Tech DBMS"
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
                  <strong>Subject-Matched Diagnostic:</strong> Questions below match{' '}
                  <strong>{selectedSubjects[0] || currentBranch?.name}</strong>. Or click{' '}
                  <strong>“Skip Check & Open Dashboard”</strong> to start with a completely clean slate.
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
                  <SkipForward className="w-4 h-4" /> Skip Check & Open Dashboard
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
