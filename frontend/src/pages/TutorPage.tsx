import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  Copy,
  Edit2,
  MessageSquarePlus,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { getSpeechCapabilities, speakText, startSpeechRecognition, stopSpeaking } from '../lib/speech';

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

interface MessageItem {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  language: string;
  ai_mode: string;
  evidence_status: string;
  abstained: boolean;
  helpful_feedback?: number | null;
  citations: CitationItem[];
}

interface SessionItem {
  id: number;
  title: string;
  document_id: number | null;
  document_title: string | null;
  subject: string | null;
  teaching_mode: string;
  language: string;
  created_at: string;
  messages: MessageItem[];
}

const MODES = [
  { id: 'patient', label: 'Patient Teacher', desc: 'Slow, step-by-step simple language' },
  { id: 'visual', label: 'Visual Explainer', desc: 'Concept flows & analogies' },
  { id: 'exam_coach', label: 'Exam Coach', desc: 'Key points & exam framing' },
  { id: 'socratic', label: 'Socratic Tutor', desc: 'Guiding questions first' },
  { id: 'practical', label: 'Practical Mentor', desc: 'Everyday local examples' },
] as const;

export const TutorPage: React.FC = () => {
  const { profile, language, setLanguage, notify, t } = useApp();
  const [searchParams] = useSearchParams();
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | undefined>(undefined);
  const [selectedDocId, setSelectedDocId] = useState<number | ''>('');
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [teachingMode, setTeachingMode] = useState<string>(profile?.preferred_teaching_mode || 'patient');
  const [question, setQuestion] = useState(() => searchParams.get('prompt') || '');

  useEffect(() => {
    const p = searchParams.get('prompt');
    if (p) setQuestion(p);
  }, [searchParams]);

  useEffect(() => {
    if (profile?.preferred_teaching_mode) {
      setTeachingMode(profile.preferred_teaching_mode);
    }
  }, [profile?.preferred_teaching_mode]);
  const [asking, setAsking] = useState(false);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameTitle, setRenameTitle] = useState('');
  const [speakingId, setSpeakingId] = useState<number | null>(null);
  const [listening, setListening] = useState(false);
  const [stopListenFn, setStopListenFn] = useState<(() => void) | null>(null);

  const speechCaps = getSpeechCapabilities();

  const loadData = async () => {
    try {
      const [dList, sList] = await Promise.all([
        apiRequest<DocItem[]>('/documents'),
        apiRequest<SessionItem[]>('/tutor/sessions'),
      ]);
      setDocs(dList);
      setSessions(sList);
      if (dList.length > 0 && selectedDocId === '') {
        setSelectedDocId(dList[0].id);
        setSelectedSubject(dList[0].subject);
      }
      if (sList.length > 0 && activeSessionId === undefined) {
        setActiveSessionId(sList[0].id);
      }
    } catch {
      // ignore when offline
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const activeSession = sessions.find((s) => s.id === activeSessionId);

  const askTutor = async (customQuestion?: string, actionHint?: string) => {
    const q = (customQuestion ?? question).trim();
    if (!q) return;
    setAsking(true);
    if (!customQuestion) setQuestion('');

    try {
      const res = await apiRequest<{ session_id: number }>('/tutor/ask', {
        method: 'POST',
        body: JSON.stringify({
          session_id: activeSessionId ?? null,
          document_id: selectedDocId === '' ? null : selectedDocId,
          subject: selectedSubject || null,
          question: q,
          language,
          teaching_mode: teachingMode,
          action_hint: actionHint,
        }),
      });
      setActiveSessionId(res.session_id);
      await loadData();
    } catch {
      notify('Tutor service is unavailable offline. Open Downloaded Packs in Offline Learning.', 'error');
    } finally {
      setAsking(false);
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
      return;
    }
    const ok = speakText(text, language, () => setSpeakingId(null));
    if (!ok) {
      notify('Text-to-Speech is not supported or missing language voice in your browser.', 'warning');
      return;
    }
    setSpeakingId(msgId);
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
    const lastUser = [...(activeSession?.messages || [])].reverse().find((m) => m.role === 'user');
    if (lastUser) void askTutor(lastUser.content);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t.nav.tutor} — Persistent RAG Learning Agent</h1>
          <p className="text-sm text-ink-secondary">
            Conversations are saved automatically across refreshes, scoped to your chosen subject/document, and cite verified pages or abstain honestly.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveSessionId(undefined)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-blue text-white text-sm font-semibold shrink-0"
        >
          <MessageSquarePlus className="w-4 h-4" /> New Conversation
        </button>
      </div>

      {/* Controls Bar */}
      <section className="card-surface p-4 grid sm:grid-cols-3 gap-3">
        <div>
          <label htmlFor="tutor-doc" className="block text-xs font-semibold text-ink-secondary mb-1">
            Active Textbook / Document
          </label>
          <select
            id="tutor-doc"
            value={selectedDocId}
            onChange={(e) => {
              const idVal = e.target.value ? Number(e.target.value) : '';
              setSelectedDocId(idVal);
              const found = docs.find((d) => d.id === idVal);
              if (found) setSelectedSubject(found.subject);
            }}
            className="w-full px-3 py-2 rounded-xl border text-sm"
          >
            <option value="">All My Documents (Subject Scoped)</option>
            {docs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title} ({d.subject})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="tutor-mode" className="block text-xs font-semibold text-ink-secondary mb-1">
            Teaching Personality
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

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Persisted Conversations Sidebar */}
        <aside className="lg:col-span-4 card-surface p-4 space-y-2.5 h-fit">
          <div className="font-bold text-sm">Saved Conversations ({sessions.length})</div>
          {sessions.length === 0 ? (
            <p className="text-xs text-ink-secondary">Ask your first question to start a saved study thread.</p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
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
                          title="Clear messages"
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

        {/* Active Conversation Workspace */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              'Linear Equations (3x + 7 = 22) ఎలా సాధించాలి?',
              "Explain Newton's Second Law (F = m * a) with an example",
              'స్టాక్ (Stack) మరియు క్యూ (Queue) మధ్య తేడా ఏమిటి?',
              'What is the price of Saturn rings in 2099? (Test Abstention)',
            ].map((sampleQ) => (
              <button
                key={sampleQ}
                type="button"
                onClick={() => void askTutor(sampleQ)}
                className="text-xs px-3 py-1.5 rounded-full border border-[var(--color-border)] bg-surface-card hover:border-brand-blue"
              >
                {sampleQ}
              </button>
            ))}
          </div>

          <section className="card-surface p-4 sm:p-5 min-h-[340px] space-y-4">
            {!activeSession || activeSession.messages.length === 0 ? (
              <div className="py-12 text-center text-ink-secondary space-y-2">
                <BookOpen className="w-8 h-8 mx-auto opacity-60" />
                <p className="text-sm font-medium">Ask any question about your active document or subject below.</p>
                <p className="text-xs">Try Telugu, Hindi, English, or mixed Tenglish queries.</p>
              </div>
            ) : (
              activeSession.messages.map((m) => (
                <div
                  key={m.id}
                  className={`p-4 rounded-2xl ${
                    m.role === 'user'
                      ? 'bg-brand-blue text-white ml-auto max-w-2xl shadow-sm'
                      : 'bg-surface-muted border border-[var(--color-border)] max-w-3xl'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2 text-xs opacity-90 flex-wrap">
                    <span className="font-semibold">{m.role === 'user' ? 'You' : 'LearnEase AI Tutor'}</span>
                    {m.role === 'assistant' && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded bg-surface-card text-ink-main border border-[var(--color-border)]">
                          {m.ai_mode === 'live' ? t.common.liveMode : t.common.deterministicMode}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-card text-ink-main border border-[var(--color-border)]">
                          <ShieldCheck className="w-3 h-3 text-status-success" />
                          {m.abstained ? 'Abstained (Insufficient Evidence)' : m.evidence_status}
                        </span>
                        {speechCaps.ttsSupported && (
                          <button
                            type="button"
                            onClick={() => handleReadAloud(m.id, m.content)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-card text-ink-main border border-[var(--color-border)]"
                          >
                            {speakingId === m.id ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                            {speakingId === m.id ? t.common.stopReading : t.common.readAloud}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="prose-readable whitespace-pre-wrap text-sm leading-relaxed">{m.content}</div>

                  {m.citations && m.citations.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-[var(--color-border)] space-y-2">
                      <div className="text-xs font-bold uppercase tracking-wide text-ink-secondary">
                        Source Citations (Verified Pages)
                      </div>
                      {m.citations.map((c, cIdx) => (
                        <div key={cIdx} className="p-2.5 rounded-xl bg-surface-card border border-[var(--color-border)] text-xs">
                          <div className="font-semibold text-brand-blue">
                            {c.chapter} · Page {c.page_number}
                          </div>
                          <p className="text-ink-secondary mt-1">“{c.excerpt}”</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {m.abstained && (
                    <div className="mt-3 flex items-center gap-2 text-xs text-status-warning font-medium">
                      <AlertCircle className="w-4 h-4" />
                      <span>Honest abstention active: no page citation invented.</span>
                    </div>
                  )}

                  {m.role === 'assistant' && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--color-border)] text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(m.content);
                          notify('Copied explanation.', 'info');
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
                        onClick={retryLastPrompt}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-card border border-[var(--color-border)]"
                      >
                        <RefreshCw className="w-3 h-3" /> Retry
                      </button>
                      {!m.abstained &&
                        [
                          ['simpler', 'Simpler'],
                          ['example', 'Example'],
                          ['visual', 'Visual'],
                        ].map(([hint, label]) => (
                          <button
                            key={hint}
                            type="button"
                            onClick={() => void askTutor(`Please give a ${label.toLowerCase()} explanation for this.`, hint)}
                            className="px-2.5 py-1 rounded-lg bg-surface-card border border-[var(--color-border)] hover:border-brand-blue"
                          >
                            {label}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </section>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void askTutor();
            }}
            className="flex gap-2 items-center"
          >
            <label htmlFor="tutor-question" className="sr-only">
              Ask a question
            </label>
            <input
              id="tutor-question"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Type your question in తెలుగు, हिन्दी, or English..."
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
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-brand-blue text-white font-semibold text-sm disabled:opacity-50"
            >
              <Send className="w-4 h-4" /> {asking ? 'Thinking...' : 'Ask'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
