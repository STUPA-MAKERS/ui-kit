import { ChangeDetectionStrategy, Component, inject, input, output, computed } from '@angular/core';
import {
  EmptyStateComponent,
  IconComponent,
  type IconName,
  ListItemComponent,
  MetaLineComponent,
  registerUiKitTexts,
  SkeletonComponent,
  StatusTextComponent,
  UI_KIT_INTL,
  UiKitTranslatePipe,
} from '@stupa-makers/ui-kit';
import type { CalendarEntry } from './calendar.types';
import { CalendarChevronComponent } from './calendar-chevron.component';
import { answerKey, answerKind, entryTime, iconOf, kindTextOf, lookClass } from './calendar.util';
import { UI_KIT_CALENDAR_TEXTS } from './calendar.texts';

/**
 * The entries of the picked day beside the desktop month grid: one row group, like the list
 * of Aktivität (001770), a copy of the day list of the app Kalender page. Each row shows the
 * kind, the time, the source, the place and the own answer, and opens its entry. While the
 * first read runs it shows the skeleton, and a failed read shows the face with `errorText`;
 * the app shows the retry. An entry with a look shows the icon and the kind text of the look,
 * and its lead takes the tone and the dashed edge (003651).
 */
@Component({
  selector: 'app-calendar-day-list-view',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CalendarChevronComponent,
    EmptyStateComponent,
    IconComponent,
    ListItemComponent,
    MetaLineComponent,
    SkeletonComponent,
    StatusTextComponent,
    UiKitTranslatePipe,
  ],
  templateUrl: './calendar-day-list-view.component.html',
  styleUrl: './calendar-day-list-view.component.scss',
  host: {
    '[attr.role]': "plain() ? null : 'region'",
    '[attr.aria-live]': "plain() ? null : 'polite'",
    '[attr.aria-label]': 'plain() ? null : label()',
    '[class.cal-day--fill]': 'fill()',
  },
})
export class CalendarDayListViewComponent {
  /** The texts of the view, registered before the first render (002237). */
  protected readonly viewTexts = registerUiKitTexts(UI_KIT_CALENDAR_TEXTS);

  private readonly i18n = inject(UI_KIT_INTL);

  /** The entries of the picked day. */
  readonly entries = input.required<readonly CalendarEntry[]>();
  /** The name of the list ("Mittwoch, 11. November"). */
  readonly label = input('');
  readonly loading = input(false);
  /** The first read runs: the skeleton shows. */
  readonly firstLoad = input(false);
  /** The read failed: the face with `errorText` shows. */
  readonly error = input(false);
  readonly errorText = input('');
  /**
   * The list is the whole content of a pane with a height of its own (the pane beside the
   * month grid): the view takes the free height and its empty state centres in it (002650).
   */
  readonly fill = input(false);
  /**
   * `list`: the rows of one day in the list of days of the phone (000726): no arrow, no place,
   * a sub line of one line, and no region of its own, because the list names the day.
   */
  readonly variant = input<'panel' | 'list'>('panel');
  protected readonly plain = computed(() => this.variant() === 'list');

  readonly openEntry = output<CalendarEntry>();

  readonly look = lookClass;

  icon(e: CalendarEntry): IconName | null {
    return iconOf(e);
  }

  /** The text of the kind of an entry: of its look, else of its kind (003651). */
  kindText(e: CalendarEntry): string {
    return kindTextOf(e, (key) => this.i18n.translate(key));
  }

  /** The colour of the kind text: the tone of the look. */
  tone(e: CalendarEntry): 'accent' | 'warn' | 'neutral' {
    return e.look?.tone ?? 'neutral';
  }
  readonly answerKey = answerKey;
  readonly answerKind = answerKind;

  protected readonly listState = computed<'error' | 'loading' | 'empty' | 'list'>(() =>
    this.error()
      ? 'error'
      : this.firstLoad()
      ? 'loading'
      : !this.entries().length && !this.loading()
      ? 'empty'
      : 'list',
  );

  /** "14:00 – 15:30", or the days of an entry over several days. */
  time(e: CalendarEntry): string {
    return entryTime(e, this.i18n.formatLocale());
  }
}
