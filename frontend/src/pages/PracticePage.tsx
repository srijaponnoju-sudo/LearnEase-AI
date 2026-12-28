import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, Bot, CheckCircle2, Clock, MessageSquareHeart, Mic, Sparkles } from 'lucide-react';
import { triggerContextualTutor } from '../components/FloatingTutorAgent';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { getSpeechCapabilities, startSpeechRecognition } from '../lib/speech';

interface PracticeQ {
  question_id: string;
  topic: string;
  subject: string;
  difficulty: number;
  question_type: string;
  question_text: string;
  options: string[];
  expected_answer: string;
  hint: string;
  source_page?: number;
}

interface SubmitResult {
  score: number;
  max_score: number;
  percentage: number;
  mastery_estimate: number;
  difficulty_next: number;
  shuhari_stage: string;
  xp_awarded: number;
  question_feedback: Array<{
    question_id: string;
    topic: string;
    is_correct: boolean;
    expected_answer: string;
    feedback: string;
  }>;
  mistakes_detected: Array<{
    topic: string;
    category: string;
    evidence: string;
    correct_explanation: string;
    comparison_points: string[];
    recommended_intervention: string;
  }>;
}

interface TeachBackRes {
  overall_score: number;
  rubric_scores: Record<string, number>;
  missing_points: string[];
  misconceptions: string[];
  feedback: string;
  follow_up_question: string;
  ai_mode: string;
  disclaimer: string;
  xp_awarded: number;
}

