import React, { useEffect, useState } from 'react';
import {
  Bot,
  Copy,
  Edit2,
  MessageSquarePlus,
  RefreshCw,
  Send,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';

interface ChatCitation {
  document_id: number;
  page_number: number;
  chapter: string;
  excerpt: string;
}

interface ChatMessageItem {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  ai_mode?: string;
  abstained?: boolean;
  helpful_feedback?: number | null;
  citations?: ChatCitation[];
}

interface ChatSessionItem {
  id: number;
  title: string;
  document_id: number | null;
  subject: string | null;
  teaching_mode: string;
  language: string;
  messages: ChatMessageItem[];
}

export function triggerContextualTutor(detail: {
  prompt: string;
  subject?: string;
  topic?: string;
  documentId?: number | null;
}) {
  window.dispatchEvent(new CustomEvent('learnease-ask-ai', { detail }));
}

export const FloatingTutorAgent: React.FC = () => {
  const { language, setLanguage, notify } = useApp();
  const [open, setOpen] = useState(false);
  const [sessions, setSessions] = useState<ChatSessionItem[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [contextSubject, setContextSubject] = useState<string>('');
  const [contextDocId, setContextDocId] = useState<number | null>(null);
  const [teachingMode, setTeachingMode] = useState('patient');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [renameText, setRenameText] = useState('');

  const loadSessions = async () => {
    try {
      const list = await apiRequest<ChatSessionItem[]>('/tutor/sessions');
      setSessions(list);
      if (!activeSessionId && list.length > 0) {
        setActiveSessionId(list[0].id);
      }
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    if (open) void loadSessions();
  }, [open]);

  const sendMessage = async (promptOverride?: string, subjOverride?: string, docOverride?: number | null) => {
    const q = (promptOverride ?? input).trim();
    if (!q) return;
    setSending(true);
    setErrorMsg('');
    if (!promptOverride) setInput('');

    try {
      const res = await apiRequest<{
        session_id: number;
        message_id: number;
        answer: string;
        ai_mode: string;
        abstained: boolean;
        citations: ChatCitation[];
      }>('/agent/chat', {
        method: 'POST',
        body: JSON.stringify({
          session_id: activeSessionId,
          document_id: docOverride !== undefined ? docOverride : contextDocId,
          subject: (subjOverride ?? contextSubject) || null,
          question: q,
          language,
          teaching_mode: teachingMode,
        }),
      });
      setActiveSessionId(res.session_id);
      await loadSessions();
    } catch {
      setErrorMsg('Could not reach LearnEase AI Tutor. Check your connection or open Offline Learning.');
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    const handler = (ev: Event) => {
      const custom = ev as CustomEvent<{
        prompt: string;
        subject?: string;
        topic?: string;
        documentId?: number | null;
      }>;
      setOpen(true);
      const subj = custom.detail.subject || '';
      const docId = custom.detail.documentId ?? null;
      setContextSubject(subj);
      setContextDocId(docId);
      if (custom.detail.prompt) {
        void sendMessage(custom.detail.prompt, subj, docId);
      }
    };
    window.addEventListener('learnease-ask-ai', handler);
    return () => window.removeEventListener('learnease-ask-ai', handler);
  }, [activeSessionId, language, teachingMode]);

  const activeSession = sessions.find((s) => s.id === activeSessionId);

  const handleRename = async () => {
    if (!activeSessionId || !renameText.trim()) return;
    await apiRequest(`/tutor/sessions/${activeSessionId}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: renameText.trim() }),
    });
    setRenaming(false);
    void loadSessions();
  };

  const handleClear = async () => {
    if (!activeSessionId) return;
    await apiRequest(`/tutor/sessions/${activeSessionId}/messages`, { method: 'DELETE' });
    notify('Conversation cleared.', 'info');
    void loadSessions();
  };

  const handleDelete = async () => {
    if (!activeSessionId) return;
    await apiRequest(`/tutor/sessions/${activeSessionId}`, { method: 'DELETE' });
    setActiveSessionId(null);
    notify('Conversation deleted.', 'info');
    void loadSessions();
  };

  const handleFeedback = async (msgId: number, val: 1 | -1) => {
    await apiRequest(`/tutor/messages/${msgId}/feedback`, {
      method: 'POST',
      body: JSON.stringify({ helpful: val }),
    });
    void loadSessions();
  };

  const retryLast = () => {
    const lastUser = [...(activeSession?.messages || [])].reverse().find((m) => m.role === 'user');
    if (lastUser) void sendMessage(lastUser.content);
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open LearnEase AI Tutor assistant"
          className="fixed bottom-20 lg:bottom-6 right-5 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-brand-blue text-white shadow-xl hover:opacity-95 font-semibold text-sm"
        >
          <Bot className="w-5 h-5" />
          <span className="hidden sm:inline">LearnEase AI Tutor</span>
        </button>
      )}

      {open && (
        <section
          aria-label="LearnEase AI Tutor floating assistant"
          className="fixed bottom-20 lg:bottom-5 right-3 sm:right-5 z-50 w-[94vw] sm:w-[420px] max-h-[78vh] card-surface shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-[var(--color-border)] bg-brand-navy text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Bot className="w-4 h-4 text-teal-300 shrink-0" />
              <span className="font-bold text-sm truncate">LearnEase AI Tutor</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setActiveSessionId(null);
                  setContextSubject('');
                }}
                title="New conversation"
                aria-label="New conversation"
                className="p-1.5 rounded-lg hover:bg-white/15"
              >
                <MessageSquarePlus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Minimize assistant"
                aria-label="Close LearnEase AI Tutor"
                className="p-1.5 rounded-lg hover:bg-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Session & Context Toolbar */}
          <div className="px-3 py-2 border-b border-[var(--color-border)] bg-surface-muted space-y-2 text-xs">
            <div className="flex items-center gap-1.5">
              <select
                aria-label="Select chat session"
                value={activeSessionId ?? ''}
                onChange={(e) => setActiveSessionId(e.target.value ? Number(e.target.value) : null)}
                className="flex-1 px-2 py-1 rounded-lg border text-xs truncate"
              >
                <option value="">+ New Chat Session</option>
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
              {activeSessionId && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setRenameText(activeSession?.title || '');
                      setRenaming((r) => !r);
                    }}
                    title="Rename conversation"
                    aria-label="Rename conversation"
                    className="p-1.5 rounded-lg border border-[var(--color-border)] bg-surface-card"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleClear()}
                    title="Clear messages"
                    aria-label="Clear messages"
                    className="p-1.5 rounded-lg border border-[var(--color-border)] bg-surface-card"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete()}
                    title="Delete session"
                    aria-label="Delete session"
                    className="p-1.5 rounded-lg border border-[var(--color-border)] bg-surface-card text-status-error"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>

            {renaming && (
              <div className="flex gap-1.5">
                <input
                  value={renameText}
                  onChange={(e) => setRenameText(e.target.value)}
                  className="flex-1 px-2 py-1 rounded border text-xs"
                  placeholder="New chat title"
                />
                <button
                  type="button"
                  onClick={() => void handleRename()}
                  className="px-2.5 py-1 rounded bg-brand-blue text-white font-semibold"
                >
                  Save
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              <select
                aria-label="Assistant language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'te' | 'en' | 'hi')}
                className="px-2 py-1 rounded-lg border text-xs"
              >
                <option value="te">తెలుగు (TE)</option>
                <option value="en">English (EN)</option>
                <option value="hi">हिन्दी (HI)</option>
              </select>
              <select
                aria-label="Teaching personality"
                value={teachingMode}
                onChange={(e) => setTeachingMode(e.target.value)}
                className="px-2 py-1 rounded-lg border text-xs"
              >
                <option value="patient">Patient Teacher</option>
                <option value="visual">Visual Explainer</option>
                <option value="exam_coach">Exam Coach</option>
                <option value="socratic">Socratic Tutor</option>
                <option value="practical">Practical Mentor</option>
              </select>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-[220px]">
            {!activeSession || activeSession.messages.length === 0 ? (
              <div className="py-8 text-center text-xs text-ink-secondary space-y-1.5">
                <p className="font-semibold">Ask LearnEase AI Tutor anything about your active subjects.</p>
                <p>Answers cite verified pages and clearly state when source evidence is missing.</p>
              </div>
            ) : (
              activeSession.messages.map((m) => (
                <div
                  key={m.id}
                  className={`p-3 rounded-xl text-xs space-y-2 ${
                    m.role === 'user'
                      ? 'bg-brand-blue text-white ml-8'
                      : 'bg-surface-muted border border-[var(--color-border)] mr-4'
                  }`}
                >
                  <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>
                  {m.citations && m.citations.length > 0 && (
                    <div className="pt-1.5 border-t border-[var(--color-border)] space-y-1">
                      {m.citations.map((c, idx) => (
                        <div key={idx} className="text-[11px] text-ink-secondary">
                          <strong className="text-brand-blue">
                            [{c.chapter}, p.{c.page_number}]
                          </strong>{' '}
                          {c.excerpt.slice(0, 110)}...
                        </div>
                      ))}
                    </div>
                  )}
                  {m.role === 'assistant' && (
                    <div className="flex items-center gap-2 pt-1 text-[11px] text-ink-secondary">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(m.content);
                          notify('Copied response.', 'info');
                        }}
                        aria-label="Copy response"
                        className="inline-flex items-center gap-1 hover:text-ink-main"
                      >
                        <Copy className="w-3 h-3" /> Copy
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleFeedback(m.id, 1)}
                        aria-label="Helpful"
                        className={m.helpful_feedback === 1 ? 'text-status-success font-bold' : 'hover:text-ink-main'}
                      >
                        <ThumbsUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleFeedback(m.id, -1)}
                        aria-label="Not helpful"
                        className={m.helpful_feedback === -1 ? 'text-status-error font-bold' : 'hover:text-ink-main'}
                      >
                        <ThumbsDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={retryLast}
                        aria-label="Retry response"
                        className="inline-flex items-center gap-1 hover:text-ink-main ml-auto"
                      >
                        <RefreshCw className="w-3 h-3" /> Retry
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
            {errorMsg && (
              <div role="alert" className="p-2.5 rounded-xl tint-red text-status-error text-xs">
                {errorMsg}
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="p-3 border-t border-[var(--color-border)] bg-surface-card flex gap-2"
          >
            <input
              aria-label="Ask LearnEase AI Tutor"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask in తెలుగు, हिन्दी, or English..."
              className="flex-1 px-3 py-2 rounded-xl border text-xs"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="px-3.5 py-2 rounded-xl bg-brand-blue text-white text-xs font-semibold disabled:opacity-50"
            >
              {sending ? '...' : <Send className="w-4 h-4" />}
            </button>
          </form>
        </section>
      )}
    </>
  );
};
