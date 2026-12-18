import React, { useState } from 'react';
import { BookOpen, Download, GitBranch, Sparkles } from 'lucide-react';

interface ResourceVisualizerProps {
  resourceType: string;
  content: Record<string, unknown>;
  title: string;
}

/** Subject-appropriate, structured visual renderer (eliminating raw JSON dumps in Transformation Studio). */
export const ResourceVisualizer: React.FC<ResourceVisualizerProps> = ({ resourceType, content, title }) => {
  const [flippedIdx, setFlippedIdx] = useState<number | null>(null);

  const exportMarkdown = () => {
    const blob = new Blob([`# ${title}\n\n${JSON.stringify(content, null, 2)}`], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Flashcards interactive flip deck
  if (resourceType === 'flashcards' && Array.isArray(content.cards)) {
    const cards = content.cards as Array<{ front: string; back: string; page?: number }>;
    return (
      <div className="space-y-2.5">
        {cards.map((c, idx) => {
          const flipped = flippedIdx === idx;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => setFlippedIdx(flipped ? null : idx)}
              className="w-full text-left p-3.5 rounded-xl border border-[var(--color-border)] bg-surface-muted/60 hover:border-brand-blue transition-colors"
            >
              <div className="text-[11px] font-bold text-brand-teal mb-1">
                {flipped ? 'Answer / Explanation (Click to flip back)' : `Question Card #${idx + 1} (Click to reveal)`}
              </div>
              <div className="text-xs font-medium leading-relaxed">{flipped ? c.back : c.front}</div>
            </button>
          );
        })}
      </div>
    );
  }

  // Mind Map / Concept Map visual SVG tree
  if ((resourceType === 'mind_map' || resourceType === 'concept_map') && Array.isArray(content.nodes)) {
    const nodes = content.nodes as Array<{ id: string; label: string }>;
    const root = nodes[0];
    const children = nodes.slice(1);
    return (
      <div className="space-y-3">
        <div className="p-4 rounded-xl border border-[var(--color-border)] bg-surface-muted/40 space-y-3">
          <div className="mx-auto w-fit px-4 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold flex items-center gap-1.5">
            <GitBranch className="w-3.5 h-3.5 text-teal-300" />
            {root?.label || title}
          </div>
          <div className="grid sm:grid-cols-2 gap-2">
            {children.map((ch) => (
              <div key={ch.id} className="p-2.5 rounded-xl border border-brand-blue/40 tint-blue text-xs font-semibold text-center">
                {ch.label}
              </div>
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={exportMarkdown}
          className="inline-flex items-center gap-1 text-xs text-brand-blue font-semibold hover:underline"
        >
          <Download className="w-3.5 h-3.5" /> Export Map Data
        </button>
      </div>
    );
  }

  // 6-Step Concept Bridge
  if (resourceType === 'concept_bridge') {
    const steps = [
      ['1. Formal Definition', content['1_formal_definition']],
      ['2. Simple Explanation', content['2_simple_explanation']],
      ['3. Familiar Example', content['3_familiar_example']],
      ['4. Visual Analogy', content['4_visual_analogy']],
      ['5. Practical Application', content['5_practical_application']],
      ['6. Quick Check Question', content['6_quick_check_question']],
    ];
    return (
      <div className="space-y-2">
        {steps.map(([label, val]) => (
          <div key={String(label)} className="p-2.5 rounded-xl border border-[var(--color-border)] bg-surface-muted/50 text-xs">
            <div className="font-bold text-brand-blue">{String(label)}</div>
            <div className="mt-0.5 text-ink-main">{String(val || '')}</div>
          </div>
        ))}
      </div>
    );
  }

  // Bilingual Glossary Table
  if (Array.isArray(content.glossary_entries) && (content.glossary_entries as unknown[]).length > 0) {
    const entries = content.glossary_entries as Array<{
      english: string;
      telugu: string;
      hindi: string;
      example_usage: string;
    }>;
    return (
      <div className="space-y-2 overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-[var(--color-border)] text-left text-ink-secondary">
              <th className="py-1.5 pr-2">English</th>
              <th className="py-1.5 pr-2">తెలుగు</th>
              <th className="py-1.5 pr-2">हिन्दी</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.english} className="border-b border-[var(--color-border)]">
                <td className="py-1.5 pr-2 font-semibold">{e.english}</td>
                <td className="py-1.5 pr-2">{e.telugu}</td>
                <td className="py-1.5 pr-2">{e.hindi}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  // Summary / Formula / Key Points / Local Context clean structured card
  const bullets = (content.key_takeaways || content.items || content.steps || content.source_connection) as
    | string[]
    | undefined;
  return (
    <div className="space-y-2.5 text-xs">
      {Boolean(content.heading) && (
        <div className="font-bold text-sm flex items-center gap-1.5">
          <BookOpen className="w-4 h-4 text-brand-teal" />
          {String(content.heading)}
        </div>
      )}
      {Boolean(content.local_example) && (
        <div className="p-3 rounded-xl tint-teal text-xs font-medium">{String(content.local_example)}</div>
      )}
      {Array.isArray(bullets) && (
        <ul className="list-disc pl-5 space-y-1 text-ink-main">
          {bullets.map((b, i) => (
            <li key={i}>{b}</li>
          ))}
        </ul>
      )}
      {Boolean(content.study_note) && <div className="text-ink-secondary italic">{String(content.study_note)}</div>}
      {Boolean(content.ai_enriched_notes) && (
        <div className="p-3 rounded-xl border border-brand-blue/30 tint-blue">
          <div className="font-bold text-brand-blue flex items-center gap-1 mb-1">
            <Sparkles className="w-3.5 h-3.5" /> Live AI Notes
          </div>
          <div className="whitespace-pre-wrap">{String(content.ai_enriched_notes)}</div>
        </div>
      )}
    </div>
  );
};
