# Contributing

## Workspace boundaries

- Keep URL parsing and risk scoring changes in `packages/core`, with focused
  Vitest coverage under `packages/core/src`.
- Keep web UI and static-site work in `apps/web`. Preserve
  `output: 'export'` and the local-first behavior.
- Keep browser-extension UI and runtime work in `apps/extension`.
- Core must remain free of DOM APIs and network access. The web app's optional
  DoH lookup is user opt-in and sends only the hostname after explicit action.

## Before opening a pull request

From the repository root, install with `npm ci`, then run:

```sh
npm run build:core
npm run test:core
npm run build --workspace=apps/web
npm run typecheck --workspace=apps/extension
npm run build:extension
```

The web build must finish as a static export in `apps/web/out`.

## Repository hygiene

- Do not commit `.env` files, API keys, tokens, private URLs, or user scan data.
- Keep generated output, dependencies, logs, and OS metadata out of commits.
- Document any new network behavior and keep it off by default unless the user
  explicitly opts in.
- Never include real credentials or sensitive URL query values in fixtures,
  screenshots, or issue reports.
