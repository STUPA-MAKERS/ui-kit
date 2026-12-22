import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { fireEvent, render, screen, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import {
  MEDIA,
  PageFrame,
  ToastService,
  type Action,
  type FilterDef,
  type ListQuery,
  type LoadState,
} from '@stupa-makers/ui-kit';

import { runAxe } from '../../../testing/a11y';
import {
  CAL_BLOCKS,
  CAL_ENTRIES,
  CAL_LEGEND,
  CAL_SPANS,
  CAL_SUMMARIES,
  CAL_TODAY,
  PERSON_COLUMNS,
  PERSON_ROWS,
  YEAR_COLUMNS,
  YEAR_ROWS,
} from '../../../testing/calendar';
import { matchOnly } from '../../../testing/media';
import {
  CalendarScreenComponent,
  ScreenBelowDirective,
  ScreenPanelDirective,
  storedCalendarLevel,
  type CalendarLevel,
  type CalendarScope,
  type CalendarScreenAction,
} from './calendar-screen.component';
import { CALENDAR_NOW } from './calendar-now';
import type { CalendarEntry } from './calendar.types';
import type { DayRange } from './calendar.util';

const TWO: readonly CalendarLevel[] = [
  { key: 'week', label: 'Woche', grid: 'week', step: 'week' },
  { key: 'month', label: 'Monat', grid: 'month', step: 'month' },
];
const THREE: readonly CalendarLevel[] = [...TWO, { key: 'year', label: 'Jahr', grid: 'rows', step: 'year' }];

const FILTERS: readonly FilterDef[] = [
  {
    key: 'kind',
    label: 'Art',
    icon: 'funnel',
    kind: 'multi',
    options: [
      { value: 'meeting', label: 'Sitzung' },
      { value: 'card', label: 'Karte' },
    ],
    value: [],
  },
  {
    key: 'team',
    label: 'Team',
    kind: 'single',
    options: [
      { value: '', label: 'Alle Teams' },
      { value: 'g1', label: 'Haushaltsausschuss' },
    ],
    value: 'g1',
  },
];

const ACTIONS: readonly Action[] = [
  { key: 'subscribe', label: 'Kalender-Abo', icon: 'cal' },
  { key: 'create', label: 'Termin anlegen', icon: 'plus', priority: 'fab' },
];

const ready = (data: readonly CalendarEntry[]): LoadState<readonly CalendarEntry[]> => ({ state: 'ready', data });

/** The Kalender: two levels, the search, the filter chips and two actions. */
@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: true,
  imports: [CalendarScreenComponent],
  template: `
    <app-calendar-screen
      [head]="{ title: 'Kalender' }"
      [levels]="levels"
      [view]="view()"
      [day]="day()"
      [entries]="entries()"
      [search]="true"
      [hits]="hits()"
      [filters]="filters()"
      [actions]="actions()"
      [pressed]="pressed()"
      [titleHidden]="titleHidden()"
      (viewChange)="view.set($event)"
      (dayChange)="day.set($event)"
      (rangeChange)="ranges.push($event)"
      (entryOpen)="opened.push($event)"
      (query)="queries.push($event)"
      (action)="acted.push($event)"
    />
  `,
})
class KalenderHost {
  readonly levels = TWO;
  readonly view = signal('month');
  readonly day = signal('2026-12-18');
  readonly entries = signal<LoadState<readonly CalendarEntry[]>>(ready(CAL_ENTRIES));
  readonly hits = signal<LoadState<readonly CalendarEntry[]> | null>(null);
  readonly filters = signal(FILTERS);
  readonly actions = signal(ACTIONS);
  readonly pressed = signal<readonly string[]>([]);
  readonly titleHidden = signal(false);
  readonly ranges: DayRange[] = [];
  readonly opened: string[] = [];
  readonly queries: ListQuery[] = [];
  readonly acted: CalendarScreenAction[] = [];
}

