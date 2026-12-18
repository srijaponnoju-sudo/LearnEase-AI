import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Download, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiDownloadOfflinePacks } from '../lib/api';
import {
  enqueueSyncEvent,
  getOfflineFlashcards,
  getOfflineMeta,
  getOfflinePacks,
  saveOfflinePacks,
  type OfflinePack,
} from '../lib/offlineDb';

export const OfflinePage: React.FC = () => {
  const { isOnline, pendingSyncCount, refreshPendingSyncCount, syncNow, notify, t } = useApp();
  const [packs, setPacks] = useState<OfflinePack[]>([]);
  const [flashcards, setFlashcards] = useState<Array<{ id: number; topic: string; front: string; back: string }>>([]);
  const [meta, setMeta] = useState<{ lastSynced: string | null; lastDownloaded: string | null }>({
    lastSynced: null,
    lastDownloaded: null,
  });
  const [storageNote, setStorageNote] = useState('');
  const [activePack, setActivePack] = useState<OfflinePack | null>(null);
  const [offlineAnswers, setOfflineAnswers] = useState<Record<string, string>>({});
  const [quizScoreMsg, setQuizScoreMsg] = useState('');
  const [downloading, setDownloading] = useState(false);

  const loadLocal = async () => {
    const [p, f, m] = await Promise.all([getOfflinePacks(), getOfflineFlashcards(), getOfflineMeta()]);
    setPacks(p);
    setFlashcards(f);
    setMeta(m);
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      const usedMb = ((est.usage || 0) / (1024 * 1024)).toFixed(2);
      const quotaMb = ((est.quota || 0) / (1024 * 1024)).toFixed(0);
      setStorageNote(`${usedMb} MB used of ~${quotaMb} MB browser quota`);
    }
  };

  useEffect(() => {
    void loadLocal();
  }, []);

  const downloadPacks = async () => {
    setDownloading(true);
    try {
      const data = await apiDownloadOfflinePacks();
      await saveOfflinePacks(data.packs, data.flashcards);
      await loadLocal();
      notify(`Saved ${data.packs.length} pack(s) and ${data.flashcards.length} flashcard(s) for offline learning.`, 'success');
    } catch {
      notify('Downloading packs requires an internet connection.', 'error');
    } finally {
      setDownloading(false);
    }
  };

  const completeOfflineLesson = async (pack: OfflinePack) => {
    await enqueueSyncEvent({
      client_event_id: `lesson-${pack.document_id}-${Date.now()}`,
      event_type: 'offline_lesson_complete',
      payload: { document_id: pack.document_id, title: pack.title },
    });
    await refreshPendingSyncCount();
    notify('Offline lesson completion queued! Will sync cleanly when online.', 'success');
  };

  const submitOfflineQuiz = async (pack: OfflinePack) => {
    const answered = pack.offline_quizzes.filter((q) => offlineAnswers[q.question_id]);
    if (answered.length === 0) return;
    let right = 0;
    for (const q of answered) {
      if (offlineAnswers[q.question_id] === q.expected_answer) right += 1;
    }
    setQuizScoreMsg(`Offline Quiz Result: ${right}/${answered.length} correct (queued for sync).`);

    await enqueueSyncEvent({
      client_event_id: `quiz-${pack.document_id}-${Date.now()}`,
      event_type: 'offline_quiz',
      payload: {
        subject: pack.subject,
        topic: answered[0].topic,
        difficulty: 1,
        answers: answered.map((q) => ({
          question_id: q.question_id,
          topic: q.topic,
          question_text: q.question_text,
          student_answer: offlineAnswers[q.question_id],
          expected_answer: q.expected_answer,
          source_page: q.source_page,
        })),
      },
    });
    await refreshPendingSyncCount();
    notify('Offline quiz graded locally and queued for deduplicated sync.', 'success');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t.nav.offline} (PWA + IndexedDB)</h1>
        <p className="text-sm text-ink-secondary">
          Download lessons, flashcards, and quizzes to IndexedDB for low-connectivity study. Note: live cloud GenAI generation requires connectivity; offline mode runs downloaded content and deterministic quizzes cleanly.
        </p>
      </div>

      {/* Offline Status Dashboard */}
      <section className="card-surface p-5 grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
        <div>
          <div className="text-xs text-ink-secondary">Connection State</div>
          <div className="font-bold mt-1 flex items-center gap-1.5">
            {isOnline ? <Wifi className="w-4 h-4 text-status-success" /> : <WifiOff className="w-4 h-4 text-status-warning" />}
            {isOnline ? 'Online' : 'Offline Mode'}
          </div>
        </div>
        <div>
          <div className="text-xs text-ink-secondary">Downloaded Resources</div>
          <div className="font-bold mt-1">
            {packs.length} pack(s) · {flashcards.length} card(s)
          </div>
        </div>
        <div>
          <div className="text-xs text-ink-secondary">Pending Sync Queue</div>
          <div className="font-bold mt-1">{pendingSyncCount} event(s)</div>
        </div>
        <div>
          <div className="text-xs text-ink-secondary">Last Sync / Storage</div>
          <div className="text-xs font-medium mt-1">
            {meta.lastSynced ? meta.lastSynced.slice(0, 19).replace('T', ' ') : 'Not synced yet'}
            {storageNote && <div className="text-ink-secondary">{storageNote}</div>}
          </div>
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={!isOnline || downloading}
          onClick={() => void downloadPacks()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-blue text-white text-sm font-semibold disabled:opacity-50"
        >
          <Download className="w-4 h-4" /> {downloading ? 'Downloading...' : 'Download / Refresh Offline Packs'}
        </button>

        <button
          type="button"
          disabled={!isOnline || pendingSyncCount === 0}
          onClick={() => void syncNow()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-teal text-white text-sm font-semibold disabled:opacity-50"
        >
          <RefreshCw className="w-4 h-4" /> Sync Now ({pendingSyncCount})
        </button>
      </div>

      {/* Offline Packs List & Reader */}
      <div className="grid lg:grid-cols-2 gap-6">
        <section className="card-surface p-5 space-y-3">
          <h2 className="font-bold text-base">Available Offline Packs</h2>
          {packs.length === 0 ? (
            <p className="text-sm text-ink-secondary">
              No packs saved on this device yet. While online, click “Download / Refresh Offline Packs”.
            </p>
          ) : (
            packs.map((p) => (
              <div key={p.pack_id} className="p-4 rounded-xl border border-[var(--color-border)] flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-sm flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-brand-blue" /> {p.title}
                  </div>
                  <div className="text-xs text-ink-secondary mt-0.5">
                    {p.pages.length} page(s) · {p.offline_quizzes.length} offline quiz questions
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActivePack(p);
                    setQuizScoreMsg('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-brand-navy text-white text-xs font-semibold"
                >
                  Open Offline
                </button>
              </div>
            ))
          )}
        </section>

        {activePack && (
          <section className="card-surface p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base">{activePack.title}</h2>
              <button
                type="button"
                onClick={() => void completeOfflineLesson(activePack)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-status-success text-white text-xs font-semibold"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Mark Read Offline
              </button>
            </div>

            <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
              {activePack.pages.map((pg) => (
                <div key={pg.page_number} className="p-3 rounded-xl bg-surface-muted text-xs space-y-1">
                  <div className="font-bold">
                    Page {pg.page_number}: {pg.chapter_title}
                  </div>
                  <p className="whitespace-pre-wrap">{pg.text}</p>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[var(--color-border)] space-y-3">
              <h3 className="font-bold text-sm">Offline Quick Quiz</h3>
              {activePack.offline_quizzes.slice(0, 2).map((q) => (
                <div key={q.question_id} className="space-y-1.5 text-xs">
                  <div className="font-semibold">{q.question_text}</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {q.options.map((opt) => (
                      <label key={opt} className="flex items-center gap-1.5 p-2 rounded border border-[var(--color-border)] cursor-pointer">
                        <input
                          type="radio"
                          name={`off-${q.question_id}`}
                          checked={offlineAnswers[q.question_id] === opt}
                          onChange={() => setOfflineAnswers((prev) => ({ ...prev, [q.question_id]: opt }))}
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => void submitOfflineQuiz(activePack)}
                className="px-4 py-2 rounded-xl bg-brand-blue text-white text-xs font-semibold"
              >
                Grade Offline & Queue Sync
              </button>
              {quizScoreMsg && <div className="text-xs font-semibold text-status-success">{quizScoreMsg}</div>}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
