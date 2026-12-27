/**
 * LinkGuard Local — Content Script.
 *
 * Runs in the context of web pages. Inspects anchor links for risk and
 * provides an "allow-once" confirmation dialog for risky links. When the
 * user clicks a risky link, the content script shows an in-page modal with
 * the URL and reasons, then:
 *   - "Open anyway": navigates (same tab or new tab depending on how the
 *     link was clicked).
 *   - "Go back": dismisses the dialog; nothing opens, no blank tab left.
 *
 * Content scripts cannot use chrome.tabs, so same-tab navigation is done
 * via window.location.href and new-tab navigation is delegated to the
 * background service worker via chrome.runtime.sendMessage.
 *
 * Zero-network: all scanning is done locally. The content script is
 * self-contained (no @linkguard/core import) so dist/content.js has no
 * top-level `import` statements or `./chunks/` dependencies.
 */

// Threshold above which a link is considered risky and requires confirmation.
// Scores > 20 trigger the warning overlay; scores <= 20 pass through normally.
const RISK_THRESHOLD = 20;

const PUNYCODE_PREFIX = 'xn--';
const HIGH_ABUSE_TLDS = new Set([
  'xyz', 'top', 'club', 'loan', 'work', 'win', 'bid', 'date', 'review',
  'country', 'streaming', 'download', 'cf', 'ga', 'gq', 'ml', 'tk', 'buzz',
  'kim', 'asia', 'monster', 'rest',
]);
const URL_SHORTENERS = new Set([
  'bit.ly', 'bitly.com', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'buff.ly',
  'rebrand.ly', 'cutt.ly', 'shorturl.at', 'tiny.cc', 'is.gd', 't.ly', 'rb.gy',
  's.id', 'cli.re', 'tr.im',
]);
const DEFAULT_PORTS: Record<string, number> = { http: 80, https: 443 };

interface RuleResult {
  name: string;
  weight: number;
  triggered: boolean;
  detail?: string;
}

function parseURL(input: string): {
  scheme: string;
  host: string;
  port: string | undefined;
  username: string | undefined;
} | null {
  try {
    const url = new URL(input);
    return {
      scheme: url.protocol.replace(/:$/, '').toLowerCase(),
      host: url.hostname,
      port: url.port || undefined,
      username: url.username || undefined,
    };
  } catch {
    return null;
  }
}

function runHeuristics(parsed: {
  scheme: string;
  host: string;
  port: string | undefined;
  username: string | undefined;
}): RuleResult[] {
  const rules: RuleResult[] = [];

  // 1. Homograph / Punycode (xn--)
  const homograph = parsed.host.toLowerCase().includes(PUNYCODE_PREFIX);
  rules.push({
    name: 'Homograph / Punycode (xn--)',
    weight: 40,
    triggered: homograph,
    detail: homograph ? 'Domain uses punycode (xn--), possible IDN homograph spoof of a brand' : undefined,
  });

  // 2. @ credential trick
  const atCred = parsed.username !== undefined;
  rules.push({
    name: '@ Credential Trick',
    weight: 50,
    triggered: atCred,
    detail: atCred ? 'Credentials before @; the browser connects to the host after @' : undefined,
  });

  // 3. IP-as-host (raw IPv4)
  const ipv4Re =
    /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])$/;
  const maxIPv4Decimal = 4294967295;
  const ipHost =
    ipv4Re.test(parsed.host) ||
    (/^\d+$/.test(parsed.host) && Number(parsed.host) <= maxIPv4Decimal) ||
    /^0[xX][0-9a-fA-F]+$/.test(parsed.host) ||
    /^0[0-7]+$/.test(parsed.host);
  rules.push({
    name: 'IP-as-Host',
    weight: 20,
    triggered: ipHost,
    detail: ipHost ? `Host is a raw IP address or numeric IP encoding: ${parsed.host}` : undefined,
  });

  // 4. Non-standard ports
  let portTriggered = false;
  let portDetail: string | undefined;
  if (parsed.port) {
    const port = Number(parsed.port);
    const expected = DEFAULT_PORTS[parsed.scheme];
    portTriggered =
      Number.isFinite(port) && port !== (expected ?? 80) && port !== 80 && port !== 443;
    portDetail = portTriggered ? `Unusual port ${parsed.port} for scheme ${parsed.scheme}` : undefined;
  }
  rules.push({ name: 'Non-Standard Port', weight: 10, triggered: portTriggered, detail: portDetail });

  // 5. URL shortener
  const hostLower = parsed.host.toLowerCase();
  const shortener =
    URL_SHORTENERS.has(hostLower) ||
    [...URL_SHORTENERS].some((s) => hostLower.endsWith('.' + s));
  rules.push({
    name: 'URL Shortener',
    weight: 15,
    triggered: shortener,
    detail: shortener ? 'Shortened link hides the true destination' : undefined,
  });

  // 6. High-abuse TLD
  const labels = parsed.host.split('.').filter((l) => l !== '');
  const tld = labels[labels.length - 1]?.toLowerCase();
  const tldAbuse = tld !== undefined && HIGH_ABUSE_TLDS.has(tld);
  rules.push({
    name: 'High-Abuse TLD',
    weight: 10,
    triggered: tldAbuse,
    detail: tldAbuse ? `TLD .${tld} is frequently abused` : undefined,
  });

  return rules;
}

