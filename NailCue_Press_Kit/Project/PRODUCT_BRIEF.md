# NailCue — Product brief

**Tagline:** Catch the habit. Break the cycle.  
**Platform:** macOS  
**Concept:** A discreet camera-assisted habit-awareness app for nail biting and picking.

## Core loop
1. User explicitly enables camera monitoring.
2. On-device vision estimates whether a hand is near the mouth or nails in a pattern associated with biting/picking.
3. Apply temporal smoothing and a confidence threshold to avoid flicker.
4. Show a gentle, configurable reminder.
5. Apply a cooldown so reminders do not become annoying.

## MVP
- Menu-bar app with clear camera status.
- Explicit camera permission and obvious pause/stop control.
- On-device inference; no frame storage or upload by default.
- Adjustable sensitivity, cooldown, quiet hours and reminder style.
- Optional local-only event counts; no medical claims.
- First-run explanation and privacy screen.

## Detection caveats
A single webcam view cannot reliably determine intent or distinguish every nail-biting/picking gesture. Treat detection as a probabilistic cue, not a diagnosis. Evaluate false positives across lighting, camera angles, skin tones, hand sizes and accessibility needs. Provide an easy way to dismiss or disable reminders.

## Suggested technical direction
- Swift + SwiftUI for native macOS UI.
- AVFoundation for camera capture.
- Vision / Core ML for hand-pose or gesture inference.
- Use a temporal state machine (candidate → confirmed → cooldown) rather than triggering on one frame.
- Keep image processing local; do not persist frames.
- Request only camera permission; explain why it is needed.

## Reminder tone
Supportive, brief, non-judgemental. Examples:
- “A little pause?”
- “Hands away for a moment.”
- “Take a breath. You’ve got this.”

## Out of scope for MVP
- Medical diagnosis or treatment claims.
- Cloud video processing.
- Public leaderboards, streak pressure or shaming language.
