# Build prompt — NailCue macOS MVP

Build a native macOS application named **NailCue** using Swift and SwiftUI.

NailCue is a gentle habit-awareness companion. With the user's explicit consent, it uses the Mac camera to estimate possible nail-biting or nail-picking gestures and shows a discreet reminder. It must not shame the user or claim medical efficacy.

Please implement in small, compiling milestones:
1. Create a menu-bar app shell with a SwiftUI settings window.
2. Add explicit camera permission flow using AVFoundation. Show a clear camera-on indicator and a prominent pause/stop action.
3. Add a replaceable gesture-detection protocol and a mock detector first. Do not pretend the mock detector is real AI.
4. Add a debounced temporal state machine with configurable confidence threshold and reminder cooldown.
5. Display a native, dismissible notification or subtle overlay.
6. Add settings for sensitivity, cooldown, quiet hours and reminder wording.
7. Keep camera frames in memory only. Do not save or transmit frames. Make privacy behaviour explicit in the UI.
8. Add tests for state transitions, cooldown and quiet hours.

Use the supplied Brand/NailCue_AppIcon_Master_1024.png as the app icon source. Use the supplied brand colours as a starting point. Prioritise accessibility, low CPU usage, clear permission UX and user control.

Important: do not claim reliable nail-biting recognition until a real model has been trained/evaluated. Keep the detector modular so a Core ML/Vision model can be added later.
