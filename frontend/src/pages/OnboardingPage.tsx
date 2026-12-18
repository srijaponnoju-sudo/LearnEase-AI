import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import type { LangCode } from '../i18n/translations';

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
  const [educationLevel, setEducationLevel] = useState('Undergraduate');
  const [subjectGoal, setSubjectGoal] = useState('Core STEM & English Textbooks');
  const [readingComplexity, setReadingComplexity] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [localContext, setLocalContext] = useState('everyday_life');
  const [dailyMinutes, setDailyMinutes] = useState(30);
  const [prefs, setPrefs] = useState({
    text_to_speech: false,
    larger_fonts: false,
    high_contrast: false,
    reduced_motion: false,
    screen_reader_friendly: true,
    captions: true,
    simplified_reading_mode: false,
  });

  const [diagQuestions, setDiagQuestions] = useState<DiagnosticQuestion[]>([]);
  const [diagAnswers, setDiagAnswers] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiRequest<DiagnosticQuestion[]>('/assessments/diagnostic')
      .then(setDiagQuestions)
      .catch(() => setDiagQuestions([]));
  }, []);

  const handleLanguagePick = (lang: LangCode) => {
    setPreferredLanguage(lang);
    setLanguage(lang);
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      await apiRequest('/profile/onboarding', {
        method: 'PUT',
        body: JSON.stringify({
          preferred_language: preferredLanguage,
          education_level: educationLevel,
          subject_goal: subjectGoal,
          reading_complexity: readingComplexity,
          daily_study_minutes: dailyMinutes,
          local_context_preference: localContext,
          ...prefs,
        }),
      });

      await updateA11y(prefs);

      // Submit answered diagnostic items if any
      const answeredItems = diagQuestions.filter((q) => diagAnswers[q.question_id]);
      if (answeredItems.length > 0) {
        const bank = await apiRequest<Array<{ question_id: string; expected_answer: string; source_page?: number }>>(
          '/assessments/practice-bank',
        );
        const expectedMap = new Map(bank.map((b) => [b.question_id, b]));
        await apiRequest('/assessments/submit', {
          method: 'POST',
          body: JSON.stringify({
            assessment_type: 'diagnostic',
            subject: 'Core STEM',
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

      // Seed the clearly labeled sample demo textbook so learners can test immediately
      await apiRequest('/documents/demo-seed', { method: 'POST' });
      await refreshUser();
      notify('Welcome! Your personalized learning profile and sample chapter are ready.', 'success');
      navigate('/');
    } catch {
      notify('Could not save onboarding profile. Please retry.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-6 px-4">
      <div className="card-surface p-6 sm:p-8">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold">{t.onboarding.title}</h1>
          <span className="text-sm font-medium text-ink-secondary">Step {step} of 7</span>
        </div>

        {/* Accessible progress bar */}
        <div
          className="w-full h-2.5 rounded-full bg-surface-muted mb-6 overflow-hidden"
          role="progressbar"
          aria-valuenow={step}
          aria-valuemin={1}
          aria-valuemax={7}
        >
          <div className="h-full bg-brand-teal transition-all" style={{ width: `${(step / 7) * 100}%` }} />
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">1. {t.onboarding.stepLang}</h2>
            <p className="text-sm text-ink-secondary">
              Choose the language you understand most comfortably. You can switch languages anytime without losing progress.
            </p>
            <div className="grid sm:grid-cols-3 gap-3">
              {(
                [
                  { code: 'te', name: 'తెలుగు (Telugu)', desc: 'Primary pilot language with bilingual technical terms' },
                  { code: 'en', name: 'English', desc: 'Clear accessible English explanations' },
                  { code: 'hi', name: 'हिन्दी (Hindi)', desc: 'Hindi explanations with preserved technical terms' },
                ] as const
              ).map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => handleLanguagePick(item.code)}
                  className={`p-4 rounded-xl border text-left transition-colors ${
                    preferredLanguage === item.code
                      ? 'border-brand-blue bg-blue-50 dark:bg-blue-950/30'
                      : 'border-[var(--color-border)] hover:bg-surface-muted'
                  }`}
                >
                  <div className="font-semibold">{item.name}</div>
                  <div className="text-xs text-ink-secondary mt-1">{item.desc}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">2. {t.onboarding.stepEdu}</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {['School', 'Intermediate', 'Diploma', 'Undergraduate', 'Postgraduate', 'Independent learning'].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setEducationLevel(lvl)}
                  className={`p-3.5 rounded-xl border text-left font-medium ${
                    educationLevel === lvl
                      ? 'border-brand-blue bg-blue-50 dark:bg-blue-950/30'
                      : 'border-[var(--color-border)] hover:bg-surface-muted'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">3. {t.onboarding.stepGoal} & Familiar Examples</h2>
            <div>
              <label htmlFor="goal-input" className="block text-sm font-medium mb-1">
                Primary Subject or Learning Goal
              </label>
              <input
                id="goal-input"
                value={subjectGoal}
                onChange={(e) => setSubjectGoal(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] bg-surface-card"
              />
            </div>
            <div>
              <label htmlFor="context-select" className="block text-sm font-medium mb-1">
                Preferred Everyday Context for Analogies (Optional)
              </label>
              <select
                id="context-select"
                value={localContext}
                onChange={(e) => setLocalContext(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] bg-surface-card"
              >
                <option value="everyday_life">Everyday Life</option>
                <option value="household">Household Activities</option>
                <option value="agriculture">Agriculture & Environment</option>
                <option value="markets">Markets & Shopping</option>
                <option value="transportation">Transportation</option>
                <option value="local_tech">Local Technology & Phones</option>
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
                  { id: 'beginner', label: 'Beginner — Short sentences, gentle pace, clear bilingual glossary' },
                  { id: 'intermediate', label: 'Intermediate — Balanced detail with conceptual analogies' },
                  { id: 'advanced', label: 'Advanced — Concise academic depth and exam precision' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setReadingComplexity(c.id)}
                  className={`w-full p-3.5 rounded-xl border text-left text-sm font-medium ${
                    readingComplexity === c.id
                      ? 'border-brand-blue bg-blue-50 dark:bg-blue-950/30'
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
            <h2 className="text-lg font-semibold">5. {t.onboarding.stepA11y}</h2>
            <p className="text-xs text-ink-secondary">
              Select only the visual, reading, or audio preferences you want enabled. LearnEase never assumes or infers disabilities.
            </p>
            {(
              [
                ['text_to_speech', 'Text-to-Speech (Read explanations aloud where browser supports it)'],
                ['larger_fonts', 'Larger Fonts (Minimum 120% scale)'],
                ['high_contrast', 'High-Contrast Mode'],
                ['reduced_motion', 'Reduced Motion (Disable transitions)'],
                ['screen_reader_friendly', 'Screen-Reader-Friendly Labels & Landmarks'],
                ['captions', 'Captions & Text Alternatives'],
                ['simplified_reading_mode', 'Simplified Reading Mode (Extra spacing, calm layout)'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-3 p-3 rounded-xl border border-[var(--color-border)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs[key]}
                  onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                  className="w-4 h-4"
                />
                <span className="text-sm font-medium">{label}</span>
              </label>
            ))}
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
            <h2 className="text-lg font-semibold">7. {t.onboarding.stepDiag}</h2>
            <p className="text-xs text-ink-secondary">
              Optional quick check to calibrate your starting mastery. Wrong answers help target explanations — never penalized!
            </p>
            <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
              {diagQuestions.slice(0, 3).map((q) => (
                <fieldset key={q.question_id} className="p-3.5 rounded-xl border border-[var(--color-border)] space-y-2">
                  <legend className="text-sm font-semibold px-1">
                    [{q.topic}] {q.question_text}
                  </legend>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {q.options.map((opt) => (
                      <label
                        key={opt}
                        className={`flex items-center gap-2 p-2 rounded-lg border text-sm cursor-pointer ${
                          diagAnswers[q.question_id] === opt
                            ? 'border-brand-blue bg-blue-50 dark:bg-blue-950/30'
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

        <div className="flex items-center justify-between mt-8 pt-4 border-t border-[var(--color-border)]">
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
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-brand-blue text-white text-sm font-semibold"
            >
              Next <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleFinish()}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-status-success text-white text-sm font-semibold disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4" /> {saving ? 'Saving...' : 'Complete Setup'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
