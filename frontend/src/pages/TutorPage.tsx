import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BookmarkPlus,
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  Copy,
  Edit2,
  Flag,
  HelpCircle,
  Layers,
  MessageSquarePlus,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest, ApiError } from '../lib/api';
import { getSpeechCapabilities, pauseSpeaking, resumeSpeaking, speakText, startSpeechRecognition, stopSpeaking } from '../lib/speech';

interface DocItem {
  id: number;
  title: string;
  subject: string;
  is_sample_demo: boolean;
}

interface CitationItem {
  document_id: number;
  document_title?: string;
  page_number: number;
  chapter: string;
  excerpt: string;
  relevance_score: number;
}

interface StructuredLesson {
  topic: string;
  subject: string;
  teaching_level: string;
  difficulty_reason: string;
  learning_objective: string;
  introduction: string;
  prerequisites: string[];
  concept_explanation: string;
  analogy: string;
  step_by_step: string[];
  worked_examples: string[];
  visual_representation?: string | null;
  guided_practice?: string | null;
  independent_practice?: string | null;
  knowledge_check_question?: string | null;
  summary: string;
  next_recommended_lesson: string;
}

interface PracticeQ {
  question_id: string;
  subject: string;
  topic: string;
  difficulty: number;
  question_type: string;
  question_text: string;
  options: string[];
  expected_answer: string;
  hint: string;
  explanation: string;
}

interface ToolCallRec {
  tool_name: string;
  status: string;
  duration_ms: number;
  summary: string;
}

interface ActionSuggestion {
  label: string;
  action_type: string;
  prompt?: string | null;
}

interface MessageMetadata {
  intent?: string;
  subject?: string;
  topic?: string;
  teaching_level?: string;
  difficulty_reason?: string;
  provider_mode?: string;
  provider_name?: string;
  provider_model?: string;
  provider_note?: string | null;
  grounding_source?: string;
  tools_used?: ToolCallRec[];
  structured_lesson?: StructuredLesson | null;
  practice_questions?: PracticeQ[];
  flashcards?: Array<{ front: string; back: string }>;
  mind_map?: { root: string; branches: Array<{ label: string; children: string[] }> } | null;
  learning_plan?: Array<{ day: number; focus: string; minutes: number }>;
  topic_progress?: {
    topic: string;
    subject: string;
    estimated_mastery: number;
    mastery_confidence: number;
    demonstrated_level?: string | null;
    initial_preference_level?: string;
    attempt_count: number;
    active_difficulty: number;
  };
  verification?: {
    math?: {
      detected?: boolean;
      verified?: boolean;
      kind?: string;
      input?: string;
      computed_result?: string;
      explanation?: string;
      error?: string | null;
    };
    code?: {
      executed?: boolean;
      ok?: boolean;
      stdout?: string;
      stderr?: string;
      blocked_reason?: string | null;
    };
  } | null;
  follow_up_question?: string | null;
  suggestions?: ActionSuggestion[];
}

interface MessageItem {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  language: string;
  ai_mode: string;
  evidence_status: string;
  abstained: boolean;
  helpful_feedback?: number | null;
  metadata?: MessageMetadata | null;
  citations: CitationItem[];
}

interface SessionItem {
  id: number;
  title: string;
  document_id: number | null;
  document_title: string | null;
  subject: string | null;
  topic?: string | null;
  teaching_mode: string;
  language: string;
  created_at: string;
  messages: MessageItem[];
}

interface ProviderStatus {
  live_available: boolean;
  active_mode: string;
  operating_mode: string;
  configuration_hint?: string;
}

const MODES = [
  { id: 'patient', label: 'Patient Teacher', desc: 'Slow, step-by-step simple language' },
  { id: 'visual', label: 'Visual Explainer', desc: 'Concept flows & analogies' },
  { id: 'exam_coach', label: 'Exam Coach', desc: 'Key points & exam framing' },
  { id: 'socratic', label: 'Socratic Tutor', desc: 'Guiding questions first' },
  { id: 'practical', label: 'Practical Mentor', desc: 'Everyday local examples' },
] as const;

const PROMPT_STARTERS = [
  'Teach me mathematics from zero.',
  'I want to learn Python programming.',
  'Explain artificial intelligence in simple language.',
  'Explain recursion in Telugu with a simple Java example.',
  'Test my knowledge of operating systems.',
  'Create a study plan to prepare for competitive examinations.',
  'What is my progress so far?',
];