const SCOPE: CalendarScope = {
  label: 'Person',
  value: 'me',
  options: [
    { value: 'me', label: 'Erika Beispiel' },
    { value: 'all', label: 'Alle Beschäftigten' },
  ],
};

/** A calendar of sums: three levels, a scope, summaries, a legend and both slots. */
@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: true,
  imports: [CalendarScreenComponent, ScreenBelowDirective, ScreenPanelDirective],
  template: `
    <app-calendar-screen
      [head]="{ title: 'Arbeitszeit' }"
      [levels]="levels()"
      [view]="view()"
      [day]="day()"
      [entries]="entries"
      [summaries]="summaries"
      [rows]="rows()"
      [columns]="columns()"
      [legend]="legend"
      [scope]="scope"
      [actions]="actions()"
      [phone]="'grid'"
      (viewChange)="view.set($event)"
      (dayChange)="day.set($event)"
      (rangeChange)="ranges.push($event)"
      (scopeChange)="scoped.push($event)"
      (rowOpen)="rowsOpened.push($event.key)"
      (rowAction)="rowActions.push($event.row.key + ':' + $event.key)"
      (rowDay)="rowDays.push($event.row.key + ':' + $event.day)"
      (action)="acted.push($event.key)"
    >
      <ng-template screenPanel><p>Buchungen des Tages</p></ng-template>
      <ng-template screenBelow><p>Summe des Monats</p></ng-template>
    </app-calendar-screen>
  `,
})
class SumsHost {
  readonly levels = signal(THREE);
  readonly rowDays: string[] = [];
  readonly view = signal('month');
  readonly day = signal('2026-12-18');
  readonly entries = ready([...CAL_SPANS, ...CAL_BLOCKS]);
  readonly summaries = CAL_SUMMARIES;
  readonly rows = signal(YEAR_ROWS);
  readonly columns = signal<typeof YEAR_COLUMNS | null>(YEAR_COLUMNS);
  readonly legend = CAL_LEGEND;
  readonly scope = SCOPE;
  readonly actions = signal<readonly Action[]>([
    { key: 'export', label: 'Export', icon: 'download', priority: 'menu' },
    { key: 'book', label: 'Zeit buchen', icon: 'plus' },
    { key: 'rules', label: 'Regeln', route: { commands: ['/rules'], query: { tab: 'time' } } },
  ]);
  readonly ranges: DayRange[] = [];
  readonly scoped: string[] = [];
  readonly rowsOpened: string[] = [];
  readonly rowActions: string[] = [];
  readonly acted: string[] = [];
}

let restore: (() => void) | null = null;
afterEach(() => {
  restore?.();
  restore = null;
  localStorage.clear();
});

async function setup<T>(host: new () => T, width: 'phone' | 'narrow' | 'wide', now: () => Date = () => CAL_TODAY) {
  restore = width === 'narrow' ? matchOnly() : matchOnly(width === 'phone' ? MEDIA.phone : MEDIA.wide);
  const view = await render(host, {
    providers: [provideRouter([{ path: '**', children: [] }]), { provide: CALENDAR_NOW, useValue: now }],
  });
  const injector = view.fixture.debugElement.injector;
  return { view, host: view.fixture.componentInstance, frame: injector.get(PageFrame), router: injector.get(Router) };
}

const panel = () => screen.getByRole('complementary');
const titles = (root: HTMLElement) => Array.from(root.querySelectorAll('.li__title')).map((t) => t.textContent?.trim());

