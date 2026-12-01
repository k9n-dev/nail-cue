import { ChangeDetectionStrategy, Component, output, signal } from '@angular/core';
import { detectLang, TEXTS } from '../i18n';

@Component({
  selector: 'nc-consent',
  templateUrl: './consent.html',
  styleUrl: './consent.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Consent {
  protected readonly t = TEXTS[detectLang()];
  protected readonly declined = signal(false);
  readonly accepted = output<void>();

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
