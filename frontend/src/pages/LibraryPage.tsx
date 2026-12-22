import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bot,
  Edit3,
  FileText,
  Flag,
  Layers,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { triggerContextualTutor } from '../components/FloatingTutorAgent';
import { ResourceVisualizer } from '../components/ResourceVisualizer';
import { useApp } from '../context/AppContext';
import { apiRequest, ApiError } from '../lib/api';

interface DocItem {
  id: number;
  title: string;
  subject: string;
  source_type?: string;
  processing_status?: string;
  filename: string;
  file_type: string;
  language_detected: string;
  page_count: number;
  is_scanned: boolean;
  ocr_used: boolean;
  ocr_quality_warning: string | null;
  extraction_confidence: number;
  trust_status: string;
  is_sample_demo: boolean;
}

interface PageItem {
  page_number: number;
  chapter_title: string;
  cleaned_text: string;
  extraction_confidence: number;
  ocr_applied: boolean;
  user_corrected: boolean;
}

interface ResourceItem {
  id: number;
  title: string;
  resource_type: string;
  language: string;
  evidence_status: string;
  ai_mode: string;
  content: Record<string, unknown>;
}

const TRANSFORM_TYPES = [
  ['summary', 'Chapter Summary'],
  ['simple_explanation', 'Simple Explanation'],
  ['detailed_explanation', 'Detailed Explanation'],
  ['worked_example', 'Worked Example'],
  ['important_points', 'Important Points'],
  ['flashcards', 'Generate Flashcards'],
  ['concept_bridge', 'AI Concept Bridge (6-Step)'],
  ['local_context', 'Local Context Learning'],
  ['mind_map', 'Mind / Concept Map'],
  ['formula_sheet', 'Formula Sheet'],
  ['glossary', 'Bilingual Glossary'],
  ['practice_questions', 'Practice Questions'],
] as const;

