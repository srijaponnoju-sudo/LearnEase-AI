import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckSquare, ClipboardList } from 'lucide-react';
import { CurriculumBrowser } from '../components/CurriculumBrowser';
import { useApp } from '../context/AppContext';
import { apiRequest, ApiError } from '../lib/api';

interface TopicMasteryItem {
  id: number;
  subject: string;
  topic: string;
  estimated_mastery: number;
  shuhari_stage: 'shu' | 'ha' | 'ri';
  kanban_status: 'to_learn' | 'learning' | 'practising' | 'needs_revision' | 'mastered';
}

const COLUMNS = [
  { id: 'to_learn', label: 'TO LEARN' },
  { id: 'learning', label: 'LEARNING' },
  { id: 'practising', label: 'PRACTISING' },
  { id: 'mastered', label: 'MASTERED' },
] as const;

export const MyLearningPage: React.FC = () => {
  const { notify, t } = useApp();
  const [activeTab, setActiveTab] = useState<'explorer' | 'kanban'>('explorer');
  const [topics, setTopics] = useState<TopicMasteryItem[]>([]);
  const [hanseiTopic, setHanseiTopic] = useState('Photosynthesis');
  const [understood, setUnderstood] = useState('');
  const [confused, setConfused] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [selfExplain, setSelfExplain] = useState('');
  const [hanseiClass, setHanseiClass] = useState('');

  const loadMastery = async () => {
    try {
      const res = await apiRequest<{ topics: TopicMasteryItem[] }>('/mastery');
      setTopics(res.topics);
    } catch {
      setTopics([]);
    }
  };

  useEffect(() => {
    void loadMastery();
  }, []);

  const moveCard = async (item: TopicMasteryItem, nextCol: TopicMasteryItem['kanban_status']) => {
    try {
      await apiRequest('/learning/kanban', {
        method: 'PATCH',
        body: JSON.stringify({ subject: item.subject, topic: item.topic, kanban_status: nextCol }),
      });
      notify(`Moved '${item.topic}' to ${nextCol.replace('_', ' ').toUpperCase()}.`, 'success');
      void loadMastery();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Unable to update topic status.', 'warning');
    }
  };

  const submitHansei = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiRequest<{ classification: string; message: string }>('/learning/hansei', {
      method: 'POST',
      body: JSON.stringify({
        topic: hanseiTopic,
        understood_text: understood,
        confused_text: confused,
        difficulty_text: difficulty,
        self_explain_text: selfExplain,
      }),
    });
    setHanseiClass(res.message);
    notify(`Reflection logged: ${res.classification}`, 'info');
    void loadMastery();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t.nav.myLearning} — Curriculum, Kanban & Shuhari Progression</h1>
        <p className="text-sm text-ink-secondary">
          Explore Nursery–B.Tech subjects, advance topics through Shu/Ha/Ri stages, and manage Kanban columns with accessible selectors.
        </p>
      </div>

      <div
        role="tablist"
        aria-label="My Learning sections"
        className="flex flex-wrap gap-2 border-b border-[var(--color-border)] pb-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'explorer'}
          onClick={() => setActiveTab('explorer')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold min-h-[40px] transition-colors ${
            activeTab === 'explorer'
              ? 'bg-brand-navy text-white'
              : 'bg-surface-card border border-[var(--color-border)] hover:border-brand-violet'
          }`}
        >
          1. Curriculum & Official Textbooks
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'kanban'}
          onClick={() => setActiveTab('kanban')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold min-h-[40px] transition-colors ${
            activeTab === 'kanban'
              ? 'bg-brand-navy text-white'
              : 'bg-surface-card border border-[var(--color-border)] hover:border-brand-violet'
          }`}
        >
          2. Kanban Board & Hansei Reflection
        </button>
      </div>

      {activeTab === 'explorer' && (
        <CurriculumBrowser
          onLoadSampleChapter={async (stageId, branchName) => {
            try {
              const doc = await apiRequest<{ title: string }>(`/documents/demo-seed?stage_id=${stageId}`, { method: 'POST' });
              notify(`Loaded guide '${doc.title}' for ${branchName}! Open My Library or AI Tutor to study it.`, 'success');
            } catch (err) {
              notify(err instanceof ApiError ? err.message : 'Could not load curriculum guide.', 'error');
            }
          }}
        />
      )}

      {activeTab === 'kanban' && (
      <>
      {/* Kanban Board */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Learning Kanban Board">
        {COLUMNS.map((col) => {
          const cards = topics.filter((tItem) =>
            col.id === 'practising'
              ? tItem.kanban_status === 'practising' || tItem.kanban_status === 'needs_revision'
              : tItem.kanban_status === col.id,
          );
          return (
            <div key={col.id} className="card-surface p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-2">
                <h2 className="font-bold text-xs tracking-wider">{col.label}</h2>
                <span className="text-xs px-2 py-0.5 rounded-full bg-surface-muted">{cards.length}</span>
              </div>
              {cards.length === 0 ? (
                <div className="text-xs text-ink-secondary space-y-1.5">
                  <p>No topics here yet.</p>
                  {col.id === 'to_learn' && (
                    <Link to="/tutor" className="text-brand-blue font-semibold hover:underline inline-block">
                      Start a topic in AI Tutor →
                    </Link>
                  )}
                </div>
              ) : (
                cards.map((card) => (
                  <div key={card.id} className="p-3 rounded-xl border border-[var(--color-border)] bg-surface-muted space-y-2">
                    <div className="font-semibold text-sm">{card.topic}</div>
                    <div className="text-xs text-ink-secondary">
                      Est. Mastery: {Math.round(card.estimated_mastery * 100)}% · Shuhari:{' '}
                      <strong className="uppercase">{card.shuhari_stage}</strong>
                    </div>
                    <label className="sr-only" htmlFor={`move-${card.id}`}>
                      Move {card.topic} column
                    </label>
                    <select
                      id={`move-${card.id}`}
                      value={card.kanban_status}
                      onChange={(e) => void moveCard(card, e.target.value as TopicMasteryItem['kanban_status'])}
                      className="w-full px-2 py-1 rounded-lg border border-[var(--color-border)] bg-surface-card text-xs"
                    >
                      {COLUMNS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))
              )}
            </div>
          );
        })}
      </section>

      {/* Hansei Reflection Module */}
      <section className="card-surface p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ClipboardList className="w-5 h-5 text-brand-teal" />
          <h2 className="font-bold text-lg">Hansei AI — Post-Session Reflection</h2>
        </div>
        <form onSubmit={submitHansei} className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="hansei-topic" className="block text-xs font-semibold mb-1">
              Topic Studied
            </label>
            <input
              id="hansei-topic"
              value={hanseiTopic}
              onChange={(e) => setHanseiTopic(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
            />
          </div>
          <div>
            <label htmlFor="hansei-understood" className="block text-xs font-semibold mb-1">
              What did you understand?
            </label>
            <input
              id="hansei-understood"
              value={understood}
              onChange={(e) => setUnderstood(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
            />
          </div>
          <div>
            <label htmlFor="hansei-confused" className="block text-xs font-semibold mb-1">
              What confused you or felt difficult?
            </label>
            <input
              id="hansei-confused"
              value={confused}
              onChange={(e) => setConfused(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
            />
          </div>
          <div>
            <label htmlFor="hansei-next" className="block text-xs font-semibold mb-1">
              Quick self-summary or next step
            </label>
            <input
              id="hansei-next"
              value={selfExplain}
              onChange={(e) => {
                setSelfExplain(e.target.value);
                setDifficulty(confused);
              }}
              className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
            />
          </div>
          <div className="sm:col-span-2 flex items-center gap-3">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-brand-navy text-white text-sm font-semibold"
            >
              <CheckSquare className="w-4 h-4" /> Save Reflection
            </button>
            {hanseiClass && <span className="text-sm font-medium text-brand-teal">{hanseiClass}</span>}
          </div>
        </form>
      </section>
      </>
      )}
    </div>
  );
};
