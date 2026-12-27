/**
 * LinkGuard Local — extension popup.
 *
 * - Shows the "Local-Only Mode: ON" badge.
 * - Lets the user paste any URL to run analyzeUrl()/scanURL() from @linkguard/core.
 * - Displays the last right-clicked link or decoded QR result with risk score
 *   (0-100), severity badge (Safe to Critical), evidence items, cleaned URL,
 *   and a one-click copy defanged URL button.
 */

import { scanURL, type ScanResult } from '@linkguard/core'
import { speedometerMarkup } from '../../../shared/speedometer'

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

/**
 * Hosted web app URL opened by the "Open Full Inspector" link in the popup
 * footer. Replace with your deployed domain (e.g. your Vercel URL).
 *
 * The inspected URL is deliberately NOT appended — preserving zero-leak
 * privacy: no inspected URL is sent to the web app.
 */
const WEB_APP_URL = 'https://link-guard-six-flame.vercel.app/'

// ---------------------------------------------------------------------------
// Elements
// ---------------------------------------------------------------------------

const urlInput = document.getElementById('url-input') as HTMLTextAreaElement
const scanBtn = document.getElementById('scan-btn') as HTMLButtonElement
const clearBtn = document.getElementById('clear-btn') as HTMLButtonElement
const resultCard = document.getElementById('result-card') as HTMLElement
const emptyState = document.getElementById('empty-state') as HTMLElement
const sourceBadge = document.getElementById('source-badge') as HTMLElement
const scoreEl = document.getElementById('score') as HTMLElement
const speedometerEl = document.getElementById('speedometer') as HTMLElement
const severityEl = document.getElementById('severity') as HTMLElement
const evidenceList = document.getElementById('evidence-list') as HTMLElement
const cleanedUrlEl = document.getElementById('cleaned-url') as HTMLElement
const defangedUrlEl = document.getElementById('defanged-url') as HTMLElement
const copyDefangedBtn = document.getElementById('copy-defanged') as HTMLButtonElement
const lastSourceEl = document.getElementById('last-source') as HTMLElement
const openInspectorBtn = document.getElementById(
  'open-inspector',
) as HTMLAnchorElement

const STORAGE_KEY = 'linkguard:lastResult'

interface StoredResult {
  source: 'link' | 'qr' | 'manual'
  input: string
  result?: ScanResult
  qrData?: string
  timestamp: number
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }
    return map[c] ?? c
  })
}

function severityClass(severity: ScanResult['severity']): string {
  return `severity ${severity}`
}

function render(stored: StoredResult): void {
  const { source, input, result, qrData } = stored

  // Determine what to show in the source badge.
  const sourceLabel =
    source === 'link'
      ? 'Last right-clicked link'
      : source === 'qr'
        ? 'Last decoded QR'
        : 'Last scanned URL'
  sourceBadge.textContent = sourceLabel

  // Resolve the scan result. If we already have one (link/manual), reuse it.
  // If this came from a QR decode, scan the decoded data now.
  let scanResult: ScanResult
  let displayInput = input
  if (result) {
    scanResult = result
  } else if (qrData) {
    scanResult = scanURL(qrData)
    displayInput = qrData
  } else {
    scanResult = scanURL(input)
    displayInput = input
  }

  // Score + severity
  scoreEl.textContent = `${scanResult.score} / 100`
  speedometerEl.innerHTML = speedometerMarkup(scanResult.score, scanResult.severity)
  severityEl.textContent = scanResult.severity
  severityEl.className = severityClass(scanResult.severity)

  // Evidence items
  evidenceList.innerHTML = ''
  for (const rule of scanResult.rules) {
    const div = document.createElement('div')
    div.className = `evidence-item${rule.triggered ? ' triggered' : ''}`
    const detailHtml = rule.triggered && rule.detail
      ? `<div class="detail">${escapeHtml(rule.detail)}</div>`
      : ''
    div.innerHTML = `
      <span class="dot"></span>
      <div>
        <div class="name">${escapeHtml(rule.name)}</div>
        ${detailHtml}
      </div>
      <span class="weight">${rule.triggered ? '+' + rule.weight : '—'}</span>
    `
    evidenceList.appendChild(div)
  }

  // URLs
  cleanedUrlEl.textContent = scanResult.redirectUnwrapped.url || scanResult.normalized
  defangedUrlEl.textContent = scanResult.refanged

  lastSourceEl.textContent = `${sourceLabel} · ${escapeHtml(displayInput)}`

  resultCard.style.display = 'block'
  emptyState.style.display = 'none'
}

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------

async function loadLast(): Promise<void> {
  const data = await chrome.storage.local.get(STORAGE_KEY)
  const stored: StoredResult | undefined = data[STORAGE_KEY]
  if (!stored) return
  render(stored)
}

async function storeAndScan(input: string): Promise<void> {
  const result = scanURL(input)
  await chrome.storage.local.set({
    [STORAGE_KEY]: { source: 'manual', input, result, timestamp: Date.now() },
  })
  render({ source: 'manual', input, result, timestamp: Date.now() })
}

// ---------------------------------------------------------------------------
// Event handlers
// ---------------------------------------------------------------------------

scanBtn.addEventListener('click', () => {
  const v = urlInput.value.trim()
  if (v) void storeAndScan(v)
})

urlInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    const v = urlInput.value.trim()
    if (v) void storeAndScan(v)
  }
})

clearBtn.addEventListener('click', () => {
  urlInput.value = ''
})

copyDefangedBtn.addEventListener('click', async () => {
  const text = defangedUrlEl.textContent?.trim()
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
    const original = copyDefangedBtn.textContent
    copyDefangedBtn.textContent = 'Copied!'
    setTimeout(() => {
      copyDefangedBtn.textContent = original
    }, 1500)
  } catch {
    // Clipboard access denied — silently ignore.
  }
})

// ---------------------------------------------------------------------------
// "Open Full Inspector" — opens the hosted web app in a new tab without
// appending the inspected URL (zero-leak privacy).
// ---------------------------------------------------------------------------

async function openFullInspector(): Promise<void> {
  try {
    // chrome.tabs.create does not require the "tabs" permission; it only
    // opens a tab — we never read inspected-tab properties here.
    await chrome.tabs.create({ url: WEB_APP_URL })
  } catch {
    // Fallback for browsers/versions where tabs.create is unavailable.
    window.open(WEB_APP_URL, '_blank')
  }
}

openInspectorBtn.addEventListener('click', (e) => {
  e.preventDefault()
  void openFullInspector()
})

// Initialize
void loadLast()
