import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import type { CalendarEntry, DaySummary } from './calendar.types';
import { type IconName, registerUiKitTexts, UI_KIT_INTL } from '@stupa-makers/ui-kit';
import { UiKitTranslatePipe } from '@stupa-makers/ui-kit';
import { longDate, shortTime, weekdayName } from './calendar-format';
import { IconComponent } from '@stupa-makers/ui-kit';
import type { CalendarDay } from './calendar-grid.util';
import {
  type Block,
  DAY_HOURS,
  allDayOf,
  dayBlocks,
  iconOf,
  isSpan,
  lookClass,
  openHour,
  spanText,
} from './calendar.util';
import { UI_KIT_CALENDAR_TEXTS } from './calendar.texts';

/** One day column of the week view. */
interface WeekColumn {
  readonly day: CalendarDay;
  readonly weekday: string;
  /** "Mittwoch, 11. November 2026": the name of the day for a screen reader. */
  readonly label: string;
  readonly allDay: readonly CalendarEntry[];
  readonly blocks: readonly Block[];
  /** The summary of the day, when the app gives one (003653). */
  readonly summary: DaySummary | null;
}

/**
 * The week view of the desktop Kalender (spec 000728): the seven days from Monday to Sunday
 * as columns with an hour axis. A timed entry is a block from its start to its end, and
 * a timed entry over several days has one block on each of its days (spec 000744). An
 * all-day entry and a due card are in the row above the hours.
 *
 * The axis shows the whole day, 00:00 to 24:00, so a block over several days ends at
 * midnight and not at the last hour of a shorter axis (spec 000746). The view opens at
 * 08:00, or at the first entry of the week when that is earlier. A press on the head of
 * a day picks the day, a press on an entry opens it.
 *
 * With `summaries`, a foot row below the hours shows the value, the target and the delta of
 * each day and stays in view while the hours scroll; the head of a day shows the icons of
 * its marks, the row above the hours its note, and a day with `off` has the second surface
 * (003653). An entry with a look has the tone and the dashed edge of the look (003651).
 */
@Component({
  selector: 'app-calendar-week-view',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, UiKitTranslatePipe],
  templateUrl: './calendar-week-view.component.html',
  styleUrl: './calendar-week-view.component.scss',
})
export class CalendarWeekViewComponent {
  /** The texts of the view, registered before the first render (002237). */
  protected readonly viewTexts = registerUiKitTexts(UI_KIT_CALENDAR_TEXTS);

  private readonly i18n = inject(UI_KIT_INTL);

  /** The seven days of the week. */
  readonly days = input.required<readonly CalendarDay[]>();
  /** The entries that the filters keep. */
  readonly entries = input.required<readonly CalendarEntry[]>();
  readonly selectedDay = input.required<string>();
  /** The name of the grid for a screen reader. */
  readonly label = input.required<string>();
  /** The summaries of the days: the foot row below the hours (003653). */
  readonly summaries = input<readonly DaySummary[]>([]);

  readonly selectDay = output<string>();
  readonly openEntry = output<CalendarEntry>();

  private readonly scroll = viewChild.required<ElementRef<HTMLElement>>('scroll');
  readonly hours = Array.from({ length: DAY_HOURS }, (_, i) => i);
  protected readonly hasSummaries = computed(() => this.summaries().length > 0);
  readonly columns = computed<readonly WeekColumn[]>(() => {
    const byDay = new Map(this.summaries().map((s) => [s.day, s]));
    return this.days().map((day) => {
      const summary = byDay.get(day.iso) ?? null;
      const date = longDate(day.iso, this.i18n.formatLocale());
      return {
        day,
        weekday: weekdayName(day.iso, this.i18n.formatLocale()),
        label: [date, ...(summary?.marks.map((m) => m.label) ?? [])].join(', '),
        allDay: allDayOf(this.entries(), day.iso),
        blocks: dayBlocks(this.entries(), day.iso, 0, DAY_HOURS),
        summary,
      };
    });
  });

  constructor() {
    afterNextRender(() => {
      const area = this.scroll().nativeElement;
      const first = openHour(
        this.entries(),
        this.days().map((d) => d.iso),
      );
      area.scrollTop = (area.scrollHeight / DAY_HOURS) * first;
    });
  }

  readonly look = lookClass;
  readonly time = shortTime;

  icon(e: CalendarEntry): IconName | null {
    return iconOf(e);
  }

  /**
   * "14:00 – 15:30 Jour fixe": the whole entry for the tooltip and a screen reader. An
   * entry over several days names its days too.
   */
  blockLabel(e: CalendarEntry): string {
    if (isSpan(e)) return `${spanText(e, this.i18n.formatLocale())} ${e.title}`;
    const end = e.endTime ? ` – ${shortTime(e.endTime)}` : '';
    return `${shortTime(e.startTime)}${end} ${e.title}`;
  }

  /** "08:00": an hour of the axis. */
  hourLabel(hour: number): string {
    return `${String(hour).padStart(2, '0')}:00`;
  }
}
