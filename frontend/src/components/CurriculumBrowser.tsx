import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookMarked, CheckCircle2, GraduationCap, Sparkles } from 'lucide-react';
import { apiRequest } from '../lib/api';

export interface CurriculumBranch {
  branch_id: string;
  name: string;
  subjects: string[];
}

export interface CurriculumStage {
  stage_id: string;
  name: string;
  boards: string[];
  branches: CurriculumBranch[];
}

interface CurriculumBrowserProps {
  onLoadSampleChapter?: (stageId: string, branchName: string, subject?: string) => Promise<void> | void;
  onSelectSubject?: (stageId: string, branchName: string, subject: string) => void;
  compact?: boolean;
}

export const CurriculumBrowser: React.FC<CurriculumBrowserProps> = ({
  onLoadSampleChapter,
  onSelectSubject,
  compact = false,
}) => {
  const [stages, setStages] = useState<CurriculumStage[]>([]);
  const [activeStageId, setActiveStageId] = useState('school_6_10');
  const [activeBranchId, setActiveBranchId] = useState('');
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [subjectDetail, setSubjectDetail] = useState<{
    chapters: Array<{
      lesson_id: string;
      title: string;
      difficulty: string;
      learning_objective: string;
      summary: string;
    }>;
    practice_question_count: number;
    has_curated_content: boolean;
  } | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const inspectSubject = async (stageId: string, branchName: string, subj: string) => {
    setSelectedSubject(subj);
    setLoadingDetail(true);
    try {
      const detail = await apiRequest<{
        chapters: Array<{
          lesson_id: string;
          title: string;
          difficulty: string;
          learning_objective: string;
          summary: string;
        }>;
        practice_question_count: number;
        has_curated_content: boolean;
      }>(`/curriculum/subject-detail?stage_id=${encodeURIComponent(stageId)}&subject=${encodeURIComponent(subj)}`);
      setSubjectDetail(detail);
    } catch {
      setSubjectDetail({ chapters: [], practice_question_count: 0, has_curated_content: false });
    } finally {
      setLoadingDetail(false);
    }
    if (onSelectSubject) {
      onSelectSubject(stageId, branchName, subj);
    }
  };

  useEffect(() => {
    apiRequest<CurriculumStage[]>('/curriculum/catalog')
      .then((list) => {
        setStages(list);
        if (list.length > 0) {
          const defStage = list.find((s) => s.stage_id === 'school_6_10') || list[0];
          setActiveStageId(defStage.stage_id);
          if (defStage.branches.length > 0) setActiveBranchId(defStage.branches[0].branch_id);
        }
      })
      .catch(() => setStages([]))
      .finally(() => setLoading(false));
  }, []);

  const currentStage = stages.find((s) => s.stage_id === activeStageId) || stages[0];
  const currentBranch =
    currentStage?.branches.find((b) => b.branch_id === activeBranchId) || currentStage?.branches[0];

  if (loading) {
    return <div className="h-32 rounded-2xl bg-surface-muted animate-pulse" />;
  }

  if (!currentStage) {
    return null;
  }

  return (
    <div className="card-surface p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-base flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-brand-blue" />
            All-India Curriculum Explorer (Nursery to B.Tech)
          </h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Switch between Nursery–Class 5, Class 6–10 (SSC & CBSE), Intermediate (MPC/BiPC/CEC/MEC), Diploma branches, and B.Tech Engineering branches.
          </p>
        </div>

        {onLoadSampleChapter && currentBranch && (
          <button
            type="button"
            disabled={seeding}
            onClick={async () => {
              setSeeding(true);
              try {
                await onLoadSampleChapter(currentStage.stage_id, currentBranch.name);
              } finally {
                setSeeding(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-blue text-white text-xs font-semibold shrink-0 hover:opacity-95 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {seeding ? 'Loading Chapter...' : `Load ${currentStage.name.split('(')[0].trim()} Guide`}
          </button>
        )}
      </div>

      {/* Stage Pills */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Education stages">
        {stages.map((st) => {
          const active = st.stage_id === currentStage.stage_id;
          return (
            <button
              key={st.stage_id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setActiveStageId(st.stage_id);
                if (st.branches.length > 0) setActiveBranchId(st.branches[0].branch_id);
                setSelectedSubject(null);
                setSubjectDetail(null);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                active
                  ? 'bg-brand-navy text-white border-brand-navy dark:bg-brand-blue dark:border-brand-blue'
                  : 'bg-surface-muted border-[var(--color-border)] text-ink-main hover:border-brand-blue'
              }`}
            >
              {st.name}
            </button>
          );
        })}
      </div>

      {/* Boards & Branches */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
        <span className="font-semibold text-ink-main">Boards / Streams:</span>
        {currentStage.boards.map((bd) => (
          <span key={bd} className="px-2.5 py-0.5 rounded-full bg-surface-muted border border-[var(--color-border)]">
            {bd}
          </span>
        ))}
      </div>

      {currentStage.branches.length > 1 && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {currentStage.branches.map((br) => {
            const active = br.branch_id === currentBranch?.branch_id;
            return (
              <button
                key={br.branch_id}
                type="button"
                onClick={() => setActiveBranchId(br.branch_id)}
                className={`p-3 rounded-xl border text-left transition-all ${
                  active
                    ? 'border-brand-blue tint-blue font-semibold'
                    : 'border-[var(--color-border)] bg-surface-card hover:bg-surface-muted'
                }`}
              >
                <div className="text-xs font-bold flex items-center justify-between gap-2">
                  <span>{br.name}</span>
                  {active && <CheckCircle2 className="w-3.5 h-3.5 text-brand-blue shrink-0" />}
                </div>
                <div className="text-[11px] text-ink-secondary mt-1">
                  {br.subjects.length} subjects included
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Subjects List */}
      {currentBranch && !compact && (
        <div className="pt-2 border-t border-[var(--color-border)]">
          <div className="text-xs font-bold uppercase tracking-wide text-ink-secondary mb-2.5">
            {currentBranch.name} — Subjects
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {currentBranch.subjects.map((subj) => {
              const isSelected = selectedSubject === subj;
              return (
                <button
                  key={subj}
                  type="button"
                  onClick={() => void inspectSubject(currentStage.stage_id, currentBranch.name, subj)}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors ${
                    isSelected
                      ? 'border-brand-blue tint-blue font-semibold'
                      : 'border-[var(--color-border)] bg-surface-muted/60 hover:border-brand-blue'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <BookMarked className="w-3.5 h-3.5 text-brand-teal shrink-0" />
                    <span className="text-xs font-medium truncate">{subj}</span>
                  </div>
                  <span className="text-[11px] font-semibold text-brand-blue shrink-0">
                    {isSelected ? 'Selected' : 'Explore'}
                  </span>
                </button>
              );
            })}
          </div>

          {selectedSubject && (
            <div className="mt-4 p-4 rounded-xl border border-[var(--color-border)] bg-surface-card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-sm">{selectedSubject} — Chapters & Learning Path</h3>
                  <p className="text-[11px] text-ink-secondary">
                    {currentStage.name} · {currentBranch.name}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    to={`/tutor?prompt=${encodeURIComponent(`Teach me ${selectedSubject} (${currentStage.name}) from basics`)}&subject=${encodeURIComponent(selectedSubject)}`}
                    className="px-3 py-1.5 rounded-lg bg-brand-blue text-white text-xs font-semibold"
                  >
                    Learn with AI Tutor
                  </Link>
                  <Link
                    to={`/practice?stage_id=${encodeURIComponent(currentStage.stage_id)}&topic=${encodeURIComponent(selectedSubject)}`}
                    className="px-3 py-1.5 rounded-lg bg-brand-teal text-white text-xs font-semibold"
                  >
                    Practise / Diagnostic
                  </Link>
                </div>
              </div>

              {loadingDetail ? (
                <p className="text-xs text-ink-secondary">Loading subject chapters...</p>
              ) : subjectDetail && subjectDetail.chapters.length > 0 ? (
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {subjectDetail.chapters.map((ch) => (
                    <div key={ch.lesson_id} className="p-3 rounded-xl border border-[var(--color-border)] bg-surface-muted/40 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">{ch.title}</span>
                        <span className="px-2 py-0.5 rounded-full bg-surface-muted text-[10px] uppercase font-semibold">
                          {ch.difficulty}
                        </span>
                      </div>
                      {ch.learning_objective && (
                        <p className="text-ink-secondary">{ch.learning_objective}</p>
                      )}
                      <div className="pt-1 flex gap-3">
                        <Link
                          to={`/tutor?prompt=${encodeURIComponent(`Teach me ${ch.title} in ${selectedSubject}`)}&subject=${encodeURIComponent(selectedSubject)}`}
                          className="font-semibold text-brand-blue hover:underline"
                        >
                          Start Chapter →
                        </Link>
                        <Link
                          to={`/practice?stage_id=${encodeURIComponent(currentStage.stage_id)}&topic=${encodeURIComponent(ch.title)}`}
                          className="font-semibold text-brand-teal hover:underline"
                        >
                          Quiz ({subjectDetail.practice_question_count} Qs)
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-ink-secondary">
                  No pre-authored chapter guide is stored yet for <strong>{selectedSubject}</strong> in this pathway. Use{' '}
                  <strong>Learn with AI Tutor</strong> above to start a structured lesson immediately, or upload your own notes in{' '}
                  <Link to="/library" className="text-brand-blue underline font-semibold">
                    My Library
                  </Link>
                  .
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
