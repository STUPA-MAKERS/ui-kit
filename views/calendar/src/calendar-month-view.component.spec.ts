import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { runAxe } from '../../../testing/a11y';
import { CAL_ENTRIES, CAL_SPANS, CAL_SUMMARIES, CAL_TODAY } from '../../../testing/calendar';
import { monthGrid, weekdayNames } from './calendar-grid.util';
import { CalendarMonthViewComponent } from './calendar-month-view.component';
import type { CalendarEntry, DaySummary } from './calendar.types';
import { monthRows } from './calendar.util';

const WEEKS = monthGrid({ year: 2026, month: 11 }, CAL_TODAY);

const HALF: DaySummary = {
  day: '2026-12-09',
  value: '4:00',
  valueLabel: 'Ist',
  ratio: 0.5,
  target: '8:00',
  targetLabel: 'Soll',
  delta: '−4:00',
  deltaLabel: 'Differenz',
  deltaTone: 'warn',
  marks: [{ icon: 'alert', label: 'Pause fehlt' }],
  note: '',
  off: false,
};

const PLAIN: CalendarEntry = {
  ...CAL_SPANS[0],
  id: 'p1',
  title: 'Zeitausgleich',
  startsOn: '2026-12-10',
  endsOn: '2026-12-10',
  look: { tone: 'warn', band: true, pending: true },
};

async function setup(opts: { entries?: readonly CalendarEntry[]; summaries?: readonly DaySummary[]; compact?: boolean } = {}) {
  const selectDay = jest.fn();
  const view = await render(CalendarMonthViewComponent, {
    inputs: {
      rows: monthRows(opts.entries ?? [], WEEKS, opts.summaries ?? []),
      weekdays: weekdayNames('de-DE'),
      selectedDay: '2026-12-09',
      label: 'Dezember 2026',
      compact: opts.compact ?? false,
    },
    on: { selectDay },
  });
  return { view, selectDay };
}

const cellOf = (name: RegExp) => screen.getByRole('button', { name }).closest('.cal__cell') as HTMLElement;

