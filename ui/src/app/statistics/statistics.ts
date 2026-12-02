import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, output, signal } from '@angular/core';
import {
  aggregate,
  counterSummary,
  EMPTY_COUNTER,
  effectiveRange,
  effectiveResolution,
  HISTORY_RETENTION_DAYS,
  localDayKey,
  MAX_DAY_RESOLUTION_DAYS,
  movingAverage,
  parseDayKey,
  rangeDays,
  resolvePeriod,
  statsSummary,
  trend,
  type Bucket,
  type PeriodPreset,
  type ReminderCounter,
  type ReminderHistory,
  type Resolution,
} from '@nailcue/core';
import { TEXTS, type Texts } from '../i18n';
import { SettingsService } from '../services/settings.service';
import { StatsChart, type ChartBucket } from './stats-chart';

const PRESETS: readonly PeriodPreset[] = ['today', '7d', '30d', '90d', 'year', 'all', 'custom'];
const RESOLUTIONS: readonly Resolution[] = ['day', 'month', 'year'];
/** The moving average needs a full window to say anything. */
const AVERAGE_WINDOW = 7;

function addDays(date: Date, n: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
}

/** Statistics page: key figures, trend, accessible chart and the same values as a table. */
@Component({
  selector: 'nc-statistics',
  imports: [StatsChart],
  templateUrl: './statistics.html',
  styleUrl: './statistics.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Statistics implements OnInit {
  private readonly settings = inject(SettingsService);
  private readonly destroyRef = inject(DestroyRef);

  /** One short sentence for the shared status region, only after the user changed a control. */
  readonly announced = output<string>();

  protected readonly presets = PRESETS;
  protected readonly resolutions = RESOLUTIONS;

  protected readonly preset = signal<PeriodPreset>('30d');
  protected readonly requestedResolution = signal<Resolution>('day');
  protected readonly customFrom = signal(localDayKey(addDays(new Date(), -29)));
  protected readonly customTo = signal(localDayKey(new Date()));

  private readonly history = signal<ReminderHistory>({});
  private readonly counter = signal<ReminderCounter>(EMPTY_COUNTER);
  /** Moment of the last load. The page reloads on every counter change, so it never goes stale for long. */
  private readonly now = signal(new Date());

  protected readonly minDate = computed(() => localDayKey(addDays(this.now(), -(HISTORY_RETENTION_DAYS - 1))));
  protected readonly maxDate = computed(() => localDayKey(this.now()));

  private readonly lang = computed(() => this.settings.language());
  protected readonly period = computed(() =>
    resolvePeriod(this.preset(), this.now(), this.history(), { from: this.customFrom(), to: this.customTo() }),
  );
  /** The part of the period that has data. Null means: no history in this period. */
  protected readonly range = computed(() => effectiveRange(this.period(), this.history()));
  protected readonly dayAvailable = computed(() => rangeDays(this.range() ?? this.period()) <= MAX_DAY_RESOLUTION_DAYS);
  protected readonly resolution = computed(() =>
    effectiveResolution(this.range() ?? this.period(), this.requestedResolution()),
  );
  protected readonly buckets = computed<Bucket[]>(() => {
    const range = this.range();
    return range ? aggregate(this.history(), range, this.resolution()) : [];
  });
  protected readonly summary = computed(() => {
    const range = this.range();
    return range ? statsSummary(this.history(), range, this.now()) : null;
  });
  protected readonly trendInfo = computed(() => {
    const range = this.range();
    return range ? trend(this.history(), range) : null;
  });

  protected readonly chartBuckets = computed<ChartBucket[]>(() =>
    this.buckets().map((b) => ({ label: this.shortLabel(b), count: b.count })),
  );
  /** Only for day resolution and at least a full window; otherwise the line would be misleading. */
  protected readonly chartAverage = computed<Array<number | null>>(() =>
    this.resolution() === 'day' && this.buckets().length >= AVERAGE_WINDOW
      ? movingAverage(
          this.buckets().map((b) => b.count),
          AVERAGE_WINDOW,
        )
      : [],
  );
  protected readonly tableRows = computed(() => this.buckets().map((b) => ({ key: b.key, label: this.longLabel(b), count: b.count })));

  protected readonly totalText = computed(() => counterSummary(this.counter(), this.lang(), this.now()));
  protected readonly rangeText = computed(() => {
    const range = this.range();
    const s = this.summary();
    if (!range || !s) return '';
    return this.t.statsRange
      .replace('{from}', this.dayText(range.from, true))
      .replace('{to}', this.dayText(range.to, true))
      .replace('{days}', this.num(s.days));
  });
  protected readonly peakText = computed(() => {
    const peak = this.summary()?.peak;
    return peak ? `${this.num(peak.count)} (${this.dayText(peak.day, true)})` : this.t.statsNoPeak;
  });
  protected readonly trendText = computed(() => {
    const info = this.trendInfo();
    if (!info) return '';
    const t = this.t;
    const first = this.num(info.firstAvg);
    const second = this.num(info.secondAvg);
    const percent = this.num(Math.abs(info.percent ?? 0));
    const template = {
      insufficient: t.statsTrendInsufficient,
      down: t.statsTrendDown,
      up: info.percent === null ? t.statsTrendUpNoPercent : t.statsTrendUp,
      similar: t.statsTrendSimilar,
    }[info.kind];
    return template.replace('{percent}', percent).replace('{first}', first).replace('{second}', second);
  });
  /** Why the numbers may differ from the total: reminders from before the history started. */
  protected readonly historyNote = computed(() => {
    const first = Object.keys(this.history()).sort()[0];
    if (!first) return '';
    const inHistory = Object.values(this.history()).reduce((sum, hours) => sum + hours.reduce((s, n) => s + n, 0), 0);
    const older = this.counter().total - inHistory;
    const since = this.t.statsNoteSince.replace('{date}', this.dayText(first, true));
    return older > 0 ? `${since} ${this.t.statsNoteOlder.replace('{count}', this.num(older))}` : since;
  });
  protected readonly olderOnlyNote = computed(() => {
    const total = this.counter().total;
    return total > 0 && !this.range() ? this.t.statsNoteOlder.replace('{count}', this.num(total)) : '';
  });
  protected readonly chartDescription = computed(() => {
    const range = this.range();
    const s = this.summary();
    if (!range || !s) return '';
    const t = this.t;
    let text = t.statsChartDesc
      .replace('{resolution}', this.resolutionName(this.resolution()))
      .replace('{from}', this.dayText(range.from, true))
      .replace('{to}', this.dayText(range.to, true))
      .replace('{sum}', this.num(s.sum));
    if (s.peak) {
      text += ` ${t.statsChartDescPeak.replace('{peak}', this.num(s.peak.count)).replace('{day}', this.dayText(s.peak.day, true))}`;
    }
    const info = this.trendInfo();
    if (info && info.kind !== 'insufficient') text += ` ${this.trendText()}`;
    return text;
  });
  protected readonly showAverageLegend = computed(() => this.chartAverage().some((v) => v !== null));

  protected get t(): Texts {
    return TEXTS[this.settings.language()];
  }

  ngOnInit(): void {
    void this.loadHistory();
    const api = window.nailcue?.counter;
    if (!api) return;
    this.destroyRef.onDestroy(
      api.onChanged((c) => {
        this.counter.set(c);
        void this.loadHistory();
      }),
    );
    void api.get().then((c) => this.counter.set(c));
  }

  protected presetName(preset: PeriodPreset): string {
    const t = this.t;
    return {
      today: t.statsPresetToday,
      '7d': t.statsPreset7d,
      '30d': t.statsPreset30d,
      '90d': t.statsPreset90d,
      year: t.statsPresetYear,
      all: t.statsPresetAll,
      custom: t.statsPresetCustom,
    }[preset];
  }

  protected resolutionName(resolution: Resolution): string {
    const t = this.t;
    return { day: t.statsResDay, month: t.statsResMonth, year: t.statsResYear }[resolution];
  }

  protected num(value: number): string {
    return new Intl.NumberFormat(this.lang(), { maximumFractionDigits: 2 }).format(value);
  }

  protected onPreset(event: Event): void {
    this.preset.set((event.target as HTMLSelectElement).value as PeriodPreset);
    this.announceChange();
  }

  protected onCustom(which: 'from' | 'to', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    // An incomplete or cleared date field is ignored until the user enters a full date.
    if (!parseDayKey(value)) return;
    (which === 'from' ? this.customFrom : this.customTo).set(value);
    this.announceChange();
  }

  protected onResolution(resolution: Resolution): void {
    this.requestedResolution.set(resolution);
    this.announceChange();
  }

  private announceChange(): void {
    const period =
      this.preset() === 'custom'
        ? `${this.dayText(this.period().from, true)} – ${this.dayText(this.period().to, true)}`
        : this.presetName(this.preset());
    this.announced.emit(
      this.t.statsAnnounce.replace('{period}', period).replace('{sum}', this.num(this.summary()?.sum ?? 0)),
    );
  }

  private async loadHistory(): Promise<void> {
    const api = window.nailcue?.stats;
    if (!api) return;
    const history = await api.get();
    this.now.set(new Date());
    this.history.set(history);
  }

  private bucketDate(bucket: Bucket): Date | null {
    return parseDayKey(bucket.key.length === 10 ? bucket.key : bucket.key.length === 7 ? `${bucket.key}-01` : `${bucket.key}-01-01`);
  }

  private dayText(key: string, withYear: boolean): string {
    const date = parseDayKey(key);
    if (!date) return key;
    return new Intl.DateTimeFormat(this.lang(), {
      day: 'numeric',
      month: 'short',
      ...(withYear ? { year: 'numeric' } : {}),
    }).format(date);
  }

  /** Axis label: as short as possible, with the year only when the range reaches over a year boundary. */
  private shortLabel(bucket: Bucket): string {
    const date = this.bucketDate(bucket);
    if (!date) return bucket.key;
    const range = this.range();
    const crossesYears = range ? range.from.slice(0, 4) !== range.to.slice(0, 4) : false;
    const lang = this.lang();
    switch (this.resolution()) {
      case 'day':
        return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', ...(crossesYears ? { year: '2-digit' } : {}) }).format(date);
      case 'month':
        return new Intl.DateTimeFormat(lang, { month: 'short', year: '2-digit' }).format(date);
      case 'year':
        return String(date.getFullYear());
    }
  }

  /** Table label: complete, because the table is the exact view of the data. */
  private longLabel(bucket: Bucket): string {
    const date = this.bucketDate(bucket);
    if (!date) return bucket.key;
    const lang = this.lang();
    switch (this.resolution()) {
      case 'day':
        return new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(date);
      case 'month':
        return new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric' }).format(date);
      case 'year':
        return String(date.getFullYear());
    }
  }
}