export const TutorPage: React.FC = () => {
  const { profile, language, setLanguage, notify, t } = useApp();
  const [searchParams] = useSearchParams();

  const [docs, setDocs] = useState<DocItem[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | undefined>(undefined);
  const [selectedDocId, setSelectedDocId] = useState<number | ''>(() => {
    const raw = searchParams.get('doc_id');
    return raw && Number.isFinite(Number(raw)) ? Number(raw) : '';
  });
  const [selectedSubject, setSelectedSubject] = useState<string>(() => searchParams.get('subject') || '');
  const [teachingMode, setTeachingMode] = useState<string>(profile?.preferred_teaching_mode || 'patient');
  const [question, setQuestion] = useState(() => searchParams.get('prompt') || '');
  const [asking, setAsking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  const [providerStatus, setProviderStatus] = useState<ProviderStatus | null>(null);
  const [resumePrompt, setResumePrompt] = useState<string | null>(null);

  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameTitle, setRenameTitle] = useState('');
  const [speakingId, setSpeakingId] = useState<number | null>(null);
  const [speechPaused, setSpeechPaused] = useState(false);
  const [listening, setListening] = useState(false);
  const [stopListenFn, setStopListenFn] = useState<(() => void) | null>(null);

  // Inline practice check answers & results
  const [practiceDraft, setPracticeDraft] = useState<Record<string, string>>({});
  const [practiceFeedback, setPracticeFeedback] = useState<Record<string, { correct: boolean; message: string; mastery?: number }>>({});
  const [revealedFlashcards, setRevealedFlashcards] = useState<Record<string, boolean>>({});

  // Stage 4 Guided Learning Loop state
  const [guidedState, setGuidedState] = useState<{
    topic: string;
    subject: string;
    mastery_pct: number;
    attempt_count: number;
    teach_back_count: number;
    best_teach_back_pct: number;
    prerequisites: string[];
    next_topics: string[];
    unlocked_next: boolean;
    unlock_requirement: string;
    steps: Array<{ id: string; label: string; done: boolean }>;
  } | null>(null);
  const [askBackOpen, setAskBackOpen] = useState(false);
  const [askBackText, setAskBackText] = useState('');
  const [askBackBusy, setAskBackBusy] = useState(false);
  const [askBackFeedback, setAskBackFeedback] = useState<string | null>(null);
  const [extraQuizQs, setExtraQuizQs] = useState<PracticeQ[]>([]);
  const [loadingMoreQs, setLoadingMoreQs] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const speechCaps = getSpeechCapabilities();

  useEffect(() => {
    const p = searchParams.get('prompt');
    const subj = searchParams.get('subject');
    const docIdParam = searchParams.get('doc_id');
    if (p) setQuestion(p);
    if (subj) setSelectedSubject(subj);
    if (docIdParam && Number.isFinite(Number(docIdParam))) setSelectedDocId(Number(docIdParam));
  }, [searchParams]);

  useEffect(() => {
    if (profile?.preferred_teaching_mode) {
      setTeachingMode(profile.preferred_teaching_mode);
    }
  }, [profile?.preferred_teaching_mode]);

  const loadData = async () => {
    try {
      const [dList, sList, statusRes, resumeRes] = await Promise.all([
        apiRequest<DocItem[]>('/documents'),
        apiRequest<SessionItem[]>('/tutor/sessions'),
        apiRequest<ProviderStatus>('/tutor/status').catch(() => null),
        apiRequest<{ has_history: boolean; resume_prompt: string | null }>(`/agent/resume?language=${language}`).catch(() => null),
      ]);
      setDocs(dList);
      setSessions(sList);
      if (statusRes) setProviderStatus(statusRes);
      setResumePrompt(resumeRes?.has_history ? resumeRes.resume_prompt : null);
      if (sList.length > 0 && activeSessionId === undefined) {
        setActiveSessionId(sList[0].id);
      }
    } catch {
      // keep safe offline state
    }
  };

  useEffect(() => {
    void loadData();
  }, [language]);

  const activeSession = sessions.find((s) => s.id === activeSessionId);
  const lastAssistantMeta = [...(activeSession?.messages || [])]
    .reverse()
    .find((m) => m.role === 'assistant')?.metadata;
  const activeGuidedTopic =
    (lastAssistantMeta?.topic && lastAssistantMeta.topic !== 'General' ? lastAssistantMeta.topic : null) ||
    (activeSession?.topic && activeSession.topic !== 'General' ? activeSession.topic : null) ||
    (selectedSubject && selectedSubject !== 'General' ? selectedSubject : null) ||
    '';
  const activeGuidedSubject =
    lastAssistantMeta?.subject || activeSession?.subject || selectedSubject || 'General';

  const loadGuidedState = async (topicName: string, subjectName: string) => {
    if (!topicName) {
      setGuidedState(null);
      return;
    }
    try {
      const gs = await apiRequest<typeof guidedState>(
        `/learning/guided-state?topic=${encodeURIComponent(topicName)}&subject=${encodeURIComponent(subjectName)}`
      );
      setGuidedState(gs);
    } catch {
      // ignore if offline
    }
  };

  useEffect(() => {
    void loadGuidedState(activeGuidedTopic, activeGuidedSubject);
  }, [activeGuidedTopic, activeGuidedSubject, activeSession?.messages.length]);

  useEffect(() => {
    if (asking || (activeSession && activeSession.messages.length > 0)) {
      chatEndRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
    }
  }, [activeSession?.messages.length, asking]);

  const generateMoreTutorQuestions = async () => {
    if (!activeGuidedTopic || loadingMoreQs) return;
    setLoadingMoreQs(true);
    try {
      const res = await apiRequest<{ questions: PracticeQ[] }>('/assessments/generate-quiz', {
        method: 'POST',
        body: JSON.stringify({
          subject: activeGuidedSubject,
          topic: activeGuidedTopic,
          difficulty: lastAssistantMeta?.topic_progress?.active_difficulty || 2,
          count: 5,
          time_limit_minutes: 0,
          language,
        }),
      });
      if (res.questions.length > 0) {
        setExtraQuizQs((prev) => [...prev, ...res.questions]);
        notify(`Generated ${res.questions.length} more practice questions on ${activeGuidedTopic}!`, 'success');
      } else {
        notify('No additional questions generated right now.', 'info');
      }
    } catch {
      notify('Could not generate more questions right now.', 'error');
    } finally {
      setLoadingMoreQs(false);
    }
  };

  const submitAskBack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!askBackText.trim() || askBackBusy) return;
    setAskBackBusy(true);
    setAskBackFeedback(null);
    try {
      const res = await apiRequest<{
        overall_score: number;
        feedback: string;
        follow_up_question?: string;
      }>('/learning/teach-back', {
        method: 'POST',
        body: JSON.stringify({
          topic: activeGuidedTopic,
          language,
          prompt_question: `Explain ${activeGuidedTopic} in your own words`,
          learner_explanation: askBackText.trim(),
        }),
      });
      const pct = Math.round(res.overall_score * 100);
      setAskBackFeedback(`Teach-Back Score: ${pct}% — ${res.feedback}`);
      setAskBackText('');
      await loadGuidedState(activeGuidedTopic, activeGuidedSubject);
      notify(`Teach-Back evaluated (${pct}%)!`, 'success');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Could not evaluate Teach-Back.', 'error');
    } finally {
      setAskBackBusy(false);
    }
  };

  const askAgent = async (customQuestion?: string, actionHint?: string) => {
    const q = (customQuestion ?? question).trim();
    if (!q) return;
    setAsking(true);
    setErrorMsg('');
    setLastFailedPrompt(null);
    if (!customQuestion) setQuestion('');

    try {
      const res = await apiRequest<{ session_id: number }>('/agent/chat', {
        method: 'POST',
        body: JSON.stringify({
          session_id: activeSessionId ?? null,
          document_id: selectedDocId === '' ? null : selectedDocId,
          subject: selectedSubject || null,
          question: q,
          language,
          teaching_mode: teachingMode,
          action_hint: actionHint ?? null,
        }),
      });
      setActiveSessionId(res.session_id);
      await loadData();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Could not reach LearnEase AI Agent. Check connectivity or retry your question.',
      );
      setLastFailedPrompt(q);
    } finally {
      setAsking(false);
    }
  };

  const handleSaveLesson = async (msg: MessageItem) => {
    const meta = msg.metadata;
    const topic = meta?.topic || 'Lesson';
    try {
      await apiRequest('/agent/save-lesson', {
        method: 'POST',
        body: JSON.stringify({
          title: meta?.structured_lesson ? `Lesson: ${meta.structured_lesson.topic}` : `Study Note: ${topic}`,
          subject: meta?.subject || 'General',
          topic,
          content: meta?.structured_lesson || { summary: msg.content },
          language: msg.language || language,
          document_id: selectedDocId === '' ? null : selectedDocId,
          resource_type: meta?.structured_lesson ? 'lesson' : 'revision_note',
          ai_mode: msg.ai_mode === 'live' ? 'live' : 'deterministic_fallback',
        }),
      });
      notify('Saved lesson to My Library!', 'success');
    } catch {
      notify('Could not save lesson right now.', 'error');
    }
  };

  const handleAddRevision = async (msg: MessageItem) => {
    const meta = msg.metadata;
    const topic = meta?.topic || 'General';
    try {
      const res = await apiRequest<{ scheduled_date: string }>('/agent/add-revision', {
        method: 'POST',
        body: JSON.stringify({
          subject: meta?.subject || 'General',
          topic,
          reason: `Scheduled from LearnEase AI Tutor session`,
        }),
      });
      notify(`Added '${topic}' to Revision Planner (${res.scheduled_date}).`, 'success');
    } catch {
      notify('Could not schedule revision.', 'error');
    }
  };

  const handleSubmitInlinePractice = async (q: PracticeQ) => {
    const ans = (practiceDraft[q.question_id] || '').trim();
    if (!ans) return;
    try {
      const res = await apiRequest<{
        mastery_estimate: number;
        question_feedback: Array<{ is_correct: boolean; feedback: string }>;
      }>('/assessments/submit', {
        method: 'POST',
        body: JSON.stringify({
          assessment_type: 'practice',
          subject: q.subject,
          topic: q.topic,
          difficulty: q.difficulty,
          answers: [
            {
              question_id: q.question_id,
              topic: q.topic,
              question_text: q.question_text,
              student_answer: ans,
              expected_answer: q.expected_answer,
              question_type: q.question_type,
            },
          ],
        }),
      });
      const fb = res.question_feedback[0];
      setPracticeFeedback((prev) => ({
        ...prev,
        [q.question_id]: {
          correct: Boolean(fb?.is_correct),
          message: fb?.feedback || 'Answer evaluated.',
          mastery: Math.round(res.mastery_estimate * 100),
        },
      }));
      notify(fb?.is_correct ? 'Great! Topic mastery updated.' : 'Check the step-by-step correction below.', fb?.is_correct ? 'success' : 'info');
    } catch {
      notify('Could not evaluate answer right now.', 'error');
    }
  };

  const toggleVoiceInput = () => {
    if (listening && stopListenFn) {
      stopListenFn();
      setListening(false);
      setStopListenFn(null);
      return;
    }
    const stopper = startSpeechRecognition(
      language,
      (transcript) => {
        setQuestion((prev) => (prev ? `${prev} ${transcript}` : transcript));
        setListening(false);
      },
      (err) => {
        notify(err, 'warning');
        setListening(false);
      },
    );
    if (stopper) {
      setListening(true);
      setStopListenFn(() => stopper);
    }
  };

  const handleReadAloud = (msgId: number, text: string) => {
    if (speakingId === msgId) {
      stopSpeaking();
      setSpeakingId(null);
      setSpeechPaused(false);
      return;
    }
    const cleanText = text.replace(/```[\s\S]*?```/g, ' Code example shown on screen. ').replace(/[*_`#]+/g, '');
    const ok = speakText(cleanText, language, () => {
      setSpeakingId(null);
      setSpeechPaused(false);
    });
    if (!ok) {
      notify('Text-to-Speech voice for this language is unavailable in your browser.', 'warning');
      return;
    }
    setSpeechPaused(false);
    setSpeakingId(msgId);
  };

  const handleTogglePauseSpeech = () => {
    if (speechPaused) {
      resumeSpeaking();
      setSpeechPaused(false);
    } else {
      pauseSpeaking();
      setSpeechPaused(true);
    }
  };

  const handleFeedback = async (msgId: number, helpful: 1 | -1) => {
    await apiRequest(`/tutor/messages/${msgId}/feedback`, {
      method: 'POST',
      body: JSON.stringify({ helpful }),
    });
    void loadData();
  };

  const handleRenameSession = async (sid: number) => {
    if (!renameTitle.trim()) return;
    await apiRequest(`/tutor/sessions/${sid}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: renameTitle.trim() }),
    });
    setRenamingId(null);
    void loadData();
  };

  const handleDeleteSession = async (sid: number) => {
    await apiRequest(`/tutor/sessions/${sid}`, { method: 'DELETE' });
    if (activeSessionId === sid) setActiveSessionId(undefined);
    notify('Conversation deleted.', 'info');
    void loadData();
  };

  const handleClearSession = async (sid: number) => {
    await apiRequest(`/tutor/sessions/${sid}/messages`, { method: 'DELETE' });
    notify('Conversation messages cleared.', 'info');
    void loadData();
  };

  const retryLastPrompt = () => {
    if (lastFailedPrompt) {
      void askAgent(lastFailedPrompt);
      return;
    }
    const lastUser = [...(activeSession?.messages || [])].reverse().find((m) => m.role === 'user');
    if (lastUser) void askAgent(lastUser.content);
  };

  const providerBadgeLabel = (mode?: string) => {
    if (mode === 'live_ai' || mode === 'live') return 'Live AI';
    if (mode === 'fallback_provider') return 'Fallback Provider';
    return 'Deterministic Dev Mode';
  };

  const groundingLabel = (g?: string) => {
    if (g === 'uploaded_document') return 'Uploaded Material (RAG)';
    if (g === 'mixed') return 'Mixed (Document + Explanation)';
    if (g === 'learner_records') return 'Your Stored Progress';
    if (g === 'clarification') return 'Clarification Request';
    return 'General Learning';
  };

  return (
    <div className="space-y-4">
      {/* Header & Provider Transparency */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-brand-teal" />
            {t.nav.tutor} — Universal AI Learning Agent
          </h1>
          <p className="text-sm text-ink-secondary">
            What would you like to learn today? Ask general topics without uploading anything — or attach a textbook for cited page answers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {providerStatus && (
            <span
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                providerStatus.live_available
                  ? 'tint-teal border-brand-teal/40 text-brand-teal'
                  : 'tint-amber border-status-warning/40 text-status-warning'
              }`}
              title={providerStatus.configuration_hint}
            >
              {providerBadgeLabel(providerStatus.operating_mode)}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setActiveSessionId(undefined);
              setSelectedDocId('');
              setSelectedSubject('');
              setExtraQuizQs([]);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-blue text-white text-xs sm:text-sm font-semibold"
          >
            <MessageSquarePlus className="w-4 h-4" /> New Lesson Chat
          </button>
        </div>
      </div>

      {/* Honest Resume Banner (shown only from actual DB history) */}
      {resumePrompt && !activeSession && (
        <section className="card-surface p-4 border-l-4 border-l-brand-teal flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm font-medium">{resumePrompt}</p>
          <button
            type="button"
            onClick={() => void askAgent(resumePrompt)}
            className="px-3.5 py-1.5 rounded-lg bg-brand-teal text-white text-xs font-semibold shrink-0"
          >
            Continue Previous Topic
          </button>
        </section>
      )}

      {/* Controls Bar */}
      <section className="card-surface p-4 grid sm:grid-cols-3 gap-3">
        <div>
          <label htmlFor="tutor-doc" className="block text-xs font-semibold text-ink-secondary mb-1">
            Document Context (Optional — attach PDF for page citations)
          </label>
          <select
            id="tutor-doc"
            value={selectedDocId}
            onChange={(e) => {
              const idVal = e.target.value ? Number(e.target.value) : '';
              setSelectedDocId(idVal);
              const found = docs.find((d) => d.id === idVal);
              setSelectedSubject(found ? found.subject : '');
            }}
            className="w-full px-3 py-2 rounded-xl border text-sm"
          >
            <option value="">General AI Mode (No uploaded document required)</option>
            {[...docs]
              .sort((a, b) => {
                const matchA = activeGuidedSubject && a.subject.toLowerCase().includes(activeGuidedSubject.toLowerCase()) ? 0 : 1;
                const matchB = activeGuidedSubject && b.subject.toLowerCase().includes(activeGuidedSubject.toLowerCase()) ? 0 : 1;
                return matchA - matchB;
              })
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title} ({d.subject})
                </option>
              ))}
          </select>
        </div>

        <div>
          <label htmlFor="tutor-mode" className="block text-xs font-semibold text-ink-secondary mb-1">
            Teaching Style
          </label>
          <select
            id="tutor-mode"
            value={teachingMode}
            onChange={(e) => setTeachingMode(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border text-sm"
          >
            {MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label} — {m.desc}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="tutor-lang" className="block text-xs font-semibold text-ink-secondary mb-1">
            Explanation Language
          </label>
          <select
            id="tutor-lang"
            value={language}
            onChange={(e) => setLanguage(e.target.value as 'te' | 'en' | 'hi')}
            className="w-full px-3 py-2 rounded-xl border text-sm"
          >
            <option value="te">తెలుగు (Telugu + English Terms)</option>
            <option value="en">English</option>
            <option value="hi">हिन्दी (Hindi + English Terms)</option>
          </select>
        </div>
      </section>

      {/* Stage 4: 8-Step Guided Learning Loop */}
      <section className="card-surface p-4 space-y-3" aria-label="Guided Learning Loop">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wide text-brand-navy dark:text-brand-blue flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            {activeGuidedTopic
              ? `Guided Learning Loop · ${activeGuidedTopic}`
              : 'Guided Learning Loop — Choose or Ask Any Topic'}
          </div>
          {activeGuidedTopic && guidedState && (
            <span className="text-xs text-ink-secondary">
              Mastery: <strong>{guidedState.mastery_pct}%</strong> · Teach-Back:{' '}
              <strong>{guidedState.best_teach_back_pct}%</strong>
            </span>
          )}
        </div>

        {!activeGuidedTopic ? (
          <p className="text-xs text-ink-secondary">
            No subject is assumed by default. Type any topic or question below (or pick a prompt chip) to activate the 8-step Guided Learning Loop.
          </p>
        ) : (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            disabled={asking}
            onClick={() => void askAgent(`Run a quick diagnostic check for ${activeGuidedTopic}`, 'test_me')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              guidedState?.steps.find((s) => s.id === 'diagnose')?.done
                ? 'tint-teal text-status-success border-brand-teal/40'
                : 'bg-surface-card border-[var(--color-border)] hover:border-brand-blue'
            }`}
          >
            1. Diagnose
          </button>
          <button
            type="button"
            disabled={asking}
            onClick={() => void askAgent(`Teach me ${activeGuidedTopic} step by step`, 'lesson')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              guidedState?.steps.find((s) => s.id === 'teach')?.done
                ? 'tint-teal text-status-success border-brand-teal/40'
                : 'bg-surface-card border-[var(--color-border)] hover:border-brand-blue'
            }`}
          >
            2. Teach
          </button>
          <button
            type="button"
            onClick={() => setAskBackOpen((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              guidedState?.steps.find((s) => s.id === 'ask_back')?.done
                ? 'tint-teal text-status-success border-brand-teal/40'
                : 'bg-surface-card border-[var(--color-border)] hover:border-brand-blue'
            }`}
          >
            3. Ask Back
          </button>
          <button
            type="button"
            disabled={asking}
            onClick={() =>
              void askAgent(`Give me a helpful hint for ${activeGuidedTopic} without spoiling the answer`, 'simpler')
            }
            className="px-3 py-1.5 rounded-lg text-xs font-semibold border bg-surface-card border-[var(--color-border)] hover:border-brand-blue"
          >
            4. Hint
          </button>
          <button
            type="button"
            disabled={asking}
            onClick={() => void askAgent(`Explain ${activeGuidedTopic} in simpler everyday words`, 'simpler')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold border bg-surface-card border-[var(--color-border)] hover:border-brand-blue"
          >
            5. Simpler
          </button>
          <button
            type="button"
            disabled={asking}
            onClick={() => void askAgent(`Show a step-by-step worked example of ${activeGuidedTopic}`, 'example')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold border bg-surface-card border-[var(--color-border)] hover:border-brand-blue"
          >
            6. Worked Example
          </button>
          <button
            type="button"
            disabled={asking}
            onClick={() => void askAgent(`Quiz me on ${activeGuidedTopic}`, 'test_me')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              guidedState?.steps.find((s) => s.id === 'quiz')?.done
                ? 'tint-teal text-status-success border-brand-teal/40'
                : 'bg-surface-card border-[var(--color-border)] hover:border-brand-blue'
            }`}
          >
            7. Quiz
          </button>
          {guidedState?.unlocked_next ? (
            <button
              type="button"
              disabled={asking}
              onClick={() => {
                const nxt = guidedState.next_topics[0] || `Advanced ${activeGuidedTopic}`;
                void askAgent(`Teach me ${nxt} step by step`, 'lesson');
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-brand-teal text-white"
            >
              8. Unlock Next: {guidedState.next_topics[0] || 'Next Topic'}
            </button>
          ) : (
            <span
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-surface-subtle text-ink-secondary border border-[var(--color-border)]"
              title={guidedState?.unlock_requirement || 'Pass quiz or Teach-Back (>= 60%) to unlock next'}
            >
              8. Next Locked (Quiz/Teach-Back ≥ 60%)
            </span>
          )}
        </div>
        )}

        {askBackOpen && (
          <form onSubmit={submitAskBack} className="p-3 rounded-xl bg-surface-subtle border border-[var(--color-border)] space-y-2">
            <label htmlFor="ask-back-input" className="block text-xs font-semibold">
              Ask Back — Explain <strong>{activeGuidedTopic}</strong> in your own words:
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="ask-back-input"
                value={askBackText}
                onChange={(e) => setAskBackText(e.target.value)}
                placeholder={`In my own words, ${activeGuidedTopic} is...`}
                className="flex-1 px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-xs"
              />
              <button
                type="submit"
                disabled={askBackBusy || !askBackText.trim()}
                className="px-4 py-2 rounded-xl bg-brand-navy text-white text-xs font-semibold disabled:opacity-50"
              >
                {askBackBusy ? 'Checking...' : 'Check Understanding'}
              </button>
            </div>
            {askBackFeedback && (
              <div className="text-xs font-medium text-brand-teal">{askBackFeedback}</div>
            )}
          </form>
        )}
      </section>

      {/* Live Topic-Specific Progress Strip */}
      {lastAssistantMeta?.topic_progress && lastAssistantMeta.topic_progress.topic !== 'General' && (
        <section className="card-surface px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-brand-blue" />
            <span>
              Active Topic: <strong>{lastAssistantMeta.topic_progress.topic}</strong> ({lastAssistantMeta.topic_progress.subject})
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span>
              Est. Mastery: <strong>{Math.round(lastAssistantMeta.topic_progress.estimated_mastery * 100)}%</strong>
            </span>
            <span>
              Confidence: <strong>{Math.round(lastAssistantMeta.topic_progress.mastery_confidence * 100)}%</strong>
            </span>
            <span>
              Demonstrated:{' '}
              <strong>
                {lastAssistantMeta.topic_progress.demonstrated_level
                  ? lastAssistantMeta.topic_progress.demonstrated_level.replace('_', ' ')
                  : 'Not yet assessed'}
              </strong>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-surface-muted font-semibold">
              Difficulty L{lastAssistantMeta.topic_progress.active_difficulty}
            </span>
          </div>
        </section>
      )}

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Persisted Conversations Sidebar */}
        <aside className="lg:col-span-3 card-surface p-4 space-y-2.5 h-fit">
          <div className="font-bold text-sm">Saved Sessions ({sessions.length})</div>
          {sessions.length === 0 ? (
            <p className="text-xs text-ink-secondary">Ask anything to start your first saved learning session.</p>
          ) : (
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className={`p-2.5 rounded-xl border text-xs space-y-1.5 ${
                    activeSessionId === s.id ? 'border-brand-blue tint-blue' : 'border-[var(--color-border)]'
                  }`}
                >
                  {renamingId === s.id ? (
                    <div className="flex gap-1">
                      <input
                        aria-label="Rename session title"
                        value={renameTitle}
                        onChange={(e) => setRenameTitle(e.target.value)}
                        className="flex-1 px-2 py-1 rounded border text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleRenameSession(s.id)}
                        className="px-2 py-1 rounded bg-brand-blue text-white font-semibold"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveSessionId(s.id)}
                        className="text-left font-semibold truncate flex-1 hover:underline"
                      >
                        {s.title}
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingId(s.id);
                            setRenameTitle(s.title);
                          }}
                          aria-label={`Rename ${s.title}`}
                          className="p-1 rounded hover:bg-surface-muted"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleClearSession(s.id)}
                          aria-label={`Clear ${s.title}`}
                          className="p-1 rounded hover:bg-surface-muted"
                        >
                          <RefreshCw className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteSession(s.id)}
                          aria-label={`Delete ${s.title}`}
                          className="p-1 rounded text-status-error hover:bg-surface-muted"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="text-[10px] text-ink-secondary">
                    {s.messages.length} msg(s) · {s.teaching_mode} · {s.language.toUpperCase()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>

        {/* Central AI Learning Workspace */}
        <div className="lg:col-span-9 space-y-4">
          {(!activeSession || activeSession.messages.length === 0) && (
            <div className="flex flex-wrap gap-2">
              {PROMPT_STARTERS.map((sampleQ) => (
                <button
                  key={sampleQ}
                  type="button"
                  onClick={() => void askAgent(sampleQ)}
                  className="text-xs px-3 py-1.5 rounded-full border border-[var(--color-border)] bg-surface-card hover:border-brand-blue"
                >
                  {sampleQ}
                </button>
              ))}
            </div>
          )}

          <section
            className="card-surface p-4 sm:p-5 min-h-[380px] space-y-4"
            aria-label="Conversation workspace"
          >
            {!activeSession || activeSession.messages.length === 0 ? (
              <div className="py-12 text-center text-ink-secondary space-y-2">
                <BookOpen className="w-9 h-9 mx-auto opacity-60 text-brand-blue" />
                <p className="text-base font-bold text-ink-main">What would you like to learn today?</p>
                <p className="text-xs max-w-md mx-auto">
                  Try any topic — Python, Java recursion, English grammar, Maths from zero, AI, competitive exams, or questions about your uploaded PDFs in English, తెలుగు, or हिन्दी.
                </p>
              </div>
            ) : (
              activeSession.messages.map((m) => {
                const meta = m.metadata;
                const lesson = meta?.structured_lesson;
                return (
                  <div
                    key={m.id}
                    className={`p-4 rounded-2xl ${
                      m.role === 'user'
                        ? 'bg-brand-blue text-white ml-auto max-w-2xl shadow-sm'
                        : 'bg-surface-muted border border-[var(--color-border)] space-y-3'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs opacity-95 flex-wrap">
                      <span className="font-bold">
                        {m.role === 'user' ? 'You' : 'LearnEase AI Agent'}
                      </span>
                      {m.role === 'assistant' && (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded bg-surface-card text-ink-main border border-[var(--color-border)] font-medium">
                            {providerBadgeLabel(meta?.provider_mode || m.ai_mode)}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-card text-ink-main border border-[var(--color-border)]">
                            <ShieldCheck className="w-3 h-3 text-status-success" />
                            {m.abstained ? 'Abstained (No Source)' : groundingLabel(meta?.grounding_source)}
                          </span>
                          {meta?.intent && (
                            <span className="px-2 py-0.5 rounded bg-surface-card text-ink-secondary border border-[var(--color-border)]">
                              {meta.intent.replace('_', ' ')}
                            </span>
                          )}
                          {speechCaps.ttsSupported && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleReadAloud(m.id, m.content)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-card text-ink-main border border-[var(--color-border)]"
                              >
                                {speakingId === m.id ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                                {speakingId === m.id ? t.common.stopReading : t.common.readAloud}
                              </button>
                              {speakingId === m.id && (
                                <button
                                  type="button"
                                  onClick={handleTogglePauseSpeech}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-card text-ink-main border border-[var(--color-border)]"
                                >
                                  {speechPaused ? 'Resume' : 'Pause'}
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Structured Lesson Card */}
                    {lesson ? (
                      <div className="p-4 rounded-xl bg-surface-card border border-[var(--color-border)] space-y-3 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-2">
                          <div>
                            <h3 className="font-bold text-base">{lesson.topic}</h3>
                            <p className="text-xs text-ink-secondary">{lesson.difficulty_reason}</p>
                          </div>
                          <span className="px-2.5 py-1 rounded-full tint-teal text-xs font-bold">
                            {lesson.teaching_level.replace('_', ' ')}
                          </span>
                        </div>
                        <div>
                          <div className="text-xs font-bold uppercase text-brand-blue">Learning Objective</div>
                          <p className="text-xs sm:text-sm mt-0.5">{lesson.learning_objective}</p>
                        </div>
                        {lesson.prerequisites.length > 0 && (
                          <div className="text-xs text-ink-secondary">
                            <strong>Prerequisites:</strong> {lesson.prerequisites.join(' · ')}
                          </div>
                        )}
                        <div>
                          <div className="text-xs font-bold uppercase text-brand-teal">Core Explanation & Analogy</div>
                          <p className="text-sm mt-0.5">{lesson.concept_explanation}</p>
                          <p className="text-xs text-ink-secondary mt-1 italic">Analogy: {lesson.analogy}</p>
                        </div>
                        {lesson.step_by_step.length > 0 && (
                          <ol className="list-decimal list-inside space-y-1 text-xs sm:text-sm">
                            {lesson.step_by_step.map((st, idx) => (
                              <li key={idx}>{st}</li>
                            ))}
                          </ol>
                        )}
                        {lesson.worked_examples.length > 0 && (
                          <div className="space-y-1.5">
                            <div className="text-xs font-bold uppercase text-ink-secondary">Worked Example</div>
                            {lesson.worked_examples.map((ex, i) => (
                              <pre
                                key={i}
                                className="p-3 rounded-lg bg-surface-muted text-xs overflow-x-auto whitespace-pre-wrap font-mono border border-[var(--color-border)]"
                              >
                                {ex.replace(/```[a-z]*\n?|```/g, '')}
                              </pre>
                            ))}
                          </div>
                        )}
                        {lesson.visual_representation && (
                          <pre className="p-2.5 rounded-lg tint-blue text-xs overflow-x-auto font-mono">
                            {lesson.visual_representation}
                          </pre>
                        )}
                        {lesson.guided_practice && (
                          <div className="text-xs p-2.5 rounded-lg bg-surface-muted">
                            <strong>Guided Practice:</strong> {lesson.guided_practice}
                          </div>
                        )}
                        <div className="text-xs font-medium text-brand-blue">
                          Next Recommended Lesson: {lesson.next_recommended_lesson}
                        </div>
                      </div>
                    ) : (
                      <div className="prose-readable whitespace-pre-wrap text-sm leading-relaxed">
                        {m.content}
                      </div>
                    )}

                    {/* Learning Plan Card */}
                    {meta?.learning_plan && meta.learning_plan.length > 0 && (
                      <div className="p-3 rounded-xl bg-surface-card border border-[var(--color-border)] space-y-1.5 text-xs">
                        <div className="font-bold uppercase text-brand-teal">Structured Study Roadmap</div>
                        {meta.learning_plan.map((p) => (
                          <div key={p.day} className="flex justify-between gap-2 py-1 border-b last:border-b-0 border-[var(--color-border)]">
                            <span>
                              <strong>Day {p.day}:</strong> {p.focus}
                            </span>
                            <span className="text-ink-secondary shrink-0">{p.minutes} mins</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Flashcards */}
                    {meta?.flashcards && meta.flashcards.length > 0 && (
                      <div className="grid sm:grid-cols-2 gap-2">
                        {meta.flashcards.map((fc, idx) => {
                          const key = `${m.id}-${idx}`;
                          const flipped = Boolean(revealedFlashcards[key]);
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setRevealedFlashcards((prev) => ({ ...prev, [key]: !flipped }))}
                              className="p-3 rounded-xl bg-surface-card border border-[var(--color-border)] text-left text-xs hover:border-brand-blue"
                            >
                              <div className="font-bold text-brand-blue mb-1">
                                {flipped ? 'Answer' : `Flashcard ${idx + 1} (Tap to flip)`}
                              </div>
                              <div>{flipped ? fc.back : fc.front}</div>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Mind Map Preview */}
                    {meta?.mind_map && meta.mind_map.branches?.length > 0 && (
                      <div className="p-3 rounded-xl bg-surface-card border border-[var(--color-border)] space-y-2 text-xs">
                        <div className="font-bold text-brand-blue">Concept Map: {meta.mind_map.root}</div>
                        <div className="grid sm:grid-cols-2 gap-2">
                          {meta.mind_map.branches.map((br) => (
                            <div key={br.label} className="p-2 rounded-lg bg-surface-muted">
                              <div className="font-semibold">{br.label}</div>
                              <ul className="list-disc list-inside text-ink-secondary mt-0.5">
                                {br.children.map((ch, i) => (
                                  <li key={i}>{ch}</li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Inline Practice Questions */}
                    {meta?.practice_questions && meta.practice_questions.length > 0 && (
                      <div className="space-y-2.5 pt-2">
                        <div className="text-xs font-bold uppercase text-brand-teal flex items-center gap-1.5">
                          <HelpCircle className="w-4 h-4" /> Quick Knowledge Check
                        </div>
                        {meta.practice_questions.map((pq) => {
                          const fb = practiceFeedback[pq.question_id];
                          return (
                            <div
                              key={pq.question_id}
                              className="p-3.5 rounded-xl bg-surface-card border border-[var(--color-border)] space-y-2 text-xs"
                            >
                              <div className="font-semibold text-sm">{pq.question_text}</div>
                              {pq.options && pq.options.length > 0 ? (
                                <div className="grid sm:grid-cols-2 gap-1.5">
                                  {pq.options.map((opt) => (
                                    <label
                                      key={opt}
                                      className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer ${
                                        practiceDraft[pq.question_id] === opt
                                          ? 'border-brand-blue tint-blue font-semibold'
                                          : 'border-[var(--color-border)]'
                                      }`}
                                    >
                                      <input
                                        type="radio"
                                        name={`inline-${m.id}-${pq.question_id}`}
                                        checked={practiceDraft[pq.question_id] === opt}
                                        onChange={() =>
                                          setPracticeDraft((prev) => ({ ...prev, [pq.question_id]: opt }))
                                        }
                                      />
                                      <span>{opt}</span>
                                    </label>
                                  ))}
                                </div>
                              ) : (
                                <input
                                  aria-label={`Answer for ${pq.question_text}`}
                                  value={practiceDraft[pq.question_id] || ''}
                                  onChange={(e) =>
                                    setPracticeDraft((prev) => ({ ...prev, [pq.question_id]: e.target.value }))
                                  }
                                  placeholder="Type your answer..."
                                  className="w-full px-3 py-2 rounded-lg border text-xs"
                                />
                              )}
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void handleSubmitInlinePractice(pq)}
                                  className="px-3 py-1.5 rounded-lg bg-brand-teal text-white font-semibold"
                                >
                                  Check Answer
                                </button>
                                {pq.hint && <span className="text-ink-secondary">Hint: {pq.hint}</span>}
                              </div>
                              {fb && (
                                <div
                                  className={`p-2 rounded-lg flex items-start gap-2 ${
                                    fb.correct ? 'tint-teal text-status-success' : 'tint-amber text-status-warning'
                                  }`}
                                >
                                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                                  <div>
                                    <div>{fb.message}</div>
                                    {fb.mastery !== undefined && (
                                      <div className="font-semibold mt-0.5">
                                        Updated topic mastery estimate: {fb.mastery}%
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Safe Math & Code Verification */}
                    {meta?.verification && (
                      <div className="pt-2 border-t border-[var(--color-border)] space-y-2">
                        <div className="text-xs font-bold uppercase tracking-wide text-brand-teal flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4" /> Verified Math &amp; Safe Code Execution
                        </div>
                        {meta.verification.math && (
                          <div className="p-2.5 rounded-xl bg-surface-card border border-[var(--color-border)] text-xs space-y-1">
                            <div className="font-semibold">
                              {meta.verification.math.verified ? 'Verified Result:' : 'Math Check:'}{' '}
                              <span className="text-brand-teal">{meta.verification.math.computed_result || meta.verification.math.error}</span>
                            </div>
                            {meta.verification.math.explanation && (
                              <div className="text-ink-secondary">{meta.verification.math.explanation}</div>
                            )}
                          </div>
                        )}
                        {meta.verification.code && (
                          <div className="p-2.5 rounded-xl bg-surface-card border border-[var(--color-border)] text-xs space-y-1">
                            {meta.verification.code.blocked_reason ? (
                              <div className="text-status-warning font-semibold">
                                Sandbox blocked unsafe code: {meta.verification.code.blocked_reason}
                              </div>
                            ) : (
                              <>
                                <div className="font-semibold">
                                  Python Sandbox ({meta.verification.code.ok ? 'Passed' : 'Error'})
                                </div>
                                {meta.verification.code.stdout && (
                                  <pre className="p-2 rounded-lg bg-surface-subtle overflow-x-auto text-[11px]">
                                    {meta.verification.code.stdout}
                                  </pre>
                                )}
                                {meta.verification.code.stderr && (
                                  <pre className="p-2 rounded-lg tint-amber text-status-warning overflow-x-auto text-[11px]">
                                    {meta.verification.code.stderr}
                                  </pre>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Verified Source Citations */}
                    {m.citations && m.citations.length > 0 && (
                      <div className="pt-2 border-t border-[var(--color-border)] space-y-1.5">
                        <div className="text-xs font-bold uppercase tracking-wide text-ink-secondary">
                          Verified Source Citations
                        </div>
                        {m.citations.map((c, cIdx) => (
                          <div key={cIdx} className="p-2.5 rounded-xl bg-surface-card border border-[var(--color-border)] text-xs">
                            <div className="font-semibold text-brand-blue">
                              {c.chapter} · Page {c.page_number}
                            </div>
                            <p className="text-ink-secondary mt-0.5">“{c.excerpt}”</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Tools Used Transparency Badge */}
                    {meta?.tools_used && meta.tools_used.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-ink-secondary">
                        <Wrench className="w-3 h-3" />
                        <span>Tools used:</span>
                        {meta.tools_used.map((tool, i) => (
                          <span key={i} className="px-1.5 py-0.5 rounded bg-surface-card border border-[var(--color-border)]">
                            {tool.tool_name}
                          </span>
                        ))}
                      </div>
                    )}

                    {m.abstained && (
                      <div className="flex items-center gap-2 text-xs text-status-warning font-medium">
                        <AlertCircle className="w-4 h-4" />
                        <span>Honest abstention active: no page citation invented.</span>
                      </div>
                    )}

                    {/* Quick Action Bar */}
                    {m.role === 'assistant' && (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--color-border)] text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(m.content);
                            notify('Copied response.', 'info');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-card border border-[var(--color-border)]"
                        >
                          <Copy className="w-3 h-3" /> Copy
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleFeedback(m.id, 1)}
                          aria-label="Helpful explanation"
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border ${
                            m.helpful_feedback === 1 ? 'border-status-success text-status-success font-semibold' : 'bg-surface-card border-[var(--color-border)]'
                          }`}
                        >
                          <ThumbsUp className="w-3 h-3" /> Helpful
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleFeedback(m.id, -1)}
                          aria-label="Not helpful explanation"
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border ${
                            m.helpful_feedback === -1 ? 'border-status-error text-status-error font-semibold' : 'bg-surface-card border-[var(--color-border)]'
                          }`}
                        >
                          <ThumbsDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveLesson(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-card border border-[var(--color-border)] hover:border-brand-blue"
                        >
                          <BookmarkPlus className="w-3 h-3" /> Save Lesson
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleAddRevision(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-card border border-[var(--color-border)] hover:border-brand-teal"
                        >
                          <CalendarPlus className="w-3 h-3" /> Add to Revision
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await apiRequest('/content/report', {
                                method: 'POST',
                                body: JSON.stringify({
                                  resource_type: 'tutor_message',
                                  resource_id: m.id,
                                  reason: 'Reported by learner for accuracy or language review.',
                                }),
                              });
                              notify('Answer reported for review. Thank you!', 'info');
                            } catch {
                              notify('Could not submit report right now.', 'error');
                            }
                          }}
                          aria-label="Report this answer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-card border border-[var(--color-border)] hover:border-status-warning"
                        >
                          <Flag className="w-3 h-3" /> Report
                        </button>
                        {(meta?.suggestions || [])
                          .filter((s) => !['save_lesson', 'add_revision'].includes(s.action_type) && s.prompt)
                          .slice(0, 4)
                          .map((sug) => (
                            <button
                              key={sug.label}
                              type="button"
                              onClick={() =>
                                void askAgent(
                                  sug.prompt || sug.label,
                                  sug.action_type === 'simplify'
                                    ? 'simpler'
                                    : sug.action_type === 'translate'
                                      ? 'translate'
                                      : sug.action_type,
                                )
                              }
                              className="px-2.5 py-1 rounded-lg bg-surface-card border border-[var(--color-border)] hover:border-brand-blue"
                            >
                              {sug.label}
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {asking && (
              <div className="p-4 rounded-2xl bg-surface-muted border border-[var(--color-border)] animate-pulse text-xs text-ink-secondary" role="status">
                LearnEase AI Agent is planning your explanation and selecting tools...
              </div>
            )}

            {errorMsg && (
              <div role="alert" className="p-3 rounded-xl tint-red text-status-error text-xs flex items-center justify-between gap-2">
                <span>{errorMsg}</span>
                <button
                  type="button"
                  onClick={retryLastPrompt}
                  className="px-3 py-1 rounded-lg bg-status-error text-white font-semibold"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Unlimited Quiz Generator inside AI Tutor */}
            {activeGuidedTopic && (
              <div className="pt-2 border-t border-[var(--color-border)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-brand-teal">
                    Unlimited Practice on {activeGuidedTopic}
                  </span>
                  <button
                    type="button"
                    disabled={loadingMoreQs}
                    onClick={() => void generateMoreTutorQuestions()}
                    className="px-3 py-1.5 rounded-xl bg-brand-teal text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {loadingMoreQs ? 'Generating...' : '+ Generate 5 More Quiz Questions'}
                  </button>
                </div>
                {extraQuizQs.map((pq) => {
                  const fb = practiceFeedback[pq.question_id];
                  return (
                    <div
                      key={pq.question_id}
                      className="p-3.5 rounded-xl bg-surface-card border border-[var(--color-border)] space-y-2 text-xs"
                    >
                      <div className="font-semibold text-sm">{pq.question_text}</div>
                      {pq.options && pq.options.length > 0 ? (
                        <div className="grid sm:grid-cols-2 gap-1.5">
                          {pq.options.map((opt) => (
                            <label
                              key={opt}
                              className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer ${
                                practiceDraft[pq.question_id] === opt
                                  ? 'border-brand-blue tint-blue font-semibold'
                                  : 'border-[var(--color-border)]'
                              }`}
                            >
                              <input
                                type="radio"
                                name={`extra-${pq.question_id}`}
                                checked={practiceDraft[pq.question_id] === opt}
                                onChange={() => setPracticeDraft((prev) => ({ ...prev, [pq.question_id]: opt }))}
                              />
                              <span>{opt}</span>
                            </label>
                          ))}
                        </div>
                      ) : (
                        <input
                          value={practiceDraft[pq.question_id] || ''}
                          onChange={(e) => setPracticeDraft((prev) => ({ ...prev, [pq.question_id]: e.target.value }))}
                          placeholder="Type your answer..."
                          className="w-full px-3 py-2 rounded-lg border text-xs"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => void handleSubmitInlinePractice(pq)}
                        className="px-3 py-1.5 rounded-lg bg-brand-teal text-white font-semibold"
                      >
                        Check Answer
                      </button>
                      {fb && (
                        <div className={`p-2 rounded-lg ${fb.correct ? 'tint-teal text-status-success' : 'tint-amber text-status-warning'}`}>
                          {fb.message}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div ref={chatEndRef} />
          </section>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void askAgent();
            }}
            className="flex gap-2 items-center"
          >
            <label htmlFor="tutor-question" className="sr-only">
              What would you like to learn today?
            </label>
            <input
              id="tutor-question"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="What would you like to learn today? Ask in తెలుగు, हिन्दी, or English..."
              className="flex-1 px-4 py-3 rounded-xl border text-sm"
            />
            <button
              type="button"
              onClick={toggleVoiceInput}
              disabled={!speechCaps.sttSupported}
              title={speechCaps.sttSupported ? 'Voice question' : 'Speech recognition unavailable in this browser'}
              className="p-3 rounded-xl border border-[var(--color-border)] bg-surface-card disabled:opacity-40"
              aria-label={listening ? 'Stop voice input' : 'Start voice input'}
            >
              {listening ? <MicOff className="w-5 h-5 text-status-error" /> : <Mic className="w-5 h-5" />}
            </button>
            <button
              type="submit"
              disabled={asking || !question.trim()}
              className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-brand-blue text-white text-sm font-semibold disabled:opacity-50"
            >
              <Send className="w-4 h-4" /> Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
