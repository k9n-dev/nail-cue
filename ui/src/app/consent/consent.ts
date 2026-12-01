import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { TEXTS, type Texts } from '../i18n';
import { SettingsService } from '../services/settings.service';

@Component({
  selector: 'nc-consent',
  templateUrl: './consent.html',
  styleUrl: './consent.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Consent {
  private readonly settings = inject(SettingsService);
  protected readonly declined = signal(false);
  readonly accepted = output<void>();

  protected get t(): Texts {
    return TEXTS[this.settings.language()];
  }

  protected accept(): void {
    this.accepted.emit();
  }

  protected decline(): void {
    this.declined.set(true);
  }

  protected review(): void {
    this.declined.set(false);
  }
}
