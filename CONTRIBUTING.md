# Contributing

Thanks for helping. Small, focused pull requests are easiest to review.

## Setup

Node.js 22 or newer and pnpm (`corepack enable`).

```bash
pnpm install --frozen-lockfile
pnpm run models
pnpm run dev
```

## Before you open a pull request

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

## Rules of the project

- Pin dependencies to exact versions (`.npmrc` has `save-exact=true`) and commit `pnpm-lock.yaml`.
- Only free and open-source dependencies. The project is MIT licensed.
- No network access from the app windows. The CSP and the request filter default to deny. The only allowed network use is the documented update check in the main process, limited to GitHub hosts.
- Camera frames are never stored, sent or passed between windows.
- Do not claim reliable detection or medical effects in code, UI text or docs.
- Keep logic that can be pure in `core/` with tests in `core/tests/`.
- UI texts come in German and English (`ui/src/app/i18n.ts`).
- Keep the UI accessible: labels, keyboard operation, contrast.

## Changesets
Releases and the changelog are generated from changesets. If your pull request changes something users notice (feature, fix, wording), add one:
```bash
pnpm changeset
```
Pick the bump (patch: fix, minor: feature, major: breaking), write one sentence for the changelog and commit the generated file in `.changeset/`. For docs, CI or refactoring without user impact use `pnpm changeset --empty`. CI only warns when a changeset is missing, it never blocks. Do not edit `version` in `package.json` or `CHANGELOG.md` by hand, the "version packages" pull request does that.

## Releases

Maintainers: see [docs/RELEASING.md](docs/RELEASING.md).

## Issues

Use the issue templates. For security problems follow [SECURITY.md](SECURITY.md) instead.
