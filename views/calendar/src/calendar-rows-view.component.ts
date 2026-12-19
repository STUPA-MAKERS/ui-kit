import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  type Action,
  AvatarComponent,
  ButtonComponent,
  IconComponent,
  type IconName,
  ListItemComponent,
  MEDIA,
  type PersonRef,
  StatusTextComponent,
  UI_KIT_INTL,
  mediaQuery,
  registerUiKitTexts,
} from '@stupa-makers/ui-kit';
import { fullDate } from './calendar-format';
import { UI_KIT_CALENDAR_TEXTS } from './calendar.texts';
import type { CalendarDay } from './calendar-grid.util';
import { CalendarLegendComponent, type LegendItem } from './calendar-legend.component';
import type { CalendarEntry, CalendarTone } from './calendar.types';
import { type Bar, laneCount, lookClass, onDay, weekBars } from './calendar.util';

/** One column of the rows view: a day, for example "17" with "Fr". */
export interface RowsColumn {
  readonly key: string;
  readonly label: string;
  readonly sub?: string;
}

/** A day of a row. A day with `off` has the second surface. */
export type RowDay = CalendarDay & { readonly off?: boolean };

/** One row of the rows view: a month, a person (003654). */
export interface CalendarRow {
  readonly key: string;
  readonly title: string;
  /** A muted line under the title: data, never a hint. */
  readonly sub?: string;
  /** Shows before the title. */
  readonly avatar?: PersonRef;
  /** The title is a button. */
  readonly opens?: boolean;
  /** The row of today: the title is strong. */
  readonly current?: boolean;
  /** One per column from the first on; fewer leave the last columns empty. */
  readonly days: readonly RowDay[];
  readonly entries: readonly CalendarEntry[];
  readonly state?: { readonly text: string; readonly tone: CalendarTone };
  /** Icons before the state, each with its name for a screen reader: data, never a hint. */
  readonly marks?: readonly { readonly icon: IconName; readonly label: string }[];
  /** One button at the end of the row. */
  readonly action?: Action;
}

/** A row with its bars and the cells of its columns. */
interface ShownRow {
  readonly row: CalendarRow;
  readonly bars: readonly Bar[];
  readonly lanes: number;
  /** One per column: the day, or null for an empty last column. */
  readonly cells: readonly (RowDay | null)[];
  /** One per day, for the strip of the list form: the classes of the part. */
  readonly parts: readonly string[];
}

/** The move of a key: rows down and days to the right, or an end of the row. */
type Move = { readonly rows: number; readonly days: number } | 'home' | 'end';

const MOVES: Readonly<Record<string, Move>> = {
  ArrowLeft: { rows: 0, days: -1 },
  ArrowRight: { rows: 0, days: 1 },
  ArrowUp: { rows: -1, days: 0 },
  ArrowDown: { rows: 1, days: 0 },
  Home: 'home',
  End: 'end',
};

const clamp = (value: number, max: number): number => Math.min(Math.max(value, 0), max);

/**
 * The rows view (003654): a grid with one row per thing (a month, a person) and one column
 * per day. Each day is a segment as in the month grid, an entry is a bar over its days with
 * the look of (003651), and the end of a row shows its state and one action. The year grid of
 * twelve months and the grid of persons over the days of a month are this one view with
 * different rows.
 *
 * A press on a day picks it and emits `openDay`. The arrow keys move the picked day in the row and between the
 * rows, Home and End go to the first and the last day of the row. The title column and the
 * column of state and action stay in view when the days scroll sideways.
 *
 * At phone width the rows are one row group: the title, a narrow strip with one part per day
 * and the state. A press on a row opens it (003655).
 *
 * The view knows no route, no permission and no server, and writes no text of its own.
 */
@Component({
  selector: 'app-calendar-rows-view',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, ButtonComponent, CalendarLegendComponent, IconComponent, ListItemComponent, StatusTextComponent],
  templateUrl: './calendar-rows-view.component.html',
  styleUrl: './calendar-rows-view.component.scss',
})
export class CalendarRowsViewComponent {
  /** The texts of the view, registered before the first render (002237). */
  protected readonly viewTexts = registerUiKitTexts(UI_KIT_CALENDAR_TEXTS);

  private readonly i18n = inject(UI_KIT_INTL);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  readonly columns = input.required<readonly RowsColumn[]>();
  readonly rows = input.required<readonly CalendarRow[]>();
  /** The picked day, `YYYY-MM-DD`. */
  readonly selectedDay = input<string | null>(null);
  /** The name of the grid for a screen reader. */
  readonly label = input.required<string>();
  /** A line of samples below the rows. */
  readonly legend = input<readonly LegendItem[]>([]);
  readonly loading = input(false);

