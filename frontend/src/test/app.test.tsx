import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '../context/AppContext';
import { AccessibilityPage } from '../pages/AccessibilityPage';
import { AuthPage } from '../pages/AuthPage';
import { OfflinePage } from '../pages/OfflinePage';
import { TRANSLATIONS } from '../i18n/translations';

describe('LearnEase AI Frontend Tests', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = '';
    vi.restoreAllMocks();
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
    expect(screen.getByLabelText(/Choose welcome language/i)).toBeInTheDocument();

    // Switch between Dark and Light mode right from AuthPage
    fireEvent.click(screen.getByRole('button', { name: /Dark/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Light/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    fireEvent.click(screen.getByRole('tab', { name: /Sign In/i }));
    expect(screen.queryByLabelText(/Full Name/i)).not.toBeInTheDocument();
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
});