function scanURL(input: string): {
  score: number;
  safe: boolean;
  triggered: RuleResult[];
} {
  const parsed = parseURL(input);
  if (!parsed) return { score: 0, safe: true, triggered: [] };

  const rules = runHeuristics(parsed);
  const triggered = rules.filter((r) => r.triggered);
  const score = Math.min(100, Math.max(0, triggered.reduce((sum, r) => sum + r.weight, 0)));
  return { score, safe: score < 20, triggered };
}

/**
 * Inline CSS for the risk dialog — matte, low-glow cybersecurity aesthetic.
 * Injected as a <style> element so the dialog is self-contained.
 */
const DIALOG_CSS = `
#lg-dialog-overlay {
  position: fixed;
  inset: 0;
  background: #0a0f18;
  z-index: 2147483647;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  overflow: hidden;
}
#lg-dialog-vignette {
  position: absolute;
  inset: -10%;
  z-index: 0;
  pointer-events: none;
  background: radial-gradient(800px circle at 50% 50%, rgba(15,19,32,0.35) 0%, rgba(10,15,24,0.0) 60%);
}
#lg-dialog-pcb {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  opacity: 0.30;
  overflow: hidden;
}
#lg-dialog-pcb line { stroke-width: 1.2; fill: none; }
#lg-dialog-pcb .pcb-h { stroke: #334155; opacity: 0.30; }
#lg-dialog-pcb .pcb-v { stroke: #8a6c4b; opacity: 0.28; }
#lg-dialog-pcb .pcb-d { stroke: #334155; stroke-width: 1; opacity: 0.25; }
#lg-dialog-pcb .pcb-pad { fill: none; stroke: #8a6c4b; stroke-width: 1; opacity: 0.35; }
#lg-dialog-decor {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  opacity: 0.10;
  overflow: hidden;
}
#lg-dialog-decor svg { fill: none; stroke: #334155; }
#lg-dialog-decor .barcode {
  top: 0;
  left: 0;
  width: 100%;
  height: 18px;
}
#lg-dialog-decor .qr {
  width: 60px;
  height: 60px;
}
#lg-dialog-decor .qr-1 {
  top: 70px;
  right: 70px;
}
#lg-dialog-decor .qr-2 {
  bottom: 70px;
  left: 70px;
}
#lg-dialog-decor .bracket {
  width: 60px;
  height: 60px;
}
#lg-dialog-decor .bracket-1 {
  top: 0;
  left: 0;
}
#lg-dialog-decor .bracket-2 {
  top: 0;
  right: 0;
}
#lg-dialog-decor .bracket-3 {
  bottom: 0;
  left: 0;
}
#lg-dialog-decor .bracket-4 {
  bottom: 0;
  right: 0;
}
#lg-dialog-card {
  position: relative;
  z-index: 20;
  width: min(520px, 92vw);
  max-height: 88vh;
  overflow-y: auto;
  background: #0d1320;
  border: 1px solid #1e293b;
  border-radius: 10px;
  box-shadow: 0 0 0 1px rgba(255,255,255,0.02), 0 8px 24px rgba(0,0,0,0.30);
  animation: lgRise 0.4s cubic-bezier(0.2,0,0,1) both;
}
@keyframes lgRise {
  from { opacity: 0; transform: translateY(12px) scale(0.99); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}
#lg-dialog-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 20px 20px 12px 20px;
  border-bottom: 1px solid #1e293b;
}
#lg-dialog-shield { width: 28px; height: 28px; flex-shrink: 0; }
#lg-dialog-shield path { fill: #ef4444; }
#lg-dialog-eyebrow {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #94a3b8;
  margin: 0;
}
#lg-dialog-eyebrow .dot { color: #ef4444; margin: 0 2px; }
#lg-dialog-score {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 20px 12px 20px;
  border-bottom: 1px solid #1e293b;
}
#lg-dialog-triangle { width: 18px; height: 18px; flex-shrink: 0; }
#lg-dialog-triangle path { fill: #ef4444; }
#lg-dialog-score-val {
  font-size: 30px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: #f8fafc;
  line-height: 1;
}
#lg-dialog-score-lbl {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #64748b;
}
#lg-dialog-sub {
  font-size: 11px;
  color: #94a3b8;
  margin-top: 4px;
}
#lg-dialog-url {
  padding: 16px 20px;
  border-bottom: 1px solid #1e293b;
}
#lg-dialog-url-row { display: flex; align-items: center; gap: 10px; }
#lg-dialog-url-icon { width: 16px; height: 16px; flex-shrink: 0; }
#lg-dialog-url-icon path, #lg-dialog-url-icon rect { fill: #94a3b8; }
#lg-dialog-url-val {
  flex: 1;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  color: #f8fafc;
  word-break: break-all;
  background: #070b12;
  border: 1px solid #1e293b;
  border-radius: 6px;
  padding: 9px 11px;
  min-height: 34px;
  display: flex;
  align-items: center;
}
#lg-dialog-signals { padding: 12px 20px 4px 20px; }
#lg-dialog-signals-title {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #64748b;
  margin: 0 0 10px 0;
}
#lg-dialog-signals-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 8px;
}
#lg-dialog-signal {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 11px;
  border-radius: 6px;
  background: rgba(15,19,32,0.3);
  border: 1px solid rgba(255,255,255,0.03);
}
#lg-dialog-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ef4444;
  box-shadow: none;
  flex-shrink: 0;
}
#lg-dialog-signal-name {
  font-weight: 600;
  font-size: 11px;
  color: #f8fafc;
}
#lg-dialog-signal-weight {
  margin-left: auto;
  font-size: 10px;
  font-weight: 700;
  color: #94a3b8;
  background: rgba(255,255,255,0.04);
  border-radius: 4px;
  padding: 1px 6px;
}
#lg-dialog-signal-detail {
  margin-top: 3px;
  font-size: 10px;
  color: #94a3b8;
  line-height: 1.4;
}
#lg-dialog-footer {
  display: flex;
  gap: 10px;
  padding: 16px 20px 20px 20px;
  border-top: 1px solid #1e293b;
}
#lg-dialog-btn {
  flex: 1;
  border: none;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
  padding: 10px 14px;
  transition: transform 0.1s ease, background 0.15s ease;
}
#lg-dialog-btn:active { transform: scale(0.98); }
#lg-dialog-btn-back {
  background: #0a0f18;
  color: #94a3b8;
  border: 1px solid #1e293b;
}
#lg-dialog-btn-back:hover { background: #101624; color: #f8fafc; border-color: #334155; }
#lg-dialog-btn-continue {
  background: #ef4444;
  color: #fff;
  box-shadow: none;
}
#lg-dialog-btn-continue:hover { background: #dc2626; }
`;