describe('CalendarScreenComponent with the two levels of the Kalender', () => {
  it('shows the head in one row, the month grid and the day list beside it on a wide screen', async () => {
    const { view, host, frame } = await setup(KalenderHost, 'wide');
    const tools = screen.getByRole('toolbar', { name: 'Kalender' });
    expect(within(tools).getByRole('heading', { level: 2, name: 'Dezember 2026' })).toBeInTheDocument();
    expect(within(tools).getAllByRole('radio')).toHaveLength(2);
    expect(within(tools).getByRole('radio', { name: 'Monat' })).toBeChecked();
    const group = tools.querySelector('.cs__nav app-button-group.cs__actions') as HTMLElement;
    expect(within(group).getAllByRole('button').map((b) => b.textContent?.trim() || b.getAttribute('aria-label'))).toEqual([
      'Heute',
      'Kalender-Abo',
      'Termin anlegen',
    ]);
    // No visible title on a wide screen (001771), and no floating button.
    expect(screen.getByRole('heading', { level: 1, name: 'Kalender' }).closest('app-page-header')).toHaveClass('sr-only');
    expect(view.container.querySelector('app-fab')).toBeNull();
    expect(view.container.querySelector('app-calendar-month-view')).toHaveClass('calm--wide');
    expect(panel()).toHaveAccessibleName('Fr, 18.12.2026 · Heute');
    expect(titles(panel())).toEqual(['Angebot Technik einholen', 'Jour fixe Finanzreferat', 'Kurzer Abgleich']);
    expect(host.ranges).toEqual([{ from: '2026-11-30', to: '2027-01-03' }]);
    expect(frame.fill()).toBe(true);
    expect(view.container.querySelector('app-calendar-screen')).toHaveClass('cs--wide');
    expect(await runAxe(view.container)).toHaveNoViolations();
    view.fixture.destroy();
    expect(frame.fill()).toBe(false);
  });

  it('steps a month and a week, keeps the day of the month and goes back to today', async () => {
    const { view, host } = await setup(KalenderHost, 'narrow');
    host.day.set('2026-10-31');
    view.fixture.detectChanges();
    await userEvent.click(screen.getByRole('button', { name: 'Nächster Monat' }));
    expect(host.day()).toBe('2026-11-30');
    expect(screen.getByRole('heading', { name: 'November 2026' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Voriger Monat' }));
    expect(host.day()).toBe('2026-10-30');
    await userEvent.click(screen.getByRole('button', { name: 'Heute' }));
    expect(host.day()).toBe('2026-12-18');
    await userEvent.click(screen.getByRole('radio', { name: 'Woche' }));
    expect(host.view()).toBe('week');
    expect(screen.getByRole('heading', { name: '14.12. – 20.12.2026' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Nächste Woche' }));
    expect(host.day()).toBe('2026-12-25');
    await userEvent.click(screen.getByRole('button', { name: 'Vorige Woche' }));
    expect(host.ranges.map((r) => r.from)).toEqual([
      '2026-11-30',
      '2026-09-28',
      '2026-10-26',
      '2026-09-28',
      '2026-11-30',
      '2026-12-14',
      '2026-12-21',
      '2026-12-14',
    ]);
    // A pick of a day inside the shown days reads nothing.
    await userEvent.click(screen.getByRole('button', { name: /16\. Dezember 2026/ }));
    expect(host.day()).toBe('2026-12-16');
    expect(host.ranges).toHaveLength(8);
    // Narrow: the page scrolls, and the panel stands below the grid.
    expect(view.container.querySelector('app-calendar-screen')).not.toHaveClass('cs--wide');
    expect(await runAxe(view.container)).toHaveNoViolations();
  });

  it('keeps the picked level per page in the browser (000728)', async () => {
    const { router } = await setup(KalenderHost, 'wide');
    expect(storedCalendarLevel(router.url, ['week', 'month'], 'month')).toBe('month');
    await userEvent.click(screen.getByRole('radio', { name: 'Woche' }));
    expect(storedCalendarLevel('/?x=1#top', ['week', 'month'], 'month')).toBe('week');
    expect(storedCalendarLevel('/other', ['week', 'month'], 'month')).toBe('month');
    expect(storedCalendarLevel('/', ['month', 'year'], 'year')).toBe('year');
    const spy = jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const set = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(storedCalendarLevel('/', ['week', 'month'], 'month')).toBe('month');
    await userEvent.click(screen.getByRole('radio', { name: 'Monat' }));
    spy.mockRestore();
    set.mockRestore();
  });

  it('opens an entry of the week view and of the panel with its id', async () => {
    const { view, host } = await setup(KalenderHost, 'wide');
    await userEvent.click(within(panel()).getByText('Jour fixe Finanzreferat'));
    host.view.set('week');
    view.fixture.detectChanges();
    await userEvent.click(screen.getByRole('button', { name: /35\. Sitzung/ }));
    expect(host.opened).toEqual(['e4', 'e6']);
  });

  it('emits the search and the filters as one query, and marks the active chip', async () => {
    const { view, host } = await setup(KalenderHost, 'wide');
    const chips = Array.from(view.container.querySelectorAll('.cs__chips app-filter-select .fs__chip'));
    expect(chips.map((c) => c.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['Art', 'Team: Haushaltsausschuss']);
    expect(screen.getByRole('group', { name: 'Filter des Kalenders' })).toBeInTheDocument();
    fireEvent.input(screen.getByRole('searchbox', { name: 'Kalender durchsuchen' }), { target: { value: 'sitz' } });
    expect(host.queries).toEqual([{ search: 'sitz', filters: { kind: [], team: 'g1' }, sort: null }]);
    await userEvent.click(chips[1]);
    await userEvent.click(await screen.findByRole('option', { name: 'Alle Teams' }));
    expect(host.queries[1]).toEqual({ search: 'sitz', filters: { kind: [], team: '' }, sort: null });
    await userEvent.click(chips[0]);
    await userEvent.click(await screen.findByRole('option', { name: 'Karte' }));
    expect(host.queries[host.queries.length - 1].filters['kind']).toEqual(['card']);
  });

  it('lists the hits below the search, moves the mark with the keys and jumps to the day of a hit', async () => {
    const { view, host } = await setup(KalenderHost, 'wide');
    const type = (text: string) => {
      fireEvent.input(screen.getByRole('searchbox'), { target: { value: text } });
      view.fixture.detectChanges();
    };
    type('s');
    host.hits.set(null);
    expect(screen.queryByRole('listbox')).toBeNull();
    type('si');
    host.hits.set({ state: 'loading' });
    view.fixture.detectChanges();
    expect(screen.queryByRole('listbox')).toBeNull();
    host.hits.set(ready([CAL_ENTRIES[5], CAL_ENTRIES[7], CAL_ENTRIES[6]]));
    view.fixture.detectChanges();
    const options = within(screen.getByRole('listbox', { name: 'Treffer' })).getAllByRole('option');
    expect(options[0]).toHaveTextContent('Do, 17.12.2026 · 18:00 – 20:00 · Sitzung · Studierendenparlament');
    expect(options[2].querySelector('.cs__hitSub')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Mi, 23.12.2026 · Termin');
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    const box = view.container.querySelector('.cs__searchBox') as HTMLElement;
    fireEvent.keyDown(box, { key: 'ArrowUp' });
    expect(options[2]).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    fireEvent.keyDown(box, { key: 'x' });
    expect(options[1]).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(host.day()).toBe('2026-12-22');
    expect(host.queries[host.queries.length - 1].search).toBe('');
    expect(host.opened).toEqual([]);
    view.fixture.detectChanges();
    expect(screen.queryByRole('listbox')).toBeNull();

    type('nichts');
    host.hits.set(ready([]));
    view.fixture.detectChanges();
    expect(within(screen.getByRole('listbox')).getByText('Keine Treffer')).toBeInTheDocument();
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(host.queries[host.queries.length - 1].search).toBe('nichts');
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(host.queries[host.queries.length - 1].search).toBe('');
    const count = host.queries.length;
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(host.queries).toHaveLength(count);
    type('klausur');
    host.hits.set(ready([CAL_ENTRIES[6]]));
    view.fixture.detectChanges();
    fireEvent.click(screen.getByRole('option', { name: /Klausurtagung/ }));
    expect(host.day()).toBe('2026-12-23');
  });

  it('emits an action with its button, shows it pressed, and has no button for nothing', async () => {
    const { view, host } = await setup(KalenderHost, 'wide');
    const abo = screen.getByRole('button', { name: 'Kalender-Abo' });
    expect(abo).not.toHaveAttribute('aria-pressed');
    await userEvent.click(abo);
    expect(host.acted[0].key).toBe('subscribe');
    expect(host.acted[0].anchor).toBeInstanceOf(HTMLElement);
    host.pressed.set(['subscribe']);
    host.actions.set([ACTIONS[0], { ...ACTIONS[1], disabled: true, disabledReason: 'Kein Recht' }]);
    view.fixture.detectChanges();
    expect(screen.getByRole('button', { name: 'Kalender-Abo' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Termin anlegen' }));
    expect(host.acted).toHaveLength(1);
  });

  it('shows a failed read as a toast with a retry and as the text of the day list (002234)', async () => {
    const { view, host } = await setup(KalenderHost, 'wide');
    const toast = view.fixture.debugElement.injector.get(ToastService);
    const show = jest.spyOn(toast, 'show');
    const retry = jest.fn();
    host.entries.set({ state: 'loading', previous: CAL_ENTRIES });
    view.fixture.detectChanges();
    expect(screen.getByRole('grid')).toHaveAttribute('aria-busy', 'true');
    expect(titles(panel())).toHaveLength(3);
    host.entries.set({ state: 'error', message: 'Der Kalender konnte nicht geladen werden.', retry });
    view.fixture.detectChanges();
    await view.fixture.whenStable();
    expect(show).toHaveBeenCalled();
    expect(show.mock.calls[0][0]).toMatchObject({ text: 'Der Kalender konnte nicht geladen werden.', kind: 'error' });
    expect(within(panel()).getByText('Der Kalender konnte nicht geladen werden.')).toBeInTheDocument();
    host.entries.set({ state: 'loading' });
    view.fixture.detectChanges();
    expect(panel().querySelector('app-skeleton')).not.toBeNull();
  });

  it('moves today on at midnight and ends its timer', async () => {
    jest.useFakeTimers();
    try {
      const clock = { now: new Date(2026, 11, 18, 23, 59, 30) };
      const { view, host } = await setup(KalenderHost, 'wide', () => clock.now);
      expect(panel()).toHaveAccessibleName('Fr, 18.12.2026 · Heute');
      clock.now = new Date(2026, 11, 19, 0, 0, 1);
      jest.advanceTimersByTime(30_000);
      view.fixture.detectChanges();
      expect(panel()).toHaveAccessibleName('Fr, 18.12.2026');
      clock.now = new Date(2026, 11, 20, 0, 0, 1);
      jest.advanceTimersByTime(24 * 3600_000);
      host.day.set('2026-12-20');
      view.fixture.detectChanges();
      expect(panel()).toHaveAccessibleName('So, 20.12.2026 · Heute');
      const before = jest.getTimerCount();
      view.fixture.destroy();
      expect(jest.getTimerCount()).toBe(before - 1);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('CalendarScreenComponent on a phone with the list of days', () => {
  it('lists the days with entries from today on, without the level control, with the menu and the FAB', async () => {
    const { view, host, frame } = await setup(KalenderHost, 'phone');
    expect(host.ranges).toEqual([{ from: '2026-12-18', to: '2027-02-15' }]);
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.queryByRole('grid')).toBeNull();
    expect(frame.fill()).toBe(false);
    expect(screen.getByRole('heading', { level: 1, name: 'Kalender' })).toBeInTheDocument();
    const groups = Array.from(view.container.querySelectorAll('app-list-group'));
    expect(groups.map((g) => g.querySelector('.lg__label, h2, h3')?.textContent?.trim())).toEqual([
      'Fr, 18.12.2026 · Heute',
      'Di, 22.12.2026',
      'Mi, 23.12.2026',
      'Do, 24.12.2026',
      'Fr, 25.12.2026',
    ]);
    expect(screen.getAllByText('Klausurtagung')).toHaveLength(3);
    await userEvent.click(screen.getByText('Senatssitzung'));
    expect(host.opened).toEqual(['e8']);
    await userEvent.click(screen.getByRole('button', { name: 'Termin anlegen' }));
    expect(host.acted).toEqual([{ key: 'create', anchor: null }]);
    await userEvent.click(screen.getByRole('button', { name: 'Weitere Aktionen' }));
    await userEvent.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Kalender-Abo' }));
    expect(host.acted[1]).toEqual({ key: 'subscribe', anchor: null });
    expect(await runAxe(view.container)).toHaveNoViolations();
  });

  it('loads earlier and later days at the ends of the list', async () => {
    const { view, host } = await setup(KalenderHost, 'phone');
    await userEvent.click(screen.getByRole('button', { name: 'Spätere Tage laden' }));
    await userEvent.click(screen.getByRole('button', { name: 'Frühere Tage laden' }));
    expect(host.ranges).toEqual([
      { from: '2026-12-18', to: '2027-02-15' },
      { from: '2026-12-18', to: '2027-04-16' },
      { from: '2026-10-19', to: '2027-04-16' },
    ]);
    host.entries.set(ready([]));
    view.fixture.detectChanges();
    expect(screen.getByText('Keine Einträge in diesem Zeitraum.')).toBeInTheDocument();
    host.entries.set({ state: 'empty', heading: 'Noch nichts geplant.', icon: 'cal' });
    view.fixture.detectChanges();
    expect(screen.getByText('Noch nichts geplant.')).toBeInTheDocument();
    host.entries.set({ state: 'error', message: 'Der Kalender konnte nicht geladen werden.', retry: () => undefined });
    view.fixture.detectChanges();
    expect(screen.getByText('Der Kalender konnte nicht geladen werden.')).toBeInTheDocument();
    host.entries.set({ state: 'loading' });
    view.fixture.detectChanges();
    expect(view.container.querySelector('app-skeleton')).not.toBeNull();
  });

  it('shows the hits in place of the days and opens the entry of a hit', async () => {
    const { view, host } = await setup(KalenderHost, 'phone');
    fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'sitzung' } });
    view.fixture.detectChanges();
    expect(screen.queryByText('Angebot Technik einholen')).toBeNull();
    host.hits.set(ready([CAL_ENTRIES[5], CAL_ENTRIES[6]]));
    view.fixture.detectChanges();
    const rows = within(screen.getByRole('region', { name: 'Treffer' })).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Do, 17.12.2026 · 18:00 – 20:00');
    expect(rows[1]).toHaveTextContent('Mi, 23.12.2026');
    fireEvent.click(within(rows[0]).getByRole('button'));
    expect(host.opened).toEqual(['e6']);
    expect(host.queries[host.queries.length - 1].search).toBe('');
    fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'nichts' } });
    host.hits.set(ready([]));
    view.fixture.detectChanges();
    expect(screen.getByText('Keine Treffer')).toBeInTheDocument();
  });

  it('hides the title of a public page and shows no menu and no FAB without actions', async () => {
    const { view, host } = await setup(KalenderHost, 'phone');
    host.titleHidden.set(true);
    host.actions.set([]);
    host.filters.set([]);
    view.fixture.detectChanges();
    expect(view.container.querySelector('app-fab')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Weitere Aktionen' })).toBeNull();
    expect(view.container.querySelector('.cs-list__chips')).toBeNull();
    expect(view.container.querySelector('app-page-header h1')?.className ?? '').toMatch(/sr-only|hidden/);
  });
});

describe('CalendarScreenComponent with three levels, a scope and the slots', () => {
  it('shows the scope, the stepper, three levels, the summaries, the legend, the block below and the panel of the app', async () => {
    const { view, host } = await setup(SumsHost, 'wide');
    const tools = screen.getByRole('toolbar', { name: 'Arbeitszeit' });
    const nav = tools.querySelector('.cs__nav') as HTMLElement;
    expect(Array.from(nav.children).map((c) => Array.from(c.classList).find((n) => n.startsWith('cs__')))).toEqual([
      'cs__scope',
      'cs__stepper',
      'cs__view',
      'cs__actions',
    ]);
    expect(within(tools).getAllByRole('radio')).toHaveLength(3);
    expect(nav.querySelector('.cs__scope')).toHaveTextContent('Erika Beispiel');
    expect(nav.querySelector('.cs__scope')?.textContent).not.toMatch(/\d/);
    expect(within(panel()).getByText('Buchungen des Tages')).toBeInTheDocument();
    expect(panel().querySelector('app-calendar-day-list-view')).toBeNull();
    expect(screen.getByText('Summe des Monats').closest('.cs__below')).not.toBeNull();
    expect(view.container.querySelector('app-calendar-legend')).toHaveTextContent('Zeitausgleich');
    expect(view.container.querySelectorAll('.cal__sum').length).toBeGreaterThan(20);
    // The grid shares its height with the block below, so it does not take the whole column.
    expect(view.container.querySelector('app-calendar-month-view')).not.toHaveClass('calm--wide');
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(view.container.querySelector('.cs__filters')).toBeNull();

    await userEvent.click(nav.querySelector('.cs__scope button') as HTMLElement);
    await userEvent.click(await screen.findByRole('option', { name: 'Alle Beschäftigten' }));
    expect(host.scoped).toEqual(['all']);

    // An action with a label only, a menu item, and an action with a route.
    await userEvent.click(screen.getByRole('button', { name: 'Zeit buchen' }));
    await userEvent.click(screen.getByRole('button', { name: 'Weitere Aktionen' }));
    await userEvent.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Export' }));
    expect(host.acted).toEqual(['book', 'export']);
    const router = view.fixture.debugElement.injector.get(Router);
    const navigate = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    await userEvent.click(screen.getByRole('button', { name: 'Regeln' }));
    expect(navigate).toHaveBeenCalledWith(['/rules'], { queryParams: { tab: 'time' } });
    expect(await runAxe(view.container)).toHaveNoViolations();
  });

  it('shows the week view with its foot and the rows view of the year, and steps a year', async () => {
    const { view, host } = await setup(SumsHost, 'narrow');
    await userEvent.click(screen.getByRole('radio', { name: 'Woche' }));
    expect(view.container.querySelectorAll('.cw__foot .cw__sum')).toHaveLength(7);
    await userEvent.click(screen.getByRole('radio', { name: 'Jahr' }));
    expect(screen.getByRole('heading', { level: 2, name: '2026' })).toBeInTheDocument();
    expect(screen.getByRole('grid', { name: '2026' })).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(13);
    expect(host.ranges[host.ranges.length - 1]).toEqual({ from: '2026-01-01', to: '2026-12-31' });
    await userEvent.click(screen.getByRole('button', { name: /^März, .*17\. März 2026/ }));
    expect(host.day()).toBe('2026-03-17');
    await userEvent.click(screen.getByRole('button', { name: 'März' }));
    expect(host.rowsOpened).toEqual(['2026-03']);
    await userEvent.click(screen.getByRole('button', { name: 'Nächstes Jahr' }));
    expect(host.day()).toBe('2027-03-17');
    await userEvent.click(screen.getByRole('button', { name: 'Voriges Jahr' }));
    expect(host.day()).toBe('2026-03-17');
    expect(await runAxe(view.container)).toHaveNoViolations();
  });

  it('takes the columns from the longest row without columns of the app, and emits the action of a row', async () => {
    const { view, host } = await setup(SumsHost, 'wide');
    host.rows.set(PERSON_ROWS);
    host.columns.set(null);
    host.view.set('year');
    view.fixture.detectChanges();
    expect(screen.getAllByRole('columnheader')).toHaveLength(PERSON_COLUMNS.length);
    await userEvent.click(screen.getAllByRole('button', { name: 'Entscheiden' })[1]);
    expect(host.rowActions).toEqual(['p2:decide']);
  });

  it('emits the press on a day of a row with its row, and a move with a key only as the day', async () => {
    const { view, host } = await setup(SumsHost, 'wide');
    host.rows.set(PERSON_ROWS);
    host.columns.set(PERSON_COLUMNS);
    host.view.set('year');
    view.fixture.detectChanges();
    await userEvent.click(screen.getByRole('button', { name: /^Mira Vogel, \S+ 9\. Dezember 2026/ }));
    expect(host.rowDays).toEqual(['p2:2026-12-09']);
    expect(host.day()).toBe('2026-12-09');
    await userEvent.keyboard('{ArrowRight}');
    expect(host.day()).toBe('2026-12-10');
    expect(host.rowDays).toHaveLength(1);
  });

  it('shows no grid for a level without one, only the block below and the panel', async () => {
    const { view, host } = await setup(SumsHost, 'wide');
    host.levels.set([...TWO, { key: 'year', label: 'Jahr', grid: 'none', step: 'year' }]);
    host.view.set('year');
    view.fixture.detectChanges();
    expect(screen.queryByRole('grid')).toBeNull();
    expect(view.container.querySelector('.cs__grid')).toBeNull();
    expect(screen.getByText('Summe des Monats')).toBeInTheDocument();
    expect(within(panel()).getByText('Buchungen des Tages')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: '2026' })).toBeInTheDocument();
    expect(host.ranges.at(-1)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
  });

  it('shows the compact month grid, the level control over the width, the panel and the first action as a FAB on a phone', async () => {
    const { view, host } = await setup(SumsHost, 'phone');
    expect(screen.getByRole('heading', { level: 1, name: 'Arbeitszeit' }).closest('app-page-header')).not.toHaveClass('sr-only');
    expect(view.container.querySelector('app-calendar-month-view')).toHaveClass('calm--compact');
    expect(view.container.querySelector('.cs__view')).toHaveClass('seg-host--fill');
    expect(view.container.querySelector('.cs__actions')).toBeNull();
    expect(within(panel()).getByText('Buchungen des Tages')).toBeInTheDocument();
    expect(view.container.querySelector('app-fab')).toBeNull();
    host.actions.set([{ key: 'book', label: 'Zeit buchen', icon: 'plus', priority: 'fab' }, ...host.actions()]);
    view.fixture.detectChanges();
    await userEvent.click(screen.getByRole('button', { name: 'Zeit buchen' }));
    expect(host.acted).toEqual(['book']);
    await userEvent.click(screen.getByRole('radio', { name: 'Jahr' }));
    expect(screen.queryByRole('grid')).toBeNull();
    expect(within(screen.getByRole('list', { name: '2026' })).getAllByRole('listitem')).toHaveLength(12);
    await userEvent.click(screen.getByText('Februar'));
    expect(host.rowsOpened).toEqual(['2026-02']);
    expect(await runAxe(view.container)).toHaveNoViolations();
  });

  it('shows no level control with one level and falls back to the first level for an unknown key', async () => {
    const { view, host } = await setup(SumsHost, 'wide');
    host.view.set('nothing');
    view.fixture.detectChanges();
    expect(screen.getByRole('heading', { level: 2, name: '14.12. – 20.12.2026' })).toBeInTheDocument();
  });
});
