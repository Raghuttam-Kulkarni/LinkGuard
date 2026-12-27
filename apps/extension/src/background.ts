/**
 * LinkGuard Local — Manifest V3 service worker.
 *
 * Registers two right-click context menus:
 *   1. "Inspect link with LinkGuard Local"  (contexts: ["link"])
 *   2. "Decode QR with LinkGuard Local"     (contexts: ["image"])
 *
 * Scans URLs 100% locally via @linkguard/core, persists the last result to
 * chrome.storage.local, and opens the extension popup (without navigating to
 * the target link). QR images are decoded on an HTML5 canvas inside an
 * offscreen document because service workers have no DOM/canvas access.
 */

import { scanURL, type ScanResult } from '@linkguard/core'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'linkguard:lastResult'
const OFFSCREEN_PATH = '/offscreen.html'

const MENU_INSPECT_LINK = 'linkguard:inspect-link'
const MENU_DECODE_QR = 'linkguard:decode-qr'

// Threshold above which a link is considered risky and requires confirmation.
// Scores > 20 trigger the warning; scores <= 20 pass through normally.
const RISK_THRESHOLD = 20

function severityFor(score: number): 'Safe' | 'Low' | 'Medium' | 'High' | 'Critical' {
  if (score >= 80) return 'Critical'
  if (score >= 60) return 'High'
  if (score >= 40) return 'Medium'
  if (score >= 20) return 'Low'
  return 'Safe'
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type ResultSource = 'link' | 'qr' | 'manual'

interface LastResult {
  source: ResultSource
  input: string
  result?: ScanResult
  qrData?: string
  timestamp: number
}

// ---------------------------------------------------------------------------
// Offscreen document bridge (service worker <-> offscreen canvas)
// ---------------------------------------------------------------------------

/** Port to the live offscreen document, if one is open. */
let offscreenPort: chrome.runtime.Port | null = null

/** Image URL waiting to be decoded once the offscreen port connects. */
let pendingQrImage: string | null = null

/**
 * Save the last inspected/decoded result to chrome.storage.local so the popup
 * can render it without re-scanning.
 */
async function saveLastResult(payload: Omit<LastResult, 'timestamp'>): Promise<void> {
  await chrome.storage.local.set({
    [STORAGE_KEY]: { ...payload, timestamp: Date.now() },
  })
}

/** Open (or focus) the extension popup without navigating the current tab. */
async function openPopup(): Promise<void> {
  try {
    // Chrome 109+ / Edge equivalent. Opens the popup as a popup window.
    await chrome.action.openPopup()
  } catch {
    // Fallback: open the popup page in its own tab (does not touch the
    // page the user right-clicked on).
    await chrome.tabs.create({ url: '/popup.html', active: true })
  }
}

/** Wire up the runtime port used to stream QR decode results back. */
function setupOffscreenPort(): void {
  chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== 'linkguard-offscreen') return

    offscreenPort = port

    port.onMessage.addListener((msg: { type: string; data?: string; imageUrl?: string }) => {
      if (msg.type === 'qr-decoded') {
        void saveLastResult({
          source: 'qr',
          input: msg.imageUrl ?? '',
          qrData: msg.data ?? undefined,
        })
      }
    })

    port.onDisconnect.addListener(() => {
      offscreenPort = null
    })

    // If a QR decode was requested while the offscreen doc was starting up,
    // send it now that the port is live.
    if (pendingQrImage) {
      void port.postMessage({ type: 'decode-qr', imageUrl: pendingQrImage })
      pendingQrImage = null
    }
  })
}

/** Ensure an offscreen document exists for QR decoding. */
async function ensureOffscreen(): Promise<void> {
  if (offscreenPort) return
  try {
    await chrome.offscreen.createDocument({
      url: OFFSCREEN_PATH,
      reasons: [chrome.offscreen.Reason.DOM_SCRAPING],
      justification: 'Decode QR code image on an HTML5 canvas using jsqr',
    })
    // The offscreen document connects via runtime.connect as it loads.
  } catch {
    // An offscreen document already exists or offscreen is unavailable.
  }
}

// ---------------------------------------------------------------------------
// Context menu registration
// ---------------------------------------------------------------------------

chrome.runtime.onInstalled.addListener(() => {
  void chrome.contextMenus.removeAll(() => {
    void chrome.contextMenus.create({
      id: MENU_INSPECT_LINK,
      title: 'Inspect link with LinkGuard Local',
      contexts: ['link'],
    })
    void chrome.contextMenus.create({
      id: MENU_DECODE_QR,
      title: 'Decode QR with LinkGuard Local',
      contexts: ['image'],
    })
  })
  setupOffscreenPort()
})

// ---------------------------------------------------------------------------
// Context menu click handler
// ---------------------------------------------------------------------------

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId === MENU_INSPECT_LINK) {
    const url = info.linkUrl
    if (!url) return

    const result = scanURL(url)
    await saveLastResult({ source: 'link', input: url, result })
    await openPopup()
  } else if (info.menuItemId === MENU_DECODE_QR) {
    const src = info.srcUrl
    if (!src) return

    // Persist a placeholder result immediately; the offscreen decoder fills
    // in the qrData once decoding completes.
    await saveLastResult({ source: 'qr', input: src })

    await ensureOffscreen()
    if (offscreenPort) {
      void offscreenPort.postMessage({ type: 'decode-qr', imageUrl: src })
    } else {
      // Offscreen document is still starting up; queue the request.
      pendingQrImage = src
    }

    await openPopup()
  }
})

// ---------------------------------------------------------------------------
// Runtime message listener — allow-once navigation from content script
// ---------------------------------------------------------------------------

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  void handleAllowOnce(message, sender);
  return false;
});

async function handleAllowOnce(
  message: { type?: string; url?: string; openInNewTab?: boolean },
  sender: chrome.runtime.MessageSender,
): Promise<void> {
  if (message?.type !== 'allow-once' || typeof message.url !== 'string') return;

  // Accept only http and https URLs.
  if (!message.url.startsWith('http://') && !message.url.startsWith('https://')) return;

  if (message.openInNewTab) {
    // Modifier click / target="_blank": open in a new tab as the user intended.
    await chrome.tabs.create({ url: message.url, active: true });
  } else {
    // Same-tab navigation is handled by the content script via
    // window.location.href — nothing to do here.
  }
}

// ---------------------------------------------------------------------------
// Address-bar / direct navigation interception via webNavigation
// ---------------------------------------------------------------------------

chrome.webNavigation.onBeforeNavigate.addListener(
  async (details) => {
    // Only handle main-frame navigations; ignore subframes/iframes.
    if (details.frameId !== 0) return

    const url = details.url
    if (!url) return

    // Never redirect the warning page itself (would cause a redirect loop).
    if (url.includes('warning.html')) return

    // Accept only http and https URLs.
    if (!url.startsWith('http://') && !url.startsWith('https://')) return

    const result = scanURL(url)
    if (result.score <= RISK_THRESHOLD) return

    const severity = severityFor(result.score)
    const triggeredRules = result.rules.filter((r: { triggered: boolean }) => r.triggered).map((r) => r.name)
    const params = new URLSearchParams({
      url: url,
      score: String(result.score),
      severity: severity,
      rules: triggeredRules.join('|'),
    })

    await chrome.tabs.update(details.tabId, {
      url: `/warning.html?${params.toString()}`,
    })
  },
  { url: [{ schemes: ['http', 'https'] }] },
)
