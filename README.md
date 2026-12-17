# NailCue

*Catch the habit. Break the cycle.*

**English** | [Deutsch](README.de.md) · Website: [nailcue.k9n.dev](https://nailcue.k9n.dev)

NailCue is a gentle tray app for more awareness of nail biting and picking. With your consent it uses the camera to detect locally whether a hand moves towards the mouth, and then shows a discreet, dismissible reminder. It is a self-awareness aid, not a medical device.

Detection is an uncalibrated heuristic. See [Limitations](#limitations).

## Install

Ready-made packages are on the [Releases page](https://github.com/k9n-dev/nail-cue/releases/latest). They are not signed by Apple or Microsoft (a developer certificate costs money and NailCue is a free project), so your OS warns you on first launch. The steps below cover that.

### macOS (Apple Silicon and Intel, macOS 13 or newer)

Homebrew:

```bash
brew install --cask k9n-dev/tap/nailcue
```

The cask removes the quarantine flag from NailCue after installing, so no Gatekeeper steps are needed. The tradeoff: Gatekeeper's check is skipped for this one app, so you trust the tap and the release. If you prefer not to, delete the `postflight_steps` block from the cask (or install manually) and follow the steps below.

Or manually: download `NailCue-<version>-mac-arm64.dmg` (Apple Silicon) or `NailCue-<version>-mac-x64.dmg` (Intel), open it and drag NailCue to Applications.

The app is ad-hoc signed but not notarized. On first launch macOS may say the app is "damaged" or that the developer "cannot be verified". The app is not broken, Gatekeeper just blocks non-notarized apps downloaded from the internet.

1. Open NailCue once and dismiss the message.
2. Open System Settings > Privacy & Security, scroll down and click "Open Anyway" next to NailCue.
3. Alternatively, remove the quarantine flag in Terminal:

   ```bash
   xattr -dr com.apple.quarantine /Applications/NailCue.app
   ```

   This switches off the Gatekeeper check for this one app. Only do it for software you trust, and compare the file against the SHA-256 sum in `SHA256SUMS` on the release page first.

### Windows (10/11, x64 and arm64)

Scoop:

```powershell
scoop bucket add k9n-dev https://github.com/k9n-dev/scoop-bucket
scoop install nailcue
```

winget (once the package is published to winget-pkgs): `winget install NailCue.NailCue`

Or manually: download `NailCue-<version>-win-x64.exe` (or `-win-arm64.exe`) and run it. SmartScreen shows "Windows protected your PC". Click "More info", then "Run anyway".

### Linux (x64)

- AppImage: download `NailCue-<version>-linux-x86_64.AppImage`, make it executable (`chmod +x NailCue-*.AppImage`) and run it.
- Debian/Ubuntu: `sudo apt install ./NailCue-<version>-linux-amd64.deb`
- The tray needs a desktop environment with AppIndicator support (on GNOME, for example, the "AppIndicator and KStatusNotifierItem Support" extension).

### Updates

NailCue checks for new versions at startup (after about 30 seconds) and then once a day. You can turn this off in Settings ("Check for updates"). Unpackaged development runs never check.

- **Windows (installer) and Linux (AppImage):** updates are downloaded in the background and installed when you quit NailCue.
- **macOS and Linux (.deb):** NailCue only tells you in Settings that a newer version exists and offers a button to the release page. On macOS the app is only ad-hoc signed, and automatic updates (Squirrel.Mac) require a properly signed app, so it cannot replace itself. Update with Homebrew (`brew upgrade --cask nailcue`) or download the new release.
- Scoop users can also run `scoop update nailcue`.

## Using NailCue

- On launch only the tray icon appears. The camera **never starts automatically**, not even with launch at login.
- On first launch the settings window opens with the consent step. Without consent, "Start" in the tray opens this window too.
- Tray menu: status line, start/resume, pause, stop, settings, debug view, quit.
- Pause and stop both release all camera tracks. The difference is only the label (resume or start).
- State is shown by shape (disc = running, two bars = paused, ring = off) and as text in the tooltip and menu.
- Closing a window does not quit the app. Quit from the tray menu.

### Settings

- Sensitivity (threshold, default 0.2), dwell time (default 1.5 s), cooldown between reminders (5 to 3600 seconds, default 10 s).
- Quiet hours (default 22:00 to 07:00, may span midnight, off by default). Nothing is evaluated during quiet hours.
- Reminder style and wording: presets or your own text (max. 80 characters), with preview and a test reminder.
- Reminder counter: how often NailCue has reminded you so far, shown in the settings sidebar, the settings page and the tray menu, resettable in the settings. It counts reminders only; it does not measure whether biting was prevented.
- Statistics page (sidebar and tray menu "Statistics …"): reminders per day, month or year for a period you choose, averages per day and per hour, and a chart of the history with a trend, so you can see whether the habit improves. The chart comes with a table of the same values.
- Language (system, German, English) and launch at login (only effective in the installed app).

### Reminder styles

- **Overlay (default):** a small frameless window, by default next to the mouse pointer (on the display the pointer is on, clamped to its work area, or a fixed top-right corner). It takes no focus and closes after 8 seconds or via its button.
  - **Templates:** about 20 built-in templates (foreground colour, background colour and a short text, German and English). Settings shows each one with a live preview and lets you tick several. Every reminder picks one of the ticked templates at random and never the same one twice in a row (with a single template it repeats). The classic look is the default and the fallback when nothing is ticked, so upgrading changes nothing. If you choose your own wording, it always replaces the template text and only the colours rotate. Custom templates are not supported.
  - **Own text per template:** for a ticked template the preview is a text field, so you can type your own text straight into it (up to 80 characters). It wins over the template text and the general custom wording. Clearing the field, or typing the default text again, restores the default.
  - **Accessibility:** every colour pair has at least 7:1 contrast (WCAG AAA, checked by a unit test; the dismiss button uses the same foreground colour). In forced colours / high contrast mode the overlay uses your system colours. No sounds, no other channels.
  - **Shake (optional, off by default):** a short random horizontal shake when the overlay appears: sometimes none, sometimes light, sometimes strong. It is never played when the OS asks for reduced motion.
- **Notification:** a silent system notification (unchanged, it does not use templates), for people who prefer the OS channel and its assistive technology support. If the OS refuses it, the reminder is shown as an overlay instead and Settings shows a hint with a button to the notification settings. On macOS this is observed with ad-hoc signed builds.

## Privacy

- Everything runs locally. There is no server and no cloud.
- Camera frames stay in memory. They are not stored, not sent and not even passed between windows: detection runs in exactly one window and only numbers and status messages travel over IPC.
- Detection needs no network. This is enforced technically: the Content-Security-Policy allows `connect-src 'self'` and the main process blocks every request from the app windows except to the bundled app. MediaPipe tries to send telemetry to a Google host by itself, that request is blocked.
- The only exception is the update check, see below.
- Models (`hand_landmarker.task`, `face_landmarker.task`) and the WASM runtime are bundled locally. The one-time model download (`pnpm run models`) only happens when building from source.
- Stored are your settings, a local reminder counter (one total plus the day of the first counted reminder) and, for the statistics, how many reminders were shown per hour and day. All of it stays in local files on this device and is never sent anywhere. No images, no single events, no minutes or seconds. The counts are kept for 3 years; resetting in the settings deletes the counter and the history.
- **Update check:** unless you turn it off, the main process contacts only GitHub (`api.github.com`, and for automatic updates `github.com` and GitHub's release asset hosts) at startup and once a day. No login, no cookies, nothing stored, and nothing sent about you beyond what an HTTPS request technically contains (for example your IP address). The app windows still cannot reach any host: the request filter allows these hosts for main-process requests only. Camera frames are never involved.

## Limitations

Detection is an **uncalibrated heuristic** (fingertip-to-mouth distance normalised by eye distance, plus trend and dwell time). It has not been evaluated on labelled data. It can barely tell nibbling from resting your chin on your hand, drinking, eating or scratching your nose. NailCue does not claim reliable detection and makes no medical claim.

- Screen sharing is not detected (there is no reliable cross-platform API). Instead all NailCue windows (settings, debug view with camera image, overlay) are excluded from screen capture by default via `setContentProtection(true)`, like password managers do. This can be turned off in Settings, for example for your own bug-report screenshots. It is best effort: recent macOS versions with ScreenCaptureKit may ignore it. Please test it once in Teams/Zoom.
- The overlay takes no focus and cannot be closed with the keyboard. It closes itself after 8 seconds. Choose the notification style if you prefer that.
- System notifications cannot be positioned and follow OS settings.
- Developed on macOS. Windows and Linux packages are built by CI but not tested on real machines by the author.

## Build from source

Node.js 22 or newer and pnpm (`corepack enable`). The pnpm version is pinned in `package.json` (`packageManager`).

```bash
pnpm install            # exactly pinned dependencies (pnpm-lock.yaml)
pnpm run models         # one-time MediaPipe model download into assets/models (verifies SHA-256)
pnpm run dev            # UI watch build + Electron bundle + Electron
pnpm run build          # UI (Angular) and Electron (esbuild) into dist/
pnpm start              # run the built app
pnpm test               # Vitest
pnpm run typecheck
pnpm run lint
pnpm run package        # macOS app folder in release/mac-arm64/NailCue.app
pnpm run package:dmg    # macOS disk image in release/
pnpm run package:all    # mac, Windows (nsis) and Linux (AppImage, deb)
```

`pnpm-workspace.yaml` sets `nodeLinker: hoisted` (needed by electron-builder) and allows build scripts only for the required packages. Electron downloads its binary on first start. If it reports a missing binary: `node node_modules/electron/install.js`.

Layout: `core/` pure TypeScript logic (state machine, quiet hours, settings, pipeline), `electron/` main process, preload and IPC, `ui/` Angular UI, `scripts/` build scripts, `assets/` icons and models (models are not in git). Design decisions are in [docs/TECH_DECISIONS.md](docs/TECH_DECISIONS.md) (German).

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md). How releases are cut and published: [docs/RELEASING.md](docs/RELEASING.md).

## License

NailCue is released under the MIT license (see `LICENSE`). Third-party notices (MediaPipe and models: Apache-2.0; Electron, Angular and others: MIT) are in [NOTICE](NOTICE). Icons and texts come from the NailCue press kit.
