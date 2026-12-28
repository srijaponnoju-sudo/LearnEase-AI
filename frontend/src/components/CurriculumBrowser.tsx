import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookMarked, CheckCircle2, ExternalLink, GraduationCap, RefreshCw, Search, Sparkles, UploadCloud } from 'lucide-react';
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

interface OfficialResource {
  source_name: string;
  official_url: string;
  license_type: string;
  auto_download_allowed: boolean;
  instruction: string;
}

interface SubjectDetail {
  chapters: Array<{
    lesson_id: string;
    title: string;
    difficulty: string;
    prerequisites?: string[];
    learning_objective: string;
    summary: string;
    source_type?: string;
  }>;
  official_resources?: OfficialResource[];
  practice_question_count: number;
  has_curated_content: boolean;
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
  const [selectedBoard, setSelectedBoard] = useState('');
  const [subjectSearch, setSubjectSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [seeding, setSeeding] = useState(false);

  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [subjectDetail, setSubjectDetail] = useState<SubjectDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [aiSyllabus, setAiSyllabus] = useState<{
    source_mode: string;
    units: Array<{
      unit_number: number;
      title: string;
      subtopics: string[];
      learning_objective: string;
      prerequisites: string[];
    }>;
  } | null>(null);
  const [loadingSyllabus, setLoadingSyllabus] = useState(false);
  const [customDomain, setCustomDomain] = useState('');

  const loadCatalog = async () => {
    setLoading(true);
    setCatalogError('');
    try {
      const list = await apiRequest<CurriculumStage[]>('/curriculum/catalog');
      setStages(list);
      if (list.length > 0) {
        const defStage = list.find((s) => s.stage_id === 'school_6_10') || list[0];
        setActiveStageId(defStage.stage_id);
        if (defStage.branches.length > 0) setActiveBranchId(defStage.branches[0].branch_id);
        if (defStage.boards.length > 0) setSelectedBoard(defStage.boards[0]);
      }
    } catch {
      setStages([]);
      setCatalogError('Unable to load curriculum catalog. Check your connection and retry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCatalog();
  }, []);

  const currentStage = stages.find((s) => s.stage_id === activeStageId) || stages[0];
  const currentBranch =
    currentStage?.branches.find((b) => b.branch_id === activeBranchId) || currentStage?.branches[0];

  const inspectSubject = async (stageId: string, branchName: string, subj: string, boardName = selectedBoard) => {
    setSelectedSubject(subj);
    setLoadingDetail(true);
    setLoadingSyllabus(true);
    setDetailError('');
    setAiSyllabus(null);
    try {
      const detailPromise = apiRequest<SubjectDetail>(
        `/curriculum/subject-detail?stage_id=${encodeURIComponent(stageId)}&board=${encodeURIComponent(
          boardName,
        )}&subject=${encodeURIComponent(subj)}`,
      );
      const syllabusPromise = apiRequest<typeof aiSyllabus>('/curriculum/ai-syllabus', {
        method: 'POST',
        body: JSON.stringify({
          stage_id: stageId,
          board: boardName,
          subject: subj,
        }),
      }).catch(() => null);

      const [detail, syl] = await Promise.all([detailPromise, syllabusPromise]);
      setSubjectDetail(detail);
      setAiSyllabus(syl);
    } catch {
      setSubjectDetail(null);
      setDetailError('Could not load chapters and official textbook links.');
    } finally {
      setLoadingDetail(false);
      setLoadingSyllabus(false);
    }
    if (onSelectSubject) {
      onSelectSubject(stageId, branchName, subj);
    }
  };

  if (loading) {
    return (
      <div className="card-surface p-5 space-y-3" aria-busy="true">
        <div className="h-6 w-56 rounded bg-surface-muted animate-pulse" />
        <div className="h-24 rounded-xl bg-surface-muted animate-pulse" />
      </div>
    );
  }

  if (catalogError) {
    return (
      <div className="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3" role="alert">
        <p className="text-sm text-status-error font-medium">{catalogError}</p>
        <button type="button" onClick={() => void loadCatalog()} className="btn-secondary shrink-0">
          <RefreshCw className="w-4 h-4" /> Retry
        </button>
      </div>
    );
  }

  if (!currentStage) {
    return (
      <div className="empty-state-box text-sm">
        No curriculum stages available right now.
      </div>
    );
  }

  const filteredSubjects = (currentBranch?.subjects || []).filter((s) =>
    s.toLowerCase().includes(subjectSearch.trim().toLowerCase()),
  );

  return (
    <div className="card-surface p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-base flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-brand-blue" />
            All-India Curriculum Explorer (Nursery to B.Tech)
          </h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Step 1: Pick Level & Board/Branch · Step 2: Pick Subject · Step 3: Study Chapters or Official Textbooks.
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
            className="btn-primary text-xs shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {seeding ? 'Loading Chapter...' : `Load ${currentStage.name.split('(')[0].trim()} Guide`}
          </button>
        )}
      </div>

      {/* Step 1: Stage Pills */}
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
                setSelectedBoard(st.boards[0] || '');
                setSelectedSubject(null);
                setSubjectDetail(null);
                setDetailError('');
              }}
              className={`px-3 min-h-[40px] py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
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

      {/* Interactive Board / Stream Filter */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-ink-main">Select Board / Stream:</span>
        {currentStage.boards.map((bd) => {
          const active = selectedBoard === bd;
          return (
            <button
              key={bd}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setSelectedBoard(bd);
                if (selectedSubject && currentBranch) {
                  void inspectSubject(currentStage.stage_id, currentBranch.name, selectedSubject, bd);
                }
              }}
              className={`px-3 py-1.5 rounded-full border transition-colors min-h-[36px] ${
                active
                  ? 'bg-brand-blue text-white border-brand-blue font-semibold'
                  : 'bg-surface-muted border-[var(--color-border)] text-ink-secondary hover:border-brand-blue'
              }`}
            >
              {bd}
            </button>
          );
        })}
      </div>

      {currentStage.branches.length > 1 && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {currentStage.branches.map((br) => {
            const active = br.branch_id === currentBranch?.branch_id;
            return (
              <button
                key={br.branch_id}
                type="button"
                onClick={() => {
                  setActiveBranchId(br.branch_id);
                  setSelectedSubject(null);
                  setSubjectDetail(null);
                }}
                className={`p-3 rounded-xl border text-left transition-all min-h-[44px] ${
                  active
                    ? 'border-brand-blue tint-blue font-semibold'
                    : 'border-[var(--color-border)] bg-surface-card hover:bg-surface-muted'
                }`}
              >
                <div className="text-xs font-bold flex items-center justify-between gap-2">
                  <span>{br.name}</span>
                  {active && <CheckCircle2 className="w-3.5 h-3.5 text-brand-blue shrink-0" />}
                </div>
                <div className="text-[11px] text-ink-secondary mt-1">{br.subjects.length} subjects included</div>
              </button>
            );
          })}
        </div>
      )}

      {/* Step 2: Subjects List */}
      {currentBranch && !compact && (
        <div className="pt-3 border-t border-[var(--color-border)] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="text-xs font-bold uppercase tracking-wide text-ink-secondary">
              {currentBranch.name} — Subjects ({filteredSubjects.length})
            </div>
            <div className="relative w-full sm:w-60">
              <Search className="w-3.5 h-3.5 text-ink-secondary absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                aria-label="Filter subjects"
                value={subjectSearch}
                onChange={(e) => setSubjectSearch(e.target.value)}
                placeholder="Filter subjects..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs min-h-[38px]"
              />
            </div>
          </div>

          {filteredSubjects.length === 0 ? (
            <div className="empty-state-box text-xs">No subjects match “{subjectSearch}”.</div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {filteredSubjects.map((subj) => {
                const isSelected = selectedSubject === subj;
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => void inspectSubject(currentStage.stage_id, currentBranch.name, subj)}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors min-h-[44px] ${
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
          )}

          {/* Step 3: Chapters & Official Government Textbook Links */}
          {selectedSubject && (
            <div className="mt-4 p-4 rounded-xl border border-[var(--color-border)] bg-surface-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-sm">{selectedSubject} — Chapters & Learning Path</h3>
                  <p className="text-[11px] text-ink-secondary">
                    {currentStage.name} · {selectedBoard || currentBranch.name}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    to={`/tutor?prompt=${encodeURIComponent(`Teach me ${selectedSubject} (${currentStage.name}) from basics`)}&subject=${encodeURIComponent(selectedSubject)}`}
                    className="btn-primary text-xs"
                  >
                    Learn with AI Tutor
                  </Link>
                  <Link
                    to={`/practice?stage_id=${encodeURIComponent(currentStage.stage_id)}&topic=${encodeURIComponent(selectedSubject)}`}
                    className="btn-secondary text-xs"
                  >
                    Practise / Diagnostic
                  </Link>
                </div>
              </div>

              {loadingDetail ? (
                <div className="h-20 rounded-xl bg-surface-muted animate-pulse" aria-busy="true" />
              ) : detailError ? (
                <div className="p-3 rounded-xl tint-red flex items-center justify-between gap-2 text-xs" role="alert">
                  <span className="text-status-error font-medium">{detailError}</span>
                  <button
                    type="button"
                    onClick={() => void inspectSubject(currentStage.stage_id, currentBranch.name, selectedSubject)}
                    className="btn-secondary text-xs"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Retry
                  </button>
                </div>
              ) : subjectDetail ? (
                <>
                  {/* Full Updated AI Syllabus & Subtopics */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold uppercase tracking-wide text-brand-navy dark:text-brand-blue">
                        Full Syllabus &amp; Subtopics ({selectedSubject})
                      </div>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (customDomain.trim()) {
                            void inspectSubject(currentStage.stage_id, currentBranch.name, customDomain.trim());
                          }
                        }}
                        className="flex gap-1.5"
                      >
                        <input
                          value={customDomain}
                          onChange={(e) => setCustomDomain(e.target.value)}
                          placeholder="Or any custom domain..."
                          className="px-2.5 py-1 rounded-lg border border-[var(--color-border)] bg-surface-card text-xs"
                        />
                        <button
                          type="submit"
                          className="px-2.5 py-1 rounded-lg bg-brand-navy text-white text-xs font-semibold"
                        >
                          Load Syllabus
                        </button>
                      </form>
                    </div>

                    {loadingSyllabus ? (
                      <p className="text-xs text-ink-secondary">Generating complete syllabus and subtopics...</p>
                    ) : aiSyllabus && aiSyllabus.units.length > 0 ? (
                      <div className="grid sm:grid-cols-2 gap-2.5">
                        {aiSyllabus.units.map((u) => (
                          <div
                            key={u.unit_number}
                            className="p-3 rounded-xl border border-[var(--color-border)] bg-surface-muted/40 space-y-2 text-xs"
                          >
                            <div className="font-bold text-ink-main">
                              Unit {u.unit_number}: {u.title}
                            </div>
                            <p className="text-[11px] text-ink-secondary">{u.learning_objective}</p>
                            <div className="flex flex-wrap gap-1.5">
                              {u.subtopics.map((st) => (
                                <Link
                                  key={st}
                                  to={`/tutor?prompt=${encodeURIComponent(`Teach me ${st} in ${selectedSubject}`)}&subject=${encodeURIComponent(selectedSubject)}`}
                                  className="px-2 py-1 rounded-lg bg-surface-card border border-[var(--color-border)] hover:border-brand-blue text-[11px] font-medium"
                                >
                                  {st} →
                                </Link>
                              ))}
                            </div>
                            <div className="pt-1 flex gap-3">
                              <Link
                                to={`/tutor?prompt=${encodeURIComponent(`Teach me ${u.title} in ${selectedSubject}`)}&subject=${encodeURIComponent(selectedSubject)}`}
                                className="font-semibold text-brand-blue hover:underline"
                              >
                                Study Unit →
                              </Link>
                              <Link
                                to={`/practice?topic=${encodeURIComponent(u.title)}`}
                                className="font-semibold text-brand-teal hover:underline"
                              >
                                Unlimited Timed Quiz
                              </Link>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  {subjectDetail.chapters.length > 0 ? (
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {subjectDetail.chapters.map((ch) => (
                        <div key={ch.lesson_id} className="p-3 rounded-xl border border-[var(--color-border)] bg-surface-muted/40 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold">{ch.title}</span>
                            <span className="px-2 py-0.5 rounded-full bg-surface-muted text-[10px] uppercase font-semibold">
                              {ch.difficulty}
                            </span>
                          </div>
                          {ch.learning_objective && <p className="text-ink-secondary">{ch.learning_objective}</p>}
                          {ch.prerequisites && ch.prerequisites.length > 0 && (
                            <p className="text-[11px] text-ink-secondary">
                              <strong>Prerequisites:</strong> {ch.prerequisites.join(', ')}
                            </p>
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
                    <div className="empty-state-box text-xs">
                      No pre-authored chapter guide is stored yet for <strong>{selectedSubject}</strong> in this board. Use{' '}
                      <strong>Learn with AI Tutor</strong> above or upload the official PDF below for private study.
                    </div>
                  )}

                  {/* Official Government / University Textbook Links & Licence Info */}
                  {subjectDetail.official_resources && subjectDetail.official_resources.length > 0 && (
                    <div className="pt-3 border-t border-[var(--color-border)] space-y-2">
                      <div className="text-xs font-bold uppercase tracking-wide text-ink-secondary">
                        Official Government & Open Courseware Textbook Links
                      </div>
                      <div className="grid sm:grid-cols-2 gap-2.5">
                        {subjectDetail.official_resources.map((res) => (
                          <div
                            key={res.official_url}
                            className="p-3 rounded-xl border border-[var(--color-border)] bg-surface-muted/30 text-xs space-y-1.5"
                          >
                            <div className="font-bold text-ink-main">{res.source_name}</div>
                            <div className="text-[11px] text-ink-secondary">
                              <strong>Licence:</strong> {res.license_type}
                            </div>
                            <p className="text-[11px] text-ink-secondary">{res.instruction}</p>
                            <div className="flex flex-wrap gap-2 pt-1">
                              <a
                                href={res.official_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand-blue text-white font-semibold"
                              >
                                <ExternalLink className="w-3 h-3" /> Open Official Page
                              </a>
                              <Link
                                to="/library"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--color-border)] bg-surface-card font-semibold hover:border-brand-blue"
                              >
                                <UploadCloud className="w-3 h-3" /> Upload PDF for Private Study
                              </Link>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : null}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
