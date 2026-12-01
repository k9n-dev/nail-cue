# Releasing NailCue

Maintainer guide. Everything here runs on GitHub; nothing is published until a release is cut (Version PR merged, tag pushed or `release.yml` started by hand).

Source of truth for owner and repo: `repository` in `package.json` (`https://github.com/k9n-dev/nail-cue`). electron-builder, the app's update check (esbuild `define`), the workflows (`github.repository`) and `scripts/render-packaging.mjs` all derive from it.

## How releases work (overview)

Releases are driven by [Changesets](https://github.com/changesets/changesets):

1. Every pull request that changes the app for users adds a changeset (`pnpm changeset`, a small markdown file in `.changeset/`).
2. On every push to `main`, `changesets.yml` opens or updates one pull request "chore: version packages". It bumps `package.json` and writes `CHANGELOG.md`.
3. Merging that pull request is the release decision. `changesets.yml` then creates the tag `v<version>` and calls `release.yml` directly, which builds all installers and creates the GitHub Release with the `CHANGELOG.md` entry as notes.

Decisions behind the wiring:

- **Why `release.yml` is called, not triggered by the tag.** Tags, releases and pull requests created with the default `GITHUB_TOKEN` do not start other workflows (GitHub limitation, except `workflow_dispatch`). So `release.yml` is also a reusable workflow (`workflow_call`) and `changesets.yml` calls it right after tagging. `release.yml` still starts on a pushed tag `v*` and on `workflow_dispatch`, for manual releases.
- **Changelog format.** The default Changesets generator (`@changesets/cli/changelog`). `@changesets/changelog-github` would add PR links and thanks, but needs a token while versioning and one more dependency. Not worth it for a single-maintainer app. Can be switched later in `.changeset/config.json`.
- **Private package.** `package.json` has `"private": true` (nothing goes to npm). `privatePackages: { version: true, tag: true }` in `.changeset/config.json` makes Changesets bump and tag it anyway. The action runs with `create-github-releases: false`, because `release.yml` creates the one GitHub Release (with the installers).
- **Lockfile.** Changesets only changes the `version` field. The root package's version is not part of `pnpm-lock.yaml`, so `pnpm install --frozen-lockfile` stays valid after a version bump (verified locally).
- **Switch `RELEASE_AUTOMATION`.** `changesets.yml` only tags and releases when the repository variable `RELEASE_AUTOMATION` is `true`. Until then it only maintains the Version PR. Set it after the first release (see below), so that pushing `main` for the first time never starts a release by accident.
- **Optional `CHANGESETS_TOKEN`.** Without it everything runs on `GITHUB_TOKEN`: the Version PR is created, but CI does **not** run on it (GitHub does not start workflows from `GITHUB_TOKEN` events). With a fine-grained PAT stored as `CHANGESETS_TOKEN`, CI runs on the Version PR and the tag push starts `release.yml` by itself (the direct call is then skipped to avoid a second run). Recommended if the `main` ruleset requires the CI checks.

## One-time setup

Do the steps in this order.

1. **Create the repositories** (public): `k9n-dev/nail-cue`, `k9n-dev/homebrew-tap` (needs a `Casks/` folder, an initial commit is enough) and `k9n-dev/scoop-bucket` (needs a `bucket/` folder).
2. **Push the code**: `git remote add origin git@github.com:k9n-dev/nail-cue.git && git push -u origin main`. The workflows start; `changesets.yml` only logs a notice (no `RELEASE_AUTOMATION` yet, no changesets yet).
3. **Actions permissions**: Settings > Actions > General > Workflow permissions: enable "Allow GitHub Actions to create and approve pull requests" (the default token permission can stay read-only, every job declares its own `permissions:`). Without the checkbox `changesets.yml` cannot open the Version PR when it runs on `GITHUB_TOKEN`. In an organisation the setting must also be allowed at org level.
4. **GitHub Pages**: Settings > Pages > Source: "GitHub Actions". Custom domain `nailcue.k9n.dev`: add a DNS `CNAME` record `nailcue` → `k9n-dev.github.io`, then set the domain in Settings > Pages (or `gh api -X PUT repos/k9n-dev/nail-cue/pages -f cname=nailcue.k9n.dev`) and enable "Enforce HTTPS" once the certificate is issued. Recommended: verify `k9n.dev` for the org (Org settings > Pages > Verified domains) to prevent domain takeover. Run the `Pages` workflow once (Actions tab, or `gh workflow run pages.yml`).
5. **Packaging token** (`PACKAGING_REPO_TOKEN`): create one fine-grained personal access token with resource owner `k9n-dev`, repository access to `homebrew-tap` and `scoop-bucket` only, permission "Contents: Read and write" (the org may need to approve fine-grained tokens first: Org settings > Personal access tokens). Store it as an Actions secret named `PACKAGING_REPO_TOKEN` in `nail-cue` (or as an org secret limited to `nail-cue`): `gh secret set PACKAGING_REPO_TOKEN --repo k9n-dev/nail-cue`. Without it the `update-tap` and `update-scoop` jobs skip themselves with a notice, the release still works.
6. **Optional `CHANGESETS_TOKEN`**: fine-grained personal access token, resource owner `k9n-dev`, repository access to `nail-cue` only, permissions "Contents: Read and write" and "Pull requests: Read and write". Store it as secret `CHANGESETS_TOKEN`: `gh secret set CHANGESETS_TOKEN --repo k9n-dev/nail-cue`. Effects are described above. If you skip it, a required-checks ruleset blocks the Version PR; then either merge it as repository admin (the bypass in `main.json` allows that via the pull request), or close and reopen the PR once, which starts CI because a human triggers it.
7. **Rulesets** (branch protection), see the next section.
8. **First release 0.1.0**, see "First release" below. Afterwards set the variable `RELEASE_AUTOMATION`.
9. **winget** (optional, later): secret `WINGET_TOKEN` (classic PAT with `public_repo`, needed to open pull requests from your fork of `microsoft/winget-pkgs`) and repository variable `WINGET_ENABLED=true`. Until the variable is set the workflow does nothing.
10. **Decide the open items** below (cask quarantine switch, appId, maintainer email, trademark check).

## Rulesets (branch and tag protection)

Recommended, stored as JSON in `.github/rulesets/`. Rulesets are available for public repositories on the GitHub Free plan.

| File | Target | Rules |
|---|---|---|
| `main.json` | default branch (`main`) | pull request required (0 approvals, so a solo maintainer can merge; conversations must be resolved; squash or rebase only), required status checks `Test (ubuntu-latest)`, `Test (macos-latest)`, `Test (windows-latest)` (job names of `ci.yml`), linear history, no force push, no deletion. Bypass: repository role "Admin", only through a pull request. |
| `tags.json` | tags `v*` | no force push or moving, no deletion. Bypass: repository role "Admin". |

Why it does not block the automation:

- `changesets.yml` never pushes to `main`. It pushes the branch `changeset-release/main` (not covered) and you merge the pull request.
- The tag is created by the Actions bot (or by the `CHANGESETS_TOKEN` owner). The tag ruleset deliberately has **no "creation" rule**: `GITHUB_TOKEN` cannot be put on a bypass list, so restricting creation would block the bot. Creation is harmless because `release.yml` refuses tags that do not equal `v` + the `package.json` version on a commit that is on `main`. Existing tags cannot be moved or deleted.
- Since `release.yml` is called as a reusable workflow, no workflow depends on a tag push event.
- The changeset reminder job in `ci.yml` is not a required check.

Apply (needs `gh` logged in as an admin of `k9n-dev/nail-cue`; run after the first push; creating a ruleset again with the same name fails, update it with `PUT repos/k9n-dev/nail-cue/rulesets/<id>`):

```bash
gh api -X POST repos/k9n-dev/nail-cue/rulesets --input .github/rulesets/main.json
gh api -X POST repos/k9n-dev/nail-cue/rulesets --input .github/rulesets/tags.json
gh api repos/k9n-dev/nail-cue/rulesets --jq '.[] | {id, name, enforcement}'   # check
```

In the web UI a required check can only be picked after it has run once in the repository; the API accepts the names right away. The check names come from the `name:` of the `test` job in `ci.yml`; if you rename it, update `main.json` and the ruleset.

## First release (0.1.0)

`package.json` is already at 0.1.0 and no tag exists. `changesets.yml` is not involved in this one, because there is nothing to version yet. Pick one:

```bash
# Option A (recommended): manual run, creates the tag v0.1.0 at the selected commit
gh workflow run release.yml --repo k9n-dev/nail-cue --ref main -f tag=v0.1.0

# Option B: push the tag yourself (needs to be on main)
git switch main && git pull
git tag v0.1.0 && git push origin v0.1.0
```

Both run the same pipeline (verify, build, release, tap, bucket, site). The release notes are generated by GitHub, because `CHANGELOG.md` has no 0.1.0 entry yet. When it is done:

```bash
gh variable set RELEASE_AUTOMATION --body true --repo k9n-dev/nail-cue
```

From then on Changesets continues from 0.1.0: the first changeset yields a Version PR for 0.1.1 (patch), 0.2.0 (minor) or 1.0.0 (major), and `changeset git-tag` skips `v0.1.0` because the tag exists.

## Day-to-day flow

1. Contributor or maintainer: in the pull request run `pnpm changeset`, pick the bump (patch: fix, minor: feature, major: breaking) and write one user-facing sentence. Use `pnpm changeset --empty` for changes that need no release (docs, CI). CI shows a non-blocking warning when a pull request has no changeset.
2. Merge the pull request into `main`. `changesets.yml` creates or updates the pull request "chore: version packages" with the collected version bump and `CHANGELOG.md`.
3. When you want to release, review and merge that pull request (squash). `changesets.yml` creates the tag `v<version>` and runs the release pipeline. After 20 to 40 minutes the GitHub Release is there with all installers; the tap, the bucket and the site are updated.
4. Without `CHANGESETS_TOKEN`: CI does not run on the Version PR. Close and reopen it once to start CI, or merge it as admin (bypass).

Manual fallback (for example when `changesets.yml` is broken): set the version by hand in a pull request (`pnpm version 0.2.0 --no-git-tag-version`), merge it, then run `gh workflow run release.yml --repo k9n-dev/nail-cue --ref main -f tag=v0.2.0`.

The tag must equal `v` + the `package.json` version and the commit must be on `main`, otherwise `release.yml` stops in `verify`. Versions with a suffix (`0.2.0-beta.1`) become GitHub pre-releases and skip the tap, the bucket and the site redeploy.

## What the workflows do

| Workflow | Trigger | What happens |
|---|---|---|
| `ci.yml` | pull request, push to `main` | Job `Test (<os>)`: frozen install, model download verified against the committed `assets/models/SHA256SUMS` (CI fails if the file is missing), typecheck and lint (Ubuntu only), tests and build on Ubuntu, macOS and Windows. Job `Changeset reminder` (PRs only, warning only). |
| `changesets.yml` | push to `main` | Opens or updates the "chore: version packages" PR. After it is merged (and `RELEASE_AUTOMATION=true`): tags `v<version>` and calls `release.yml`. |
| `release.yml` | tag `v*`, `workflow_dispatch` (input `tag`), `workflow_call` (from `changesets.yml`) | `verify` (tag, version, on main) then `build` on three runners with `--publish never`, then `release`, then `update-tap`, `update-scoop` and `pages`. |
| `winget.yml` | manual (`workflow_dispatch`) | Submits an existing release to `microsoft/winget-pkgs` via winget-releaser (komac). Needs `WINGET_ENABLED=true` and `WINGET_TOKEN`. |

`release.yml` jobs:

- **build**: macOS runner builds dmg + zip for arm64 and x64 (cross-build, no native modules), Windows runner builds NSIS installers for x64 and arm64 (one `latest.yml`), Ubuntu builds AppImage + deb (x64 only, arm64 Linux is not built). Artifacts include `latest*.yml` and `.blockmap` files that the in-app updater needs.
- **release** (only job with `contents: write`): downloads all artifacts, creates versionless copies (`NailCue-mac-arm64.dmg`, ... so that `releases/latest/download/<name>` links stay stable; the versioned files stay because `latest*.yml` references them), writes `SHA256SUMS` over all installers, archives and copies, then runs `gh release create`. Release notes are a short fixed header plus the `CHANGELOG.md` entry of the version (`scripts/extract-changelog.mjs`); without an entry GitHub generates the notes. `--verify-tag` is used when the tag exists, otherwise the tag is created at the verified commit.
- **update-tap**: renders `packaging/homebrew/Casks/nailcue.rb` with version and hashes from `SHA256SUMS` and pushes it to `homebrew-tap` (`Casks/nailcue.rb`).
- **update-scoop**: same for `packaging/scoop/nailcue.json` into `scoop-bucket` (`bucket/nailcue.json`).
- **pages**: dispatches `pages.yml` on `main` so the site shows the new version (a release created with `GITHUB_TOKEN` does not start the `release: published` trigger of `pages.yml`).

Render locally to check a template change:

```bash
node scripts/render-packaging.mjs --target cask --version 0.1.0 --sums path/to/SHA256SUMS --out .tmp/nailcue.rb
```

Targets are `cask`, `scoop` and `winget` (the last one writes three files into the `--out` directory).

### Artifact names

Built by electron-builder (`artifactName: NailCue-${version}-${os}-${arch}.${ext}`):
`NailCue-<v>-mac-arm64.{dmg,zip}`, `NailCue-<v>-mac-x64.{dmg,zip}`, `NailCue-<v>-win-x64.exe`, `NailCue-<v>-win-arm64.exe`, `NailCue-<v>-linux-x86_64.AppImage`, `NailCue-<v>-linux-amd64.deb`. Versionless copies drop `<v>-`. Do not rename the versioned files: `latest*.yml` and the package templates point at them.

## How users get updates

- **Windows installer and Linux AppImage**: auto update in the app (electron-updater reads `latest.yml` / `latest-linux.yml` from the release).
- **macOS and Linux deb**: the app only shows that a new version exists (GitHub releases API). Auto update on macOS needs a properly signed app (Squirrel.Mac), ad-hoc is not enough. Users run `brew upgrade --cask nailcue` or download the new file.
- **Homebrew**: the `update-tap` job publishes the new cask after every stable release.
- **Scoop**: `update-scoop` publishes the manifest; the manifest also has `checkver`/`autoupdate` so the bucket's own excavator can pick it up.
- **winget**: manual, see below.

## First winget submission (manual, needs your approval)

Submitting opens a pull request on `microsoft/winget-pkgs`, so it never happens automatically.

1. Cut a stable release first (the installer URLs must exist).
2. Render the manifests: `node scripts/render-packaging.mjs --target winget --version <v> --sums <SHA256SUMS> --out .tmp/winget`.
3. Review them. Install [komac](https://github.com/russellbanks/Komac) or `wingetcreate` on a Windows machine, validate (`winget validate .tmp/winget`) and test locally (`winget install --manifest .tmp/winget`; needs `winget settings --enable LocalManifestFiles`).
4. Submit the first version by hand (for example `komac new` with the release URLs), and wait for the winget-pkgs review.
5. For later versions: set `WINGET_ENABLED=true`, add `WINGET_TOKEN`, run the `winget` workflow with the tag. That path only works once the package already exists in winget-pkgs.

## Unsigned builds: what that means

- **macOS**: ad-hoc signed (`identity: "-"`), not notarized, because an Apple Developer ID costs 99 EUR per year (user decision: not buying it). First launch shows a Gatekeeper warning unless the quarantine flag is removed. The README and the site explain "Open Anyway" and `xattr -dr com.apple.quarantine /Applications/NailCue.app`. System notifications also tend to be refused for ad-hoc builds (overlay fallback exists).
- **Windows**: unsigned, SmartScreen warns ("More info", "Run anyway"). Reputation does not build up without a certificate.
- **Linux**: no signing needed; AppImage must be made executable.
- Auto update on macOS is not possible without signing (see above).

## Open decisions and placeholders

- **Cask quarantine switch (OPEN USER DECISION)**: `strip_quarantine = true` at the top of `packaging/homebrew/Casks/nailcue.rb`. Current default `true` (chosen as simplest): `brew install --cask` removes the quarantine flag in `postflight`, so the app opens directly. Tradeoff: Gatekeeper's check is bypassed for NailCue, users must trust the tap and the release. Set `false` to keep the check; the caveats then print the manual steps. Keep README and site wording in line with the choice. The cask uses the classic `postflight` block (works on every Homebrew version); Homebrew 7's `brew style` flags it (`Cask/InstallSteps`, prefers `postflight_steps`), which only matters for the official cask repo, not for a personal tap.
- **appId** `de.nailcue.app` is confirmed. Changing it later means: `electron-builder.yml` `appId`, `app.setAppUserModelId` in `electron/main.ts` (must be equal), the `zap` paths in the cask, and existing Windows users get a second install.
- **Confirmed**: author and Linux maintainer email `mail@k9n.dev` (package.json, electron-builder.yml). Internal press-kit files (`Project/`, `Store/Store_Listing_EN.txt`, `README_DE.txt`) are not part of the public repo (gitignored).
- **Still to confirm**: licence of the press-kit assets (NOTICE says MIT), trademark check for the name (Brand guidelines ask for it), publisher URL in `packaging/winget/*.locale.en-US.yaml`.
- **Repo rename checklist**: update `repository`, `homepage`, `bugs` in `package.json`; the `homebrew-tap` and `scoop-bucket` names are derived from the owner; README install commands; `packaging/winget` publisher URL. The notify-mode update check does not follow redirects, so after a rename it reports an error until a new version with the updated `repository` is installed.
- **Windows with Scoop**: the NSIS installer is unpacked by Scoop (7-Zip), so it has no uninstall entry. The in-app updater would still try to install from `latest.yml`, which creates a second copy outside Scoop. Users of the Scoop build should turn off "Check for updates" (the manifest `notes` say so). Unverified.

## Manual verification after the first release

- [ ] Release page has the six versioned installers, version-less copies, `latest.yml`, `latest-mac.yml`, `latest-linux.yml`, `.blockmap` files and `SHA256SUMS`; the hashes match the downloads.
- [ ] macOS (arm64 and Intel if available): dmg opens, app starts after the Gatekeeper steps, tray icon appears, camera permission prompt works.
- [ ] `brew install --cask k9n-dev/tap/nailcue` works on a clean machine; `brew upgrade` picks up the next release.
- [ ] Windows x64 (and arm64 if available): installer runs after SmartScreen, tray icon appears. After a second release the in-app update downloads and installs on quit.
- [ ] Linux: AppImage starts and auto updates after a second release; `.deb` installs with `sudo apt install ./NailCue-*.deb`.
- [ ] `scoop bucket add k9n-dev https://github.com/k9n-dev/scoop-bucket && scoop install nailcue` works on x64 (the 7-Zip based extraction in the manifest is untested).
- [ ] GitHub Pages deploys and the download links on the site resolve.
- [ ] Update check: status in Settings shows "up to date" / "available" as expected.
