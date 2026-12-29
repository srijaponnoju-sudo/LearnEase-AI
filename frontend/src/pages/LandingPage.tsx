import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Accessibility,
  ArrowRight,
  BookOpenCheck,
  Brain,
  CheckCircle2,
  Compass,
  Eye,
  FileSearch,
  Gamepad2,
  Globe2,
  GraduationCap,
  Layers,
  MessageSquareText,
  Sparkles,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { useApp } from '../context/AppContext';
import type { LangCode } from '../i18n/translations';

export const LandingPage: React.FC = () => {
  const { user, language, setLanguage } = useApp();
  const [previewScale, setPreviewScale] = useState(100);
  const [infoModal, setInfoModal] = useState<string | null>(null);

  const problems = [
    {
      problem: 'English-only textbooks & technical jargon',
      solution: 'Cross-lingual Telugu, Hindi & English RAG tutor preserves scientific terms alongside native explanations.',
    },
    {
      problem: 'Difficulty understanding abstract concepts',
      solution: '6-step Concept Bridge, Local Context analogies, and visual diagrams turn complex theory into clear steps.',
    },
    {
      problem: 'Lack of one-on-one personal guidance',
      solution: '5 teaching personalities (Patient, Visual, Exam Coach, Socratic, Practical) plus Mistake Detective & Teach-Back AI.',
    },
    {
      problem: 'Unreliable or low internet connectivity',
      solution: 'Offline-first PWA downloads lessons, flashcards, and quizzes to IndexedDB and syncs once on reconnect.',
    },
    {
      problem: 'Different reading speeds & learning paces',
      solution: '5-component adaptive mastery estimator, SM-2 spaced repetition, and realistic 7-day study plans.',
    },
    {
      problem: 'Visual, hearing & cognitive accessibility gaps',
      solution: 'Light, Dark & High-Contrast themes, 100–150% font scaling, line spacing, reduced motion, and speech tools.',
    },
  ];

  const steps = [
    'Select your education level, board, class/year, and stream',
    'Choose your explanation language (Telugu, Hindi, English) and accessibility comfort',
    'Upload PDF, PPTX, DOCX, TXT, images or explore curated curriculum lessons',
    'Understand concepts with the evidence-grounded LearnEase AI Tutor',
    'Practise with multi-format assessments, Teach-Back AI, and 28 learning games',
    'Track real improvement, resolve misconceptions, and revise before you forget',
  ];

  const features = [
    { icon: MessageSquareText, title: 'Multilingual AI Tutor', desc: 'Telugu, Hindi & English explanations with verified page citations and honest abstention.' },
    { icon: FileSearch, title: 'Document Intelligence', desc: 'Multi-format parsing, OCR warnings, manual page correction, and subject-isolated indexing.' },
    { icon: Sparkles, title: 'Personalised Explanations', desc: 'Adapts depth from Nursery & School basics to B.Tech engineering systems.' },
    { icon: Layers, title: 'Visual Learning', desc: 'Subject-specific flowcharts, formula sheets, mind maps, and bilingual glossaries.' },
    { icon: Brain, title: 'Practice & Assessments', desc: 'MCQ, Numerical, True/False, Fill-in-Blank, Coding, Mistake Detective, and Teach-Back.' },
    { icon: WifiOff, title: 'Offline Learning', desc: 'Service Worker + IndexedDB packs with idempotent sync (explicitly scoped to local content).' },
    { icon: Accessibility, title: 'Accessibility', desc: 'WCAG 2.2 AA-oriented keyboard navigation, high contrast, font scaling, and Web Speech check.' },
    { icon: Gamepad2, title: 'Gamified Progress', desc: 'XP, streaks, daily missions, and 28 curriculum-linked games without pay-to-win mechanics.' },
  ];

  const levels = [
    { title: 'Nursery to Class 5', detail: 'Language, Numbers & Shapes, EVS, General Science' },
    { title: 'Classes 6 to 10 (SSC & CBSE)', detail: 'Maths, Physics, Chemistry, Biology, History, Geography, Civics, CS, Languages' },
    { title: 'Intermediate (+1 & +2)', detail: 'MPC, BiPC, CEC, MEC stream-isolated subjects' },
    { title: 'Diploma / Polytechnic', detail: 'CSE, ECE, EEE, Mechanical, and Civil engineering subjects' },
    { title: 'B.Tech Engineering', detail: 'CSE, AI & Data Science, ECE, EEE, Mechanical, Civil, and 1st-Year Common' },
  ];

  return (
    <div className="min-h-screen bg-surface-bg text-ink-main flex flex-col">
      {/* Sticky Public Navbar */}
      <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-surface-card/90 backdrop-blur-md">
        <div className="h-1 w-full bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-teal-400" aria-hidden="true" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <img src="/icons/learnease-icon.svg" alt="LearnEase AI" className="w-9 h-9 rounded-xl" />
            <span className="font-bold text-base tracking-tight">LearnEase AI</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-ink-secondary" aria-label="Landing navigation">
            <a href="#top" className="hover:text-ink-main">Home</a>
            <a href="#how-it-works" className="hover:text-ink-main">How It Works</a>
            <a href="#features" className="hover:text-ink-main">Features</a>
            <a href="#accessibility" className="hover:text-ink-main">Accessibility</a>
            <a href="#languages" className="hover:text-ink-main">Languages</a>
            <a href="#philosophy" className="hover:text-ink-main">About</a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeSwitcher compact />
            <select
              aria-label="Interface language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as LangCode)}
              className="px-2 py-1.5 rounded-xl border border-[var(--color-border)] text-xs font-medium"
            >
              <option value="te">తెలుగు</option>
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
            </select>
            {user ? (
              <Link to="/dashboard" className="px-4 py-2 rounded-xl bg-brand-blue text-white text-xs sm:text-sm font-semibold">
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link to="/auth?mode=login" className="hidden sm:inline-flex px-3.5 py-2 rounded-xl border border-[var(--color-border)] text-xs sm:text-sm font-semibold hover:bg-surface-muted">
                  Sign In
                </Link>
                <Link to="/auth?mode=register" className="px-4 py-2 rounded-xl bg-brand-blue text-white text-xs sm:text-sm font-semibold">
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full tint-teal text-xs font-semibold">
              <GraduationCap className="w-4 h-4 text-brand-teal" />
              GHCI 2027 Accessible Learning Ecosystem
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Understand in Your Language. Learn at Your Pace. Improve Every Day.
            </h1>
            <p className="text-base sm:text-lg text-ink-secondary leading-relaxed max-w-2xl">
              An intelligent, multilingual learning companion that transforms difficult study materials into understandable lessons, personalised practice and meaningful learning progress.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to={user ? '/dashboard' : '/auth?mode=register'}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-brand-blue text-white font-semibold shadow-sm hover:opacity-95"
              >
                Start Learning <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-[var(--color-border)] bg-surface-card font-semibold hover:bg-surface-muted"
              >
                Explore How It Works
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 card-surface p-6 space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-brand-teal">
              Complete Learning Cycle
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {[
                '1. Personalise Stream & Language',
                '2. Upload or Select Lesson',
                '3. Cross-Lingual RAG Tutor',
                '4. Visual & Concept Bridge',
                '5. Mistake Detective & Teach-Back',
                '6. Spaced Revision & Mastery',
              ].map((item) => (
                <div key={item} className="p-3 rounded-xl border border-[var(--color-border)] bg-surface-muted/60 font-medium flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-status-success shrink-0 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
            <div className="p-3 rounded-xl tint-blue text-xs text-ink-secondary">
              Works out-of-the-box with zero paid API keys via clearly labeled deterministic sample & offline mode, or connects to Gemini / Groq when configured.
            </div>
          </div>
        </section>

        {/* Problem & Solution */}
        <section className="border-y border-[var(--color-border)] bg-surface-card py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold">Real Barriers Solved — Not Just Another PDF Chatbot</h2>
              <p className="text-sm text-ink-secondary mt-2">
                Engineered specifically for regional-medium, rural, and first-generation students navigating English technical education.
              </p>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {problems.map((p) => (
                <article key={p.problem} className="p-5 rounded-2xl border border-[var(--color-border)] bg-surface-bg space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wide text-status-warning">Barrier</div>
                  <h3 className="font-bold text-sm">{p.problem}</h3>
                  <div className="text-xs font-bold uppercase tracking-wide text-brand-teal pt-1">LearnEase Solution</div>
                  <p className="text-xs text-ink-secondary leading-relaxed">{p.solution}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-8">
          <h2 className="text-2xl sm:text-3xl font-bold">How LearnEase AI Works</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {steps.map((st, idx) => (
              <div key={st} className="card-surface p-5 flex items-start gap-3.5">
                <span className="w-8 h-8 rounded-xl bg-brand-navy text-white flex items-center justify-center font-bold text-sm shrink-0">
                  {idx + 1}
                </span>
                <p className="text-sm font-medium leading-relaxed">{st}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Feature Showcase */}
        <section id="features" className="border-y border-[var(--color-border)] bg-surface-card py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <h2 className="text-2xl sm:text-3xl font-bold">Integrated Platform Capabilities</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {features.map((f) => {
                const Icon = f.icon;
                return (
                  <article key={f.title} className="p-5 rounded-2xl border border-[var(--color-border)] bg-surface-bg space-y-2.5">
                    <Icon className="w-6 h-6 text-brand-blue" aria-hidden="true" />
                    <h3 className="font-bold text-sm">{f.title}</h3>
                    <p className="text-xs text-ink-secondary leading-relaxed">{f.desc}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Educational Levels & Languages */}
        <section id="languages" className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid lg:grid-cols-2 gap-8">
          <div className="space-y-4">
            <h2 className="text-2xl font-bold">Supported Educational Pathways</h2>
            <p className="text-xs text-ink-secondary">
              Curriculum structures isolate subjects cleanly by stream. Sample lessons illustrate core disciplines; learners can also upload their own board or university textbooks.
            </p>
            <div className="space-y-2.5">
              {levels.map((l) => (
                <div key={l.title} className="card-surface p-4">
                  <div className="font-bold text-sm">{l.title}</div>
                  <div className="text-xs text-ink-secondary mt-0.5">{l.detail}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Accessibility & Language Preview */}
          <div id="accessibility" className="card-surface p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Eye className="w-5 h-5 text-brand-teal" /> Live Accessibility & Language Preview
              </h2>
              <ThemeSwitcher compact />
            </div>
            <p className="text-xs text-ink-secondary">
              Test font scaling, Light/Dark/High-Contrast themes, and Telugu/Hindi/English rendering right here before signing up.
            </p>
            <div>
              <label htmlFor="landing-font-preview" className="block text-xs font-semibold mb-1">
                Reading Size Preview: {previewScale}%
              </label>
              <input
                id="landing-font-preview"
                type="range"
                min={100}
                max={140}
                step={10}
                value={previewScale}
                onChange={(e) => setPreviewScale(Number(e.target.value))}
                className="w-full"
              />
            </div>
            <div
              className="p-4 rounded-xl border border-[var(--color-border)] bg-surface-muted space-y-2"
              style={{ fontSize: `${previewScale}%` }}
            >
              <div className="text-xs font-bold text-brand-blue flex items-center gap-1.5">
                <Globe2 className="w-4 h-4" /> Multilingual Terminology Preservation
              </div>
              <p className="text-sm">
                <strong>తెలుగు:</strong> సమీకరణం (Linear Equation) సాధనలో రెండు వైపులా సమాన చర్య చేయాలి.
              </p>
              <p className="text-sm">
                <strong>हिन्दी:</strong> डेटा स्ट्रक्चर में Stack LIFO (Last In, First Out) नियम का पालन करता है।
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs text-ink-secondary">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-muted">
                <Volume2 className="w-3.5 h-3.5" /> Web Speech Read-Aloud Check
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-muted">
                <Compass className="w-3.5 h-3.5" /> Full Keyboard Tab Order
              </span>
            </div>
          </div>
        </section>

        {/* Learning Philosophy */}
        <section id="philosophy" className="border-t border-[var(--color-border)] bg-surface-card py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
            <h2 className="text-2xl font-bold">Evidence-Based Learning Philosophy</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { name: 'Kaizen (Daily 1% Progress)', desc: 'Actionable micro-targets generated from yesterday’s actual weak topics.' },
                { name: 'Mastery-Based Learning', desc: 'Transparent 5-component estimator combining accuracy, Teach-Back clarity, retention, application, and consistency.' },
                { name: 'Shuhari Progression', desc: 'Advance from Shu (fundamentals) to Ha (application) and Ri (independent problem solving) only when demonstrated.' },
                { name: 'Spaced Repetition (SM-2)', desc: 'Schedules revision intervals dynamically before forgetting occurs.' },
              ].map((item) => (
                <div key={item.name} className="p-4 rounded-2xl border border-[var(--color-border)] bg-surface-bg space-y-1.5">
                  <div className="font-bold text-sm">{item.name}</div>
                  <p className="text-xs text-ink-secondary leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--color-border)] bg-surface-card py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-ink-secondary">
          <div className="flex items-center gap-2">
            <BookOpenCheck className="w-4 h-4 text-brand-teal" />
            <span>LearnEase AI — Adaptive, Multilingual & Accessible Learning</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-medium">
            <a href="#philosophy" className="hover:text-ink-main">About</a>
            <button type="button" onClick={() => setInfoModal('Documentation is stored in the project docs/ folder and API Swagger UI at /docs.')} className="hover:text-ink-main">
              Documentation
            </button>
            <button type="button" onClick={() => setInfoModal('Privacy: Student documents and chat histories are isolated per owner_id. Mentor visibility requires explicit student consent. Account deletion removes personal identifiers.')} className="hover:text-ink-main">
              Privacy
            </button>
            <button type="button" onClick={() => setInfoModal('Terms: Educational companion platform under MIT License. AI-suggested scores are formative aids, not high-stakes grades.')} className="hover:text-ink-main">
              Terms
            </button>
            <a href="#accessibility" className="hover:text-ink-main">Accessibility</a>
            <button type="button" onClick={() => setInfoModal('Contact: Reach out via GitHub Issues on srijaponnoju-sudo/LearnEase-AI.')} className="hover:text-ink-main">
              Contact
            </button>
            <a
              href="https://github.com/srijaponnoju-sudo/LearnEase-AI"
              target="_blank"
              rel="noreferrer"
              className="text-brand-blue hover:underline font-semibold"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>

      {infoModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="card-surface max-w-md w-full p-6 space-y-4">
            <h3 className="font-bold text-base">LearnEase AI Information</h3>
            <p className="text-sm text-ink-secondary leading-relaxed">{infoModal}</p>
            <button
              type="button"
              onClick={() => setInfoModal(null)}
              className="px-4 py-2 rounded-xl bg-brand-blue text-white text-xs font-semibold"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
