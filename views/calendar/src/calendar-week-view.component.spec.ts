import { render, screen } from '@testing-library/angular';

import { runAxe } from '../../../testing/a11y';
import { CAL_BLOCKS, CAL_SUMMARIES, CAL_TODAY } from '../../../testing/calendar';
import { weekOf } from './calendar-grid.util';
import { CalendarWeekViewComponent } from './calendar-week-view.component';
import type { DaySummary } from './calendar.types';

const WEEK = weekOf('2026-12-10', CAL_TODAY);
const SUMS = CAL_SUMMARIES.filter((s) => s.day >= WEEK[0].iso && s.day <= WEEK[6].iso);

async function setup(summaries: readonly DaySummary[]) {
  return render(CalendarWeekViewComponent, {
    inputs: { days: WEEK, entries: CAL_BLOCKS, selectedDay: '2026-12-10', label: '07.12. – 13.12.2026', summaries },
  });
}

describe('CalendarWeekViewComponent', () => {
  it('shows a foot cell per day with the labelled value, target and delta', async () => {
    const view = await setup(SUMS);
    const cells = Array.from(view.container.querySelectorAll('.cw__foot .cw__sum'));
    expect(cells).toHaveLength(7);
    const workdays = cells.slice(0, 4);
    for (const cell of workdays) expect(cell.querySelectorAll('.cw__val')).toHaveLength(3);
    expect(Array.from(cells[3].querySelectorAll('.cw__val')).map((v) => v.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Ist 10:45',
      'Soll 8:00',
      'Differenz +2:45',
    ]);
    expect(cells[3].querySelector('.cw__val--delta')).toHaveClass('cw__val--accent');
    // The view writes no text of its own: a day without a target shows nothing.
    expect(cells[5].textContent?.trim()).toBe('');
    expect(cells[5]).toHaveClass('cw__sum--off');
  });

  it('keeps the foot outside the scrolling hours, so it stays in view', async () => {
    const view = await setup(SUMS);
    const scroll = view.container.querySelector('.cw__scroll') as HTMLElement;
    const foot = view.container.querySelector('.cw__foot') as HTMLElement;
    scroll.scrollTop = 400;
    scroll.dispatchEvent(new Event('scroll'));
    expect(scroll.contains(foot)).toBe(false);
    expect(scroll.nextElementSibling).toBe(foot);
  });

  it('shows the marks in the head of the day, names them, and gives an off day the second surface', async () => {
    const view = await setup(SUMS);
    const thursday = screen.getByRole('button', { name: /10\. Dezember 2026/ });
    expect(thursday.querySelectorAll('.cw__marks app-icon')).toHaveLength(2);
    expect(thursday.getAttribute('aria-label')).toContain('Mehr als 10 Stunden');
    expect(view.container.querySelectorAll('.cw__col--off')).toHaveLength(2);
    expect(await runAxe(view.container)).toHaveNoViolations();
  });

  it('shows the note in the row above the hours', async () => {
    const week = weekOf('2026-12-24', CAL_TODAY);
    const view = await render(CalendarWeekViewComponent, {
      inputs: { days: week, entries: [], selectedDay: '2026-12-24', label: 'Woche', summaries: CAL_SUMMARIES },
    });
    expect(Array.from(view.container.querySelectorAll('.cw__note')).map((n) => n.textContent)).toEqual([
      'Heiligabend',
      '1. Weihnachtstag',
      '2. Weihnachtstag',
    ]);
  });

  it('shows no foot row without summaries', async () => {
    const view = await setup([]);
    expect(view.container.querySelector('.cw__foot')).toBeNull();
    expect(view.container.querySelector('.cw__marks')).toBeNull();
    expect(view.container.querySelectorAll('.cw__block.cal-look--accent').length).toBe(0);
  });
});
