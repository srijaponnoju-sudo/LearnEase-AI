import React from 'react';
import { Contrast, Moon, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ThemeSwitcher: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { a11y, updateA11y } = useApp();

  return (
    <div
      className="inline-flex items-center p-1 rounded-xl border border-[var(--color-border)] bg-surface-muted gap-0.5"
      role="group"
      aria-label="Theme mode selector"
    >
      <button
        type="button"
        onClick={() => void updateA11y({ dark_mode: false })}
        aria-pressed={!a11y.dark_mode}
        title="Light Mode"
        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
          !a11y.dark_mode
            ? 'bg-surface-card text-ink-main shadow-sm'
            : 'text-ink-secondary hover:text-ink-main'
        }`}
      >
        <Sun className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
        {!compact && <span>Light</span>}
      </button>

      <button
        type="button"
        onClick={() => void updateA11y({ dark_mode: true })}
        aria-pressed={a11y.dark_mode}
        title="Dark Mode"
        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
          a11y.dark_mode
            ? 'bg-surface-card text-ink-main shadow-sm'
            : 'text-ink-secondary hover:text-ink-main'
        }`}
      >
        <Moon className="w-3.5 h-3.5 text-brand-blue" aria-hidden="true" />
        {!compact && <span>Dark</span>}
      </button>

      <button
        type="button"
        onClick={() => void updateA11y({ high_contrast: !a11y.high_contrast })}
        aria-pressed={a11y.high_contrast}
        title="Toggle High Contrast"
        className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
          a11y.high_contrast
            ? 'bg-brand-navy text-white shadow-sm'
            : 'text-ink-secondary hover:text-ink-main'
        }`}
      >
        <Contrast className="w-3.5 h-3.5" aria-hidden="true" />
        {!compact && <span className="hidden sm:inline">Contrast</span>}
      </button>
    </div>
  );
};
