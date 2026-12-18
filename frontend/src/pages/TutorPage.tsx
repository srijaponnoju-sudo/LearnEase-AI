import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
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

interface TutorResponse {
  session_id: number;
  message_id: number;
  answer: string;
  language: 'te' | 'en' | 'hi';
  teaching_mode: string;
  ai_mode: 'live' | 'deterministic_fallback';
  evidence_status: string;
  abstained: boolean;
  citations: Array<{
    document_id: number;
    document_title: string;
    page_number: number;
    chapter: string;
    excerpt: string;
    relevance_score: number;
  }>;
  breakdown: {
    direct_from_source: string[];
    added_for_clarity: string;
    ai_generated_example: string;
    not_found_in_source: string;
  };
}

const MODES = [
  { id: 'patient', label: 'Patient Teacher', desc: 'Slow, step-by-step simple language' },
  { id: 'visual', label: 'Visual Teacher', desc: 'Concept flows & analogies' },
  { id: 'exam_coach', label: 'Exam Coach', desc: 'Key points & exam framing' },
  { id: 'socratic', label: 'Socratic Teacher', desc: 'Guiding questions first' },
  { id: 'practical', label: 'Practical Teacher', desc: 'Everyday local examples' },
] as const;

export const TutorPage: React.FC = () => {
  const { language, setLanguage, notify, t } = useApp();
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<number | ''>('');
  const [teachingMode, setTeachingMode] = useState<string>('patient');
  const [question, setQuestion] = useState('');
  const [sessionId, setSessionId] = useState<number | undefined>(undefined);
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string; meta?: TutorResponse }>>([]);
  const [asking, setAsking] = useState(false);
  const [speakingId, setSpeakingId] = useState<number | null>(null);
  const [listening, setListening] = useState(false);
  const [stopListenFn, setStopListenFn] = useState<(() => void) | null>(null);

  const speechCaps = getSpeechCapabilities();

  useEffect(() => {
    apiRequest<DocItem[]>('/documents')
      .then((list) => {
        setDocs(list);
        if (list.length > 0) setSelectedDocId(list[0].id);
      })
      .catch(() => setDocs([]));
  }, []);

  const askTutor = async (customQuestion?: string, actionHint?: string) => {
    const q = (customQuestion ?? question).trim();
    if (!q) return;
    setAsking(true);
    if (!customQuestion) setQuestion('');
    setMessages((prev) => [...prev, { role: 'user', text: q }]);

    try {
      const res = await apiRequest<TutorResponse>('/tutor/ask', {
        method: 'POST',
        body: JSON.stringify({
          session_id: sessionId,
          document_id: selectedDocId === '' ? null : selectedDocId,
          question: q,
          language,
          teaching_mode: teachingMode,
          action_hint: actionHint,
        }),
      });
      setSessionId(res.session_id);
      setMessages((prev) => [...prev, { role: 'assistant', text: res.answer, meta: res }]);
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

  const handleReadAloud = (msgIndex: number, text: string) => {
    if (speakingId === msgIndex) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    const ok = speakText(text, language, () => setSpeakingId(null));
    if (!ok) {
      notify('Text-to-Speech is not supported by your browser.', 'warning');
      return;
    }
    setSpeakingId(msgIndex);
  };

  const seedAndSelectDemo = async () => {
    const doc = await apiRequest<DocItem>('/documents/demo-seed', { method: 'POST' });
    setDocs((prev) => [doc, ...prev.filter((d) => d.id !== doc.id)]);
    setSelectedDocId(doc.id);
    notify('Sample Demo Chapter loaded and selected.', 'success');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t.nav.tutor}</h1>
          <p className="text-sm text-ink-secondary">
            Ask in Telugu, Hindi, or English over your study materials. Every answer cites actual retrieved pages or states clearly if evidence is missing.
          </p>
        </div>
        {docs.length === 0 && (
          <button
            type="button"
            onClick={() => void seedAndSelectDemo()}
            className="px-4 py-2 rounded-xl bg-brand-blue text-white text-sm font-semibold"
          >
            Load Sample Demo Chapter
          </button>
        )}
      </div>

      {/* Tutor Controls Bar */}
      <section className="card-surface p-4 grid sm:grid-cols-3 gap-3">
        <div>
          <label htmlFor="tutor-doc" className="block text-xs font-semibold text-ink-secondary mb-1">
            Active Textbook / Document
          </label>
          <select
            id="tutor-doc"
            value={selectedDocId}
            onChange={(e) => setSelectedDocId(e.target.value ? Number(e.target.value) : '')}
            className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
          >
            <option value="">All My Uploaded Documents</option>
            {docs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title} {d.is_sample_demo ? '(Sample)' : ''}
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
            className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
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
            className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
          >
            <option value="te">తెలుగు (Telugu + English Terms)</option>
            <option value="en">English</option>
            <option value="hi">हिन्दी (Hindi + English Terms)</option>
          </select>
        </div>
      </section>

      {/* Sample Telugu / English Prompt Chips */}
      <div className="flex flex-wrap gap-2">
        {[
          'కిరణజన్య సంయోగక్రియ (Photosynthesis) మరియు హరితరేణువు గురించి వివరించండి?',
          "Explain Ohm's Law (V = I * R) and Kirchhoff's rule",
          'స్టాక్ (Stack), క్యూ (Queue) మరియు DBMS 3NF గురించి చెప్పండి?',
          'Explain First & Second Law of Thermodynamics and Bernoulli equation',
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

      {/* Conversation Area */}
      <section className="card-surface p-4 sm:p-5 min-h-[320px] space-y-4">
        {messages.length === 0 ? (
          <div className="py-12 text-center text-ink-secondary space-y-2">
            <BookOpen className="w-8 h-8 mx-auto opacity-60" />
            <p className="text-sm font-medium">Ask any question about your chapter below.</p>
            <p className="text-xs">Try asking in Telugu, Hindi, or English — LearnEase bridges cross-lingual terms.</p>
          </div>
        ) : (
          messages.map((m, idx) => (
            <div
              key={idx}
              className={`p-4 rounded-2xl ${
                m.role === 'user'
                  ? 'bg-brand-blue text-white ml-auto max-w-2xl shadow-sm'
                  : 'bg-surface-muted border border-[var(--color-border)] max-w-3xl'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2 text-xs opacity-80">
                <span className="font-semibold">{m.role === 'user' ? 'You' : 'LearnEase AI Tutor'}</span>
                {m.meta && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded bg-surface-card text-ink-main border border-[var(--color-border)]">
                      {m.meta.ai_mode === 'live' ? t.common.liveMode : t.common.deterministicMode}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-card text-ink-main border border-[var(--color-border)]">
                      <ShieldCheck className="w-3 h-3 text-status-success" />
                      {m.meta.abstained ? 'Abstained (Insufficient Evidence)' : m.meta.evidence_status}
                    </span>
                    {speechCaps.ttsSupported && (
                      <button
                        type="button"
                        onClick={() => handleReadAloud(idx, m.text)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-card text-ink-main border border-[var(--color-border)]"
                      >
                        {speakingId === idx ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                        {speakingId === idx ? t.common.stopReading : t.common.readAloud}
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="prose-readable whitespace-pre-wrap text-sm leading-relaxed">{m.text}</div>

              {/* Citations */}
              {m.meta && m.meta.citations.length > 0 && (
                <div className="mt-4 pt-3 border-t border-[var(--color-border)] space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wide text-ink-secondary">
                    Source Citations (Verified Pages)
                  </div>
                  {m.meta.citations.map((c, cIdx) => (
                    <div key={cIdx} className="p-2.5 rounded-xl bg-surface-card border border-[var(--color-border)] text-xs">
                      <div className="font-semibold text-brand-blue">
                        {c.document_title} · {c.chapter} · Page {c.page_number}
                      </div>
                      <p className="text-ink-secondary mt-1">“{c.excerpt}”</p>
                    </div>
                  ))}
                </div>
              )}

              {m.meta && m.meta.abstained && (
                <div className="mt-3 flex items-center gap-2 text-xs text-status-warning font-medium">
                  <AlertCircle className="w-4 h-4" />
                  <span>Honest abstention active: no page citation invented.</span>
                </div>
              )}

              {/* Quick Follow-Up Actions */}
              {m.role === 'assistant' && !m.meta?.abstained && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {[
                    ['simpler', 'Explain more simply'],
                    ['example', 'Give an example'],
                    ['visual', 'Visual explanation'],
                    ['summarize', 'Summarize'],
                  ].map(([hint, label]) => (
                    <button
                      key={hint}
                      type="button"
                      onClick={() => void askTutor(`Please ${label.toLowerCase()} for the previous topic.`, hint)}
                      className="text-xs px-2.5 py-1 rounded-lg bg-surface-card border border-[var(--color-border)] hover:border-brand-blue"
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

      {/* Ask Form */}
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
          className="flex-1 px-4 py-3 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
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
  );
};
