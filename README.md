# LinkGuard Local

![CI](https://github.com/Raghuttam-Kulkarni/LinkGuard/actions/workflows/ci.yml/badge.svg)

> Inspect URLs and QR codes entirely in your browser. Local-first, zero-upload
> by default, deterministic security heuristics — **not an AI wrapper**.

## Overview

LinkGuard Local helps you spot phishing, smishing, and scam links before you
click. Paste a URL (or a defanged link like `hxxps://evil[.]com`), drop a QR
code image, and get an instant risk breakdown — all without anything leaving
your browser tab.

It is a shared-core monorepo:

| Package | Role |
|---|---|
| `packages/core` (`@linkguard/core`) | Pure TypeScript scanning engine. Zero DOM, zero network. Runs in Node.js, the browser, and the extension. |
| `apps/web` | Next.js App Router static site: URL inspector + client-side QR decoder. |
| `apps/extension` | Manifest V3 extension for Microsoft Edge and Chrome: context menu, `activeTab`, `storage`, and offscreen QR decoding. |

## Privacy philosophy

- **Local-first by default.** URLs and QR images are decoded and scanned in
  your browser tab. Nothing is uploaded to a LinkGuard server — ever.
- **Zero-upload default.** The only network path is entirely optional: an
  opt-in Cloudflare DNS-over-HTTPS (DoH) toggle in the web app. It is **off by
  default**, and even when on it only fires when you explicitly click
  "Check DNS Record" — sending only the extracted hostname (never the full
  path, query parameters, or QR image) to Cloudflare.
- **Deterministic, not AI.** Every detection is a transparent, inspectable
  rule with a documented weight. No black-box model, no prompt injection,
  no hidden behavior.

## Architecture

```text
                           LinkGuard Local (monorepo)
                                   │
       ┌───────────────────────────┼───────────────────────────┐
       ▼                           ▼                           ▼
  packages/core              apps/web                     apps/extension
  @linkguard/core            Next.js static site          Manifest V3 extension
  Pure TS engine             URL inspector +               Edge / Chrome
  • Defang / refang          QR decoder                   • Context menu
  • Recursive percent-decode  (client-side)               • activeTab + storage
  • Open-redirect unwrapping                                    • Offscreen QR decoding
  • Tracking-param stripping                             • No <all_urls> host permission
  • Heuristic rules (7 checks)
  • Risk scorer (0–100)
                                   │
       └───────────────┬───────────┴───────────────────────────┘
                       ▼
              Zero network by default
```

`packages/core` is imported by both `apps/web` and `apps/extension` through the
`@linkguard/core` workspace. Network code (the optional Cloudflare DoH
lookup) exists only in `apps/web/lib/doh.ts` — core stays strictly
zero-network.

## Key security detections

| Detection | What it catches |
|---|---|
| Punycode / IDN homograph | `xn--` domains hiding lookalike characters (e.g. Cyrillic "а") |
| Recursive percent-decoding | Multi-layer encoding like `%252F` → `%2F` → `/` used to smuggle characters past single-pass filters |
| Open-redirect unwrapping | Follows `?url=`, `?redirect=`, `?next=`, … chains to the real destination |
| `@` credential trick | `user:pass@host` — the real server is the host after `@` |
| IP-as-host | Raw IPv4, decimal, hex, and octal IP encodings (e.g. `2130706433` = `127.0.0.1`) |
| Tracking parameter stripping | `utm_*`, `fbclid`, `gclid`, `igshid`, `ref`, and more removed before scoring |
| Defanging | `https://` → `hxxps://`, `.` → `[.]` so links can't be accidentally clicked |

Each rule carries a documented weight; the scorer clamps the total to 0–100
and maps it to Safe / Low / Medium / High / Critical.

## Local setup

```bash
# Clone the repo
git clone https://github.com/Raghuttam-Kulkarni/LinkGuard.git
cd LinkGuard

# Install dependencies (root workspaces)
npm install

# Run core unit tests (vitest)
npm run test:core

# Build the shared core package
npm run build:core

# Build every workspace (core, web, extension)
npm run build:all

# Build only the MV3 extension (output: apps/extension/dist)
npm run build:extension

# Run the web app in dev mode
npm run dev:web
```

### Loading the unpacked extension (Microsoft Edge / Chrome)

1. Build the extension: `npm run build:extension`
2. Open `edge://extensions` (Edge) or `chrome://extensions` (Chrome)
3. Enable **Developer mode**
4. Click **Load unpacked** and select `apps/extension/dist`
5. The LinkGuard Local context menu appears on right-click in the browser

## Extension permissions

LinkGuard requests only the permissions it needs — and no `<all_urls>` host
permission:

| Permission | Why it is needed |
|---|---|
| `contextMenus` | Adds the "Inspect with LinkGuard" item to the right-click menu |
| `activeTab` | Temporarily reads the URL of the tab you invoked the extension from |
| `storage` | Persists your extension preferences locally on your device |
| `offscreen` | Runs client-side QR decoding in a hidden offscreen document |

No site data is collected, and nothing is uploaded to a server.

## Deployment & Release

### CI

GitHub Actions runs on every push and pull request to `main`. It installs
dependencies with `npm ci`, builds and tests `@linkguard/core`, builds all
workspaces, and publishes `apps/extension/dist/` as the
`linkguard-extension-dist` build artifact (downloadable from the Actions run
summary by anyone with access to the repository).

### Web deployment (Vercel)

`apps/web` is a Next.js static site (`output: 'export'`) deployed to Vercel
with zero configuration via the root `vercel.json`:

- `buildCommand` builds `@linkguard/core` first, then `apps/web`.
- `outputDirectory` is `apps/web/out` (matching Next.js `output: 'export'`).
- Security headers are set: `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`.

### Extension release packaging

Run `npm run package:extension` to zip `apps/extension/dist/` into
`linkguard-extension.zip` at the repo root. Upload the `.zip` to GitHub
Releases or Microsoft Edge Add-ons.

None of the CI, deployment, or packaging steps touch `packages/core`, so the
zero-DOM and zero-network guarantees of the scanning engine are preserved.

## License

MIT