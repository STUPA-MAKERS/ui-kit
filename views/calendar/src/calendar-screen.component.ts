import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Directive,
  NgZone,
  type OnDestroy,
  TemplateRef,
  computed,
  contentChild,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { Router } from '@angular/router';
import { addDays } from 'date-fns/addDays';
import { addMonths } from 'date-fns/addMonths';
import { addYears } from 'date-fns/addYears';
import { endOfMonth } from 'date-fns/endOfMonth';
import { endOfYear } from 'date-fns/endOfYear';
import { getYear } from 'date-fns/getYear';
import { startOfMonth } from 'date-fns/startOfMonth';
import { startOfDay } from 'date-fns/startOfDay';
import { startOfYear } from 'date-fns/startOfYear';
import {
  ButtonComponent,
  ButtonGroupComponent,
  EmptyStateComponent,
  FabComponent,
  FilterSelectComponent,
  IconComponent,
  ListGroupComponent,
  ListItemComponent,
  MetaLineComponent,
  PageFrame,
  PageHeaderComponent,
  RowMenuComponent,
  SearchPillComponent,
  SegmentedComponent,
  SkeletonComponent,
  StickyBarComponent,
  UI_KIT_INTL,
  UiKitTranslatePipe,
  loadedData,
  registerUiKitTexts,
  type Action,
  type FilterDef,
  type IconName,
  type ListQuery,
  type LoadState,
  type RowMenuItem,
  type RowMenuSection,
  type ScreenHead,
  type SelectOption,
  type UiKitTextKey,
} from '@stupa-makers/ui-kit';
import { errorToastOn, injectWidthClass } from '@stupa-makers/ui-kit/screens';

import { CalendarDayListViewComponent } from './calendar-day-list-view.component';
import { dayMonth, dayMonthYear, isoDay, monthYear, parseDay, weekdayDate } from './calendar-format';
import { type CalendarDay, gridRange, monthGrid, monthOf, shiftDay, weekOf, weekdayNames } from './calendar-grid.util';
import { CalendarLegendComponent, type LegendItem } from './calendar-legend.component';
import { CalendarMonthViewComponent } from './calendar-month-view.component';
import { CALENDAR_NOW } from './calendar-now';
import { CalendarRowsViewComponent, type CalendarRow, type RowsColumn } from './calendar-rows-view.component';
import { CalendarWeekViewComponent } from './calendar-week-view.component';
import { UI_KIT_CALENDAR_TEXTS } from './calendar.texts';
import type { CalendarEntry, DaySummary } from './calendar.types';
import { LIST_CHUNK, type DayRange, dayList, daysBetween, entryTime, iconOf, kindTextOf, monthRows, onDay } from './calendar.util';


/** One level of the calendar: a grid and the step of the stepper. (spec 002248) */
export interface CalendarLevel {
  readonly key: string;
  readonly label: string;
  /** `none`: the level has no grid, and the block below takes its place. */
  readonly grid: 'week' | 'month' | 'rows' | 'none';
  /** The step of the stepper and the span of the title. */
  readonly step: 'week' | 'month' | 'year';
}

/** The selection above the calendar that picks whose or which data it shows. (spec 002248) */
export interface CalendarScope {
  readonly label: string;
  readonly value: string;
  readonly options: readonly SelectOption[];
}

/** What the screen emits for an action: its key, and the button that was pressed. */
export interface CalendarScreenAction {
  readonly key: string;
  /** The button of the action, for a popover of the app that opens below it; null for a menu item. */
  readonly anchor: HTMLElement | null;
}

/**
 * The content of the panel beside the grid, with kit components. Without it the panel is the
 * day list of the picked day.
 */
// eslint-disable-next-line @angular-eslint/directive-selector -- fixed slot name (002217)
@Directive({ selector: 'ng-template[screenPanel]', standalone: true })
export class ScreenPanelDirective {
  readonly template = inject<TemplateRef<unknown>>(TemplateRef);
}