  readonly selectDay = output<{ readonly row: CalendarRow; readonly day: string }>();
  /** A press on a day, not a move with a key: an app opens the day from it. */
  readonly openDay = output<{ readonly row: CalendarRow; readonly day: string }>();
  readonly openRow = output<CalendarRow>();
  readonly rowAction = output<{ readonly row: CalendarRow; readonly key: string }>();

  /** A phone shows the list form (003655). */
  protected readonly phone = mediaQuery(MEDIA.phone);

  /**
   * The row of the picked day. The same day is in every row of a grid of persons, so the
   * view keeps the row of the last press or key; without one it is the first row with the day.
   */
  private readonly pickedRow = signal<string | null>(null);

  protected readonly shown = computed<readonly ShownRow[]>(() => {
    const count = this.columns().length;
    return this.rows().map((row) => {
      const days = row.days.slice(0, count);
      const bars = weekBars(row.entries, days, true);
      return {
        row,
        bars,
        lanes: Math.max(1, laneCount(bars)),
        cells: Array.from({ length: count }, (_, i) => days[i] ?? null),
        parts: days.map((day) => {
          const entry = onDay(row.entries, day.iso)[0];
          if (entry) return lookClass({ look: { tone: 'neutral', ...entry.look } });
          return day.off ? 'crv__part--off' : '';
        }),
      };
    });
  });

  /** The key of the row and the day that the focus and the picked look are on. */
  protected readonly active = computed<{ readonly row: string; readonly day: string } | null>(() => {
    const rows = this.rows();
    const day = this.selectedDay();
    const has = (row: CalendarRow): boolean => row.days.some((d) => d.iso === day);
    const picked = rows.find((r) => r.key === this.pickedRow() && has(r)) ?? rows.find(has);
    if (picked && day) return { row: picked.key, day };
    const first = rows.find((r) => r.days.length > 0);
    return first ? { row: first.key, day: first.days[0].iso } : null;
  });

  /** The columns that are today in every row that has them: their head is strong. */
  protected readonly todayColumns = computed<readonly boolean[]>(() => {
    const rows = this.rows().filter((r) => r.days.length > 0);
    return this.columns().map((_, i) => rows.length > 0 && rows.every((r) => !r.days[i] || r.days[i].isToday));
  });

  protected readonly look = lookClass;

  /** The classes of a bar: its look, or the plain bar of the month grid. */
  protected barClass(e: CalendarEntry): string {
    return lookClass(e);
  }

  /** "Mittwoch, 11. November 2026": the name of a day for a screen reader. */
  protected dayLabel(row: CalendarRow, day: RowDay): string {
    const date = fullDate(day.iso, this.i18n.formatLocale()) || day.iso;
    const today = day.isToday ? `, ${this.i18n.translate('meetings.overview.today')}` : '';
    const titles = onDay(row.entries, day.iso).map((e) => e.title);
    return [`${row.title}, ${date}${today}`, ...titles].join(', ');
  }

  protected pick(row: CalendarRow, day: string): void {
    this.pickedRow.set(row.key);
    this.selectDay.emit({ row, day });
  }

  protected press(row: CalendarRow, day: string): void {
    this.pick(row, day);
    this.openDay.emit({ row, day });
  }

  protected onKey(event: KeyboardEvent): void {
    const move: Move | undefined = MOVES[event.key];
    const at = this.active();
    if (!move || !at) return;
    const rows = this.rows().filter((r) => r.days.length > 0);
    const rowIndex = rows.findIndex((r) => r.key === at.row);
    if (rowIndex < 0) return;
    event.preventDefault();
    const dayIndex = Math.max(0, rows[rowIndex].days.findIndex((d) => d.iso === at.day));
    const row = rows[clamp(rowIndex + (typeof move === 'string' ? 0 : move.rows), rows.length - 1)];
    const last = Math.min(row.days.length, this.columns().length) - 1;
    const next = move === 'home' ? 0 : move === 'end' ? last : clamp(dayIndex + move.days, last);
    this.pick(row, row.days[next].iso);
    afterNextRender(
      () => this.host.nativeElement.querySelector<HTMLElement>('.crv__day[tabindex="0"]')?.focus(),
      { injector: this.injector },
    );
  }
}