/**
 * Show a modal confirmation dialog for a risky link.
 * Resolves to `true` if the user chooses "Open anyway", `false` if "Go back".
 */
function showRiskDialog(url: string, triggered: RuleResult[]): Promise<boolean> {
  return new Promise((resolve) => {
    // Remove any existing dialog first.
    const existing = document.getElementById('lg-dialog-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'lg-dialog-overlay';

    const styleEl = document.createElement('style');
    styleEl.textContent = DIALOG_CSS;
    overlay.appendChild(styleEl);

    const vignette = document.createElement('div');
    vignette.id = 'lg-dialog-vignette';
    overlay.appendChild(vignette);

    const pcb = document.createElement('div');
    pcb.id = 'lg-dialog-pcb';
    pcb.innerHTML = `
      <svg viewBox="0 0 1000 700" width="100%" height="100%" preserveAspectRatio="none">
        <line class="pcb-h" x1="480" y1="60" x2="520" y2="0" />
        <line class="pcb-h" x1="440" y1="80" x2="560" y2="0" />
        <line class="pcb-h" x1="400" y1="100" x2="600" y2="0" />
        <line class="pcb-h" x1="350" y1="130" x2="650" y2="0" />
        <line class="pcb-h" x1="480" y1="640" x2="520" y2="700" />
        <line class="pcb-h" x1="440" y1="620" x2="560" y2="700" />
        <line class="pcb-h" x1="400" y1="600" x2="600" y2="700" />
        <line class="pcb-h" x1="350" y1="570" x2="650" y2="700" />
        <line class="pcb-v" x1="0" y1="340" x2="60" y2="300" />
        <line class="pcb-v" x1="0" y1="360" x2="60" y2="400" />
        <line class="pcb-v" x1="0" y1="320" x2="80" y2="280" />
        <line class="pcb-v" x1="0" y1="380" x2="80" y2="420" />
        <line class="pcb-v" x1="940" y1="340" x2="1000" y2="300" />
        <line class="pcb-v" x1="940" y1="360" x2="1000" y2="400" />
        <line class="pcb-v" x1="920" y1="320" x2="1000" y2="280" />
        <line class="pcb-v" x1="920" y1="380" x2="1000" y2="420" />
        <line class="pcb-d" x1="120" y1="120" x2="40" y2="40" />
        <line class="pcb-d" x1="880" y1="120" x2="960" y2="40" />
        <line class="pcb-d" x1="120" y1="580" x2="40" y2="660" />
        <line class="pcb-d" x1="880" y1="580" x2="960" y2="660" />
        <circle class="pcb-pad" cx="500" cy="350" r="2" />
        <circle class="pcb-pad" cx="180" cy="80" r="1.5" />
        <circle class="pcb-pad" cx="820" cy="80" r="1.5" />
        <circle class="pcb-pad" cx="180" cy="620" r="1.5" />
        <circle class="pcb-pad" cx="820" cy="620" r="1.5" />
      </svg>
    `;
    overlay.appendChild(pcb);

    const decor = document.createElement('div');
    decor.id = 'lg-dialog-decor';
    decor.innerHTML = `
      <svg class="barcode" viewBox="0 0 100 10" width="100%" height="18px" preserveAspectRatio="none">
        <rect x="0" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="4" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="8" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="12" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="16" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="20" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="24" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="28" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="32" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="36" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="40" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="44" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="48" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="52" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="56" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="60" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="64" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="68" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="72" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="76" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="80" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="84" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="88" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="92" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
        <rect x="96" y="0" width="2" height="10" stroke="currentColor" stroke-width="2" />
      </svg>
      <svg class="qr qr-1" viewBox="0 0 24 24" width="60px" height="60px">
        <rect x="2" y="2" width="6" height="6" stroke="currentColor" stroke-width="1.5" />
        <rect x="4" y="4" width="2" height="2" fill="currentColor" />
        <rect x="16" y="2" width="6" height="6" stroke="currentColor" stroke-width="1.5" />
        <rect x="18" y="4" width="2" height="2" fill="currentColor" />
        <rect x="2" y="16" width="6" height="6" stroke="currentColor" stroke-width="1.5" />
        <rect x="4" y="18" width="2" height="2" fill="currentColor" />
      </svg>
      <svg class="qr qr-2" viewBox="0 0 24 24" width="60px" height="60px">
        <rect x="2" y="2" width="6" height="6" stroke="currentColor" stroke-width="1.5" />
        <rect x="4" y="4" width="2" height="2" fill="currentColor" />
      </svg>
      <svg class="bracket bracket-1" viewBox="0 0 40 40" width="60px" height="60px">
        <path d="M10 2 L2 2 L2 10" />
        <path d="M30 2 L38 2 L38 10" />
      </svg>
      <svg class="bracket bracket-2" viewBox="0 0 40 40" width="60px" height="60px">
        <path d="M30 2 L38 2 L38 10" />
      </svg>
      <svg class="bracket bracket-3" viewBox="0 0 40 40" width="60px" height="60px">
        <path d="M10 38 L2 38 L2 30" />
        <path d="M30 38 L38 38 L38 30" />
      </svg>
      <svg class="bracket bracket-4" viewBox="0 0 40 40" width="60px" height="60px">
        <path d="M30 38 L38 38 L38 30" />
      </svg>
    `;
    overlay.appendChild(decor);

    const card = document.createElement('div');
    card.id = 'lg-dialog-card';
    overlay.appendChild(card);

    const header = document.createElement('header');
    header.id = 'lg-dialog-header';
    header.innerHTML = `
      <svg id="lg-dialog-shield" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5zm-1 15.28L11 13l-1 3.28-.14-.14C7.46 14.85 6 12.5 6 9c0-2.5 2-4.5 4.5-5.45V3.5c.67-.22 1.37-.34 2.1-.34s1.43.12 2.1.34v.55c2.5.95 4.5 2.95 4.5 5.45 0 3.5-1.46 5.85-3.86 7.28-.15.15-.35.14-.5.14z" />
      </svg>
      <p id="lg-dialog-eyebrow">LINKGUARD<span class="dot">·</span>LOCAL WARNING</p>
    `;
    card.appendChild(header);

    const score = triggered.reduce((sum, r) => sum + r.weight, 0);
    const clamped = Math.min(100, Math.max(0, score));

    const scoreRow = document.createElement('div');
    scoreRow.id = 'lg-dialog-score';
    scoreRow.innerHTML = `
      <svg id="lg-dialog-triangle" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M13.07 17.07l-1.69-1.69a1.09 1.09 0 0 0-1.76 0l-1.69 1.69a1.09 1.09 0 0 0 1.76 1.76l1.69-1.69a1.09 1.09 0 0 1 1.76 0l1.69 1.69a1.09 1.09 0 0 0 1.76 0l1.69-1.69a1.09 1.09 0 0 0 0-1.76z" />
      </svg>
      <span id="lg-dialog-score-val">${clamped}</span>
      <span id="lg-dialog-score-lbl">${clamped >= 60 ? '% RISK · CRITICAL' : clamped > 20 ? '% RISK · SUSPICIOUS' : '% RISK'}</span>
    `;
    const scoreSub = document.createElement('p');
    scoreSub.id = 'lg-dialog-sub';
    scoreSub.textContent = 'Heuristic scan — final destination scored locally.';
    card.appendChild(scoreRow);
    card.appendChild(scoreSub);

    const urlSection = document.createElement('div');
    urlSection.id = 'lg-dialog-url';
    urlSection.innerHTML = `
      <div id="lg-dialog-url-row">
        <svg id="lg-dialog-url-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 4h18v2H3V4zm0 2h18v2H3V6zm0 2h18v10H3V8z" />
          <circle cx="12" cy="16" r="2" fill="none" stroke="currentColor" stroke-width="2" />
          <path d="M12 14v2" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
        <div id="lg-dialog-url-val">${escapeHtml(url)}</div>
      </div>
    `;
    card.appendChild(urlSection);

    const signalsSection = document.createElement('div');
    signalsSection.id = 'lg-dialog-signals';
    const signalsTitle = document.createElement('p');
    signalsTitle.id = 'lg-dialog-signals-title';
    signalsTitle.textContent = 'Triggered Signals';
    signalsSection.appendChild(signalsTitle);

    const signalsList = document.createElement('ul');
    signalsList.id = 'lg-dialog-signals-list';
    if (triggered.length === 0) {
      const li = document.createElement('li');
      li.id = 'lg-dialog-signal';
      li.innerHTML = `
        <div id="lg-dialog-dot"></div>
        <div><div id="lg-dialog-signal-name">No specific signals</div><div id="lg-dialog-signal-detail">Link passed local heuristic screening.</div></div>
        <div id="lg-dialog-signal-weight">—</div>
      `;
      signalsList.appendChild(li);
    } else {
      const detailMap: Record<string, string> = {
        'Homograph / Punycode (xn--)': 'Domain uses punycode (xn--), possible IDN homograph spoof of a brand',
        '@ Credential Trick': 'Credentials before @; the browser connects to the host after @',
        '@ Credential Trick (domain-like userinfo)': 'Userinfo before @ looks like a domain; likely spoofing that domain',
        'IP-as-Host': 'Host is a raw IP address or numeric IP encoding',
        'Non-Standard Port': 'Unusual port for the URL scheme',
        'URL Shortener': 'Shortened link hides the true destination',
        'High-Abuse TLD': 'TLD is frequently abused',
        'Excessive Subdomains': 'Too many subdomains detected',
      };
      for (const rule of triggered) {
        const li = document.createElement('li');
        li.id = 'lg-dialog-signal';
        li.innerHTML = `
          <div id="lg-dialog-dot"></div>
          <div>
            <div id="lg-dialog-signal-name">${escapeHtml(rule.name)}</div>
            <div id="lg-dialog-signal-detail">${escapeHtml(detailMap[rule.name] || rule.detail || '')}</div>
          </div>
          <div id="lg-dialog-signal-weight">+pts</div>
        `;
        signalsList.appendChild(li);
      }
    }
    signalsSection.appendChild(signalsList);
    card.appendChild(signalsSection);

    const footer = document.createElement('footer');
    footer.id = 'lg-dialog-footer';
    footer.innerHTML = `
      <button id="lg-dialog-btn-back" class="lg-dialog-btn">Go Back <span>(Recommended)</span></button>
      <button id="lg-dialog-btn-continue" class="lg-dialog-btn">Continue Anyway</button>
    `;
    card.appendChild(footer);

    const goBack = document.getElementById('lg-dialog-btn-back') as HTMLButtonElement;
    const openAnyway = document.getElementById('lg-dialog-btn-continue') as HTMLButtonElement;

    goBack.onclick = () => {
      overlay.remove();
      resolve(false);
    };

    openAnyway.onclick = () => {
      overlay.remove();
      resolve(true);
    };

    // Escape key = Go back.
    overlay.tabIndex = -1;
    overlay.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        overlay.remove();
        resolve(false);
      }
    };
    overlay.addEventListener('keydown', onKey);

    (document.body || document.documentElement).appendChild(overlay);
  });
}

