import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal, type Type } from '@angular/core';
import { SettingsService } from './services/settings.service';

export type ViewName = 'settings' | 'debug' | 'detector' | 'overlay';

/**
 * The window role is only used to pick the UI. What a window may do is decided in the main
 * process from its own registry, never from this query value.
 */
export function readView(search: string): ViewName {
  const view = new URLSearchParams(search).get('view');
  return view === 'debug' || view === 'detector' || view === 'overlay' ? view : 'settings';
}

/** Lazy-loads the view so MediaPipe code only ends up in the debug and detector chunks. */
async function loadView(view: ViewName): Promise<Type<unknown>> {
  switch (view) {
    case 'debug':
      return (await import('./debug/debug')).Debug;
    case 'detector':
      return (await import('./detector-host/detector-host')).DetectorHost;
    case 'overlay':
      return (await import('./overlay-view/overlay-view')).OverlayView;
    case 'settings':
      return (await import('./settings/settings')).Settings;
  }
}

@Component({
  selector: 'nc-root',
  imports: [NgComponentOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (view(); as component) {
      <ng-container *ngComponentOutlet="component" />
    }
  `,
})
export class App implements OnInit {
  private readonly settings = inject(SettingsService);
  protected readonly view = signal<Type<unknown> | null>(null);

  async ngOnInit(): Promise<void> {
    // Settings (and the resolved language) first, so the first paint is in the right language.
    await this.settings.load();
    this.view.set(await loadView(readView(window.location.search)));
  }
}
