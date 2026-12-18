import React from 'react';

interface StatRingProps {
  value: number; // 0 to 100
  label: string;
  sublabel?: string;
  color?: string;
  size?: number;
}

export const StatRing: React.FC<StatRingProps> = ({
  value,
  label,
  sublabel,
  color = 'var(--color-teal)',
  size = 76,
}) => {
  const clamped = Math.min(100, Math.max(0, value));
  const strokeWidth = 7;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex items-center gap-3.5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" role="img" aria-label={`${label}: ${clamped}%`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--color-border)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center text-sm font-bold">
          {Math.round(clamped)}%
        </div>
      </div>
      <div className="min-w-0">
        <div className="font-bold text-sm truncate">{label}</div>
        {sublabel && <div className="text-xs text-ink-secondary mt-0.5">{sublabel}</div>}
      </div>
    </div>
  );
};
