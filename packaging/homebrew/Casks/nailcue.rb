# Template: scripts/render-packaging.mjs fills {{VERSION}}, {{REPO}} and the hashes on each release.
# The rendered file belongs into the tap repo (d-koppenhagen/homebrew-tap, Casks/nailcue.rb).
cask "nailcue" do
  # ---------------------------------------------------------------------------
  # Quarantine switch (one line). NailCue is only ad-hoc signed, not notarized.
  #   true  = postflight removes the quarantine flag, so Gatekeeper does not block the first launch.
  #           Tradeoff: Gatekeeper's check is skipped for NailCue, you trust this tap and the release.
  #   false = nothing is removed, caveats print the manual "Open Anyway" steps instead.
  # ---------------------------------------------------------------------------
  strip_quarantine = true

  repo = "{{REPO}}"

  arch arm: "arm64", intel: "x64"

  version "{{VERSION}}"
  sha256 arm:   "{{SHA256_MAC_ARM64}}",
         intel: "{{SHA256_MAC_X64}}"

  url "https://github.com/#{repo}/releases/download/v#{version}/NailCue-#{version}-mac-#{arch}.dmg"
  name "NailCue"
  desc "Tray app that gently reminds you when a hand moves towards your mouth"
  homepage "https://github.com/#{repo}"

  livecheck do
    url :url
    strategy :github_latest
  end

  # The macOS build only notifies about new versions (no in-app install), so Homebrew manages updates.
  auto_updates false
  # Electron 44 and newer require macOS 13 (Ventura).
  depends_on macos: :ventura

  app "NailCue.app"

  # Legacy `postflight` instead of Homebrew 7's `postflight_steps`: it works on every Homebrew version.
  # `brew style` (7.x) flags it (Cask/InstallSteps); that only matters for the official cask repo.
  postflight do
    if strip_quarantine
      system_command "/usr/bin/xattr",
                     args: ["-dr", "com.apple.quarantine", "#{appdir}/NailCue.app"],
                     sudo: false
    end
  end

  zap trash: [
    "~/Library/Application Support/NailCue",
    "~/Library/Caches/de.nailcue.app",
    "~/Library/Caches/de.nailcue.app.ShipIt",
    "~/Library/Preferences/de.nailcue.app.plist",
    "~/Library/Saved Application State/de.nailcue.app.savedState",
  ]

  caveats do
    if strip_quarantine
      <<~EOS
        NailCue is not notarized by Apple. This cask removed the quarantine flag so it opens directly.
        NailCue lives in the menu bar and asks for camera access on first use.
      EOS
    else
      <<~EOS
        NailCue is not notarized by Apple, so macOS blocks the first launch.
        Open it once, then go to System Settings > Privacy & Security and click "Open Anyway".
        Alternative: xattr -dr com.apple.quarantine "#{appdir}/NailCue.app"
        NailCue lives in the menu bar and asks for camera access on first use.
      EOS
    end
  end
end
