import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  input,
  output,
} from '@angular/core';
import { getISODay } from 'date-fns/getISODay';
import {
  IconComponent,
  type IconName,
  registerUiKitTexts,
  SegBarComponent,
  UI_KIT_INTL,
  UiKitTranslatePipe,
} from '@stupa-makers/ui-kit';
import type { CalendarEntry, DaySummary } from './calendar.types';
import { fullDate, parseDay } from './calendar-format';
import { type CalendarDay, shiftDay } from './calendar-grid.util';
import { type MonthRow, entryTime, iconOf, kindTextOf, lookClass, summaryParts } from './calendar.util';
import { UI_KIT_CALENDAR_TEXTS } from './calendar.texts';

const KEY_STEPS: Readonly<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

/**
 * The month grid of the desktop Kalender: a copy of the grid of the app Kalender page. Each
 * day is its own segment, 2px apart (001780); an entry over several days is a bar over its
 * days. A press on a day picks it. The arrow keys move the picked day (a day left or right, a
 * week up or down), Home and End go to the start and the end of the week, and the focus
 * follows the day. The host is the grid.
 *
 * A day with a summary shows the summary in place of its single entries (003650). An entry
 * with a look has the tone and the dashed edge of the look (003651). `compact` is the form
 * for the phone: the day number, the bar of the summary, a dot for a mark and the bars as
 * strips (003652).
 */
@Component({
  selector: 'app-calendar-month-view',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, SegBarComponent, UiKitTranslatePipe],
  templateUrl: './calendar-month-view.component.html',
  styleUrl: './calendar-month-view.component.scss',
  host: {
    role: 'grid',
    tabindex: '-1',
    '[attr.aria-label]': 'label()',
    '[attr.aria-busy]': "loading() ? 'true' : null",
    '[class.calm--wide]': 'wide()',
    '[class.calm--compact]': 'compact()',
    '(keydown)': 'onKey($event)',
  },
})
export class CalendarMonthViewComponent {
  /** The texts of the view, registered before the first render (002237). */
  protected readonly viewTexts = registerUiKitTexts(UI_KIT_CALENDAR_TEXTS);

  private readonly i18n = inject(UI_KIT_INTL);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  /** The weeks of the month with their entries (`monthRows`). */
  readonly rows = input.required<readonly MonthRow[]>();
  /** The short weekday names, Monday first. */
  readonly weekdays = input.required<readonly string[]>();
  /** The picked day, `YYYY-MM-DD`. */
  readonly selectedDay = input.required<string>();
  /** The name of the grid ("November 2026"). */
  readonly label = input('');
  readonly loading = input(false);
  /** The page fills the window: the weeks share its height. */
  readonly wide = input(false);
  /** The compact form for the phone (003652). */
  readonly compact = input(false);

  /** A day was picked. */
  readonly selectDay = output<string>();

  onKey(event: KeyboardEvent): void {
    const day = parseDay(this.selectedDay());
    if (!day) return;
    const weekday = getISODay(day) - 1;
    const delta: number | undefined =
      event.key === 'Home' ? -weekday : event.key === 'End' ? 6 - weekday : KEY_STEPS[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    this.selectDay.emit(shiftDay(this.selectedDay(), delta));
    afterNextRender(
      () => this.host.nativeElement.querySelector<HTMLElement>('.cal__day[tabindex="0"]')?.focus(),
      { injector: this.injector },
    );
  }

  /**
   * The name of a day cell for a screen reader: "Mittwoch, 11. November 2026, Heute, 2 Einträge".
   * A day with a summary names the note, the value, the target, the delta and each mark with
   * their labels, and its entries only when it has some (003650).
   */
  dayLabel(day: CalendarDay, count: number, summary: DaySummary | null = null): string {
    const text = fullDate(day.iso, this.i18n.formatLocale()) || day.iso;
    const today = day.isToday ? `, ${this.i18n.translate('meetings.overview.today')}` : '';
    const entries =
      count === 0
        ? this.i18n.translate('calendar.day.none')
        : count === 1
          ? this.i18n.translate('calendar.day.one')
          : this.i18n.translate('calendar.day.many', { n: count });
    if (!summary) return `${text}${today}, ${entries}`;
    return [`${text}${today}`, ...summaryParts(summary), ...(count > 0 ? [entries] : [])].join(', ');
  }

  readonly look = lookClass;

  icon(e: CalendarEntry): IconName | null {
    return iconOf(e);
  }

  /** The text of the kind of an entry, for an entry without a time. */
  kindText(e: CalendarEntry): string {
    return kindTextOf(e, (key) => this.i18n.translate(key));
  }

  /** "14:00 – 15:30", or the days of an entry over several days. */
  time(e: CalendarEntry): string {
    return entryTime(e, this.i18n.formatLocale());
  }
}
