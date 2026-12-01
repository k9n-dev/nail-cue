import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TEXTS, type Texts } from '../i18n';
import { SettingsService } from '../services/settings.service';

/** Plain-language privacy explanation, kept in sync with the README privacy section. */
@Component({
  selector: 'nc-privacy',
  templateUrl: './privacy.html',
  styleUrl: './privacy.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Privacy {
  private readonly settings = inject(SettingsService);

  protected get t(): Texts {
    return TEXTS[this.settings.language()];
  }
}
