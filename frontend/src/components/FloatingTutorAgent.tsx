import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Copy,
  Edit2,
  MessageSquarePlus,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest, ApiError } from '../lib/api';
import { getSpeechCapabilities, speakText, startSpeechRecognition, stopSpeaking } from '../lib/speech';
import { AiCompanionDoll, type DollState } from './AiCompanionDoll';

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
  const { language, setLanguage, updateA11y, notify, t } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [sessions, setSessions] = useState<ChatSessionItem[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [contextSubject, setContextSubject] = useState<string>('');
  const [contextDocId, setContextDocId] = useState<number | null>(null);
  const [teachingMode, setTeachingMode] = useState('patient');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [stopListenFn, setStopListenFn] = useState<(() => void) | null>(null);
  const [avatarAction, setAvatarAction] = useState('Hi! Tap me or the mic to talk!');
  const speechCaps = getSpeechCapabilities();

  const dollState: DollState = listening
    ? 'listening'
    : sending
    ? 'thinking'
    : speaking
    ? 'speaking'
    : 'idle';

  useEffect(() => {
    const pageTips: Record<string, string> = {
      '/dashboard': 'Welcome home! Pick any topic or continue your daily plan.',
      '/my-learning': 'Choose your level, board, and subject for the full syllabus.',
      '/tutor': 'Ask me anything! I teach, hint, simplify, and quiz you.',
      '/library': 'Upload your PDFs or notes here for page-cited answers.',
      '/practice': 'Pick any subject and time limit for a timed quiz!',
      '/games': 'Play challenges and earn fair XP rewards.',
      '/labs': 'Experiment in Coding Lab, Science Lab, or Mock Exams!',
      '/revision': 'Review due topics with FSRS spaced repetition.',
      '/analytics': 'Track your real mastery and pre/post-test gains.',
      '/offline': 'Download lessons and quizzes to study without internet.',
    };
    const tip = pageTips[location.pathname];
    if (tip && !listening && !sending && !speaking) {
      setAvatarAction(tip);
    }
  }, [location.pathname]);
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

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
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
      setAvatarAction('Answered! Ready for your next step.');
      speakCompanion(res.answer);
      await loadSessions();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Could not reach LearnEase AI Tutor. Check your connection or open Offline Learning.',
      );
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
    try {
      await apiRequest(`/tutor/sessions/${activeSessionId}`, {
        method: 'PATCH',
        body: JSON.stringify({ title: renameText.trim() }),
      });
      setRenaming(false);
      void loadSessions();
    } catch {
      notify('Could not rename session.', 'error');
    }
  };

  const handleClear = async () => {
    if (!activeSessionId) return;
    try {
      await apiRequest(`/tutor/sessions/${activeSessionId}/messages`, { method: 'DELETE' });
      notify('Conversation cleared.', 'info');
      void loadSessions();
    } catch {
      notify('Could not clear conversation.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!activeSessionId) return;
    try {
      await apiRequest(`/tutor/sessions/${activeSessionId}`, { method: 'DELETE' });
      setActiveSessionId(null);
      notify('Conversation deleted.', 'info');
      void loadSessions();
    } catch {
      notify('Could not delete conversation.', 'error');
    }
  };

  const handleFeedback = async (msgId: number, val: 1 | -1) => {
    try {
      await apiRequest(`/tutor/messages/${msgId}/feedback`, {
        method: 'POST',
        body: JSON.stringify({ helpful: val }),
      });
      void loadSessions();
    } catch {
      notify('Could not save feedback.', 'warning');
    }
  };

  const speakCompanion = (text: string) => {
    if (!autoSpeak) return;
    const clean = text.replace(/```[\s\S]*?```/g, ' Code shown on screen. ').replace(/[*_`#]+/g, '');
    setSpeaking(true);
    const ok = speakText(clean.slice(0, 600), language, () => setSpeaking(false));
    if (!ok) setSpeaking(false);
  };

  const handleVoiceOrTypedCommand = (rawText: string) => {
    const low = rawText.trim().toLowerCase();
    const routes: Array<[string[], string, string]> = [
      [['home', 'dashboard'], '/dashboard', 'Opening your Home Dashboard.'],
      [['my learning', 'syllabus', 'curriculum', 'courses'], '/my-learning', 'Opening My Learning and full syllabus explorer.'],
      [['ai tutor', 'open tutor', 'tutor page'], '/tutor', 'Opening the full AI Tutor workspace.'],
      [['library', 'my library', 'upload', 'books', 'pdf'], '/library', 'Opening My Library where you can upload PDFs and study guides.'],
      [['practice', 'quiz', 'mock test', 'exam'], '/practice', 'Opening Practice Centre for timed quizzes and Teach-Back.'],
      [['game', 'games', 'challenge', 'leaderboard'], '/games', 'Opening Games and Challenges.'],
      [['lab', 'labs', 'coding lab', 'science lab', 'career'], '/labs', 'Opening Coding Lab, Science Lab, and Career Prep.'],
      [['intelligence', 'knowledge graph'], '/intelligence', 'Opening Learning Intelligence.'],
      [['revision', 'spaced repetition', 'planner'], '/revision', 'Opening Revision Planner.'],
      [['analytics', 'progress', 'report'], '/analytics', 'Opening Progress Analytics.'],
      [['accessibility', 'font', 'contrast'], '/accessibility', 'Opening Accessibility Settings.'],
      [['offline'], '/offline', 'Opening Offline Learning Packs.'],
      [['settings', 'profile'], '/settings', 'Opening Settings.'],
    ];

    for (const [keywords, path, announcement] of routes) {
      if (keywords.some((k) => low.includes(`open ${k}`) || low.includes(`go to ${k}`) || low === k)) {
        navigate(path);
        setAvatarAction(announcement);
        speakCompanion(announcement);
        notify(announcement, 'info');
        return;
      }
    }

    if (low.includes('dark mode')) {
      void updateA11y({ dark_mode: true });
      const msg = 'Switched to Dark Mode.';
      setAvatarAction(msg);
      speakCompanion(msg);
      return;
    }
    if (low.includes('light mode')) {
      void updateA11y({ dark_mode: false, high_contrast: false });
      const msg = 'Switched to Light Mode.';
      setAvatarAction(msg);
      speakCompanion(msg);
      return;
    }
    if (low.includes('switch to telugu') || low === 'telugu') {
      setLanguage('te');
      const msg = 'తెలుగు భాషలోకి మార్చబడింది.';
      setAvatarAction(msg);
      speakCompanion(msg);
      return;
    }
    if (low.includes('switch to hindi') || low === 'hindi') {
      setLanguage('hi');
      const msg = 'हिन्दी भाषा चुनी गई है।';
      setAvatarAction(msg);
      speakCompanion(msg);
      return;
    }
    if (low.includes('switch to english') || low === 'english') {
      setLanguage('en');
      const msg = 'Switched to English.';
      setAvatarAction(msg);
      speakCompanion(msg);
      return;
    }

    void sendMessage(rawText);
  };

  const toggleVoiceListener = () => {
    if (listening) {
      stopListenFn?.();
      setListening(false);
      setAvatarAction('Voice paused.');
      return;
    }
    if (!speechCaps.sttSupported) {
      notify('Browser speech recognition is unavailable here; type your command or question.', 'warning');
      return;
    }
    setOpen(true);
    setListening(true);
    setAvatarAction('Listening... speak any command or question!');
    const stop = startSpeechRecognition(
      language,
      (transcript) => {
        setListening(false);
        setInput(transcript);
        handleVoiceOrTypedCommand(transcript);
      },
      (err) => {
        setListening(false);
        notify(`Voice error: ${err}`, 'warning');
      },
    );
    setStopListenFn(() => stop);
  };

  const retryLast = () => {
    const lastUser = [...(activeSession?.messages || [])].reverse().find((m) => m.role === 'user');
    if (lastUser) void sendMessage(lastUser.content);
  };

  if (location.pathname === '/tutor' && !open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open Live Talking AI Companion"
        className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 min-h-[48px] px-3.5 py-2 rounded-2xl bg-brand-navy text-white shadow-xl hover:opacity-95 font-semibold text-xs border border-blue-400/40"
      >
        <AiCompanionDoll state={dollState} size={34} />
        <span>Ease AI Guide</span>
      </button>
    );
  }

  return (
    <>
      {!open && (
        <div className="fixed bottom-[4.5rem] lg:bottom-6 right-4 z-40 flex flex-col items-end gap-1.5">
          <div className="hidden sm:block max-w-[230px] px-3 py-1.5 rounded-xl bg-surface-card border border-[var(--color-border)] shadow-lg text-[11px] text-ink-main">
            {avatarAction}
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open LearnEase AI Tutor assistant"
            className="inline-flex items-center gap-2 min-h-[48px] px-3.5 sm:px-4 py-2 rounded-2xl bg-brand-blue text-white shadow-xl hover:opacity-95 font-semibold text-xs sm:text-sm"
          >
            <AiCompanionDoll state={dollState} size={34} />
            <span className="hidden sm:inline">{t.common.tutorAssistant || t.nav.tutor}</span>
          </button>
        </div>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="LearnEase AI Tutor floating assistant"
          className="fixed bottom-[4.5rem] lg:bottom-5 right-2 sm:right-5 z-50 w-[calc(100vw-1rem)] max-w-[420px] max-h-[75vh] card-surface shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-[var(--color-border)] bg-brand-navy text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <AiCompanionDoll state={dollState} size={38} />
              <div className="min-w-0">
                <div className="font-bold text-sm truncate">Ease — {t.nav.tutor}</div>
                <div className="text-[10px] text-teal-200 truncate">{avatarAction}</div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (speaking) stopSpeaking();
                  setSpeaking(false);
                  setAutoSpeak((v) => !v);
                }}
                title={autoSpeak ? 'Mute AI Voice Guide' : 'Enable AI Voice Guide'}
                aria-label={autoSpeak ? 'Mute AI Voice Guide' : 'Enable AI Voice Guide'}
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg hover:bg-white/15"
              >
                {autoSpeak ? <Volume2 className="w-4 h-4 text-teal-300" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveSessionId(null);
                  setContextSubject('');
                }}
                title="New conversation"
                aria-label="New conversation"
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg hover:bg-white/15"
              >
                <MessageSquarePlus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Minimize assistant"
                aria-label="Close LearnEase AI Tutor"
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg hover:bg-white/15"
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
                className="flex-1 min-h-[36px] px-2 py-1 rounded-lg border text-xs truncate"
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
                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border border-[var(--color-border)] bg-surface-card"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleClear()}
                    title="Clear messages"
                    aria-label="Clear messages"
                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border border-[var(--color-border)] bg-surface-card"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete()}
                    title="Delete session"
                    aria-label="Delete session"
                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border border-[var(--color-border)] bg-surface-card text-status-error"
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
                  className="flex-1 min-h-[36px] px-2 py-1 rounded border text-xs"
                  placeholder="New chat title"
                />
                <button
                  type="button"
                  onClick={() => void handleRename()}
                  className="px-3 py-1 rounded bg-brand-blue text-white font-semibold min-h-[36px]"
                >
                  {t.common.save}
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              <select
                aria-label="Assistant language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'te' | 'en' | 'hi')}
                className="min-h-[36px] px-2 py-1 rounded-lg border text-xs"
              >
                <option value="te">తెలుగు (TE)</option>
                <option value="en">English (EN)</option>
                <option value="hi">हिन्दी (HI)</option>
              </select>
              <select
                aria-label="Teaching personality"
                value={teachingMode}
                onChange={(e) => setTeachingMode(e.target.value)}
                className="min-h-[36px] px-2 py-1 rounded-lg border text-xs"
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
          <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-[200px]">
            {!activeSession || activeSession.messages.length === 0 ? (
              <div className="empty-state-box text-xs space-y-1.5">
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
                        className="inline-flex items-center gap-1 hover:text-ink-main min-h-[32px] px-1"
                      >
                        <Copy className="w-3 h-3" /> Copy
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleFeedback(m.id, 1)}
                        aria-label="Helpful"
                        className={`min-w-[32px] min-h-[32px] inline-flex items-center justify-center ${
                          m.helpful_feedback === 1 ? 'text-status-success font-bold' : 'hover:text-ink-main'
                        }`}
                      >
                        <ThumbsUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleFeedback(m.id, -1)}
                        aria-label="Not helpful"
                        className={`min-w-[32px] min-h-[32px] inline-flex items-center justify-center ${
                          m.helpful_feedback === -1 ? 'text-status-error font-bold' : 'hover:text-ink-main'
                        }`}
                      >
                        <ThumbsDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={retryLast}
                        aria-label="Retry response"
                        className="inline-flex items-center gap-1 hover:text-ink-main ml-auto min-h-[32px] px-1"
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
              if (input.trim()) handleVoiceOrTypedCommand(input);
            }}
            className="p-3 border-t border-[var(--color-border)] bg-surface-card flex gap-2"
          >
            <button
              type="button"
              onClick={toggleVoiceListener}
              aria-label={listening ? 'Stop listening' : 'Speak command or question'}
              title="Speak any command ('open practice', 'dark mode') or study question"
              className={`min-w-[44px] min-h-[44px] px-3 rounded-xl inline-flex items-center justify-center ${
                listening ? 'bg-status-error text-white animate-pulse' : 'bg-surface-muted border border-[var(--color-border)]'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-brand-blue" />}
            </button>
            <input
              aria-label="Ask LearnEase AI Tutor"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Speak or type: 'open practice' or ask anything..."
              className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border text-xs"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="min-w-[44px] min-h-[44px] px-3.5 py-2 rounded-xl bg-brand-blue text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center justify-center"
            >
              {sending ? '...' : <Send className="w-4 h-4" />}
            </button>
          </form>
        </section>
      )}
    </>
  );
};
