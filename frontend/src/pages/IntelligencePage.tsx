import React, { useEffect, useState } from 'react';
import { AlertTriangle, Brain, CheckCircle2, Network } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';

interface GraphNode {
  id: string;
  subject: string;
  chapter: string;
  difficulty: number;
  estimated_mastery: number;
  prerequisites: string[];
}

interface Misconception {
  id: number;
  subject: string;
  topic: string;
  category: string;
  example_incorrect_response: string;
  correct_explanation: string;
  recommended_intervention: string;
  evidence_summary: string;
  status: string;
}

export const IntelligencePage: React.FC = () => {
  const { notify, t } = useApp();
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [formulaNote, setFormulaNote] = useState('');
  const [misconceptions, setMisconceptions] = useState<Misconception[]>([]);
  const [selectedSubject, setSelectedSubject] = useState('All');

  const loadData = async () => {
    try {
      const [kg, mc, mast] = await Promise.all([
        apiRequest<{ nodes: GraphNode[] }>('/learning/knowledge-graph'),
        apiRequest<Misconception[]>('/learning/misconceptions'),
        apiRequest<{ formula_explanation: string }>('/mastery'),
      ]);
      setNodes(kg.nodes);
      setMisconceptions(mc);
      setFormulaNote(mast.formula_explanation);
    } catch {
      notify('Unable to load learning intelligence online.', 'warning');
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const resolveMc = async (id: number) => {
    await apiRequest(`/learning/misconceptions/${id}/resolve`, { method: 'PATCH' });
    notify('Misconception marked resolved!', 'success');
    void loadData();
  };

  const subjects = ['All', ...Array.from(new Set(nodes.map((n) => n.subject)))];
  const visibleNodes = selectedSubject === 'All' ? nodes : nodes.filter((n) => n.subject === selectedSubject);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t.nav.intelligence}</h1>
        <p className="text-sm text-ink-secondary">
          NetworkX prerequisite knowledge graph, transparent mastery score formula, and structured Misconception Map.
        </p>
      </div>

      {formulaNote && (
        <section className="card-surface p-4 border-l-4 border-l-brand-teal text-xs text-ink-secondary flex items-start gap-2.5">
          <Brain className="w-4 h-4 text-brand-teal shrink-0 mt-0.5" />
          <div>
            <strong className="text-ink-main">How Mastery Is Estimated:</strong> {formulaNote}
          </div>
        </section>
      )}

      {/* Knowledge Graph Explorer */}
      <section className="card-surface p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="font-bold text-base flex items-center gap-2">
            <Network className="w-4 h-4 text-brand-blue" /> Prerequisite Knowledge Graph
          </h2>
          <select
            aria-label="Filter subject"
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
          >
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {visibleNodes.map((n) => {
            const pct = Math.round(n.estimated_mastery * 100);
            return (
              <div key={n.id} className="p-3.5 rounded-xl border border-[var(--color-border)] bg-surface-muted/50 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm">{n.id}</span>
                  <span className="text-xs font-bold text-brand-blue">{pct}%</span>
                </div>
                <div className="text-xs text-ink-secondary">
                  {n.subject} · Level {n.difficulty}
                </div>
                <div className="w-full h-2 rounded-full bg-surface-muted overflow-hidden">
                  <div className="h-full bg-brand-teal" style={{ width: `${pct}%` }} />
                </div>
                <div className="text-[11px] text-ink-secondary">
                  Prerequisites: {n.prerequisites.length > 0 ? n.prerequisites.join(' → ') : 'Foundation topic'}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Misconception Map */}
      <section className="card-surface p-5 space-y-3">
        <h2 className="font-bold text-base flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-status-warning" /> Structured Misconception Records ({misconceptions.length})
        </h2>
        {misconceptions.length === 0 ? (
          <p className="text-sm text-ink-secondary">
            No misconceptions recorded yet. Whenever an incorrect practice answer occurs, Mistake Detective logs evidence and targeted interventions here.
          </p>
        ) : (
          <div className="space-y-3">
            {misconceptions.map((mc) => (
              <div key={mc.id} className="p-4 rounded-xl border border-[var(--color-border)] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm">
                    {mc.topic} — {mc.category}
                  </span>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                      mc.status === 'resolved' ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {mc.status}
                  </span>
                </div>
                <p className="text-xs text-ink-secondary">{mc.evidence_summary}</p>
                <p className="text-sm">{mc.correct_explanation}</p>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-brand-blue font-medium">{mc.recommended_intervention}</span>
                  {mc.status !== 'resolved' && (
                    <button
                      type="button"
                      onClick={() => void resolveMc(mc.id)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-status-success text-white text-xs font-semibold shrink-0"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Mark Resolved
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
