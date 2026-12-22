import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  GraduationCap,
  Info,
  Rocket,
  SkipForward,
  SlidersHorizontal,
} from 'lucide-react';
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

export type KnowledgeLevel =
  | 'start_from_zero'
  | 'beginner'
  | 'intermediate'
  | 'advanced'
  | 'assess_my_level';

export type LearnerIdentity =
  | 'self_directed'
  | 'school'
  | 'intermediate'
  | 'diploma'
  | 'undergraduate'
  | 'postgraduate'
  | 'working_professional'
  | 'competitive_exam'
  | 'other';

const KNOWLEDGE_LEVELS: ReadonlyArray<{ id: KnowledgeLevel; title: string; desc: string }> = [
  { id: 'start_from_zero', title: 'Start from Zero', desc: 'Build from absolute basics with zero prior background assumed' },
  { id: 'beginner', title: 'Beginner', desc: 'Familiar with a few ideas, prefer simple step-by-step explanations' },
  { id: 'intermediate', title: 'Intermediate', desc: 'Comfortable with fundamentals and ready for practice problems' },
  { id: 'advanced', title: 'Advanced', desc: 'Deep conceptual clarity, edge cases, and exam/engineering depth' },
  { id: 'assess_my_level', title: 'Let LearnEase assess my level', desc: 'Adapt automatically as you answer questions and explain ideas' },
];

const LEARNER_IDENTITIES: ReadonlyArray<{ id: LearnerIdentity; label: string; academicDefault: boolean }> = [
  { id: 'self_directed', label: 'Self-directed learner', academicDefault: false },
  { id: 'school', label: 'School student', academicDefault: true },
  { id: 'intermediate', label: 'Intermediate student', academicDefault: true },
  { id: 'diploma', label: 'Diploma student', academicDefault: true },
  { id: 'undergraduate', label: 'Undergraduate student', academicDefault: true },
  { id: 'postgraduate', label: 'Postgraduate student', academicDefault: true },
  { id: 'working_professional', label: 'Working professional', academicDefault: false },
  { id: 'competitive_exam', label: 'Competitive examination learner', academicDefault: false },
  { id: 'other', label: 'Other / Returning learner', academicDefault: false },
];

const TEACHING_STYLES = [
  { id: 'simple_explanations', label: 'Simple explanations' },
  { id: 'detailed_explanations', label: 'Detailed explanations' },
  { id: 'visual_explanations', label: 'Visual explanations' },
  { id: 'practical_examples', label: 'Practical examples' },
  { id: 'step_by_step', label: 'Step-by-step teaching' },
  { id: 'question_based', label: 'Question-based teaching' },
] as const;

const LEARNING_SUGGESTIONS = [
  'Mathematics from zero',
  'Python programming',
  'Artificial intelligence in simple language',
  'English grammar',
  'Physics fundamentals',
  'Competitive examination aptitude',
];

