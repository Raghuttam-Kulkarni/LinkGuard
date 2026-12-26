# LinkGuard Local

![CI](https://github.com/Raghuttam-Kulkarni/LinkGuard/actions/workflows/ci.yml/badge.svg)

LinkGuard Local is a client-side URL and QR code risk inspector. Paste a live
or defanged link, or decode a QR image, to see deterministic heuristic evidence
and a **0–100 risk score** from `@linkguard/core`. Scanning is local and
zero-upload by default.

## Workspace map

| Path | Purpose |
| --- | --- |
| `packages/core` | Pure TypeScript URL normalization, redirect unwrapping, heuristics, and scoring. It has zero DOM and zero network access. |
| `apps/web` | Next.js URL inspector and client-side QR decoder, exported as a static site. |
| `apps/extension` | Manifest V3 browser extension for Chromium browsers, with local URL inspection and QR decoding. |

## Quick start

Requires Node.js 20 or newer and npm. From the repository root:

```sh
npm ci
npm run dev:web
```

The web app is available at `http://localhost:3000`.

## Build and test

| Command | What it does |
| --- | --- |
| `npm run test:core` | Runs the core Vitest suite. |
| `npm run build:core` | Builds the shared TypeScript core package. |
| `npm run build --workspace=apps/web` | Builds and statically exports the web app to `apps/web/out`. |
| `npm run build:extension` | Builds the extension to `apps/extension/dist`. |
| `npm run build:all` | Builds all workspaces that define a build script. |
| `npm run package:extension` | Packages the built extension as `linkguard-extension.zip`. |

The same core test, core build, web export, and extension build commands run in
GitHub Actions on pushes to `main` and pull requests targeting `main`.

## Privacy and reporting

- URL parsing, heuristic scoring, local history, and QR decoding stay in the
  browser. The core package has no network calls.
- Optional Cloudflare DNS-over-HTTPS is off by default. If enabled, a lookup
  runs only after the user clicks **Check DNS Record** and sends only the
  extracted hostname to Cloudflare.
- **Report Faulty Link** is available only when the scan has triggered a risk
  rule. Its preview includes the final host, score, and triggered rule names;
  it excludes userinfo and credentials, paths, query parameters, and fragments.
  Copying or downloading the JSON is a local user action. LinkGuard does not
  send the report to a backend or attach it to external reporting links.
- Google Safe Browsing and CERT-In links open external sites. Any information
  entered there leaves LinkGuard and is handled by that site.

## Load the unpacked extension

1. Run `npm run build:extension`.
2. Open `chrome://extensions` or `edge://extensions`.
3. Enable **Developer mode**, choose **Load unpacked**, and select
   `apps/extension/dist`.

## Static deployment

`apps/web/next.config.mjs` keeps Next.js `output: 'export'` enabled. The static
build writes to `apps/web/out`; the root `vercel.json` points the deployment at
that directory. No server-side URL scanning or API route is required.
