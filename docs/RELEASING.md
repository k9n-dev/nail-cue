# Releasing NailCue

Maintainer guide. Everything here runs on GitHub; nothing is published until you push a tag.

Source of truth for owner and repo: `repository` in `package.json` (`https://github.com/k9n-dev/nail-cue`). electron-builder, the app's update check (esbuild `define`), the workflows (`github.repository`) and `scripts/render-packaging.mjs` all derive from it.

## One-time setup

1. **Create the repositories** (public): `k9n-dev/nail-cue`, `k9n-dev/homebrew-tap` (needs a `Casks/` folder, an initial commit is enough) and `k9n-dev/scoop-bucket` (needs a `bucket/` folder).
2. **Packaging token** (`PACKAGING_REPO_TOKEN`): create one fine-grained personal access token with resource owner `k9n-dev`, repository access to `homebrew-tap` and `scoop-bucket` only, permission "Contents: Read and write" (the org may need to approve fine-grained tokens first: Org settings > Personal access tokens). Store it as an Actions secret named `PACKAGING_REPO_TOKEN` in `nail-cue` (or as an org secret limited to `nail-cue`). Without it the `update-tap` and `update-scoop` jobs skip themselves with a notice, the release still works.
3. **GitHub Pages**: Settings > Pages > Source: "GitHub Actions". Custom domain `nailcue.k9n.dev`: add a DNS `CNAME` record `nailcue` → `k9n-dev.github.io`, then set the domain in Settings > Pages (or `gh api -X PUT repos/k9n-dev/nail-cue/pages -f cname=nailcue.k9n.dev`) and enable "Enforce HTTPS" once the certificate is issued. Recommended: verify `k9n.dev` for the org (Org settings > Pages > Verified domains) to prevent domain takeover.
4. **winget** (optional, later): secret `WINGET_TOKEN` (classic PAT with `public_repo`, needed to open pull requests from your fork of `microsoft/winget-pkgs`) and repository variable `WINGET_ENABLED=true`. Until the variable is set the workflow does nothing.
5. **Decide the open items** below (cask quarantine switch, appId, maintainer email, trademark check).

## Cutting a release

```bash
git switch main && git pull
pnpm version 0.2.0 --no-git-tag-version   # updates package.json
git commit -am "chore: release 0.2.0"
git push
git tag v0.2.0 && git push origin v0.2.0   # this starts the release workflow
```

The tag must equal `v` + the `package.json` version and the tagged commit must be on `main`, otherwise the workflow stops in `verify`. Versions with a suffix (`0.2.0-beta.1`) become GitHub pre-releases and skip the tap and bucket update.

## What the workflows do

| Workflow | Trigger | What happens |
|---|---|---|
| `ci.yml` | pull request, push to `main` | Frozen install, model download verified against the committed `assets/models/SHA256SUMS` (CI fails if the file is missing), typecheck and lint (Ubuntu only), tests and build on Ubuntu, macOS and Windows. |
| `release.yml` | tag `v*` | `verify` (tag, version, on main) then `build` on three runners with `--publish never`, then `release`, then `update-tap` and `update-scoop`. |
| `winget.yml` | manual (`workflow_dispatch`) | Submits an existing release to `microsoft/winget-pkgs` via winget-releaser (komac). Needs `WINGET_ENABLED=true` and `WINGET_TOKEN`. |

`release.yml` jobs:

- **build**: macOS runner builds dmg + zip for arm64 and x64 (cross-build, no native modules), Windows runner builds NSIS installers for x64 and arm64 (one `latest.yml`), Ubuntu builds AppImage + deb (x64 only, arm64 Linux is not built). Artifacts include `latest*.yml` and `.blockmap` files that the in-app updater needs.
- **release** (only job with `contents: write`): downloads all artifacts, creates versionless copies (`NailCue-mac-arm64.dmg`, ... so that `releases/latest/download/<name>` links stay stable; the versioned files stay because `latest*.yml` references them), writes `SHA256SUMS` over all installers, archives and copies, then runs `gh release create --generate-notes --verify-tag`.
- **update-tap**: renders `packaging/homebrew/Casks/nailcue.rb` with version and hashes from `SHA256SUMS` and pushes it to `homebrew-tap` (`Casks/nailcue.rb`).
- **update-scoop**: same for `packaging/scoop/nailcue.json` into `scoop-bucket` (`bucket/nailcue.json`).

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