export const OnboardingPage: React.FC = () => {
  const { user, profile, language, setLanguage, updateA11y, refreshUser, notify, t } = useApp();
  const navigate = useNavigate();

  // Two inclusive primary paths: Path A (Start Learning Immediately) | Path B (Personalise My Learning)
  const [onboardingPath, setOnboardingPath] = useState<'quick_start' | 'personalised'>('quick_start');
  const [step, setStep] = useState(1);

  // Basic & inclusive preferences
  const [preferredName, setPreferredName] = useState(profile?.preferred_name || user?.full_name || '');
  const [preferredLanguage, setPreferredLanguage] = useState<LangCode>(profile?.preferred_language || language || 'te');
  const [additionalLanguages, setAdditionalLanguages] = useState<string[]>(profile?.additional_languages || ['en']);
  const [learnerIdentity, setLearnerIdentity] = useState<LearnerIdentity | ''>(
    (profile?.learner_identity as LearnerIdentity) || '',
  );
  const [knowledgeLevel, setKnowledgeLevel] = useState<KnowledgeLevel>(profile?.knowledge_level || 'beginner');
  const [teachingPreferences, setTeachingPreferences] = useState<string[]>(
    profile?.teaching_preferences?.length ? profile.teaching_preferences : ['simple_explanations'],
  );
  const [learningPace, setLearningPace] = useState<'relaxed' | 'moderate' | 'intensive'>(
    profile?.learning_pace || 'moderate',
  );

  // Optional academic background
  const [includeAcademic, setIncludeAcademic] = useState<boolean>(Boolean(profile?.education_level_id));
  const [catalog, setCatalog] = useState<HierarchicalCatalogStage[]>([]);
  const [selectedStageId, setSelectedStageId] = useState(profile?.education_level_id || 'school_6_10');
  const [selectedBoardId, setSelectedBoardId] = useState(profile?.board_id || '');
  const [selectedClassYear, setSelectedClassYear] = useState(profile?.class_or_year || '');
  const [selectedBranchId, setSelectedBranchId] = useState(profile?.stream_id || '');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(profile?.selected_subjects || []);

  // Personal goals & knowledge
  const [customGoal, setCustomGoal] = useState(
    profile?.subject_goal && profile.subject_goal !== 'General Learning' ? profile.subject_goal : '',
  );
  const [topicsInput, setTopicsInput] = useState((profile?.topics_of_interest || []).join(', '));
  const [shortTermGoal, setShortTermGoal] = useState(profile?.short_term_goal || '');
  const [longTermGoal, setLongTermGoal] = useState(profile?.long_term_goal || '');
  const [existingKnowledge, setExistingKnowledge] = useState(profile?.existing_knowledge || '');
  const [readingComplexity, setReadingComplexity] = useState<'beginner' | 'intermediate' | 'advanced'>(
    profile?.reading_complexity || 'beginner',
  );
  const [localContext, setLocalContext] = useState(profile?.local_context_preference || 'everyday_life');
  const [dailyMinutes, setDailyMinutes] = useState(profile?.daily_study_minutes || 30);

  // Accessibility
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

  // Optional diagnostic preview
  const [showOptionalDiag, setShowOptionalDiag] = useState(false);
  const [diagQuestions, setDiagQuestions] = useState<DiagnosticQuestion[]>([]);
  const [diagAnswers, setDiagAnswers] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiRequest<HierarchicalCatalogStage[]>('/curriculum/catalog')
      .then((list) => {
        setCatalog(list);
        const def = list.find((s) => s.stage_id === (profile?.education_level_id || 'school_6_10')) || list[0];
        if (def) {
          setSelectedStageId(def.stage_id);
          setSelectedBoardId(profile?.board_id || def.board_items?.[0]?.board_id || '');
          const defClass = profile?.class_or_year || def.classes?.[0] || '';
          setSelectedClassYear(defClass);
          const matchingBranches = def.branches.filter(
            (b) => !b.applicable_classes || !defClass || b.applicable_classes.includes(defClass),
          );
          const defBr =
            matchingBranches.find((b) => b.branch_id === profile?.stream_id) ||
            matchingBranches[0] ||
            def.branches[0];
          if (defBr) {
            setSelectedBranchId(defBr.branch_id);
            if (!profile?.selected_subjects?.length) {
              setSelectedSubjects(defBr.subjects.slice(0, 2));
            }
          }
        }
      })
      .catch(() => setCatalog([]));
  }, [profile]);

  const currentStage = catalog.find((s) => s.stage_id === selectedStageId);
  const filteredBranches =
    currentStage?.branches.filter(
      (b) => !b.applicable_classes || !selectedClassYear || b.applicable_classes.includes(selectedClassYear),
    ) || [];
  const currentBranch = filteredBranches.find((b) => b.branch_id === selectedBranchId) || filteredBranches[0];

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
    if (!showOptionalDiag) return;
    const stageParam = includeAcademic && selectedStageId ? `?stage_id=${selectedStageId}` : '';
    const subjParam =
      includeAcademic && selectedSubjects[0]
        ? `${stageParam ? '&' : '?'}subject=${encodeURIComponent(selectedSubjects[0])}`
        : '';
    apiRequest<DiagnosticQuestion[]>(`/assessments/diagnostic${stageParam}${subjParam}`)
      .then((qs) => {
        setDiagQuestions(qs);
        setDiagAnswers({});
      })
      .catch(() => setDiagQuestions([]));
  }, [showOptionalDiag, includeAcademic, selectedStageId, selectedSubjects]);

  const handleLanguagePick = (lang: LangCode) => {
    setPreferredLanguage(lang);
    setLanguage(lang);
  };

  const toggleItem = (list: string[], value: string, setter: React.Dispatch<React.SetStateAction<string[]>>) => {
    setter(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  };

  const handleQuickStart = async (skipAll: boolean) => {
    setSaving(true);
    try {
      const cleanGoal = skipAll ? '' : customGoal.trim();
      const parsedTopics = cleanGoal
        ? [cleanGoal]
        : topicsInput
            .split(',')
            .map((tItem) => tItem.trim())
            .filter(Boolean);

      await apiRequest('/profile/onboarding', {
        method: 'PUT',
        body: JSON.stringify({
          preferred_name: skipAll ? undefined : preferredName.trim() || user?.full_name || undefined,
          preferred_language: preferredLanguage,
          additional_languages: additionalLanguages,
          learner_identity: 'self_directed',
          education_level_id: null,
          education_level: null,
          board_id: null,
          class_or_year: null,
          stream_id: null,
          selected_subjects: [],
          subject_goal: cleanGoal || 'General Learning',
          topics_of_interest: skipAll ? [] : parsedTopics,
          knowledge_level: knowledgeLevel,
          learning_pace: learningPace,
          teaching_preferences: teachingPreferences.length ? teachingPreferences : ['simple_explanations'],
          reading_complexity:
            knowledgeLevel === 'intermediate'
              ? 'intermediate'
              : knowledgeLevel === 'advanced'
                ? 'advanced'
                : 'beginner',
          daily_study_minutes: dailyMinutes,
          local_context_preference: localContext,
          onboarding_path: 'quick_start',
          diagnostic_skipped: true,
        }),
      });

      await refreshUser();
      notify('Your learning workspace is ready! Ask anything or upload study materials anytime.', 'success');
      const topicQuery = cleanGoal ? `?welcomeTopic=${encodeURIComponent(cleanGoal)}` : '';
      navigate(`/dashboard${topicQuery}`);
    } catch {
      notify('Could not save your preferences. Please retry.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePersonalisedFinish = async (skipDiagnostic: boolean) => {
    setSaving(true);
    try {
      const parsedTopics = topicsInput
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

      const eduLabel =
        includeAcademic && currentStage
          ? `${currentStage.name} (${selectedClassYear || currentBranch?.name || ''})`.trim()
          : null;

      const subjectsToSend = includeAcademic ? selectedSubjects : [];
      const goalSummary =
        customGoal.trim() ||
        parsedTopics.join(', ') ||
        (subjectsToSend.length > 0 ? subjectsToSend.join(', ') : 'General Learning');

      await apiRequest('/profile/onboarding', {
        method: 'PUT',
        body: JSON.stringify({
          preferred_name: preferredName.trim() || user?.full_name || undefined,
          preferred_language: preferredLanguage,
          additional_languages: additionalLanguages,
          learner_identity: learnerIdentity || null,
          education_level_id: includeAcademic ? selectedStageId : null,
          education_level: eduLabel ? eduLabel.slice(0, 80) : null,
          board_id: includeAcademic ? selectedBoardId || null : null,
          class_or_year: includeAcademic ? selectedClassYear || null : null,
          stream_id: includeAcademic ? currentBranch?.branch_id || null : null,
          selected_subjects: subjectsToSend,
          subject_goal: goalSummary.slice(0, 200),
          topics_of_interest: parsedTopics,
          short_term_goal: shortTermGoal.trim() || null,
          long_term_goal: longTermGoal.trim() || null,
          existing_knowledge: existingKnowledge.trim() || null,
          reading_complexity: readingComplexity,
          learning_pace: learningPace,
          knowledge_level: knowledgeLevel,
          teaching_preferences: teachingPreferences.length ? teachingPreferences : ['simple_explanations'],
          daily_study_minutes: dailyMinutes,
          local_context_preference: localContext,
          onboarding_path: 'personalised',
          diagnostic_skipped: skipDiagnostic,
          ...prefs,
        }),
      });

      await updateA11y(prefs);

      if (!skipDiagnostic) {
        const answeredItems = diagQuestions.filter((q) => diagAnswers[q.question_id]);
        if (answeredItems.length > 0) {
          const stageQ = includeAcademic && selectedStageId ? `?stage_id=${selectedStageId}` : '';
          const bank = await apiRequest<Array<{ question_id: string; expected_answer: string; source_page?: number }>>(
            `/assessments/practice-bank${stageQ}`,
          );
          const expectedMap = new Map(bank.map((b) => [b.question_id, b]));
          await apiRequest('/assessments/submit', {
            method: 'POST',
            body: JSON.stringify({
              assessment_type: 'diagnostic',
              subject: subjectsToSend[0] || answeredItems[0].subject || 'General',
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

      // Seed subject-accurate starter material only when learner explicitly chose academic subjects or stage
      if (includeAcademic && selectedStageId) {
        const firstSubj = subjectsToSend[0] ? `&subject=${encodeURIComponent(subjectsToSend[0])}` : '';
        await apiRequest(`/documents/demo-seed?stage_id=${selectedStageId}${firstSubj}`, { method: 'POST' });
      }

      await refreshUser();
      notify('Your personalised profile is saved!', 'success');
      const topicQuery = customGoal.trim() ? `?welcomeTopic=${encodeURIComponent(customGoal.trim())}` : '';
      navigate(`/dashboard${topicQuery}`);
    } catch {
      notify('Could not save personalised setup. Please retry.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-bg text-ink-main">
      <header className="border-b border-[var(--color-border)] bg-surface-card px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <img src="/icons/learnease-icon.svg" alt="" className="w-8 h-8 rounded-lg" />
          <div>
            <div className="font-bold text-base leading-tight">LearnEase AI</div>
            <div className="text-[11px] text-ink-secondary hidden sm:block">Universal Learner Setup</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ThemeSwitcher />
          <select
            aria-label="Interface language"
            value={preferredLanguage}
            onChange={(e) => handleLanguagePick(e.target.value as LangCode)}
            className="px-2.5 py-1.5 rounded-xl border border-[var(--color-border)] text-xs font-medium"
          >
            <option value="te">తెలుగు (TE)</option>
            <option value="en">English (EN)</option>
            <option value="hi">हिन्दी (HI)</option>
          </select>
        </div>
      </header>

      <main className="max-w-4xl mx-auto py-8 px-4 space-y-6">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t.onboarding.title}</h1>
          <p className="text-sm text-ink-secondary">
            LearnEase AI works for every learner — school students, college students, self-taught explorers, working professionals, or anyone starting fresh. No degree, board, or test is required to begin.
          </p>
        </div>

        {/* Two Primary Paths Selector */}
        <div className="grid md:grid-cols-2 gap-4" role="tablist" aria-label="Onboarding path choices">
          <button
            type="button"
            role="tab"
            aria-selected={onboardingPath === 'quick_start'}
            onClick={() => setOnboardingPath('quick_start')}
            className={`p-5 rounded-2xl border text-left transition-all flex items-start gap-3.5 ${
              onboardingPath === 'quick_start'
                ? 'border-brand-blue tint-blue shadow-sm'
                : 'border-[var(--color-border)] bg-surface-card hover:bg-surface-muted/50'
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-brand-blue text-white flex items-center justify-center shrink-0">
              <Rocket className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-brand-blue">Path A · Fastest</div>
              <div className="font-bold text-base">Start Learning Immediately</div>
              <p className="text-xs text-ink-secondary mt-1">
                Share only your language and what you want to learn — or skip optional questions completely and jump right in.
              </p>
            </div>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={onboardingPath === 'personalised'}
            onClick={() => setOnboardingPath('personalised')}
            className={`p-5 rounded-2xl border text-left transition-all flex items-start gap-3.5 ${
              onboardingPath === 'personalised'
                ? 'border-brand-teal tint-teal shadow-sm'
                : 'border-[var(--color-border)] bg-surface-card hover:bg-surface-muted/50'
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-brand-teal text-white flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-brand-teal">Path B · Detailed</div>
              <div className="font-bold text-base">Personalise My Learning</div>
              <p className="text-xs text-ink-secondary mt-1">
                Optionally add education background, goals, pace, teaching style, accessibility comfort, and study schedule.
              </p>
            </div>
          </button>
        </div>

        {/* PATH A — START LEARNING IMMEDIATELY */}
        {onboardingPath === 'quick_start' && (
          <section className="card-surface p-6 sm:p-8 space-y-6" aria-label="Quick Start Onboarding">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="quick-pref-name" className="block text-xs font-semibold mb-1.5">
                  Preferred Name <span className="text-ink-secondary font-normal">(Optional)</span>
                </label>
                <input
                  id="quick-pref-name"
                  value={preferredName}
                  onChange={(e) => setPreferredName(e.target.value)}
                  placeholder="How should we greet you?"
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold mb-1.5">Preferred Explanation Language</span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['te', 'తెలుగు'],
                      ['en', 'English'],
                      ['hi', 'हिन्दी'],
                    ] as const
                  ).map(([code, label]) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => handleLanguagePick(code)}
                      className={`py-2.5 px-2 rounded-xl border text-xs font-bold transition-colors ${
                        preferredLanguage === code
                          ? 'border-brand-blue bg-brand-blue text-white'
                          : 'border-[var(--color-border)] hover:bg-surface-muted'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <label htmlFor="quick-goal-input" className="block text-sm font-bold">
                What would you like to learn? <span className="text-xs font-normal text-ink-secondary">(Optional)</span>
              </label>
              <input
                id="quick-goal-input"
                value={customGoal}
                onChange={(e) => setCustomGoal(e.target.value)}
                placeholder="Type any subject, skill, or exam (e.g., Python programming, Mathematics from zero, Spoken English)"
                className="w-full px-4 py-3 rounded-xl border text-sm"
              />
              <div className="flex flex-wrap gap-2">
                {LEARNING_SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setCustomGoal(s)}
                    className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${
                      customGoal === s
                        ? 'border-brand-blue tint-blue font-semibold'
                        : 'border-[var(--color-border)] bg-surface-muted/60 hover:border-brand-blue'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold">Your Starting Comfort Level</span>
                <span className="text-[11px] text-ink-secondary">
                  Initial preference only — adapts as you practise
                </span>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {KNOWLEDGE_LEVELS.map((lvl) => (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setKnowledgeLevel(lvl.id)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      knowledgeLevel === lvl.id
                        ? 'border-brand-blue tint-blue font-semibold'
                        : 'border-[var(--color-border)] hover:bg-surface-muted'
                    }`}
                  >
                    <div className="text-xs font-bold">{lvl.title}</div>
                    <div className="text-[11px] text-ink-secondary mt-0.5 font-normal">{lvl.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <span className="block text-sm font-bold">
                How would you like concepts explained? <span className="text-xs font-normal text-ink-secondary">(Optional)</span>
              </span>
              <div className="flex flex-wrap gap-2">
                {TEACHING_STYLES.map((style) => {
                  const active = teachingPreferences.includes(style.id);
                  return (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => toggleItem(teachingPreferences, style.id, setTeachingPreferences)}
                      className={`px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-brand-teal text-white border-brand-teal'
                          : 'border-[var(--color-border)] bg-surface-card hover:bg-surface-muted'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {style.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--color-border)]">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleQuickStart(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--color-border)] text-xs sm:text-sm font-semibold hover:bg-surface-muted disabled:opacity-50"
              >
                <SkipForward className="w-4 h-4" /> Skip Optional Questions & Enter Workspace
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleQuickStart(false)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-brand-blue text-white text-sm font-semibold shadow-sm hover:opacity-95 disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" /> {saving ? 'Setting up...' : 'Start Learning Immediately'}
              </button>
            </div>
          </section>
        )}

        {/* PATH B — PERSONALISED SETUP */}
        {onboardingPath === 'personalised' && (
          <section className="card-surface p-6 sm:p-8 space-y-6" aria-label="Personalised Setup Wizard">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <h2 className="text-lg sm:text-xl font-bold">Personalise My Learning</h2>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-surface-muted">Step {step} of 4</span>
              </div>
              <div
                className="w-full h-2.5 rounded-full bg-surface-muted overflow-hidden"
                role="progressbar"
                aria-valuenow={step}
                aria-valuemin={1}
                aria-valuemax={4}
              >
                <div className="h-full bg-brand-teal transition-all" style={{ width: `${(step / 4) * 100}%` }} />
              </div>
            </div>

            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <label htmlFor="onb-pref-name" className="block text-xs font-semibold mb-1">
                    Preferred Display Name (Optional)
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
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">Learning Identity (Optional — never limits features)</span>
                    {learnerIdentity && (
                      <button
                        type="button"
                        onClick={() => {
                          setLearnerIdentity('');
                          setIncludeAcademic(false);
                        }}
                        className="text-xs text-brand-blue hover:underline"
                      >
                        Clear selection
                      </button>
                    )}
                  </div>
                  <div className="grid sm:grid-cols-3 gap-2">
                    {LEARNER_IDENTITIES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setLearnerIdentity(item.id);
                          setIncludeAcademic(item.academicDefault);
                        }}
                        className={`p-3 rounded-xl border text-left text-xs font-semibold transition-all ${
                          learnerIdentity === item.id
                            ? 'border-brand-blue tint-blue'
                            : 'border-[var(--color-border)] hover:bg-surface-muted'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="text-xs font-semibold">Primary Explanation Language</div>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          ['te', 'తెలుగు'],
                          ['en', 'English'],
                          ['hi', 'हिन्दी'],
                        ] as const
                      ).map(([code, label]) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => handleLanguagePick(code)}
                          className={`p-2.5 rounded-xl border text-xs font-bold ${
                            preferredLanguage === code
                              ? 'border-brand-blue tint-blue'
                              : 'border-[var(--color-border)]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold">Additional Languages You Accept</div>
                    <div className="flex flex-wrap gap-2">
                      {[
                        ['en', 'English'],
                        ['te', 'Telugu'],
                        ['hi', 'Hindi'],
                      ].map(([code, label]) => (
                        <label
                          key={code}
                          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[var(--color-border)] text-xs cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={additionalLanguages.includes(code)}
                            onChange={() => toggleItem(additionalLanguages, code, setAdditionalLanguages)}
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold">Initial Knowledge Level (Flexible — Adapts Over Time)</div>
                  <div className="grid sm:grid-cols-3 gap-2">
                    {KNOWLEDGE_LEVELS.map((lvl) => (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => setKnowledgeLevel(lvl.id)}
                        className={`p-3 rounded-xl border text-left ${
                          knowledgeLevel === lvl.id
                            ? 'border-brand-teal tint-teal font-semibold'
                            : 'border-[var(--color-border)]'
                        }`}
                      >
                        <div className="text-xs font-bold">{lvl.title}</div>
                        <div className="text-[11px] text-ink-secondary font-normal mt-0.5">{lvl.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl border border-[var(--color-border)] bg-surface-muted/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <GraduationCap className="w-5 h-5 text-brand-blue shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-sm">Academic Background (Optional)</div>
                      <p className="text-xs text-ink-secondary">
                        Include your school class, board, diploma, or degree stream if you want board-aligned lessons — or skip this completely.
                      </p>
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-xs font-semibold cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={includeAcademic}
                      onChange={(e) => setIncludeAcademic(e.target.checked)}
                    />
                    <span>Include Academic Info</span>
                  </label>
                </div>

                {!includeAcademic ? (
                  <div className="p-5 rounded-xl border border-dashed border-[var(--color-border)] text-center space-y-2">
                    <Compass className="w-7 h-7 text-brand-teal mx-auto" />
                    <div className="font-semibold text-sm">Open / Self-Directed Mode Selected</div>
                    <p className="text-xs text-ink-secondary max-w-md mx-auto">
                      No school board or degree needed. You can explore any subject, upload any textbook or note, and customise topics in the next step.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {catalog.map((st) => (
                        <button
                          key={st.stage_id}
                          type="button"
                          onClick={() => handleSelectStage(st.stage_id)}
                          className={`p-3 rounded-xl border text-left transition-colors ${
                            selectedStageId === st.stage_id
                              ? 'border-brand-blue tint-blue font-semibold'
                              : 'border-[var(--color-border)] hover:bg-surface-muted'
                          }`}
                        >
                          <div className="text-xs font-bold">{st.name}</div>
                          <div className="text-[11px] text-ink-secondary mt-0.5 font-normal">{st.boards.join(' · ')}</div>
                        </button>
                      ))}
                    </div>

                    {currentStage && (
                      <div className="grid sm:grid-cols-2 gap-3">
                        {currentStage.board_items && (
                          <div>
                            <label htmlFor="onb-board" className="block text-xs font-semibold mb-1">
                              Board / Institution Type
                            </label>
                            <select
                              id="onb-board"
                              value={selectedBoardId}
                              onChange={(e) => setSelectedBoardId(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border text-sm"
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
                              className="w-full px-3 py-2 rounded-xl border text-sm"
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
                          className="w-full px-3 py-2 rounded-xl border text-sm"
                        >
                          {filteredBranches.map((br) => (
                            <option key={br.branch_id} value={br.branch_id}>
                              {br.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {currentBranch && (
                      <div className="space-y-1.5">
                        <div className="text-xs font-semibold">Subjects ({currentBranch.name})</div>
                        <div className="flex flex-wrap gap-2">
                          {currentBranch.subjects.map((subj) => {
                            const active = selectedSubjects.includes(subj);
                            return (
                              <button
                                key={subj}
                                type="button"
                                onClick={() => toggleItem(selectedSubjects, subj, setSelectedSubjects)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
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
                  </div>
                )}
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="goal-input" className="block text-xs font-semibold mb-1">
                      What would you like to learn? (Primary Focus)
                    </label>
                    <input
                      id="goal-input"
                      value={customGoal}
                      onChange={(e) => setCustomGoal(e.target.value)}
                      placeholder="e.g., Python, Linear Equations, Communication"
                      className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="topics-input" className="block text-xs font-semibold mb-1">
                      Topics of Interest (comma-separated, Optional)
                    </label>
                    <input
                      id="topics-input"
                      value={topicsInput}
                      onChange={(e) => setTopicsInput(e.target.value)}
                      placeholder="e.g., Python, English grammar, Physics"
                      className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="short-goal" className="block text-xs font-semibold mb-1">
                      Short-Term Learning Goal (Optional)
                    </label>
                    <input
                      id="short-goal"
                      value={shortTermGoal}
                      onChange={(e) => setShortTermGoal(e.target.value)}
                      placeholder="e.g., Finish fundamentals this week"
                      className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="long-goal" className="block text-xs font-semibold mb-1">
                      Long-Term Goal (Optional)
                    </label>
                    <input
                      id="long-goal"
                      value={longTermGoal}
                      onChange={(e) => setLongTermGoal(e.target.value)}
                      placeholder="e.g., Build confidence or clear exams"
                      className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="existing-knowledge" className="block text-xs font-semibold mb-1">
                    What do you already know? (Optional)
                  </label>
                  <textarea
                    id="existing-knowledge"
                    rows={2}
                    value={existingKnowledge}
                    onChange={(e) => setExistingKnowledge(e.target.value)}
                    placeholder="Optional note so LearnEase avoids repeating things you already understand cleanly."
                    className="w-full px-3.5 py-2 rounded-xl border text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold">Preferred Teaching Methods</div>
                  <div className="flex flex-wrap gap-2">
                    {TEACHING_STYLES.map((style) => {
                      const active = teachingPreferences.includes(style.id);
                      return (
                        <button
                          key={style.id}
                          type="button"
                          onClick={() => toggleItem(teachingPreferences, style.id, setTeachingPreferences)}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-semibold ${
                            active ? 'bg-brand-teal text-white border-brand-teal' : 'border-[var(--color-border)]'
                          }`}
                        >
                          {active ? '✓ ' : '+ '}
                          {style.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="reading-comp" className="block text-xs font-semibold mb-1">
                      Explanation Depth
                    </label>
                    <select
                      id="reading-comp"
                      value={readingComplexity}
                      onChange={(e) => setReadingComplexity(e.target.value as 'beginner' | 'intermediate' | 'advanced')}
                      className="w-full px-3 py-2 rounded-xl border text-sm"
                    >
                      <option value="beginner">Beginner (Simple language)</option>
                      <option value="intermediate">Intermediate (Balanced)</option>
                      <option value="advanced">Advanced (Technical depth)</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="pace-select" className="block text-xs font-semibold mb-1">
                      Learning Pace
                    </label>
                    <select
                      id="pace-select"
                      value={learningPace}
                      onChange={(e) => setLearningPace(e.target.value as 'relaxed' | 'moderate' | 'intensive')}
                      className="w-full px-3 py-2 rounded-xl border text-sm"
                    >
                      <option value="relaxed">Relaxed & Gentle</option>
                      <option value="moderate">Moderate & Steady</option>
                      <option value="intensive">Intensive Daily</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="context-select" className="block text-xs font-semibold mb-1">
                      Everyday Examples
                    </label>
                    <select
                      id="context-select"
                      value={localContext}
                      onChange={(e) => setLocalContext(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border text-sm"
                    >
                      <option value="everyday_life">Everyday Life</option>
                      <option value="local_tech">Phones, Apps & Tech</option>
                      <option value="household">Household Activities</option>
                      <option value="markets">Markets & Shopping</option>
                      <option value="agriculture">Agriculture & Nature</option>
                      <option value="transportation">Vehicles & Transport</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="daily-minutes" className="block text-xs font-semibold mb-1">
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
              </div>
            )}

            {step === 4 && (
              <div className="space-y-5">
                <div className="space-y-2.5">
                  <h3 className="text-sm font-bold">Accessibility Comfort</h3>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {(
                      [
                        ['dark_mode', 'Dark Theme (Eye-comfort slate UI)'],
                        ['high_contrast', 'High-Contrast Borders & Text'],
                        ['larger_fonts', 'Larger Fonts (>= 120% scale)'],
                        ['text_to_speech', 'Text-to-Speech Read-Aloud Controls'],
                        ['reduced_motion', 'Reduced Motion (No animations)'],
                        ['simplified_reading_mode', 'Simplified Reading Spacing'],
                        ['captions', 'Show Audio Captions & Transcripts'],
                      ] as const
                    ).map(([key, label]) => (
                      <label
                        key={key}
                        className="flex items-center gap-3 p-3 rounded-xl border border-[var(--color-border)] bg-surface-muted/40 cursor-pointer"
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
                        <span className="text-xs font-medium">{label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-[var(--color-border)] bg-surface-muted/40 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <Info className="w-4 h-4 text-brand-blue shrink-0" />
                      <span>
                        <strong>Optional Starting Check:</strong> Completely optional — skip anytime or try a quick check below.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowOptionalDiag((v) => !v)}
                      className="text-xs font-semibold text-brand-blue hover:underline"
                    >
                      {showOptionalDiag ? 'Hide Quick Check' : 'Open Optional Quick Check'}
                    </button>
                  </div>

                  {showOptionalDiag && (
                    <div className="space-y-3 max-h-64 overflow-y-auto pr-1 pt-2 border-t border-[var(--color-border)]">
                      {diagQuestions.map((q) => (
                        <fieldset key={q.question_id} className="p-3.5 rounded-xl border border-[var(--color-border)] space-y-2 bg-surface-card">
                          <legend className="text-xs font-semibold px-1">
                            [{q.subject} · {q.topic}] {q.question_text}
                          </legend>
                          <div className="grid sm:grid-cols-2 gap-2">
                            {q.options.map((opt) => (
                              <label
                                key={opt}
                                className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer ${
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
                  )}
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

              {step < 4 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(4, s + 1))}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-brand-blue text-white text-sm font-semibold shadow-sm"
                >
                  Next <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handlePersonalisedFinish(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--color-border)] text-sm font-semibold hover:bg-surface-muted disabled:opacity-50"
                  >
                    <SkipForward className="w-4 h-4" /> Skip Check & Open Workspace
                  </button>
                  {showOptionalDiag && Object.keys(diagAnswers).length > 0 && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handlePersonalisedFinish(false)}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-status-success text-white text-sm font-semibold disabled:opacity-50 shadow-sm"
                    >
                      <CheckCircle2 className="w-4 h-4" /> {saving ? 'Saving...' : 'Submit & Complete Setup'}
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
};
