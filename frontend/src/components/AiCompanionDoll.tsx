import React from 'react';

export type DollState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'celebrating';

interface AiCompanionDollProps {
  state: DollState;
  size?: number;
}

export const AiCompanionDoll: React.FC<AiCompanionDollProps> = ({ state, size = 44 }) => {
  const ringClass =
    state === 'listening'
      ? 'ring-4 ring-teal-400/60'
      : state === 'speaking'
      ? 'ring-4 ring-blue-400/60'
      : state === 'thinking'
      ? 'ring-4 ring-amber-400/60'
      : '';

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 transition-shadow ${ringClass} ${
        state === 'idle' || state === 'speaking' ? 'doll-float' : ''
      }`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" width={size} height={size} className="overflow-visible">
        {/* Graduation / Smart Spark Antenna */}
        <line x1="32" y1="6" x2="32" y2="14" stroke="#14B8A6" strokeWidth="3" strokeLinecap="round" />
        <circle
          cx="32"
          cy="5"
          r="4"
          fill={state === 'thinking' ? '#F59E0B' : state === 'listening' ? '#14B8A6' : '#3B82F6'}
        />

        {/* Headphones / Ears */}
        <rect x="6" y="26" width="7" height="14" rx="3.5" fill="#1E3A8A" />
        <rect x="51" y="26" width="7" height="14" rx="3.5" fill="#1E3A8A" />

        {/* Friendly Doll Head */}
        <rect x="11" y="13" width="42" height="40" rx="18" fill="#EFF6FF" stroke="#2563EB" strokeWidth="2.5" />

        {/* Face Visor */}
        <rect x="16" y="21" width="32" height="22" rx="10" fill="#0F172A" />

        {/* Expressive Eyes */}
        {state === 'celebrating' ? (
          <>
            <path d="M21 31 Q24 27 27 31" stroke="#38BDF8" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <path d="M37 31 Q40 27 43 31" stroke="#38BDF8" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle
              cx="24"
              cy={state === 'thinking' ? 28 : 30}
              r={state === 'listening' ? 3.5 : 3}
              fill="#38BDF8"
              className={state === 'idle' ? 'doll-blink' : ''}
            />
            <circle
              cx="40"
              cy={state === 'thinking' ? 28 : 30}
              r={state === 'listening' ? 3.5 : 3}
              fill="#38BDF8"
              className={state === 'idle' ? 'doll-blink' : ''}
            />
          </>
        )}

        {/* Animated Mouth */}
        {state === 'speaking' ? (
          <ellipse cx="32" cy="37" rx="4.5" ry="3" fill="#2DD4BF" className="doll-talk" />
        ) : state === 'thinking' ? (
          <circle cx="32" cy="37" r="2.2" fill="#FBBF24" />
        ) : (
          <path d="M26 36 Q32 41 38 36" stroke="#2DD4BF" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        )}

        {/* Waving Hand when Celebrating or Listening */}
        {(state === 'celebrating' || state === 'listening') && (
          <circle cx="57" cy="46" r="4.5" fill="#3B82F6" stroke="#FFFFFF" strokeWidth="1.5" />
        )}
      </svg>
    </div>
  );
};
