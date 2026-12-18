import React from 'react';
import { Accessibility, Volume2 } from 'lucide-react';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { useApp } from '../context/AppContext';
import { getSpeechCapabilities, speakText } from '../lib/speech';

export const AccessibilityPage: React.FC = () => {
  const { a11y, updateA11y, language, notify, t } = useApp();
  const caps = getSpeechCapabilities();

  const toggle = (key: keyof typeof a11y, value: boolean | number) => {
    void updateA11y({ [key]: value });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Accessibility className="w-6 h-6 text-brand-blue" /> {t.nav.accessibility}
          </h1>
          <p className="text-sm text-ink-secondary">
            WCAG 2.2 AA-oriented visual, reading, hearing, motor, and cognitive comfort settings applied across every module.
          </p>
        </div>
        <ThemeSwitcher />
      </div>

      <section className="card-surface p-6 space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          {(
            [
              ['dark_mode', 'Dark Theme (Complete Dark Mode UI)'],
              ['high_contrast', 'High-Contrast Mode'],
              ['larger_fonts', 'Larger Fonts (>= 120%)'],
              ['reduced_motion', 'Reduced Motion (Disable transitions)'],
              ['simplified_reading_mode', 'Simplified Reading Mode (Calm measure)'],
              ['screen_reader_friendly', 'Screen-Reader Landmarks & Labels'],
              ['captions', 'Captions & Transcripts Priority'],
              ['text_to_speech', 'Prefer Read-Aloud Controls'],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center justify-between p-3.5 rounded-xl border border-[var(--color-border)] bg-surface-muted/40 cursor-pointer"
            >
              <span className="text-sm font-medium">{label}</span>
              <input
                type="checkbox"
                checked={Boolean(a11y[key])}
                onChange={(e) => toggle(key, e.target.checked)}
                className="w-5 h-5"
              />
            </label>
          ))}
        </div>

        <div className="space-y-3 pt-2 border-t border-[var(--color-border)]">
          <div>
            <label htmlFor="font-scale-range" className="block text-sm font-medium mb-1">
              Font Size Scale: <strong>{a11y.font_scale}%</strong>
            </label>
            <input
              id="font-scale-range"
              type="range"
              min={100}
              max={150}
              step={5}
              value={a11y.font_scale}
              onChange={(e) => toggle('font_scale', Number(e.target.value))}
              className="w-full"
            />
          </div>

          <div>
            <label htmlFor="line-spacing-range" className="block text-sm font-medium mb-1">
              Comfortable Line Spacing: <strong>{a11y.line_spacing.toFixed(1)}</strong>
            </label>
            <input
              id="line-spacing-range"
              type="range"
              min={1.4}
              max={2.2}
              step={0.1}
              value={a11y.line_spacing}
              onChange={(e) => toggle('line_spacing', Number(e.target.value))}
              className="w-full"
            />
          </div>
        </div>
      </section>

      <section className="card-surface p-5 space-y-3">
        <h2 className="font-bold text-base">Browser Speech Hardware Status</h2>
        <div className="text-sm space-y-1">
          <div>
            Text-to-Speech (Read Aloud):{' '}
            <strong>{caps.ttsSupported ? 'Supported in this browser' : 'Not supported in this browser'}</strong>
          </div>
          <div>
            Speech-to-Text (Voice Questions):{' '}
            <strong>{caps.sttSupported ? 'Supported in this browser' : 'Not supported in this browser (typing fallback ready)'}</strong>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            const ok = speakText(
              language === 'te'
                ? 'లర్న్‌ఈజ్ ఏఐకి స్వాగతం. మీ భాషలో సులభంగా నేర్చుకోండి.'
                : 'Welcome to LearnEase AI. Understand in your language and learn at your pace.',
              language,
            );
            if (!ok) notify('Browser Text-to-Speech is unavailable here.', 'warning');
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-blue text-white text-sm font-semibold"
        >
          <Volume2 className="w-4 h-4" /> Test Read Aloud
        </button>
      </section>
    </div>
  );
};