export const LibraryPage: React.FC = () => {
  const { language, notify, t } = useApp();
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [ocrCaps, setOcrCaps] = useState<{
    tesseract_available: boolean;
    supports_telugu: boolean;
    supports_hindi: boolean;
    installed_languages: string[];
  } | null>(null);

  const [selectedDoc, setSelectedDoc] = useState<DocItem | null>(null);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [editingPage, setEditingPage] = useState<number | null>(null);
  const [editText, setEditText] = useState('');

  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadSubject, setUploadSubject] = useState('Mathematics');
  const [searchTerm, setSearchTerm] = useState('');
  const [uploading, setUploading] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [transforming, setTransforming] = useState(false);

  const loadAll = async (q = searchTerm) => {
    try {
      const searchQs = q.trim() ? `?search=${encodeURIComponent(q.trim())}` : '';
      const [dList, rList, caps] = await Promise.all([
        apiRequest<DocItem[]>(`/documents${searchQs}`),
        apiRequest<ResourceItem[]>('/library/resources'),
        apiRequest<{
          tesseract_available: boolean;
          supports_telugu: boolean;
          supports_hindi: boolean;
          installed_languages: string[];
        }>('/documents/ocr-capabilities'),
      ]);
      setDocs(dList);
      setResources(rList);
      setOcrCaps(caps);
    } catch {
      notify('Unable to load library online.', 'warning');
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', uploadFile);
      if (uploadTitle.trim()) fd.append('title', uploadTitle.trim());
      fd.append('subject', uploadSubject.trim() || 'General');
      const created = await apiRequest<DocItem>('/documents/upload', { method: 'POST', body: fd });
      notify(`Uploaded '${created.title}' (${created.page_count} page(s)).`, 'success');
      setUploadFile(null);
      setUploadTitle('');
      void loadAll();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const inspectDoc = async (doc: DocItem) => {
    setSelectedDoc(doc);
    setInspecting(true);
    try {
      const pList = await apiRequest<PageItem[]>(`/documents/${doc.id}/pages`);
      setPages(pList);
    } catch (err) {
      setPages([]);
      notify(err instanceof ApiError ? err.message : 'Unable to load extracted pages for this document.', 'error');
    } finally {
      setInspecting(false);
    }
  };

  const savePageFix = async (pageNum: number) => {
    if (!selectedDoc) return;
    await apiRequest(`/documents/${selectedDoc.id}/pages/${pageNum}`, {
      method: 'PATCH',
      body: JSON.stringify({ corrected_text: editText }),
    });
    notify(`Page ${pageNum} corrected and re-indexed.`, 'success');
    setEditingPage(null);
    await inspectDoc(selectedDoc);
  };

  const handleTransform = async (rtype: string) => {
    if (!selectedDoc) return;
    setTransforming(true);
    try {
      await apiRequest('/library/transform', {
        method: 'POST',
        body: JSON.stringify({
          document_id: selectedDoc.id,
          resource_type: rtype,
          language,
        }),
      });
      notify(`Generated and saved ${rtype.replace('_', ' ')} to My Library.`, 'success');
      void loadAll();
    } catch {
      notify('Could not transform content right now.', 'error');
    } finally {
      setTransforming(false);
    }
  };

  const handleDeleteDoc = async (doc: DocItem) => {
    if (!window.confirm(`Delete "${doc.title}" from your Library? This will also remove its search chunks.`)) {
      return;
    }
    try {
      await apiRequest(`/documents/${doc.id}`, { method: 'DELETE' });
      if (selectedDoc?.id === doc.id) {
        setSelectedDoc(null);
        setPages([]);
      }
      notify('Document deleted.', 'info');
      void loadAll();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Could not delete document.', 'error');
    }
  };

  const handleReportResource = async (resId: number) => {
    await apiRequest('/content/report', {
      method: 'POST',
      body: JSON.stringify({
        resource_type: 'generated_resource',
        resource_id: resId,
        reason: 'Flagged by learner for content accuracy review.',
      }),
    });
    notify('Reported for review.', 'info');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t.nav.library} & Document Intelligence</h1>
          <p className="text-sm text-ink-secondary">
            Upload PDF, PPTX, DOCX, TXT, or textbook images. Preserves page numbers, detects scanned pages, and saves study guides.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Choose stream sample to seed"
            onChange={async (e) => {
              const sid = e.target.value;
              if (!sid) return;
              await apiRequest(`/documents/demo-seed?stage_id=${sid}`, { method: 'POST' });
              notify('Stream sample guide added to your Library!', 'success');
              void loadAll();
              e.target.value = '';
            }}
            className="px-3 py-2 rounded-xl border border-[var(--color-border)] text-sm font-medium"
            defaultValue=""
          >
            <option value="" disabled>
              + Load Curriculum Sample Guide...
            </option>
            <option value="nursery_primary">Nursery – Class 5 Foundations</option>
            <option value="school_6_10">Class 6 – 10 (SSC & CBSE)</option>
            <option value="intermediate">Intermediate (MPC / BiPC / CEC)</option>
            <option value="diploma">Diploma / Polytechnic (All Branches)</option>
            <option value="btech">B.Tech Engineering (All Branches)</option>
          </select>
          <select
            aria-label="Choose discipline sample to seed"
            onChange={async (e) => {
              const subj = e.target.value;
              if (!subj) return;
              await apiRequest(`/documents/demo-seed?subject=${encodeURIComponent(subj)}`, {
                method: 'POST',
              });
              notify(`${subj} curated lesson added to your Library!`, 'success');
              void loadAll();
              e.target.value = '';
            }}
            className="px-3 py-2 rounded-xl border border-[var(--color-border)] text-sm font-medium"
            defaultValue=""
          >
            <option value="" disabled>
              + Load Subject Sample...
            </option>
            <option value="Mathematics">Mathematics (Linear Equations)</option>
            <option value="Physics">Physics (Newton's Laws)</option>
            <option value="Chemistry">Chemistry (Atomic Structure)</option>
            <option value="Biology">Biology (Human Digestive System)</option>
            <option value="History">History (Indian Freedom Movement)</option>
            <option value="Geography">Geography (Water Cycle)</option>
            <option value="Computer Science">Computer Science (Data Structures)</option>
            <option value="Database Management Systems">B.Tech Engineering (DBMS)</option>
            <option value="Primary Mathematics">Primary Mathematics (Nursery–Class 5)</option>
          </select>
        </div>
      </div>

      {/* Honest OCR Capability Notice */}
      {ocrCaps && (!ocrCaps.supports_telugu || !ocrCaps.supports_hindi) && (
        <div className="card-surface p-4 border-l-4 border-l-status-warning flex items-start gap-3 text-xs sm:text-sm">
          <AlertTriangle className="w-5 h-5 text-status-warning shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div>
              <strong>OCR Language Pack Notice:</strong> Local Tesseract has{' '}
              <code>{ocrCaps.installed_languages.join(', ') || 'none'}</code> installed.{' '}
              {!ocrCaps.supports_telugu && 'Telugu (tel) '}
              {!ocrCaps.supports_hindi && 'Hindi (hin) '}
              pack is not installed locally — digital PDF/DOCX/PPTX Telugu & Hindi text extract accurately, while scanned Telugu/Hindi images trigger a quality warning with manual correction tools.
            </div>
            <div className="text-[11px] text-ink-secondary">
              Optional install: place <code>tel.traineddata</code> and <code>hin.traineddata</code> in Tesseract <code>tessdata/</code> (Windows) or run <code>sudo apt-get install tesseract-ocr-tel tesseract-ocr-hin</code> (Linux).
            </div>
          </div>
        </div>
      )}

      {/* Upload Form */}
      <section className="card-surface p-5">
        <h2 className="font-bold text-base mb-3 flex items-center gap-2">
          <Upload className="w-4 h-4 text-brand-blue" /> Upload Study Material
        </h2>
        <form onSubmit={handleUpload} className="grid sm:grid-cols-4 gap-3 items-end">
          <div>
            <label htmlFor="doc-file" className="block text-xs font-medium mb-1">
              File (.pdf, .pptx, .docx, .txt, .png, .jpg)
            </label>
            <input
              id="doc-file"
              type="file"
              accept=".pdf,.pptx,.docx,.txt,.md,.png,.jpg,.jpeg,.webp"
              onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
              className="w-full text-xs"
            />
          </div>
          <div>
            <label htmlFor="doc-title" className="block text-xs font-medium mb-1">
              Title (Optional)
            </label>
            <input
              id="doc-title"
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              placeholder="e.g., Physics Chapter 2"
              className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
            />
          </div>
          <div>
            <label htmlFor="doc-subject" className="block text-xs font-medium mb-1">
              Subject
            </label>
            <input
              id="doc-subject"
              value={uploadSubject}
              onChange={(e) => setUploadSubject(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={!uploadFile || uploading}
            className="py-2.5 px-4 rounded-xl bg-brand-blue text-white text-sm font-semibold disabled:opacity-50"
          >
            {uploading ? 'Processing...' : 'Upload & Index'}
          </button>
        </form>
      </section>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Document List */}
        <section className="card-surface p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-base">Your Documents ({docs.length})</h2>
            <div className="relative w-52">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-ink-secondary" />
              <input
                aria-label="Search uploaded materials"
                value={searchTerm}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchTerm(val);
                  void loadAll(val);
                }}
                placeholder="Search materials..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-xl border text-xs"
              />
            </div>
          </div>
          {docs.length === 0 ? (
            <p className="text-sm text-ink-secondary">No documents yet. Upload one or choose a Curriculum Sample Guide above.</p>
          ) : (
            docs.map((d) => (
              <div
                key={d.id}
                className={`p-3.5 rounded-xl border transition-colors ${
                  selectedDoc?.id === d.id ? 'border-brand-blue tint-blue' : 'border-[var(--color-border)]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm flex items-center gap-2 flex-wrap">
                      <FileText className="w-4 h-4 text-brand-blue" />
                      <span>{d.title}</span>
                      {d.is_sample_demo && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full tint-amber font-bold">
                          CURATED SAMPLE
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-ink-secondary mt-1 flex flex-wrap gap-1.5 items-center">
                      <span>{d.subject}</span>
                      <span>·</span>
                      <span>{d.page_count} page(s)</span>
                      <span>·</span>
                      <span>Conf: {Math.round(d.extraction_confidence * 100)}%</span>
                      <span className="px-2 py-0.5 rounded-full bg-surface-muted font-semibold text-[10px] uppercase">
                        {d.processing_status || 'indexed'}
                      </span>
                    </div>
                    {d.ocr_quality_warning && (
                      <div className="text-xs text-status-warning mt-1">{d.ocr_quality_warning}</div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        triggerContextualTutor({
                          prompt: `Summarize the key concepts of "${d.title}" (${d.subject}) in simple terms.`,
                          subject: d.subject,
                          documentId: d.id,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand-blue text-white text-xs font-semibold"
                    >
                      <Bot className="w-3.5 h-3.5" /> Ask AI
                    </button>
                    <Link
                      to={`/tutor?doc_id=${d.id}&subject=${encodeURIComponent(d.subject)}&prompt=${encodeURIComponent(`Explain key concepts from ${d.title}`)}`}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--color-border)] text-xs font-semibold hover:bg-surface-muted"
                    >
                      Open Tutor
                    </Link>
                    <button
                      type="button"
                      onClick={() => void inspectDoc(d)}
                      className="px-2.5 py-1.5 rounded-lg bg-surface-muted text-xs font-semibold"
                    >
                      Inspect
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await apiRequest(`/documents/${d.id}/retry`, { method: 'POST' });
                          notify(`Re-indexed ${d.title}.`, 'success');
                          void loadAll();
                        } catch (err) {
                          notify(err instanceof ApiError ? err.message : 'Re-indexing failed.', 'error');
                        }
                      }}
                      title="Re-index document"
                      aria-label={`Re-index ${d.title}`}
                      className="p-1.5 rounded-lg hover:bg-surface-muted text-ink-secondary"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteDoc(d)}
                      className="p-1.5 rounded-lg text-status-error hover:bg-surface-muted"
                      aria-label={`Delete ${d.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </section>

        {/* Page Inspector & Transformation Studio */}
        <section className="card-surface p-5 space-y-4">
          <h2 className="font-bold text-base flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-brand-teal" />
            {selectedDoc ? `Transform & Preview: ${selectedDoc.title}` : 'Select a document to inspect or transform'}
          </h2>
          {selectedDoc && (
            <>
              <div className="flex flex-wrap gap-2 text-[11px] text-ink-secondary bg-surface-muted/50 px-3 py-2 rounded-xl border border-[var(--color-border)]">
                <span>Type: <strong>{selectedDoc.file_type.toUpperCase()}</strong></span>
                <span>·</span>
                <span>Language: <strong>{selectedDoc.language_detected.toUpperCase()}</strong></span>
                <span>·</span>
                <span>OCR: <strong>{selectedDoc.ocr_used ? 'Applied' : selectedDoc.is_scanned ? 'Scanned' : 'Digital Text'}</strong></span>
                <span>·</span>
                <span>Trust: <strong>{selectedDoc.trust_status}</strong></span>
              </div>

              <div className="flex flex-wrap gap-2">
                {TRANSFORM_TYPES.map(([type, label]) => (
                  <button
                    key={type}
                    type="button"
                    disabled={transforming}
                    onClick={() => void handleTransform(type)}
                    className="text-xs px-3 py-1.5 rounded-lg border border-[var(--color-border)] hover:border-brand-blue bg-surface-muted font-medium disabled:opacity-50"
                  >
                    {label}
                  </button>
                ))}
              </div>

              {inspecting ? (
                <p className="text-xs text-ink-secondary">Loading extracted pages...</p>
              ) : pages.length === 0 ? (
                <p className="text-xs text-ink-secondary">No extracted text pages were found for this document.</p>
              ) : null}

              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {pages.map((p) => (
                  <div key={p.page_number} className="p-3 rounded-xl border border-[var(--color-border)] text-xs space-y-2">
                    <div className="flex items-center justify-between font-semibold">
                      <span>
                        Page {p.page_number} — {p.chapter_title}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPage(p.page_number);
                          setEditText(p.cleaned_text);
                        }}
                        className="inline-flex items-center gap-1 text-brand-blue"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Fix Text
                      </button>
                    </div>
                    {editingPage === p.page_number ? (
                      <div className="space-y-2">
                        <textarea
                          rows={4}
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          className="w-full p-2 rounded-lg border border-[var(--color-border)] bg-surface-card"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void savePageFix(p.page_number)}
                            className="px-3 py-1 rounded-lg bg-status-success text-white font-semibold"
                          >
                            Save & Re-Index
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPage(null)}
                            className="px-3 py-1 rounded-lg border border-[var(--color-border)]"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-ink-secondary whitespace-pre-wrap">{p.cleaned_text.slice(0, 320)}...</p>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Saved Generated Study Resources */}
      <section className="card-surface p-5 space-y-3">
        <h2 className="font-bold text-base flex items-center gap-2">
          <Layers className="w-4 h-4 text-brand-blue" /> Saved Study Resources ({resources.length})
        </h2>
        {resources.length === 0 ? (
          <p className="text-sm text-ink-secondary">Generate summaries, flashcards, Concept Bridges, or Local Context examples above.</p>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {resources.map((r) => (
              <article key={r.id} className="p-4 rounded-xl border border-[var(--color-border)] space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-sm">{r.title}</h3>
                    <div className="text-[11px] text-ink-secondary">
                      {r.evidence_status} · {r.ai_mode} · {r.language.toUpperCase()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleReportResource(r.id)}
                    className="p-1.5 rounded hover:bg-surface-muted text-ink-secondary"
                    title="Report inaccurate content"
                    aria-label="Report inaccurate content"
                  >
                    <Flag className="w-3.5 h-3.5" />
                  </button>
                </div>
                <ResourceVisualizer
                  resourceType={r.resource_type}
                  content={r.content}
                  title={r.title}
                />
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
