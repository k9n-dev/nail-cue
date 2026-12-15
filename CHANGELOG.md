# nailcue

## 0.4.0

### Minor Changes

- 34f7b7d: feat: overlay reminders can rotate through about 20 accessible colour templates picked at random, with an optional short shake that respects reduced motion.

## 0.3.2

### Patch Changes

- 43e049a: fix: recover the camera after sleep or screen lock and turn a hung camera start into a retry or an error.

## 0.3.1

### Patch Changes

- 1e380e8: fix: follow the system default camera automatically and remember a manually chosen camera.

## 0.3.0

### Minor Changes

- c2c84ae: feat: lower the default sensitivity threshold from 0.25 to 0.2. It applies to new installations only; saved settings stay unchanged.

### Patch Changes

- 1301ca9: fix: show the reminder overlay on the display that holds the mouse pointer, also when the pointer is in the dock or menu bar strip of a second monitor.

## 0.2.0

### Minor Changes

- c44e3c3: feat: add a statistics page with reminder counts per day, month and year, averages per day and hour, and a trend chart. The reminder counter is reset once on update, because earlier reminders have no day or hour and cannot be placed in the history.

### Patch Changes

- 24dad85: Fix: on macOS the reminder overlay now appears at the cursor position over fullscreen apps instead of on a different desktop (Space).

## 0.1.1

### Patch Changes

- b2b14b4: Fix: on macOS the reminder overlay now appears at the cursor position over fullscreen apps instead of on a different desktop (Space).
