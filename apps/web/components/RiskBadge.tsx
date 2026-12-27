'use client';

import type { Severity } from '@linkguard/core';
import { speedometerMarkup } from '../../../shared/speedometer';

export function RiskBadge({ score, severity }: { score: number; severity: Severity }) {
  const markup = speedometerMarkup(score, severity);
  return <div className="speedometer-host" dangerouslySetInnerHTML={{ __html: markup }} />;
}
