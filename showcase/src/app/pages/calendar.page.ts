import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FactsComponent, SectionComponent, type Action, type LoadState } from '@stupa-makers/ui-kit';
import {
  CALENDAR_NOW,
  CalendarMonthViewComponent,
  CalendarRowsViewComponent,
  CalendarScreenComponent,
  CalendarWeekViewComponent,
  ScreenBelowDirective,
  ScreenPanelDirective,
  monthGrid,
  monthRows,
  weekOf,
  weekdayNames,
  type CalendarEntry,
  type CalendarLevel,
} from '@stupa-makers/ui-kit/views/calendar';

import {
  CAL_BLOCKS,
  CAL_ENTRIES,
  CAL_LEGEND,
  CAL_SPANS,
  CAL_SUMMARIES,
  CAL_TODAY,
  CAL_TODAY_ISO,
  PERSON_COLUMNS,
  PERSON_ROWS,
  YEAR_COLUMNS,
  YEAR_ROWS,
} from '../../../../testing/calendar';

const DECEMBER = monthGrid({ year: 2026, month: 11 }, CAL_TODAY);
const fixedNow = { provide: CALENDAR_NOW, useValue: () => CAL_TODAY };

/** The rows view (003654, 003655): a year of twelve months and a month of persons. */
@Component({
  selector: 'sc-calendar-rows-page',
  imports: [CalendarRowsViewComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>Jahr: zwölf Monate</h2>
    <app-calendar-rows-view
      label="2026"
      [columns]="yearColumns"
      [rows]="yearRows"
      [selectedDay]="day()"
      [legend]="legend"
      (selectDay)="day.set($event.day)"
    />
    <h2>Monat: Personen</h2>
    <app-calendar-rows-view
      label="Dezember 2026"
      [columns]="personColumns"
      [rows]="personRows"
      [selectedDay]="day()"
      [legend]="legend.slice(0, 4)"
      (selectDay)="day.set($event.day)"
    />
  `,
})
export class CalendarRowsPage {
  protected readonly yearColumns = YEAR_COLUMNS;
  protected readonly yearRows = YEAR_ROWS;
  protected readonly personColumns = PERSON_COLUMNS;
  protected readonly personRows = PERSON_ROWS;
  protected readonly legend = CAL_LEGEND;
  protected readonly day = signal(CAL_TODAY_ISO);
}

/** The month grid with a summary per day (003650), entries with a look (003651), and its compact form (003652). */
@Component({
  selector: 'sc-calendar-month-page',
  imports: [CalendarMonthViewComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>Monat mit Summen</h2>
    <app-calendar-month-view
      label="Dezember 2026"
      [rows]="rows"
      [weekdays]="weekdays"
      [selectedDay]="day()"
      (selectDay)="day.set($event)"
    />
    <h2>Kompakt</h2>
    <div [style.max-width.px]="358">
      <app-calendar-month-view
        label="Dezember 2026"
        [compact]="true"
        [rows]="rows"
        [weekdays]="weekdays"
        [selectedDay]="day()"
        (selectDay)="day.set($event)"
      />
    </div>
  `,
})
export class CalendarMonthPage {
  protected readonly rows = monthRows(CAL_SPANS, DECEMBER, CAL_SUMMARIES);
  protected readonly weekdays = weekdayNames('de-DE');
  protected readonly day = signal(CAL_TODAY_ISO);
}

/** The week view with a summary below each day (003653). */
@Component({
  selector: 'sc-calendar-week-page',
  imports: [CalendarWeekViewComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>Woche mit Summen</h2>
    <div [style.height.px]="640" [style.display]="'flex'">
      <app-calendar-week-view
        label="14.12. – 20.12.2026"
        [days]="days"
        [entries]="entries"
        [summaries]="summaries"
        [selectedDay]="day()"
        (selectDay)="day.set($event)"
      />
    </div>
  `,
})
export class CalendarWeekPage {
  protected readonly days = weekOf(CAL_TODAY_ISO, CAL_TODAY);
  protected readonly entries = [...CAL_BLOCKS, ...CAL_SPANS];
  protected readonly summaries = CAL_SUMMARIES;
  protected readonly day = signal(CAL_TODAY_ISO);
}

const TWO_LEVELS: readonly CalendarLevel[] = [
  { key: 'week', label: 'Woche', grid: 'week', step: 'week' },
  { key: 'month', label: 'Monat', grid: 'month', step: 'month' },
];

/** The calendar screen with the two levels of a Kalender: search, filter chips and the day list. */
@Component({
  selector: 'sc-calendar-screen-page',
  imports: [CalendarScreenComponent],
  providers: [fixedNow],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-calendar-screen
      [head]="{ title: 'Kalender' }"
      [levels]="levels"
      [view]="view()"
      [day]="day()"
      [entries]="entries"
      [search]="true"
      [filters]="filters"
      [actions]="actions"
      (viewChange)="view.set($event)"
      (dayChange)="day.set($event)"
    />
  `,
})
export class CalendarScreenPage {
  protected readonly levels = TWO_LEVELS;
  protected readonly view = signal('month');
  protected readonly day = signal(CAL_TODAY_ISO);
  protected readonly entries: LoadState<readonly CalendarEntry[]> = { state: 'ready', data: CAL_ENTRIES };
  protected readonly filters = [
    {
      key: 'kind',
      label: 'Art',
      icon: 'funnel',
      kind: 'multi',
      value: [],
      options: [
        { value: 'meeting', label: 'Sitzung' },
        { value: 'appointment', label: 'Termin' },
      ],
    },
  ] as const;
  protected readonly actions: readonly Action[] = [
    { key: 'subscribe', label: 'Kalender-Abo', icon: 'cal', priority: 'head' },
    { key: 'create', label: 'Termin anlegen', icon: 'plus', priority: 'fab' },
  ];
}

const THREE_LEVELS: readonly CalendarLevel[] = [
  ...TWO_LEVELS,
  { key: 'year', label: 'Jahr', grid: 'rows', step: 'year' },
];

/**
 * The calendar screen with three levels, a scope, summaries, the panel slot and a block below
 * the grid: a calendar of sums per day, with the compact grid on the phone.
 */
@Component({
  selector: 'sc-calendar-sums-page',
  imports: [CalendarScreenComponent, FactsComponent, ScreenBelowDirective, ScreenPanelDirective, SectionComponent],
  providers: [fixedNow],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-calendar-screen
      [head]="{ title: 'Arbeitszeit' }"
      [levels]="levels"
      [view]="view()"
      [day]="day()"
      [entries]="entries()"
      [summaries]="summaries"
      [rows]="rows()"
      [columns]="columns()"
      [legend]="legend"
      [scope]="scope()"
      [actions]="actions"
      phone="grid"
      (viewChange)="view.set($event)"
      (dayChange)="day.set($event)"
      (scopeChange)="who.set($event)"
    >
      <ng-template screenPanel>
        <app-section heading="Dezember 2026">
          <dl appFacts [card]="true">
            <div>
              <dt>Ist</dt>
              <dd>98:15</dd>
            </div>
            <div>
              <dt>Soll bis gestern</dt>
              <dd>96:00</dd>
            </div>
            <div>
              <dt>Differenz</dt>
              <dd>+2:15</dd>
            </div>
          </dl>
        </app-section>
      </ng-template>
      @if (who() === 'all') {
        <ng-template screenBelow>
          <app-section heading="Monate">
            <dl appFacts [card]="true">
              <div>
                <dt>Abgezeichnet</dt>
                <dd>9</dd>
              </div>
              <div>
                <dt>Offen</dt>
                <dd>3</dd>
              </div>
            </dl>
          </app-section>
        </ng-template>
      }
    </app-calendar-screen>
  `,
})
export class CalendarSumsPage {
  protected readonly levels = THREE_LEVELS;
  protected readonly view = signal('month');
  protected readonly day = signal(CAL_TODAY_ISO);
  protected readonly who = signal('me');
  protected readonly summaries = CAL_SUMMARIES;
  protected readonly legend = CAL_LEGEND;
  protected readonly scope = computed(() => ({
    label: 'Person',
    value: this.who(),
    options: [
      { value: 'me', label: 'Erika Beispiel' },
      { value: 'all', label: 'Alle Beschäftigten' },
    ],
  }));
  protected readonly entries = computed<LoadState<readonly CalendarEntry[]>>(() => ({
    state: 'ready',
    data: this.view() === 'week' ? [...CAL_BLOCKS, ...CAL_SPANS] : CAL_SPANS,
  }));
  protected readonly rows = computed(() => (this.who() === 'all' ? PERSON_ROWS : YEAR_ROWS));
  protected readonly columns = computed(() => (this.who() === 'all' ? PERSON_COLUMNS : YEAR_COLUMNS));
  protected readonly actions: readonly Action[] = [
    { key: 'create', label: 'Zeit eintragen', icon: 'plus', priority: 'fab' },
  ];
}
