# Security Policy — LinkGuard Local

## Supported versions

| Version | Supported |
|---------|-----------|
| 0.1.x   | ✅        |

## Zero-upload default guarantee

LinkGuard Local is designed so that **nothing you inspect ever leaves your device by default**:

- **Zero-network scanning engine.** `packages/core` (`@linkguard/core`) is pure TypeScript string logic. It has no DOM access and makes no network requests. URLs, query parameters, and QR image pixels are decoded and scored in the browser tab (or Node.js) where they were pasted.
- **Zero-upload default in the web app.** The only network code in the entire monorepo lives in `apps/web/lib/doh.ts` (an optional Cloudflare DNS-over-HTTPS lookup). It is **off by default**. Even when enabled, it only fires when you explicitly click "Check DNS Record", and it sends only the extracted hostname — never the full URL, path, query parameters, or QR image — to Cloudflare (`https://cloudflare-dns.com/dns-query`).
- **Manifest V3 extension with no `<all_urls>` permission.** The Edge/Chrome extension requests only `contextMenus`, `activeTab`, `storage`, and `offscreen`. `host_permissions` is empty (`[]`). QR decoding runs in a hidden offscreen document.

## Opt-in DoH boundaries

The optional Cloudflare DoH toggle in `apps/web`:

1. Is disabled by default and persists only in `storage` on your device.
2. Runs only on explicit user action ("Check DNS Record").
3. Sends only the hostname to Cloudflare's public DoH endpoint over HTTPS.
4. Never sends the full URL, path, query string, fragment, credentials, or QR image.
5. Can be audited in `apps/web/lib/doh.ts` — the single network file in the repo.

If you do not want any network traffic whatsoever, keep the DoH toggle off. The core scanner, QR decoder, and extension work fully offline.

## Reporting vulnerabilities

We take security seriously. If you discover a vulnerability in LinkGuard Local, please report it responsibly:

- **How:** email security@linkguard.local, or open a private GitHub Security Advisory. Do **not** file a public issue for security vulnerabilities.
- **Include:** affected package and version, steps to reproduce, the input URL or QR payload, observed behavior, and expected behavior.
- **Do not:** paste real user data, credentials, or live phishing URLs into public issues or discussions.
- **Response:** you will receive an acknowledgment within 5 business days, with regular updates until resolution. Valid reports are eligible for public credit (with your consent) in the release notes.

Please give us reasonable time to investigate and fix before any public disclosure.

## Non-goals (what LinkGuard Local is NOT)

LinkGuard Local is a local-first URL/QR inspector with deterministic heuristics. It is explicitly **not**:

- **Not a replacement for EDR.** It does not monitor processes, network endpoints, or host behavior, and it cannot detect or respond to post-compromise activity on your device.
- **Not a replacement for enterprise email gateways.** It does not scan inbound mail, inspect attachments, or filter spam. Paste individual links for inspection; do not rely on it as an MX-layer filter.
- **Not a live threat-intel feed.** It has no blocklist, allowlist, reputation service, or real-time malware database by default. Detections come from static rules (punycode, IP-as-host, open redirects, tracking params, credential tricks, etc.), not from threat-intelligence lookups.
- **Not a browser bypass.** Heuristics are hints, not verdicts. A "Safe" score does not guarantee a link is harmless, and a high score does not prove malice.

## Scope

In scope: `@linkguard/core` scanning engine, `apps/web` inspector, `apps/extension` Manifest V3 extension.

Out of scope: third-party DNS providers (Cloudflare DoH is operated by Cloudflare under its own terms), and any websites you choose to visit after inspecting a link.