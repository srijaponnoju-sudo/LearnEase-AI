import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FloatingTutorAgent } from '../components/FloatingTutorAgent';
import { ResourceVisualizer } from '../components/ResourceVisualizer';
import { AppProvider } from '../context/AppContext';
import { TRANSLATIONS } from '../i18n/translations';
import { AccessibilityPage } from '../pages/AccessibilityPage';
import { AuthPage } from '../pages/AuthPage';
import { DashboardPage } from '../pages/DashboardPage';
import { LandingPage } from '../pages/LandingPage';
import { OfflinePage } from '../pages/OfflinePage';
import { OnboardingPage } from '../pages/OnboardingPage';
import { SettingsPage } from '../pages/SettingsPage';
import { TutorPage } from '../pages/TutorPage';

describe('LearnEase AI Frontend Rehabilitation Tests', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = '';
    vi.restoreAllMocks();
  });

  it('renders public LandingPage with required navigation, hero heading, problem-solution, and GitHub link', () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <LandingPage />
        </MemoryRouter>
      </AppProvider>,
    );

    expect(
      screen.getByRole('heading', { name: /Understand in Your Language\. Learn at Your Pace\. Improve Every Day\./i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Start Learning/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explore How It Works/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /GitHub/i })).toHaveAttribute(
      'href',
      'https://github.com/srijaponnoju-sudo/LearnEase-AI',
    );
  });

  it('renders AuthPage with Light/Dark switcher, curriculum overview, and language selector', () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <AuthPage />
        </MemoryRouter>
      </AppProvider>,
    );

    expect(screen.getByText(/Understand in your language/i)).toBeInTheDocument();
    expect(screen.getByText(/Nursery to Class 10/i)).toBeInTheDocument();
    expect(screen.getAllByText(/B\.Tech Engineering/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /Dark/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Light/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    fireEvent.click(screen.getByRole('tab', { name: /Sign In/i }));
    expect(screen.queryByLabelText(/Full Name/i)).not.toBeInTheDocument();
  });

  it('renders persistent FloatingTutorAgent launcher and opens chat panel cleanly', async () => {
    vi.spyOn(window, 'fetch').mockResolvedValue(new Response(JSON.stringify([]), { status: 200 }));
    render(
      <AppProvider>
        <MemoryRouter>
          <FloatingTutorAgent />
        </MemoryRouter>
      </AppProvider>,
    );

    const launcher = screen.getByRole('button', { name: /Open LearnEase AI Tutor assistant/i });
    await act(async () => {
      fireEvent.click(launcher);
    });
    expect(screen.getByLabelText(/LearnEase AI Tutor floating assistant/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Select chat session/i)).toBeInTheDocument();
  });

  it('renders interactive Flashcards and Bilingual Glossary inside ResourceVisualizer instead of raw JSON', () => {
    render(
      <ResourceVisualizer
        resourceType="flashcards"
        title="Linear Equations Flashcards"
        content={{
          cards: [{ front: 'What is a linear equation?', back: 'An equation of degree 1 like ax + b = c.' }],
        }}
      />,
    );
    const cardBtn = screen.getByText(/What is a linear equation\?/i);
    fireEvent.click(cardBtn);
    expect(screen.getByText(/An equation of degree 1/i)).toBeInTheDocument();
  });

  it('contains complete Telugu, Hindi, and English navigation translations', () => {
    expect(TRANSLATIONS.te.nav.tutor).toContain('AI');
    expect(TRANSLATIONS.hi.nav.tutor).toContain('AI');
    expect(TRANSLATIONS.en.nav.tutor).toBe('AI Tutor');
    expect(Object.keys(TRANSLATIONS.te.nav)).toHaveLength(13);
    expect(Object.keys(TRANSLATIONS.hi.nav)).toHaveLength(13);
  });

  it('applies accessibility toggles (dark mode, high contrast, reduced motion) to documentElement', async () => {
    vi.spyOn(window, 'fetch').mockResolvedValue(new Response(JSON.stringify({}), { status: 401 }));
    render(
      <AppProvider>
        <MemoryRouter>
          <AccessibilityPage />
        </MemoryRouter>
      </AppProvider>,
    );

    await act(async () => {
      fireEvent.click(screen.getByLabelText(/Dark Theme/i));
      fireEvent.click(screen.getByLabelText(/High-Contrast Mode/i));
      fireEvent.click(screen.getByLabelText(/Reduced Motion/i));
    });

    await waitFor(() => {
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(document.documentElement.classList.contains('high-contrast')).toBe(true);
      expect(document.documentElement.classList.contains('reduced-motion')).toBe(true);
    });
  });

  it('renders Offline Learning status panel clearly when IndexedDB is unavailable in jsdom', async () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <OfflinePage />
        </MemoryRouter>
      </AppProvider>,
    );

    expect(screen.getByText(/PWA \+ IndexedDB/i)).toBeInTheDocument();
    expect(screen.getByText(/Connection State/i)).toBeInTheDocument();
    expect(screen.getByText(/Pending Sync Queue/i)).toBeInTheDocument();
  });

  it('supports Two-Path Universal Onboarding (Quick Start skip & Personalised Setup with Knowledge Level)', async () => {
    const fetchMock = vi.spyOn(window, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('/curriculum/catalog')) {
        return Promise.resolve(
          new Response(
            JSON.stringify([
              {
                stage_id: 'school_6_10',
                education_level_id: 'school_6_10',
                name: 'Class 6 to Class 10',
                boards: ['SSC'],
                branches: [{ branch_id: 'highschool_general', name: 'Secondary', subjects: ['Mathematics', 'Physics'] }],
              },
            ]),
            { status: 200 },
          ),
        );
      }
      if (url.includes('/profile/onboarding') && init?.method === 'PUT') {
        return Promise.resolve(
          new Response(
            JSON.stringify({ preferred_language: 'en', onboarding_completed: true, knowledge_level: 'start_from_zero' }),
            { status: 200 },
          ),
        );
      }
      return Promise.resolve(new Response(JSON.stringify({}), { status: 401 }));
    });

    render(
      <AppProvider>
        <MemoryRouter>
          <OnboardingPage />
        </MemoryRouter>
      </AppProvider>,
    );

    // Path A & Path B visible + Knowledge Level options
    expect(screen.getByRole('tab', { name: /Start Learning Immediately/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Personalise My Learning/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Start from Zero/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Let LearnEase assess my level/i })).toBeInTheDocument();

    // Test Quick Start "Skip Optional Questions & Enter Workspace"
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Skip Optional Questions & Enter Workspace/i }));
    });

    const putCall = fetchMock.mock.calls.find(([u, opt]) => String(u).includes('/profile/onboarding') && opt?.method === 'PUT');
    expect(putCall).toBeTruthy();
    const sentBody = JSON.parse(String(putCall?.[1]?.body || '{}'));
    expect(sentBody.onboarding_path).toBe('quick_start');
    expect(sentBody.education_level_id).toBeNull();
    expect(sentBody.diagnostic_skipped).toBe(true);

    // Switch to Path B -> check optional Learning Identity and optional Academic step
    await act(async () => {
      fireEvent.click(screen.getByRole('tab', { name: /Personalise My Learning/i }));
    });
    expect(screen.getByRole('button', { name: /Working professional/i })).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    });
    expect(screen.getByText(/Academic Background \(Optional\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Open \/ Self-Directed Mode Selected/i)).toBeInTheDocument();
  });

  it('renders Dashboard "What would you like to learn today?" prompt and topic suggestions', async () => {
    vi.spyOn(window, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('/analytics/overview')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              is_empty: true,
              summary: {
                documents_uploaded: 0,
                assessments_completed: 0,
                teach_backs_completed: 0,
                games_completed: 0,
                pending_study_tasks: 0,
                average_estimated_mastery: 0,
                weak_areas: [],
                strong_areas: [],
              },
              topic_mastery_chart: [],
            }),
            { status: 200 },
          ),
        );
      }
      if (url.includes('/gamification/summary')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({ xp: 0, level: 1, next_level_xp: 100, coins: 0, current_streak: 0, badges: [], daily_missions: [] }),
            { status: 200 },
          ),
        );
      }
      if (url.includes('/recommendations')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({ recommendations: [], kaizen: { weakest_topic: null, micro_target: 'Start learning today', trend_note: '' } }),
            { status: 200 },
          ),
        );
      }
      if (url.includes('/profile')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              preferred_name: 'Kiran',
              learner_identity: 'self_directed',
              education_level: null,
              subject_goal: 'Python programming',
              knowledge_level: 'start_from_zero',
              daily_study_minutes: 30,
              onboarding_path: 'quick_start',
            }),
            { status: 200 },
          ),
        );
      }
      if (url.includes('/revision/due') || url.includes('/documents')) {
        return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }));
      }
      return Promise.resolve(new Response(JSON.stringify({}), { status: 401 }));
    });

    render(
      <AppProvider>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </AppProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/What would you like to learn today\?/i)).toBeInTheDocument();
    });
    const suggestionBtn = screen.getByRole('button', { name: /I want to learn Python programming\./i });
    fireEvent.click(suggestionBtn);
    expect(screen.getByLabelText(/What would you like to learn today\?/i)).toHaveValue('I want to learn Python programming.');
  });

  it('renders TutorPage Agent workspace with structured lesson, inline practice, provider badge, and retry on error', async () => {
    let chatCalls = 0;
    let sessionMessages: unknown[] = [];
    vi.spyOn(window, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('/documents')) {
        return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }));
      }
      if (url.includes('/tutor/status')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({ live_available: false, active_mode: 'deterministic_fallback', operating_mode: 'deterministic_development', configured_providers: {} }),
            { status: 200 },
          ),
        );
      }
      if (url.includes('/agent/resume')) {
        return Promise.resolve(new Response(JSON.stringify({ has_history: false, resume_prompt: null }), { status: 200 }));
      }
      if (url.includes('/tutor/sessions')) {
        return Promise.resolve(
          new Response(
            JSON.stringify(
              sessionMessages.length
                ? [{ id: 10, title: 'Learn Python', document_id: null, document_title: null, subject: 'Computer Science', teaching_mode: 'patient', language: 'en', created_at: new Date().toISOString(), messages: sessionMessages }]
                : [],
            ),
            { status: 200 },
          ),
        );
      }
      if (url.includes('/agent/chat') && init?.method === 'POST') {
        chatCalls += 1;
        if (chatCalls === 1) {
          return Promise.resolve(new Response(JSON.stringify({ detail: 'Network glitch' }), { status: 500 }));
        }
        sessionMessages = [
          { id: 1, role: 'user', content: 'Learn Python', language: 'en', ai_mode: 'deterministic_fallback', evidence_status: 'evidence_available', abstained: false, citations: [] },
          {
            id: 2,
            role: 'assistant',
            content: 'Structured Python lesson',
            language: 'en',
            ai_mode: 'deterministic_fallback',
            evidence_status: 'ai_generated_example',
            abstained: false,
            citations: [],
            metadata: {
              intent: 'lesson_request',
              subject: 'Computer Science',
              topic: 'Python Programming',
              provider_mode: 'deterministic_development',
              grounding_source: 'general_knowledge',
              structured_lesson: {
                topic: 'Python Programming',
                subject: 'Computer Science',
                teaching_level: 'start_from_zero',
                difficulty_reason: 'Starting from absolute basics.',
                learning_objective: 'Write your first Python script.',
                introduction: 'Beginner friendly language.',
                prerequisites: ['Basic typing'],
                concept_explanation: 'Variables store data cleanly.',
                analogy: 'Labelled kitchen jar.',
                step_by_step: ['Create variable', 'Print output'],
                worked_examples: ['x = 5\nprint(x)'],
                visual_representation: 'Input -> Logic -> Output',
                summary: 'Variables & print basics.',
                next_recommended_lesson: 'Python Lists & Loops',
              },
              practice_questions: [
                { question_id: 'py-q1', subject: 'Computer Science', topic: 'Python Programming', difficulty: 1, question_type: 'short_answer', question_text: 'What prints x=5?', options: [], expected_answer: '5', hint: 'Check value of x', explanation: 'Prints 5.' },
              ],
              tools_used: [{ tool_name: 'generate_lesson', status: 'success', duration_ms: 4, summary: 'ok' }],
            },
          },
        ];
        return Promise.resolve(new Response(JSON.stringify({ session_id: 10 }), { status: 200 }));
      }
      return Promise.resolve(new Response(JSON.stringify({}), { status: 401 }));
    });

    render(
      <AppProvider>
        <MemoryRouter>
          <TutorPage />
        </MemoryRouter>
      </AppProvider>,
    );

    await waitFor(() => expect(screen.getByText(/Deterministic Dev Mode/i)).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText(/What would you like to learn today\?/i), { target: { value: 'Learn Python' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Send$/i }));
    });

    // First attempt fails -> honest error + Retry button
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    });

    // Retry succeeds -> renders structured lesson card, tools badge & inline practice check
    await waitFor(() => expect(screen.getByRole('heading', { name: /Python Programming/i })).toBeInTheDocument());
    expect(screen.getByText(/Write your first Python script\./i)).toBeInTheDocument();
    expect(screen.getByText(/Quick Knowledge Check/i)).toBeInTheDocument();
    expect(screen.getByText(/generate_lesson/i)).toBeInTheDocument();
  });

  it('renders SettingsPage AI operating mode, health check, and persistent learning memory manager', async () => {
    vi.spyOn(window, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('/profile')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              preferred_name: 'Srija',
              preferred_language: 'te',
              additional_languages: ['en'],
              learner_identity: 'self_directed',
              education_level_id: null,
              education_level: null,
              subject_goal: 'Python',
              topics_of_interest: ['Python'],
              reading_complexity: 'beginner',
              learning_pace: 'moderate',
              knowledge_level: 'start_from_zero',
              teaching_preferences: ['simple_explanations'],
              daily_study_minutes: 30,
              local_context_preference: 'everyday_life',
            }),
            { status: 200 },
          ),
        );
      }
      if (url.includes('/tutor/status')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              active_mode: 'deterministic_fallback',
              operating_mode: 'deterministic_development',
              configured_providers: { gemini: false, groq: false, openai_compatible: false, local_llm: false },
              models: { gemini: 'gemini-2.0-flash' },
              configuration_hint: 'Set an API key in .env for live AI.',
            }),
            { status: 200 },
          ),
        );
      }
      if (url.includes('/agent/memory')) {
        return Promise.resolve(
          new Response(
            JSON.stringify([
              { id: 1, memory_type: 'goal', subject: 'Computer Science', topic: 'Python', memory_key: 'goal:py', memory_value: 'Learn Python from zero', confidence: 0.8 },
            ]),
            { status: 200 },
          ),
        );
      }
      return Promise.resolve(new Response(JSON.stringify({}), { status: 401 }));
    });

    render(
      <AppProvider>
        <MemoryRouter>
          <SettingsPage />
        </MemoryRouter>
      </AppProvider>,
    );

    await waitFor(() => expect(screen.getByText(/deterministic development/i)).toBeInTheDocument());
    expect(screen.getByText(/Run Health Check/i)).toBeInTheDocument();
    expect(screen.getByText(/Persistent Learning Memory \(1\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Learn Python from zero/i)).toBeInTheDocument();
  });
});
