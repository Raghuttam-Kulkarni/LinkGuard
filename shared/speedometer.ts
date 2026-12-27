export type SpeedometerSeverity = 'Safe' | 'Low' | 'Medium' | 'High' | 'Critical';

const TIER: Record<SpeedometerSeverity, { className: string; label: string }> = {
  Safe: { className: 'low', label: 'LOW RISK · SAFE' },
  Low: { className: 'low', label: 'LOW RISK' },
  Medium: { className: 'suspicious', label: 'SUSPICIOUS' },
  High: { className: 'high', label: 'HIGH RISK' },
  Critical: { className: 'high', label: 'HIGH RISK · CRITICAL' },
};

/** Stable SVG markup shared by the web inspector and extension popup. */
export function speedometerMarkup(score: number, severity: SpeedometerSeverity): string {
  const percent = Math.round(Math.max(0, Math.min(100, Number.isFinite(score) ? score : 0)));
  const angle = percent * 1.8 - 90;
  const tier = TIER[severity];
  return `<div class="lg-speedometer lg-speedometer--${tier.className}" role="img" aria-label="${percent}% risk, ${tier.label}">
    <svg class="lg-speedometer__svg" viewBox="0 0 200 120" aria-hidden="true">
      <defs><linearGradient id="lg-speedometer-gradient" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#10b981"/><stop offset="52%" stop-color="#fbbf24"/><stop offset="100%" stop-color="#ef4444"/></linearGradient></defs>
      <path class="lg-speedometer__track" d="M 24 100 A 76 76 0 0 1 176 100"/>
      <path class="lg-speedometer__arc" d="M 24 100 A 76 76 0 0 1 176 100"/>
      <path class="lg-speedometer__tick" d="M24 100h9 M100 24v9 M176 100h-9"/>
      <g class="lg-speedometer__needle" style="--needle-angle:${angle}deg"><path d="M100 100 L100 35"/><circle cx="100" cy="100" r="5"/></g>
    </svg>
    <div class="lg-speedometer__reading"><strong>${percent}% RISK</strong><span>${tier.label}</span></div>
  </div>`;
}