export const PracticePage: React.FC = () => {
  const { language, notify, t } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<'quiz' | 'teachback' | 'descriptive'>('quiz');
  const [subjectFilter, setSubjectFilter] = useState<string>(searchParams.get('topic') || '');
  const [customTopic, setCustomTopic] = useState<string>('');
  const [difficultyChoice, setDifficultyChoice] = useState<number>(2);
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [timeLimitMins, setTimeLimitMins] = useState<number>(10);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [generatingQuiz, setGeneratingQuiz] = useState(false);
  const [quizSourceMode, setQuizSourceMode] = useState<string>('');

  const [questions, setQuestions] = useState<PracticeQ[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [quizResult, setQuizResult] = useState<SubmitResult | null>(null);
  const [showHintId, setShowHintId] = useState<string | null>(null);

  // Teach-Back state
  const [tbTopic, setTbTopic] = useState(searchParams.get('topic') || '');
  const [tbExplanation, setTbExplanation] = useState('');
  const [tbResult, setTbResult] = useState<TeachBackRes | null>(null);
  const [tbLoading, setTbLoading] = useState(false);

  // Descriptive Evaluator state
  const descTopic = "Ohm's Law";
  const [descAnswer, setDescAnswer] = useState('');
  const [descRes, setDescRes] = useState<{
    ai_suggested_score: number;
    max_marks: number;
    matched_concepts: string[];
    missing_concepts: string[];
    explanation: string;
    model_answer: string;
    notice: string;
  } | null>(null);

  const speechCaps = getSpeechCapabilities();

  useEffect(() => {
    if (secondsLeft === null || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          notify('Time is up! Submitting your answers for evaluation.', 'warning');
          void submitQuiz(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [secondsLeft]);

  const startTimedQuiz = async () => {
    const subj = subjectFilter.trim();
    const top = customTopic.trim();
    if (!subj && !top) {
      notify('Please select a subject or enter any topic first.', 'warning');
      return;
    }
    setGeneratingQuiz(true);
    setQuizResult(null);
    try {
      const res = await apiRequest<{
        questions: PracticeQ[];
        time_limit_minutes: number;
        source_mode: string;
      }>('/assessments/generate-quiz', {
        method: 'POST',
        body: JSON.stringify({
          subject: subj || top,
          topic: top,
          difficulty: difficultyChoice,
          count: questionCount,
          time_limit_minutes: timeLimitMins,
          language,
        }),
      });
      setQuestions(res.questions);
      setAnswers({});
      setQuizSourceMode(res.source_mode);
      setSecondsLeft(res.time_limit_minutes > 0 ? res.time_limit_minutes * 60 : null);
      if (res.questions.length === 0) {
        notify('No matching questions found. Try entering a broader topic.', 'info');
      }
    } catch {
      notify('Could not generate quiz right now. Please try again.', 'error');
    } finally {
      setGeneratingQuiz(false);
    }
  };

  const submitQuiz = async (autoSubmit = false) => {
    const answered = questions.filter((q) => answers[q.question_id]);
    if (answered.length === 0) {
      if (!autoSubmit) notify('Please answer at least one question before submitting.', 'warning');
      return;
    }
    setSecondsLeft(null);
    const res = await apiRequest<SubmitResult>('/assessments/submit', {
      method: 'POST',
      body: JSON.stringify({
        assessment_type: 'practice',
        subject: answered[0].subject,
        topic: answered[0].topic,
        difficulty: answered[0].difficulty,
        answers: answered.map((q) => ({
          question_id: q.question_id,
          topic: q.topic,
          question_text: q.question_text,
          student_answer: answers[q.question_id],
          expected_answer: q.expected_answer,
          source_page: q.source_page,
        })),
      }),
    });
    setQuizResult(res);
    notify(`Quiz evaluated! +${res.xp_awarded} XP awarded.`, 'success');
  };

  const submitTeachBack = async (e: React.FormEvent) => {
    e.preventDefault();
    setTbLoading(true);
    try {
      const res = await apiRequest<TeachBackRes>('/learning/teach-back', {
        method: 'POST',
        body: JSON.stringify({
          topic: tbTopic,
          subject: tbTopic === 'Photosynthesis' ? 'Biology' : tbTopic === "Ohm's Law" ? 'Physics' : 'Computer Science',
          language,
          prompt_question: `Explain ${tbTopic} as if teaching a younger student in your own words.`,
          learner_explanation: tbExplanation,
        }),
      });
      setTbResult(res);
      notify(`Teach-Back evaluated! +${res.xp_awarded} XP.`, 'success');
    } finally {
      setTbLoading(false);
    }
  };

  const submitDescriptive = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiRequest<{
      ai_suggested_score: number;
      max_marks: number;
      matched_concepts: string[];
      missing_concepts: string[];
      explanation: string;
      model_answer: string;
      notice: string;
    }>('/assessments/evaluate-descriptive', {
      method: 'POST',
      body: JSON.stringify({
        topic: descTopic,
        question_text: "State Ohm's Law and explain how resistance affects current at constant voltage.",
        expected_answer:
          "Ohm's Law states V = I * R at constant temperature. Voltage is directly proportional to current, and higher resistance reduces current.",
        key_concepts: ['voltage', 'current', 'resistance', 'proportional', 'temperature'],
        student_answer: descAnswer,
        max_marks: 10,
        language,
      }),
    });
    setDescRes(res);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t.nav.practice}</h1>
        <p className="text-sm text-ink-secondary">
          Adaptive practice quizzes with Mistake Detective, flagship Teach-Back AI (supports Telugu/Hindi/English), and descriptive answer feedback.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="tablist">
          {[
            ['quiz', 'Adaptive Quiz & Mistake Detective'],
            ['teachback', 'Teach-Back AI (Explain in Your Words)'],
            ['descriptive', 'Descriptive Answer Evaluator'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id as 'quiz' | 'teachback' | 'descriptive')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold border ${
                tab === id
                  ? 'bg-brand-blue text-white border-brand-blue'
                  : 'bg-surface-card border-[var(--color-border)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'quiz' && (
          <div className="card-surface p-4 space-y-3">
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <div>
                <label htmlFor="quiz-subject" className="block text-xs font-semibold text-ink-secondary mb-1">
                  1. Choose Subject
                </label>
                <select
                  id="quiz-subject"
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border text-xs sm:text-sm font-medium"
                >
                  <option value="">-- Select Subject --</option>
                  <option value="Mathematics">Mathematics</option>
                  <option value="Physics">Physics</option>
                  <option value="Chemistry">Chemistry</option>
                  <option value="Biology">Biology</option>
                  <option value="Computer Science">Computer Science / Python / Java</option>
                  <option value="Data Structures & Algorithms">Data Structures &amp; Algorithms</option>
                  <option value="Database Management Systems">DBMS &amp; SQL</option>
                  <option value="Digital Electronics">Digital Electronics</option>
                  <option value="English Grammar">English Grammar</option>
                  <option value="History">History</option>
                  <option value="Geography">Geography</option>
                </select>
              </div>

              <div>
                <label htmlFor="quiz-topic" className="block text-xs font-semibold text-ink-secondary mb-1">
                  2. Specific Topic (Any Field)
                </label>
                <input
                  id="quiz-topic"
                  value={customTopic}
                  onChange={(e) => setCustomTopic(e.target.value)}
                  placeholder="e.g. Recursion, Ohm's Law, SQL Joins"
                  className="w-full px-3 py-2 rounded-xl border text-xs sm:text-sm"
                />
              </div>

              <div>
                <label htmlFor="quiz-diff" className="block text-xs font-semibold text-ink-secondary mb-1">
                  3. Difficulty
                </label>
                <select
                  id="quiz-diff"
                  value={difficultyChoice}
                  onChange={(e) => setDifficultyChoice(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border text-xs sm:text-sm font-medium"
                >
                  <option value={1}>Beginner</option>
                  <option value={2}>Intermediate</option>
                  <option value={3}>Advanced</option>
                </select>
              </div>

              <div>
                <label htmlFor="quiz-count" className="block text-xs font-semibold text-ink-secondary mb-1">
                  4. Questions &amp; Timer
                </label>
                <div className="flex gap-1.5">
                  <select
                    id="quiz-count"
                    aria-label="Question count"
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className="w-1/2 px-2 py-2 rounded-xl border text-xs font-medium"
                  >
                    <option value={3}>3 Qs</option>
                    <option value={5}>5 Qs</option>
                    <option value={10}>10 Qs</option>
                  </select>
                  <select
                    aria-label="Time limit"
                    value={timeLimitMins}
                    onChange={(e) => setTimeLimitMins(Number(e.target.value))}
                    className="w-1/2 px-2 py-2 rounded-xl border text-xs font-medium"
                  >
                    <option value={5}>5 min</option>
                    <option value={10}>10 min</option>
                    <option value={15}>15 min</option>
                    <option value={0}>Untimed</option>
                  </select>
                </div>
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  disabled={generatingQuiz}
                  onClick={() => void startTimedQuiz()}
                  className="w-full px-4 py-2 rounded-xl bg-brand-navy text-white text-xs sm:text-sm font-semibold disabled:opacity-50"
                >
                  {generatingQuiz ? 'Generating Quiz...' : 'Start Timed Quiz'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {tab === 'quiz' && (
        <div className="space-y-4">
          {questions.length === 0 && !quizResult && (
            <div className="card-surface p-6 text-center space-y-2">
              <Sparkles className="w-6 h-6 text-brand-blue mx-auto" />
              <div className="font-semibold text-sm">Choose your Subject or Topic and Time Limit above</div>
              <p className="text-xs text-ink-secondary max-w-lg mx-auto">
                No subject is assumed by default. Pick any subject or enter any custom topic, set your timer, and click <strong>Start Timed Quiz</strong> to generate tailored questions with full score &amp; improvement coaching.
              </p>
            </div>
          )}

          {questions.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
              <span className="text-ink-secondary">
                {quizSourceMode === 'live_ai' ? 'AI-Generated Quiz for your chosen topic' : 'Curriculum Bank Quiz'} · {questions.length} question(s)
              </span>
              {secondsLeft !== null && (
                <span className="inline-flex items-center gap-1.5 font-bold px-3 py-1 rounded-full tint-amber">
                  <Clock className="w-3.5 h-3.5" />
                  Time Left: {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
                </span>
              )}
            </div>
          )}
          {questions.map((q) => (
            <fieldset key={q.question_id} className="card-surface p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-ink-secondary flex-wrap">
                <span>
                  {q.subject} · {q.topic} · {q.question_type.toUpperCase()} · Level {q.difficulty}
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      triggerContextualTutor({
                        prompt: `Help me understand this ${q.subject} question without giving away the answer directly: "${q.question_text}"`,
                        subject: q.subject,
                        topic: q.topic,
                      })
                    }
                    className="inline-flex items-center gap-1 text-brand-teal font-semibold hover:underline"
                  >
                    <Bot className="w-3.5 h-3.5" /> Ask About This Question
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowHintId(showHintId === q.question_id ? null : q.question_id)}
                    className="text-brand-blue underline"
                  >
                    {showHintId === q.question_id ? 'Hide Hint' : 'Show Hint'}
                  </button>
                </div>
              </div>
              <legend className="font-semibold text-base">{q.question_text}</legend>
              {showHintId === q.question_id && (
                <div className="p-2.5 rounded-lg bg-surface-muted text-xs text-ink-secondary">Hint: {q.hint}</div>
              )}
              {q.options && q.options.length > 0 ? (
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt) => (
                    <label
                      key={opt}
                      className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer text-sm ${
                        answers[q.question_id] === opt ? 'border-brand-blue tint-blue font-semibold' : 'border-[var(--color-border)]'
                      }`}
                    >
                      <input
                        type="radio"
                        name={q.question_id}
                        value={opt}
                        checked={answers[q.question_id] === opt}
                        onChange={() => setAnswers((p) => ({ ...p, [q.question_id]: opt }))}
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <input
                  type="text"
                  aria-label={`Answer for ${q.question_text}`}
                  value={answers[q.question_id] || ''}
                  onChange={(e) => setAnswers((p) => ({ ...p, [q.question_id]: e.target.value }))}
                  placeholder="Type your exact answer..."
                  className="w-full sm:w-96 px-3.5 py-2.5 rounded-xl border text-sm"
                />
              )}
            </fieldset>
          ))}

          {questions.length > 0 && (
            <button
              type="button"
              onClick={() => void submitQuiz(false)}
              className="px-6 py-3 rounded-xl bg-brand-blue text-white font-semibold"
            >
              Submit Practice & Run Mistake Detective
            </button>
          )}

          {quizResult && (
            <section className="card-surface p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-lg">
                  Score: {quizResult.score}/{quizResult.max_score} ({quizResult.percentage}%)
                </h2>
                <div className="text-xs px-3 py-1 rounded-full bg-surface-muted font-semibold">
                  Mastery Estimate: {Math.round(quizResult.mastery_estimate * 100)}% · Next Level {quizResult.difficulty_next} · Shuhari: {quizResult.shuhari_stage.toUpperCase()}
                </div>
              </div>

              {quizResult.mistakes_detected.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-semibold text-sm text-status-warning flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4" /> AI Mistake Detective Diagnosis
                  </h3>
                  {quizResult.mistakes_detected.map((m, idx) => (
                    <div key={idx} className="p-4 rounded-xl border border-status-warning/50 tint-amber space-y-2 text-sm">
                      <div className="font-bold">
                        {m.topic} ({m.category})
                      </div>
                      <p className="text-xs text-ink-secondary">{m.evidence}</p>
                      <p>{m.correct_explanation}</p>
                      <ul className="list-disc pl-5 text-xs space-y-1">
                        {m.comparison_points.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                      <div className="text-xs font-semibold text-brand-blue">Next step: {m.recommended_intervention}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                {quizResult.question_feedback.map((qf) => (
                  <div key={qf.question_id} className="p-3 rounded-xl border border-[var(--color-border)] text-sm flex items-start gap-2">
                    <CheckCircle2
                      className={`w-4 h-4 mt-0.5 shrink-0 ${qf.is_correct ? 'text-status-success' : 'text-status-error'}`}
                    />
                    <div>
                      <strong>{qf.topic}:</strong> {qf.feedback}
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-xl border border-[var(--color-border)] bg-surface-subtle space-y-2.5">
                <div className="font-bold text-sm">How to Improve — Different Ways to Master This Topic</div>
                <p className="text-xs text-ink-secondary">
                  Pick the learning style that works best for you to strengthen weak areas:
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/tutor?prompt=${encodeURIComponent(`Explain ${customTopic || subjectFilter || 'this topic'} with a visual diagram and comparison table`)}`)
                    }
                    className="px-3 py-1.5 rounded-lg bg-brand-blue text-white text-xs font-semibold"
                  >
                    Visual Diagram &amp; Table
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/tutor?prompt=${encodeURIComponent(`Explain ${customTopic || subjectFilter || 'this topic'} in simpler everyday words from zero`)}`)
                    }
                    className="px-3 py-1.5 rounded-lg border border-[var(--color-border)] bg-surface-card text-xs font-semibold"
                  >
                    Simpler Explanation
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/tutor?prompt=${encodeURIComponent(`Show a step-by-step worked example of ${customTopic || subjectFilter || 'this topic'}`)}`)
                    }
                    className="px-3 py-1.5 rounded-lg border border-[var(--color-border)] bg-surface-card text-xs font-semibold"
                  >
                    Worked Example
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTbTopic(customTopic || subjectFilter || '');
                      setTab('teachback');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-brand-teal text-white text-xs font-semibold"
                  >
                    Explain in My Words (Teach-Back)
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {tab === 'teachback' && (
        <section className="card-surface p-6 space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquareHeart className="w-5 h-5 text-brand-teal" />
            <h2 className="font-bold text-lg">Teach-Back AI — Explain in Your Own Words</h2>
          </div>
          <p className="text-sm text-ink-secondary">
            Explain a concept as if teaching a younger student (in Telugu, Hindi, English, or mixed script). Fluency alone never guarantees a high score — key concepts are verified.
          </p>

          <form onSubmit={submitTeachBack} className="space-y-4">
            <div>
              <label htmlFor="tb-topic" className="block text-sm font-medium mb-1">
                Concept to Explain
              </label>
              <select
                id="tb-topic"
                value={tbTopic}
                onChange={(e) => setTbTopic(e.target.value)}
                className="w-full sm:w-80 px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] bg-surface-card"
              >
                <option value="Stacks and Queues">Stacks & Queues (B.Tech / Diploma CSE)</option>
                <option value="DBMS & Normalization">DBMS & Normalization (B.Tech / Diploma CSE)</option>
                <option value="Digital Logic Gates">Digital Logic Gates (Diploma / B.Tech ECE)</option>
                <option value="Strength of Materials">Strength of Materials (Diploma / B.Tech Mech & Civil)</option>
                <option value="Thermodynamics & LTI Systems">Thermodynamics & Systems (Engineering)</option>
                <option value="Calculus">Calculus — Derivatives (Inter MPC)</option>
                <option value="Linear Equations">Linear Equations (Class 6–10 SSC & CBSE)</option>
                <option value="Ohm's Law">Ohm's Law (SSC / Inter / Diploma)</option>
                <option value="Photosynthesis">Photosynthesis (Biology / BiPC)</option>
                <option value="Recursion">Recursion (Programming)</option>
                <option value="Percentages">Percentages (Everyday Maths)</option>
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="tb-textarea" className="text-sm font-medium">
                  Your Explanation ({language.toUpperCase()})
                </label>
                {speechCaps.sttSupported && (
                  <button
                    type="button"
                    onClick={() =>
                      startSpeechRecognition(
                        language,
                        (text) => setTbExplanation((p) => (p ? `${p} ${text}` : text)),
                        (err) => notify(err, 'warning'),
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs text-brand-blue font-semibold"
                  >
                    <Mic className="w-3.5 h-3.5" /> Speak Explanation
                  </button>
                )}
              </div>
              <textarea
                id="tb-textarea"
                rows={4}
                required
                minLength={5}
                value={tbExplanation}
                onChange={(e) => setTbExplanation(e.target.value)}
                placeholder="e.g., మొక్కలు సూర్యరశ్మి మరియు హరితరేణువు (chlorophyll) సహాయంతో నీరు, CO2 తీసుకుని గ్లూకోజ్, ఆక్సిజన్ తయారు చేస్తాయి..."
                className="w-full p-3.5 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={tbLoading}
              className="px-5 py-2.5 rounded-xl bg-brand-teal text-white font-semibold text-sm disabled:opacity-50"
            >
              {tbLoading ? 'Evaluating Rubric...' : 'Evaluate My Explanation'}
            </button>
          </form>

          {tbResult && (
            <div className="p-4 rounded-xl bg-surface-muted border border-[var(--color-border)] space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-base">Conceptual Score: {tbResult.overall_score}%</span>
                <span className="text-xs px-2 py-0.5 rounded bg-surface-card border border-[var(--color-border)]">
                  {tbResult.ai_mode}
                </span>
              </div>
              <p className="text-sm">{tbResult.feedback}</p>
              {tbResult.missing_points.length > 0 && (
                <div className="text-xs">
                  <strong>Missing points to include:</strong> {tbResult.missing_points.join(', ')}
                </div>
              )}
              <div className="text-xs font-semibold text-brand-blue">{tbResult.follow_up_question}</div>
              <div className="text-[11px] text-ink-secondary">{tbResult.disclaimer}</div>
            </div>
          )}
        </section>
      )}

      {tab === 'descriptive' && (
        <section className="card-surface p-6 space-y-4">
          <h2 className="font-bold text-lg flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-brand-blue" /> Descriptive Answer Evaluator
          </h2>
          <p className="text-sm">
            <strong>Question (10 marks):</strong> State Ohm's Law and explain how resistance affects electric current at constant voltage.
          </p>
          <form onSubmit={submitDescriptive} className="space-y-3">
            <textarea
              rows={4}
              required
              value={descAnswer}
              onChange={(e) => setDescAnswer(e.target.value)}
              placeholder="Write your descriptive answer..."
              className="w-full p-3.5 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
            />
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-brand-blue text-white text-sm font-semibold">
              Check Partial Credit & Missing Concepts
            </button>
          </form>
          {descRes && (
            <div className="p-4 rounded-xl bg-surface-muted border border-[var(--color-border)] space-y-2 text-sm">
              <div className="font-bold">
                Suggested Score: {descRes.ai_suggested_score} / {descRes.max_marks}
              </div>
              <p>{descRes.explanation}</p>
              <div className="text-xs">
                <strong>Matched Concepts:</strong> {descRes.matched_concepts.join(', ') || 'None'}
              </div>
              <div className="text-xs">
                <strong>Missing Concepts:</strong> {descRes.missing_concepts.join(', ') || 'None'}
              </div>
              <div className="text-xs text-ink-secondary">
                <strong>Model Answer:</strong> {descRes.model_answer}
              </div>
              <div className="text-[11px] text-status-warning font-medium">{descRes.notice}</div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
