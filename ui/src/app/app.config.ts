import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';

// No zone.js: change detection is driven by signals.
export const appConfig: ApplicationConfig = {
  providers: [provideBrowserGlobalErrorListeners()],
};