function escapeHtml(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Handle clicks on anchor links. If the link destination is risky, intercept
 * the navigation and show a confirmation dialog.
 *
 * Safe links (score < 40) pass through untouched. Risky links are always
 * intercepted regardless of click type (left, Ctrl/Shift/middle-click, or
 * target="_blank"), but the intended navigation target is preserved:
 *   - Normal click → same tab (window.location.href).
 *   - Modifier click or target="_blank" → new tab (delegated to background).
 */
function handleLinkClick(event: MouseEvent): void {
  const target = event.target as Element | null;
  const link = target?.closest('a[href]') as HTMLAnchorElement | null;
  if (!link || !link.href) return;

  // Skip non-http(s) links and same-page anchors.
  try {
    const url = new URL(link.href);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
    if (
      url.origin === window.location.origin &&
      url.pathname === window.location.pathname &&
      url.hash
    ) {
      return;
    }
  } catch {
    return;
  }

  const result = scanURL(link.href);
  if (result.safe || result.score <= RISK_THRESHOLD) return;

  // Intercept all clicks on risky links and confirm with the user.
  event.preventDefault();

  const openInNewTab =
    event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || link.target === '_blank';

  void showRiskDialog(link.href, result.triggered).then((confirmed) => {
    if (!confirmed) return; // "Go back" — nothing opens, no blank tab left.
    if (openInNewTab) {
      // Delegate new-tab opening to the background service worker.
      void chrome.runtime.sendMessage({ type: 'allow-once', url: link.href, openInNewTab: true });
    } else {
      // Same-tab navigation: navigate directly in the content script.
      window.location.href = link.href;
    }
  });
}

// Initialize
document.addEventListener('click', handleLinkClick);
