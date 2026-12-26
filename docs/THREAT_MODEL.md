# Threat Model — LinkGuard Local

## Scope

LinkGuard Local inspects URLs and QR codes **locally, in the user's browser tab or extension context**. Nothing is uploaded by default. The scanning engine (`@linkguard/core`) is zero-DOM and zero-network: pure string logic over a URL string, never sent anywhere.

## Threat table

| Threat | What the attacker does | LinkGuard Local mitigation | Remaining limitations |
|--------|------------------------|----------------------------|-----------------------|
| QR quishing | A malicious QR code encodes a phishing or malware URL; users scan and trust it | The QR is decoded client-side (web app or extension offscreen document) and the decoded text runs through the same heuristic scanner as typed URLs. No image leaves the device. | The decoder only sees the encoded text. A QR can point to a clean-looking URL that turns malicious after the scan (time-of-check vs. time-of-use). |
| Open redirects | `https://trusted.com/redirect?url=https://evil.com` borrows a trusted brand to lure clicks | `unwrapRedirect` follows `?url=`, `?redirect=`, `?next=`, … chains (capped at 5 hops, loop-guarded) and scores the final destination, not the trusted-looking front domain. | Redirects performed via JavaScript, meta refresh, or HTTP 3xx on the destination page are not followed — only query-parameter redirects are unwrapped. |
| Homographs / IDN spoofing | `xn--...` or lookalike Unicode (e.g. Cyrillic "а") impersonates a brand | Punycode `xn--` hosts trigger the Homograph rule (weight 25). Percent-encoded punycode is recursively decoded before scoring, so `%78n--...` is caught too. | Raw mixed-script Unicode that is not punycode-encoded is not flagged. Users should still read the displayed hostname carefully. |
| Tracking leakage | `utm_*`, `fbclid`, `gclid`, `igsh`, `ref`, … profile users across sites | `stripTracking` removes known tracking/marketing parameters before scoring, so the inspected URL (and anything derived from it) is cleaner. | Only known parameter names are stripped; new or custom tracker parameters pass through. First-party analytics on the destination still run after the user clicks. |
| Extension permission creep | A compromised or updated extension requests broad host access (`<all_urls>`) to read all browsing data | Manifest V3 declares only `contextMenus`, `activeTab`, `storage`, and `offscreen`. `host_permissions` is empty (`[]`). No site data is collected or uploaded. | `activeTab` temporarily grants access to the current tab on invocation. A supply-chain compromise of the extension package would override these controls — pin releases and verify hashes. |

## Assumptions

- The user's device and browser are not already compromised (LinkGuard provides no EDR-level guarantees).
- The inspected URL/QR text is provided by the user; LinkGuard does not fetch the destination page.
- The optional Cloudflare DoH toggle is off unless the user explicitly enables it and clicks "Check DNS Record".

## Out of scope

Network intrusion detection, endpoint detection and response (EDR), email gateway filtering, and live threat-intelligence feeds. See SECURITY.md non-goals.