/** A block below the grid, in the column of the grid. */
// eslint-disable-next-line @angular-eslint/directive-selector -- fixed slot name (002217)
@Directive({ selector: 'ng-template[screenBelow]', standalone: true })
export class ScreenBelowDirective {
  readonly template = inject<TemplateRef<unknown>>(TemplateRef);
}

const STORE_PREFIX = 'ui-kit.calendar.level:';

/** The path of the page, the key of its stored level. */
function pagePath(url: string): string {
  return url.split(/[?#]/)[0];
}

/**
 * The level that this browser picked last on the page with this address, when it is one of
 * `levels`, else `fallback` (000728). A page reads it for the first value of `view`; the
 * screen stores each pick. A blocked storage gives the fallback.
 */
export function storedCalendarLevel(url: string, levels: readonly string[], fallback: string): string {
  try {
    const stored = localStorage.getItem(STORE_PREFIX + pagePath(url));
    return stored !== null && levels.includes(stored) ? stored : fallback;
  } catch {
    return fallback;
  }
}

function storeLevel(url: string, key: string): void {
  try {
    localStorage.setItem(STORE_PREFIX + pagePath(url), key);
  } catch {
    // Nothing to do: the level is a convenience, not data.
  }
}

const sameRange = (a: DayRange, b: DayRange): boolean => a.from === b.from && a.to === b.to;

/**
 * The calendar screen (spec 002248): the head with the stepper, the level control, "Heute" and
 * the actions, the search and the filter chips, the grid of the shown level, and the panel
 * beside it. The grid is the month grid, the week view or the rows view of `/views/calendar`;
 * the screen builds no grid of its own. A phone shows a list of days (000726), or with
 * `phone: 'grid'` the compact month grid (003652), the week view or the list form of the rows
 * view (003655).
 *
 * The app holds the level, the day and the data and gives them in; the screen emits each
 * intent. It knows no route of an entry, no permission and no server.
 */
@Component({
  selector: 'app-calendar-screen',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    ButtonComponent,
    ButtonGroupComponent,
    CalendarDayListViewComponent,
    CalendarLegendComponent,
    CalendarMonthViewComponent,
    CalendarRowsViewComponent,
    CalendarWeekViewComponent,
    EmptyStateComponent,
    FabComponent,
    FilterSelectComponent,
    IconComponent,
    ListGroupComponent,
    ListItemComponent,
    MetaLineComponent,
    PageHeaderComponent,
    RowMenuComponent,
    SearchPillComponent,
    SegmentedComponent,
    SkeletonComponent,
    StickyBarComponent,
    UiKitTranslatePipe,
  ],
  host: { '[class.cs--wide]': 'wide()' },
  templateUrl: './calendar-screen.component.html',
  styleUrl: './calendar-screen.component.scss',
})
export class CalendarScreenComponent implements OnDestroy {
  /** The texts of the screen, registered before the first render (002237). */
  protected readonly viewTexts = registerUiKitTexts(UI_KIT_CALENDAR_TEXTS);

  /** The head. A wide and a narrow screen show no visible title (001771). */
  readonly head = input.required<ScreenHead>();
  /** The level control; with one level there is no control. */
  readonly levels = input.required<readonly CalendarLevel[]>();
  /** The key of the shown level. */
  readonly view = input.required<string>();
  /** The picked day, `YYYY-MM-DD`. */
  readonly day = input.required<string>();
  readonly entries = input.required<LoadState<readonly CalendarEntry[]>>();
  /** The summaries of the days of the month grid and the week view (003650, 003653). */
  readonly summaries = input<readonly DaySummary[]>([]);
  /** The rows of a level with the grid `rows` (003654). */
  readonly rows = input<readonly CalendarRow[]>([]);
  /** The columns of the rows view; default the days of the shown span. */
  readonly columns = input<readonly RowsColumn[] | null>(null);
  /** A line of samples below each grid (003654). */
  readonly legend = input<readonly LegendItem[]>([]);
  readonly scope = input<CalendarScope | null>(null);
  readonly search = input(false);
  /** The filter chips, in a row of their own below the search (001946). */
  readonly filters = input<readonly FilterDef[]>([]);
  readonly actions = input<readonly Action[]>([]);
  /** The phone shows a list of days, or the grids in their compact forms. */
  readonly phone = input<'days' | 'grid'>('days');
  /**
   * The hits of the search for the text that the screen emitted last, or null while there is
   * no search. `loading` with `previous` keeps the last hits while the next read runs. A wide
   * screen lists the hits below the search field, a list of days shows them in place of the days.
   */
  readonly hits = input<LoadState<readonly CalendarEntry[]> | null>(null);
  /** The keys of the actions whose button shows pressed, for example while its popover is open. */
  readonly pressed = input<readonly string[]>([]);
  /** The phone shows no visible title either: a public page is named by its header (003493). */
  readonly titleHidden = input(false);

  readonly viewChange = output<string>();
  readonly dayChange = output<string>();
  /** The days that the screen shows: the app reads their entries. */
  readonly rangeChange = output<DayRange>();
  /** The id of the entry to open. */
  readonly entryOpen = output<string>();
  readonly create = output<{ readonly start: string; readonly end?: string }>();
  /** The search or a filter changed. */
  readonly query = output<ListQuery>();
  readonly scopeChange = output<string>();
  readonly rowOpen = output<CalendarRow>();
  /** A press on a day of a row of the rows view, with its row. */
  readonly rowDay = output<{ readonly row: CalendarRow; readonly day: string }>();
  readonly rowAction = output<{ readonly row: CalendarRow; readonly key: string }>();
  readonly acted = output<CalendarScreenAction>({ alias: 'action' });

  protected readonly intl = inject(UI_KIT_INTL);
  private readonly router = inject(Router);
  private readonly frame = inject(PageFrame);
  private readonly zone = inject(NgZone);
  private readonly now = inject(CALENDAR_NOW);
  protected readonly panelSlot = contentChild(ScreenPanelDirective);
  protected readonly belowSlot = contentChild(ScreenBelowDirective);

  protected readonly titleId = `cs-title-${Math.random().toString(36).slice(2, 10)}`;
  protected readonly width = injectWidthClass();
  /** Wide (>= 1200px): the panel beside the grid, and the page does not scroll. */
  protected readonly wide = computed(() => this.width() === 'wide');
  protected readonly isPhone = computed(() => this.width() === 'phone');
  /** The phone shows the list of days (000726). */
  protected readonly listOfDays = computed(() => this.isPhone() && this.phone() === 'days');

  /** The day of today. A timer moves it on at midnight (`scheduleMidnight`). */
  private readonly today = signal<Date>(this.now());
  protected readonly todayIso = computed(() => isoDay(this.today()));
  private midnightTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly level = computed<CalendarLevel>(() => {
    const levels = this.levels();
    return levels.find((l) => l.key === this.view()) ?? levels[0];
  });
  protected readonly levelOptions = computed(() =>
    this.levels().map((l) => ({ value: l.key, label: l.label })),
  );
  private readonly date = computed(() => parseDay(this.day()) ?? this.today());

  protected readonly week = computed(() => weekOf(this.day(), this.today()));
  private readonly weeks = computed<readonly (readonly CalendarDay[])[]>(() =>
    monthGrid(monthOf(this.date()), this.today()),
  );
  protected readonly weekdays = computed(() => weekdayNames(this.intl.formatLocale()));

  /** The first and the last day of the step: the week, the month or the year of the day. */
  private readonly span = computed<DayRange>(() => {
    const d = this.date();
    switch (this.level().step) {
      case 'week':
        return { from: this.week()[0].iso, to: this.week()[6].iso };
      case 'month':
        return { from: isoDay(startOfMonth(d)), to: isoDay(endOfMonth(d)) };
      case 'year':
        return { from: isoDay(startOfYear(d)), to: isoDay(endOfYear(d)) };
    }
  });

  /** "November 2026", "09.11. – 15.11.2026" for a week, "2026" for a year. */
  protected readonly title = computed(() => {
    const locale = this.intl.formatLocale();
    switch (this.level().step) {
      case 'week':
        return `${dayMonth(this.week()[0].iso, locale)} – ${dayMonthYear(this.week()[6].iso, locale)}`;
      case 'month':
        return monthYear(this.date(), locale);
      case 'year':
        return String(getYear(this.date()));
    }
  });
  protected readonly prevLabel = computed(() =>
    this.intl.translate(`calendar.prev.${this.level().step}` satisfies UiKitTextKey),
  );
  protected readonly nextLabel = computed(() =>
    this.intl.translate(`calendar.next.${this.level().step}` satisfies UiKitTextKey),
  );

  /** The days that the list of days of the phone holds: from today on, wider with each "load more". */
  private readonly listRanges = signal<readonly DayRange[]>([this.chunkFrom(this.todayIso())]);
  /** The days to read. A pick of a day inside the grid keeps the range, so it reads nothing. */
  private readonly range = computed<DayRange>(
    () => {
      if (this.listOfDays()) {
        const list = this.listRanges();
        return { from: list[0].from, to: list[list.length - 1].to };
      }
      return this.level().grid === 'month' ? gridRange(this.weeks()) : this.span();
    },
    { equal: sameRange },
  );

  private readonly data = computed(() => loadedData(this.entries()) ?? []);
  protected readonly loading = computed(() => this.entries().state === 'loading');
  /** The first read is out: the page draws the shape of its rows. */
  protected readonly firstLoad = computed(() => this.loading() && !this.data().length);
  /** A failed read with nothing on screen: the face shows the error text (002405). */
  protected readonly failed = computed(() => {
    const e = this.entries();
    return e.state === 'error' ? e.message : null;
  });
  /** The text of the empty list of days: the heading of an empty state of the app, else the kit text. */
  protected readonly emptyText = computed(() => {
    const e = this.entries();
    return e.state === 'empty' ? e.heading : this.intl.translate('calendar.list.empty');
  });

  protected readonly shown = computed(() => this.data());
  protected readonly monthRows = computed(() => monthRows(this.shown(), this.weeks(), this.summaries()));
  protected readonly dayEntries = computed(() => onDay(this.shown(), this.day()));
  /** "Mi, 11.11.2026 · Heute": the name of the panel for a screen reader. */
  protected readonly dayHeading = computed(() => this.dayText(this.day()));
  /** The days of the list of days with their entries. */
  protected readonly days = computed(() =>
    dayList(
      this.shown(),
      this.listRanges().flatMap((r) => daysBetween(r.from, r.to)),
    ).map((day) => ({ ...day, label: this.dayText(day.iso) })),
  );
  /** The columns of the rows view: those of the app, else one per day of the longest row. */
  protected readonly rowColumns = computed<readonly RowsColumn[]>(() => {
    const own = this.columns();
    if (own) return own;
    const longest = this.rows().reduce<readonly CalendarDay[]>((a, r) => (r.days.length > a.length ? r.days : a), []);
    return longest.map((d) => ({ key: d.iso, label: String(d.day) }));
  });

  protected readonly text = signal('');
  protected readonly activeHit = signal(0);
  protected readonly searching = computed(() => this.text().trim().length >= 2);
  /** The app answered for the text in the field, so "Keine Treffer" is true. */
  protected readonly searched = computed(() => this.hits()?.state === 'ready');
  protected readonly busy = computed(() => this.hits()?.state === 'loading');
  protected readonly hitList = computed(() => {
    const hits = this.hits();
    return (hits && loadedData(hits)) ?? [];
  });

  /** The actions of the button group: every action that is no menu item. */
  protected readonly groupActions = computed(() => this.actions().filter((a) => a.priority !== 'menu'));
  /** The floating button of the phone: the first action with the priority `fab`. */
  protected readonly fab = computed(() => this.actions().find((a) => a.priority === 'fab') ?? null);
  /** The ⋮ menu of the phone: every action but the floating one, in sections by `group`. */
  protected readonly menu = computed<readonly RowMenuSection[]>(() => {
    const fab = this.fab();
    const rest = this.actions().filter((a) => a !== fab);
    const groups = [...new Set(rest.map((a) => a.group ?? ''))];
    return groups.map((g) => ({
      items: rest
        .filter((a) => (a.group ?? '') === g)
        .map((a): RowMenuItem => ({
          id: a.key,
          label: a.label,
          icon: a.icon,
          danger: a.kind === 'danger',
          disabledReason: a.disabled ? (a.disabledReason ?? '') : null,
        })),
    }));
  });
  /** The ⋮ menu of the wider widths: the actions with the priority `menu`. */
  protected readonly wideMenu = computed<readonly RowMenuSection[]>(() => {
    const items = this.actions().filter((a) => a.priority === 'menu');
    return items.length ? [{ items: items.map((a): RowMenuItem => ({ id: a.key, label: a.label, icon: a.icon })) }] : [];
  });

  constructor() {
    this.scheduleMidnight();
    inject(DestroyRef).onDestroy(() => {
      if (this.midnightTimer !== null) clearTimeout(this.midnightTimer);
    });
    effect(() => this.frame.fill.set(this.wide()));
    effect(() => {
      const range = this.range();
      untracked(() => this.rangeChange.emit(range));
    });
    // New hits: the mark starts at the first one.
    effect(() => {
      this.hits();
      untracked(() => this.activeHit.set(0));
    });
    errorToastOn(() => this.entries());
  }

  ngOnDestroy(): void {
    this.frame.fill.set(false);
  }

  protected setLevel(key: string | null): void {
    const level = this.levels().find((l) => l.key === key);
    if (!level) return;
    storeLevel(this.router.url, level.key);
    this.viewChange.emit(level.key);
  }

  /** A step back or on: a week, a month or a year. The day stays, or is the last of a shorter month. */
  protected step(delta: number): void {
    const d = this.date();
    const step = this.level().step;
    const next = step === 'week' ? addDays(d, 7 * delta) : step === 'month' ? addMonths(d, delta) : addYears(d, delta);
    this.dayChange.emit(isoDay(next));
  }

  /** "Heute": the span of today, today picked. */
  protected goToday(): void {
    this.dayChange.emit(this.todayIso());
  }

  protected selectDay(iso: string): void {
    if (parseDay(iso)) this.dayChange.emit(iso);
  }

  protected icon(e: CalendarEntry): IconName | null {
    return iconOf(e);
  }

  protected kindText(e: CalendarEntry): string {
    return kindTextOf(e, (key) => this.intl.translate(key));
  }

  /** "Mi, 11.11.2026 · 14:00": the day and the time of a search hit. */
  protected hitWhen(e: CalendarEntry): string {
    const locale = this.intl.formatLocale();
    const day = weekdayDate(e.startsOn, locale);
    const time = e.startsOn === e.endsOn ? entryTime(e, locale) : '';
    return time ? `${day} · ${time}` : day;
  }

  /** The meta parts of a hit: the day and time, the kind, the source. */
  protected hitParts(e: CalendarEntry): readonly string[] {
    return [this.kindText(e), e.source ?? ''].filter(Boolean);
  }

  protected setText(text: string): void {
    this.text.set(text);
    this.emitQuery();
  }

  /** The keys of the search: the arrows move the mark, Enter takes the hit, Escape ends it. */
  protected onSearchKey(event: KeyboardEvent): void {
    const hits = this.hitList();
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        if (!hits.length) return;
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        this.activeHit.update((i) => (i + step + hits.length) % hits.length);
        return;
      }
      case 'Enter': {
        const hit = hits[this.activeHit()];
        if (hit) this.jump(hit);
        return;
      }
      case 'Escape':
        if (this.text()) this.setText('');
        return;
      default:
        return;
    }
  }

  /** Take a hit: show its span and pick its day. A list of days has no grid, so it opens the entry. */
  protected jump(e: CalendarEntry): void {
    if (this.listOfDays()) this.entryOpen.emit(e.id);
    else this.selectDay(e.startsOn);
    this.setText('');
  }

  protected filterValue(f: FilterDef): string {
    return typeof f.value === 'string' ? f.value : '';
  }

  protected filterValues(f: FilterDef): readonly string[] {
    return Array.isArray(f.value) ? (f.value as readonly string[]) : [];
  }

  /** The chip text (000663): the name, then name and value. */
  protected filterText(f: FilterDef): string {
    const hit = (f.options ?? []).find((o) => o.value !== '' && o.value === f.value);
    return hit ? `${f.label}: ${hit.label}` : f.label;
  }

  protected filterActive(f: FilterDef): boolean {
    return Array.isArray(f.value) ? f.value.length > 0 : !!f.value;
  }

  protected setFilter(f: FilterDef, value: string | readonly string[]): void {
    this.emitQuery({ [f.key]: value });
  }

  /** An action with a route navigates; every other action is emitted with its key. */
  protected run(a: Action, anchor: EventTarget | null = null): void {
    if (a.disabled || a.busy) return;
    if (a.route) {
      void this.router.navigate([...a.route.commands], { queryParams: a.route.query });
      return;
    }
    this.acted.emit({ key: a.key, anchor: anchor instanceof HTMLElement ? anchor : null });
  }

  protected runItem(item: RowMenuItem): void {
    const action = this.actions().find((a) => a.key === item.id);
    if (action) this.run(action);
  }

  /** Load the days before the first day of the list of days. */
  protected loadEarlier(): void {
    const first = this.listRanges()[0].from;
    this.listRanges.update((list) => [{ from: shiftDay(first, -LIST_CHUNK), to: shiftDay(first, -1) }, ...list]);
  }

  /** Load the days after the last day of the list of days. */
  protected loadLater(): void {
    const ranges = this.listRanges();
    this.listRanges.update((list) => [...list, this.chunkFrom(shiftDay(ranges[ranges.length - 1].to, 1))]);
  }

  private emitQuery(change: Readonly<Record<string, string | readonly string[]>> = {}): void {
    const filters = Object.fromEntries(this.filters().map((f) => [f.key, f.value]));
    this.query.emit({ search: this.text(), filters: { ...filters, ...change }, sort: null });
  }

  private chunkFrom(from: string): DayRange {
    return { from, to: shiftDay(from, LIST_CHUNK - 1) };
  }

  private dayText(iso: string): string {
    const day = weekdayDate(iso, this.intl.formatLocale());
    return iso === this.todayIso() ? `${day} · ${this.intl.translate('meetings.overview.today')}` : day;
  }

  /**
   * Move "today" on at the next midnight, and again every night after. A timer of a
   * sleeping device fires late, so the clock is read again when it fires. The timer
   * runs outside the zone: a pending day-long timer would keep the app from "stable".
   */
  private scheduleMidnight(): void {
    const now = this.now();
    const wait = startOfDay(addDays(now, 1)).getTime() - now.getTime();
    this.midnightTimer = this.zone.runOutsideAngular(() =>
      setTimeout(
        () => {
          this.today.set(this.now());
          this.scheduleMidnight();
        },
        Math.max(wait, 1000),
      ),
    );
  }
}