describe('CalendarMonthViewComponent', () => {
  it('shows the entries of a day and a bar for an entry over several days, without summaries (002272)', async () => {
    const { view, selectDay } = await setup({ entries: CAL_ENTRIES });
    const day = cellOf(/, 18\. Dezember 2026, Heute, 3 Einträge/);
    expect(day.querySelectorAll('.cal__entry')).toHaveLength(2);
    expect(day.querySelector('.cal__more')).toHaveTextContent('+1');
    expect(day.querySelector('.cal__sum')).toBeNull();
    const bars = view.container.querySelectorAll('.cal__bar');
    expect(bars).toHaveLength(1);
    expect(bars[0]).toHaveTextContent('Klausurtagung');
    expect(bars[0].className).not.toContain('cal-look');
    await userEvent.click(screen.getByRole('button', { name: /, 11\. Dezember 2026/ }));
    expect(selectDay).toHaveBeenCalledWith('2026-12-11');
  });

  it('moves the picked day with the arrow keys', async () => {
    const { view, selectDay } = await setup();
    const grid = screen.getByRole('grid', { name: 'Dezember 2026' });
    screen.getByRole('button', { name: /, 9\. Dezember 2026/ }).focus();
    await userEvent.keyboard('{ArrowRight}{ArrowDown}{Home}{End}');
    expect(selectDay.mock.calls.map((c) => c[0])).toEqual(['2026-12-10', '2026-12-16', '2026-12-07', '2026-12-13']);
    expect(grid).toBe(view.container.querySelector('app-calendar-month-view') ?? view.fixture.nativeElement);
  });

  /** 003650 */
  it('shows the value, a half bar, the target and the delta of a summary, and names them', async () => {
    const { view } = await setup({ entries: CAL_ENTRIES, summaries: [HALF, { ...HALF, day: '2026-12-18', ratio: 1.4, marks: [] }] });
    const day = cellOf(/, 9\. Dezember 2026/);
    expect(day.querySelector('.cal__value')).toHaveTextContent('4:00');
    expect(day.querySelector('.cal__target')).toHaveTextContent('Soll 8:00');
    const delta = day.querySelector('.cal__delta') as HTMLElement;
    expect(delta).toHaveTextContent('−4:00');
    expect(delta).toHaveClass('cal__delta--warn');
    expect(day.querySelectorAll('.cal__marks app-icon')).toHaveLength(1);
    expect((day.querySelector('.bar__seg--filled') as HTMLElement).style.flexBasis).toBe('50%');
    expect(day.querySelector('.bar__rest')).not.toBeNull();
    expect(screen.getByRole('button', { name: /, 9\. Dezember 2026/ })).toHaveAccessibleName(
      'Mittwoch, 9. Dezember 2026, Ist 4:00, Soll 8:00, Differenz −4:00, Pause fehlt',
    );
    // A cell with a summary shows no rows of single entries; a ratio above 1 is a full bar.
    const today = cellOf(/, 18\. Dezember 2026/);
    expect(today.querySelector('.cal__entry')).toBeNull();
    expect(today.querySelector('.cal__more')).toBeNull();
    expect((today.querySelector('.bar__seg--filled') as HTMLElement).style.flexBasis).toBe('100%');
    expect(today.querySelector('.bar__rest')).toBeNull();
    expect(screen.getByRole('button', { name: /, 18\. Dezember 2026/ }).getAttribute('aria-label')).toContain('3 Einträge');
    expect(view.container.querySelectorAll('.cal__bar')).toHaveLength(1);
  });

  it('gives a day with off the second surface and passes axe with summaries', async () => {
    const { view } = await setup({ entries: CAL_SPANS, summaries: CAL_SUMMARIES });
    expect(cellOf(/, 25\. Dezember 2026/)).toHaveClass('cal__cell--off');
    expect(cellOf(/, 25\. Dezember 2026/).querySelector('.cal__note')).toHaveTextContent('1. Weihnachtstag');
    expect(cellOf(/, 9\. Dezember 2026/)).not.toHaveClass('cal__cell--off');
    expect(await runAxe(view.container)).toHaveNoViolations();
  });

  /** 003651 */
  it('draws a plain entry of one day with band and pending as one dashed bar and no entry row', async () => {
    const { view } = await setup({ entries: [PLAIN] });
    const bars = view.container.querySelectorAll('.cal__bar');
    expect(bars).toHaveLength(1);
    expect(bars[0]).toHaveClass('cal-look', 'cal-look--warn', 'cal-look--pending');
    expect(bars[0].querySelector('app-icon')).toBeNull();
    expect(view.container.querySelector('.cal__entry')).toBeNull();
  });

  /** 003652 */
  it('shows only the bar, a dot for a mark and strips without a text in the compact form', async () => {
    const { view, selectDay } = await setup({ entries: [PLAIN], summaries: [HALF], compact: true });
    expect(view.fixture.nativeElement).toHaveClass('calm--compact');
    const day = cellOf(/, 9\. Dezember 2026/);
    expect(day.querySelector('app-seg-bar')).not.toBeNull();
    expect(day.querySelector('.cal__dot')).not.toBeNull();
    expect(day.querySelector('.cal__marks')).toBeNull();
    expect(day.querySelector('.cal__value')).toBeNull();
    expect(day.querySelector('.cal__line')).toBeNull();
    expect(day).not.toHaveTextContent('4:00');
    expect(screen.getByRole('button', { name: /, 9\. Dezember 2026/ }).getAttribute('aria-label')).toContain('Ist 4:00');
    const strip = view.container.querySelector('.cal__bar') as HTMLElement;
    expect(strip).toHaveClass('cal-look--warn', 'cal-look--pending');
    expect(strip.textContent?.trim()).toBe('');
    expect(view.container.querySelector('.cal__entry')).toBeNull();
    screen.getByRole('button', { name: /, 9\. Dezember 2026/ }).focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(selectDay).toHaveBeenCalledWith('2026-12-08');
  });
});
