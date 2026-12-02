import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { niceMax } from '@nailcue/core';

export interface ChartBucket {
  /** Short label for the axis. */
  label: string;
  count: number;
}

/** Width of one bucket in the SVG coordinate system (the height is fixed at 100). */
const SLOT = 10;
const HEIGHT = 100;

/**
 * Bar chart with an optional moving-average line, drawn as plain SVG (no chart library).
 * The accessible name and description come from the parent through the two ids; the complete
 * values are always available in the parent's data table. No tooltips and no animation.
 */
@Component({
  selector: 'nc-stats-chart',
  templateUrl: './stats-chart.html',
  styleUrl: './stats-chart.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatsChart {
  readonly buckets = input.required<readonly ChartBucket[]>();
  /** Moving average per bucket (null while the window is not filled). Empty array hides the line. */
  readonly average = input<ReadonlyArray<number | null>>([]);
  readonly titleId = input.required<string>();
  readonly descId = input.required<string>();

  protected readonly width = computed(() => Math.max(1, this.buckets().length) * SLOT);
  protected readonly height = HEIGHT;
  protected readonly max = computed(() =>
    niceMax(Math.max(0, ...this.buckets().map((b) => b.count), ...this.average().map((v) => v ?? 0))),
  );

  protected readonly bars = computed(() => {
    const max = this.max();
    return this.buckets().map((b, i) => {
      const h = (b.count / max) * HEIGHT;
      return { x: i * SLOT + 1, y: HEIGHT - h, w: SLOT - 2, h };
    });
  });

  protected readonly line = computed(() => {
    const max = this.max();
    const points = this.average().flatMap((v, i) =>
      v === null ? [] : [`${i * SLOT + SLOT / 2},${(HEIGHT - (v / max) * HEIGHT).toFixed(2)}`],
    );
    return points.length >= 2 ? points.join(' ') : '';
  });

  protected readonly xLabels = computed(() => {
    const b = this.buckets();
    const first = b[0]?.label ?? '';
    const last = b[b.length - 1]?.label ?? '';
    const middle = b.length >= 5 ? (b[Math.floor((b.length - 1) / 2)]?.label ?? '') : '';
    return { first, middle, last: b.length > 1 ? last : '' };
  });
}
