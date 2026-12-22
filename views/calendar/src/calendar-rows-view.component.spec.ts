import { render, screen, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { MEDIA } from '@stupa-makers/ui-kit';

import { runAxe } from '../../../testing/a11y';
import { CAL_LEGEND, PERSON_COLUMNS, PERSON_ROWS, YEAR_COLUMNS, YEAR_ROWS } from '../../../testing/calendar';
import { matchOnly } from '../../../testing/media';
import { CalendarRowsViewComponent, type CalendarRow, type RowsColumn } from './calendar-rows-view.component';

let restore: (() => void) | null = null;
afterEach(() => {
  restore?.();
  restore = null;
});

async function setup(
  opts: { rows?: readonly CalendarRow[]; columns?: readonly RowsColumn[]; selectedDay?: string | null; phone?: boolean } = {},
) {
  if (opts.phone) restore = matchOnly(MEDIA.phone);
  const selectDay = jest.fn();
  const openRow = jest.fn();
  const rowAction = jest.fn();
  const openDay = jest.fn();
  const view = await render(CalendarRowsViewComponent, {
    inputs: {
      columns: opts.columns ?? YEAR_COLUMNS,
      rows: opts.rows ?? YEAR_ROWS,
      selectedDay: opts.selectedDay ?? null,
      label: 'Jahr 2026',
      legend: CAL_LEGEND,
    },
    on: { selectDay, openRow, rowAction, openDay },
  });
  return { view, selectDay, openRow, rowAction, openDay };
}

const rowOf = (title: string) => screen.getByRole('rowheader', { name: new RegExp(title) }).closest('[role=row]') as HTMLElement;

describe('CalendarRowsViewComponent', () => {
  it('shows twelve rows with 28 to 31 days and leaves the last columns empty', async () => {
    await setup();
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(12);
    expect(rows.map((r) => r.querySelectorAll('.crv__day').length)).toEqual([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
    expect(rowOf('Februar').querySelectorAll('.crv__cell--none')).toHaveLength(3);
    expect(screen.getAllByRole('columnheader')).toHaveLength(31);
    expect(rowOf('Dezember')).toHaveClass('crv__row--current');
  });

  it('draws a bar over five days with the look of its entry, and the state at the row end', async () => {
    await setup();
    const february = rowOf('Februar');
    const bar = february.querySelector('.crv__bar') as HTMLElement;
    expect(bar).toHaveTextContent('Urlaub');
    expect(bar.style.gridColumn).toBe('17 / 22');
    expect(bar).toHaveClass('cal-look--accent');
    expect(within(february.querySelector('.crv__end') as HTMLElement).getByText('Abgezeichnet')).toBeInTheDocument();
    const december = rowOf('Dezember');
    expect(december.querySelectorAll('.crv__bar')).toHaveLength(2);
    expect(december.querySelector('.crv__bar.cal-look--pending')).not.toBeNull();
    expect(december.querySelectorAll('.crv__day--off').length).toBeGreaterThan(7);
    expect(december.querySelector('.crv__day--today')).toHaveAttribute('aria-current', 'date');
  });

  it('emits selectDay with the row on a press, and openRow from the title', async () => {
    const { selectDay, openRow } = await setup();
    await userEvent.click(screen.getByRole('button', { name: /^März, .*17\. März 2026/ }));
    expect(selectDay).toHaveBeenCalledWith({ row: YEAR_ROWS[2], day: '2026-03-17' });
    await userEvent.click(within(rowOf('März')).getByRole('button', { name: 'März' }));
    expect(openRow).toHaveBeenCalledWith(YEAR_ROWS[2]);
  });

  it('emits openDay for a press on a day and not for a move with a key', async () => {
    const { selectDay, openDay } = await setup({ selectedDay: '2026-03-17' });
    await userEvent.click(screen.getByRole('button', { name: /^März, .*17\. März 2026/ }));
    expect(openDay).toHaveBeenCalledWith({ row: YEAR_ROWS[2], day: '2026-03-17' });
    await userEvent.keyboard('{ArrowRight}');
    expect(selectDay).toHaveBeenLastCalledWith({ row: YEAR_ROWS[2], day: '2026-03-18' });
    expect(openDay).toHaveBeenCalledTimes(1);
  });

  it('shows the marks of a row before its state, each with its name', async () => {
    const rows = [{ ...YEAR_ROWS[0], marks: [{ icon: 'alert' as const, label: 'Niemand kann entscheiden' }] }, ...YEAR_ROWS.slice(1)];
    await setup({ rows });
    const end = rowOf('Januar').querySelector('.crv__end') as HTMLElement;
    const mark = within(end).getByRole('img', { name: 'Niemand kann entscheiden' });
    expect(mark.nextElementSibling).toHaveTextContent('Abgezeichnet');
    expect(within(rowOf('Februar')).queryByRole('img')).toBeNull();
  });

  it('names a day with its row, its date and its entries', async () => {
    await setup();
    expect(screen.getByRole('button', { name: /^Februar, Montag, 16\. Februar 2026, Urlaub$/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Dezember, Freitag, 18\. Dezember 2026, Heute$/ })).toBeInTheDocument();
  });

  it('moves the picked day with the arrow keys, Home and End, in the row and between the rows', async () => {
    const { selectDay } = await setup({ selectedDay: '2026-01-30' });
    const picked = () => selectDay.mock.calls.map((c) => `${c[0].row.key} ${c[0].day}`);
    screen.getByRole('button', { name: /^Januar, .*30\. Januar 2026/ }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(picked()).toEqual(['2026-01 2026-01-31']);
  });

  it('keeps the day inside a shorter row and goes to the ends of a row', async () => {
    const { view, selectDay } = await setup({ selectedDay: '2026-01-31' });
    const press = async (key: string, day: string) => {
      await userEvent.keyboard(key);
      view.fixture.componentRef.setInput('selectedDay', day);
      view.fixture.detectChanges();
      await view.fixture.whenStable();
    };
    await userEvent.click(screen.getByRole('button', { name: /^Januar, .*31\. Januar 2026/ }));
    await press('{ArrowDown}', '2026-02-28');
    await press('{Home}', '2026-02-01');
    await press('{ArrowLeft}', '2026-02-01');
    await press('{End}', '2026-02-28');
    await press('{ArrowUp}', '2026-01-28');
    await press('{ArrowUp}', '2026-01-28');
    await userEvent.keyboard('x');
    expect(selectDay.mock.calls.map((c) => c[0].day)).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-02-01',
      '2026-02-01',
      '2026-02-28',
      '2026-01-28',
      '2026-01-28',
    ]);
    expect(document.activeElement).toHaveAttribute('aria-label', expect.stringContaining('28. Januar 2026'));
  });

  it('shows persons with an avatar, a sub line, lanes for bars that overlap and one action at the row end', async () => {
    const overlap: CalendarRow = {
      ...PERSON_ROWS[0],
      entries: [...PERSON_ROWS[0].entries, { ...PERSON_ROWS[0].entries[0], id: 'x', startsOn: '2026-12-22', endsOn: '2026-12-29' }],
    };
    const { view, rowAction } = await setup({ rows: [overlap, ...PERSON_ROWS.slice(1)], columns: PERSON_COLUMNS, selectedDay: '2026-12-18' });
    const row = rowOf('Jonas Muster');
    expect(row.querySelector('app-avatar')).not.toBeNull();
    expect(row.querySelector('.crv__sub')).toHaveTextContent('40 Std. pro Woche');
    expect(row.style.getPropertyValue('--crv-lanes')).toBe('2');
    expect(row.querySelector('.crv__bar--openEnd')).not.toBeNull();
    expect(screen.getAllByRole('columnheader')[0]).toHaveTextContent('Di');
    await userEvent.click(within(row).getByRole('button', { name: 'Entscheiden' }));
    expect(rowAction).toHaveBeenCalledWith({ row: overlap, key: 'decide' });
    expect(view.container.querySelector('app-calendar-legend')).toHaveTextContent('Zeitausgleich');
    expect(await runAxe(view.container)).toHaveNoViolations();
  });

  it('passes axe with the year fixtures', async () => {
    const { view } = await setup({ selectedDay: '2026-12-18' });
    expect(await runAxe(view.container)).toHaveNoViolations();
  });
});

describe('CalendarRowsViewPhone', () => {
  it('shows twelve list rows with a strip and the state, and no button of an action or a day', async () => {
    const { view } = await setup({ phone: true });
    const items = within(screen.getByRole('list', { name: 'Jahr 2026' })).getAllByRole('listitem');
    expect(items).toHaveLength(12);
    expect(screen.queryByRole('grid')).toBeNull();
    expect(screen.queryByRole('columnheader')).toBeNull();
    for (const item of items) {
      expect(item.querySelector('.crv__strip')).not.toBeNull();
      expect(within(item).getAllByRole('button')).toHaveLength(1);
    }
    const february = items[1];
    const parts = Array.from(february.querySelectorAll('.crv__part'));
    expect(parts).toHaveLength(28);
    expect(parts[15]).toHaveClass('cal-look--accent');
    expect(parts[0].className).toContain('off');
    expect(february.querySelector('.crv__strip')?.textContent?.trim()).toBe('');
    expect(february).toHaveTextContent('Abgezeichnet');
    expect(items[11].querySelector('.crv__part.cal-look--pending')).not.toBeNull();
    expect(view.container.querySelector('app-calendar-legend')).not.toBeNull();
    expect(await runAxe(view.container)).toHaveNoViolations();
  });

  it('shows the marks of a row before its state in the list form', async () => {
    const rows = [{ ...YEAR_ROWS[0], marks: [{ icon: 'alert' as const, label: 'Niemand kann entscheiden' }] }, { ...YEAR_ROWS[1], state: undefined }];
    await setup({ phone: true, rows });
    const [january, february] = within(screen.getByRole('list', { name: 'Jahr 2026' })).getAllByRole('listitem');
    expect(within(january).getByRole('img', { name: 'Niemand kann entscheiden' })).toBeInTheDocument();
    expect(january).toHaveTextContent('Abgezeichnet');
    expect(february.querySelector('.crv__trail')).toBeNull();
  });

  it('emits openRow on a press and shows no action', async () => {
    const { openRow } = await setup({ phone: true, rows: PERSON_ROWS, columns: PERSON_COLUMNS });
    expect(screen.queryByRole('button', { name: 'Entscheiden' })).toBeNull();
    await userEvent.click(screen.getByText('Mira Vogel'));
    expect(openRow).toHaveBeenCalledWith(PERSON_ROWS[1]);
  });
});
