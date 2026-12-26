# LinkedIn Launch Draft — LinkGuard Local

**Working title:** "Launching LinkGuard Local: inspect phishing links and QR codes without uploading a thing"

**Suggested media:** 35-second screen recording in Microsoft Edge (shot list below).

## Post draft (ready to edit)

🔗 Most "link scanners" upload your URL to a cloud AI. LinkGuard Local doesn't.

Today I'm releasing LinkGuard Local — an open-source, local-first URL and QR inspector for Microsoft Edge and Chrome.

- Paste a URL (or a defanged link like `hxxps://evil[.]com`) — it's scanned in your browser tab. Nothing leaves your device. **Zero-upload by default.**
- Deterministic heuristics, not a black-box AI: punycode/IDN homographs, recursive percent-decoding, open-redirect unwrapping, `@` credential tricks, IP-as-host obfuscation, and tracking-param stripping. Every rule has a documented weight; scores are clamped 0–100.
- Shared-core monorepo: one pure TypeScript engine (`@linkguard/core`, zero DOM, zero network) powers both the Next.js static site (static export) and the Manifest V3 extension.
- Minimal MV3 permissions: `contextMenus`, `activeTab`, `storage`, and `offscreen` (client-side QR decoding). **No `<all_urls>` host permission.**

Try it: https://github.com/Raghuttam-Kulkarni/LinkGuard

#LinkGuard #AppSec #Phishing #ZeroTrust #BrowserExtension #MicrosoftEdge #LocalFirst #OpenSource

---

## 35-second screen-recording shot list (Microsoft Edge)

| Seconds | Shot | What to show |
|---------|------|--------------|
| 0–5 | Edge toolbar | Open Edge, right-click a suspicious link → "Inspect with LinkGuard" context menu (MV3 `contextMenus` permission). |
| 5–12 | LinkGuard popup | Popup opens showing the risk score (0–100), severity band, and the fired rules (e.g. "Punycode / IDN homograph", "@ Credential Trick"). |
| 12–20 | URL inspector | Paste `https://login.microsoft.com.security-check.xn--...` — watch recursive percent-decode and open-redirect unwrap reveal the real destination; the risk score climbs. |
| 20–28 | QR decoding | Drop a QR code image → decoded client-side in an offscreen document → scanned locally; the QR image is never uploaded. |
| 28–35 | Privacy close | Show Edge's extension permissions page: only `contextMenus`, `activeTab`, `storage`, `offscreen` — no `<all_urls>`. End on the GitHub repo link. |

**Recording tips:** record Edge windowed at 1080p, hide the bookmarks bar, blur any real URLs, add captions for the score numbers, and keep total runtime under 35 seconds.