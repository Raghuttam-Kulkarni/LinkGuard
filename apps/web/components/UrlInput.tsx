'use client';

import { useCallback, useState } from 'react';

export interface SampleLink {
  label: string;
  value: string;
}

export function UrlInput({
  onScan,
  samples,
}: {
  onScan: (value: string) => void;
  samples: readonly SampleLink[];
}) {
  const [value, setValue] = useState('');

  const handleScan = useCallback(() => {
    const trimmed = value.trim();
    if (trimmed) onScan(trimmed);
  }, [value, onScan]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleScan();
      }
    },
    [handleScan]
  );

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4">
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
          URL / defanged link
        </label>
        <textarea
          id="url-input"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={3}
          className="w-full text-sm font-mono text-slate-900 rounded-lg border border-slate-300 p-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors"
          placeholder="Paste a URL here, e.g. https://example.com/?utm_source=x&id=123
or a defanged link like hxxps://evil[.]com"
          spellCheck={false}
          autoComplete="off"
        />
      </div>
      <div className="flex flex-wrap items-end gap-3 mb-4">
        <button
          onClick={handleScan}
          disabled={!value.trim()}
          className="flex-1 md:flex-auto rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-50 disabled:pointer-events-none transition-colors"
        >
          Scan link
        </button>
        <button
          onClick={() => setValue('')}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-50 transition-colors"
          title="Clear input"
        >
          Clear
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Try a sample:
        </span>
        {samples.map((sample) => (
          <button
            key={sample.label}
            onClick={() => setValue(sample.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            {sample.label}
          </button>
        ))}
      </div>
    </section>
  );
}
