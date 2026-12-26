import type { Severity } from '@linkguard/core';

const COLORS: Record<Severity, string> = { Safe: '#10b981', Low: '#60a5fa', Medium: '#f59e0b', High: '#f97316', Critical: '#ef4444' };

export function RiskBadge({ score, severity }: { score: number; severity: Severity }) {
  const color = COLORS[severity];
  const circumference = 2 * Math.PI * 24;
  return (
    <div className="relative h-[76px] w-[76px] shrink-0 p-1" role="img" aria-label={`Risk score ${score} out of 100, ${severity}`}>
      <svg className="h-full w-full -rotate-90 overflow-visible" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="24" fill="none" stroke="var(--gauge-track)" strokeWidth="4" />
        <circle cx="32" cy="32" r="24" fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - Math.max(0, Math.min(100, score)) / 100)} />
      </svg>
      <span className="absolute inset-1 flex flex-col items-center justify-center"><strong className="text-base leading-none" style={{ color }}>{score}</strong><small className="mt-1 text-[8px] leading-none text-slate-500">/ 100</small></span>
    </div>
  );
}
