import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Consent } from './consent/consent';
import { Debug } from './debug/debug';
import { SettingsService } from './services/settings.service';

@Component({
  selector: 'nc-root',
  imports: [Consent, Debug],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (settings.ready()) {
      @if (settings.consentGiven()) {
        <nc-debug [autostart]="autostart()" />
      } @else {
        <nc-consent (accepted)="onAccepted()" />
      }
    }
  `,
})
export class App implements OnInit {
  protected readonly settings = inject(SettingsService);
  protected readonly autostart = signal(false);

  ngOnInit(): void {
    void this.settings.load();
  }

  protected async onAccepted(): Promise<void> {
    await this.settings.giveConsent();
    this.autostart.set(true);
  }
}
