import { CAL_SPANS, CAL_SUMMARIES, CAL_TODAY } from '../../../testing/calendar';
import { isoDay, monthYear, parseDay } from './calendar-format';
import { gridRange, monthDays, monthGrid, monthOf, shiftDay, shiftMonth, weekOf, yearMonths } from './calendar-grid.util';
import type { CalendarEntry } from './calendar.types';
import {
  daysBetween,
  filterKind,
  hasEnded,
  iconOf,
  isBar,
  kindTextOf,
  lookClass,
  monthRows,
  singleDay,
  summaryParts,
  visibleEntries,
  weekBars,
} from './calendar.util';

const plain: CalendarEntry = { ...CAL_SPANS[0], id: 'x', startsOn: '2026-12-09', endsOn: '2026-12-09', look: undefined };
const t = (key: string): string => `t:${key}`;

describe('CalendarGridUtil', () => {
  it('builds the weeks of a month from Monday on, six weeks at most', () => {
    const weeks = monthGrid({ year: 2026, month: 11 }, CAL_TODAY);
    expect(weeks).toHaveLength(5);
    expect(weeks[0][0]).toEqual({ iso: '2026-11-30', day: 30, inMonth: false, isToday: false });
    expect(weeks[2][4]).toEqual({ iso: '2026-12-18', day: 18, inMonth: true, isToday: true });
    expect(gridRange(weeks)).toEqual({ from: '2026-11-30', to: '2027-01-03' });
    expect(monthGrid({ year: 2026, month: 1 }, CAL_TODAY)).toHaveLength(5);
    expect(monthGrid({ year: 2027, month: 1 }, CAL_TODAY)).toHaveLength(4);
    expect(monthGrid({ year: 2026, month: 7 }, CAL_TODAY)).toHaveLength(6);
  });

  it('shifts a month and a day across a year and a change of the clock', () => {
    expect(shiftMonth({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
    expect(shiftMonth({ year: 2026, month: 0 }, -13)).toEqual({ year: 2024, month: 11 });
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDay('2026-03-29', 1)).toBe('2026-03-30');
    expect(shiftDay('2026-10-25', -1)).toBe('2026-10-24');
    expect(shiftDay('no day', 1)).toBe('no day');
    expect(monthOf(new Date(2026, 1, 28))).toEqual({ year: 2026, month: 1 });
  });

  it('gives the week of a day, the days of a month and the months of a year', () => {
    expect(weekOf('2026-12-20', CAL_TODAY).map((d) => d.iso)).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
    ]);
    expect(weekOf('2026-12-20', CAL_TODAY)[4].isToday).toBe(true);
    expect(yearMonths(2026).map((m) => monthDays(m, CAL_TODAY).length)).toEqual([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
    expect(yearMonths(2028).map((m) => monthDays(m, CAL_TODAY).length)[1]).toBe(29);
    expect(monthDays({ year: 2026, month: 11 }, CAL_TODAY)[17]).toEqual({ iso: '2026-12-18', day: 18, inMonth: true, isToday: true });
  });

  it('writes and reads a day, and names a month', () => {
    expect(isoDay(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(parseDay('nothing')).toBeNull();
    expect(parseDay('2026-02-28')?.getDate()).toBe(28);
    expect(monthYear('2026-12-18', 'de-DE')).toBe('Dezember 2026');
    expect(monthYear('nothing', 'de-DE')).toBe('');
  });

  it('lists the days between two days and tells an ended span', () => {
    expect(daysBetween('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(daysBetween('2026-12-30', '2026-12-29')).toEqual([]);
    expect(daysBetween('x', '2026-12-29')).toEqual([]);
    const span = { startsOn: '2026-12-18', endsOn: '2026-12-18', startTime: '09:00:00', endTime: '10:00:00' };
    expect(hasEnded(span, CAL_TODAY)).toBe(true);
    expect(hasEnded({ ...span, endTime: '10:30:00' }, CAL_TODAY)).toBe(false);
  });
});

describe('CalendarEntryLook', () => {
  it('gives a plain entry no icon, no kind text and no kind of the filter', () => {
    expect(filterKind('plain')).toBeNull();
    expect(iconOf(plain)).toBeNull();
    expect(kindTextOf(plain, t)).toBe('');
    expect(lookClass(plain)).toBe('');
    expect(visibleEntries([plain], ['appointment'], '')).toEqual([]);
    expect(visibleEntries([plain], [], '')).toEqual([plain]);
  });

  it('takes the icon, the kind text and the classes of the look', () => {
    const meeting: CalendarEntry = { ...plain, kind: 'meeting' };
    expect(iconOf(meeting)).toBe('users');
    expect(kindTextOf(meeting, t)).toBe('t:calendar.kind.meeting');
    expect(iconOf({ ...meeting, look: { icon: null } })).toBeNull();
    expect(iconOf({ ...plain, look: { icon: 'clock' } })).toBe('clock');
    expect(kindTextOf({ ...meeting, look: { kindText: 'Beantragt' } }, t)).toBe('Beantragt');
    expect(lookClass({ look: {} })).toBe('cal-look cal-look--neutral');
    expect(lookClass({ look: { tone: 'warn', pending: true } })).toBe('cal-look cal-look--warn cal-look--pending');
  });

  it('makes a bar of a one-day entry with band, and of every entry of a rows view', () => {
    const band: CalendarEntry = { ...plain, look: { band: true } };
    const week = weekOf('2026-12-09', CAL_TODAY);
    expect(isBar(plain)).toBe(false);
    expect(isBar(band)).toBe(true);
    expect(singleDay([plain, band], '2026-12-09')).toEqual([plain]);
    expect(weekBars([plain, band], week).map((b) => [b.entry.id, b.from, b.to])).toEqual([['x', 3, 4]]);
    expect(weekBars([plain], week, true)).toHaveLength(1);
    expect(weekBars([plain], [])).toEqual([]);
  });
});

describe('CalendarDaySummary', () => {
  it('puts each summary into the cell of its day, which then holds no single entries', () => {
    const weeks = monthGrid({ year: 2026, month: 11 }, CAL_TODAY);
    const rows = monthRows([plain], weeks, CAL_SUMMARIES);
    const cell = rows[1].cells[2];
    expect(cell.day.iso).toBe('2026-12-09');
    expect(cell.summary?.value).toBe('8:00');
    expect(cell.shown).toEqual([]);
    expect(cell.more).toBe(0);
    expect(cell.count).toBe(1);
    expect(monthRows([plain], weeks)[1].cells[2].summary).toBeNull();
    expect(monthRows([plain], weeks)[1].cells[2].shown).toEqual([plain]);
  });

  it('names the parts of a summary with their labels', () => {
    const marked = CAL_SUMMARIES.find((s) => s.day === '2026-12-10');
    expect(marked && summaryParts(marked)).toEqual([
      'Ist 10:45',
      'Soll 8:00',
      'Differenz +2:45',
      'Mehr als 10 Stunden',
      'Ruhezeit prüfen',
    ]);
    const free = CAL_SUMMARIES.find((s) => s.day === '2026-12-25');
    expect(free && summaryParts(free)).toEqual(['1. Weihnachtstag']);
  });
});
