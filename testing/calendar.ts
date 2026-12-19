/** Fixtures of the calendar views and the calendar screen (002248, 003650-003655) for the specs and the showcase. */
import { getISODay } from 'date-fns/getISODay';
import { parseISO } from 'date-fns/parseISO';

import type { CalendarDay } from '../views/calendar/src/calendar-grid.util';
import { monthDays, yearMonths } from '../views/calendar/src/calendar-grid.util';
import { monthYear, weekdayName } from '../views/calendar/src/calendar-format';
import type { LegendItem } from '../views/calendar/src/calendar-legend.component';
import type { CalendarRow, RowsColumn } from '../views/calendar/src/calendar-rows-view.component';
import type { CalendarEntry, DaySummary, EntryLook } from '../views/calendar/src/calendar.types';

/** The day of today of the fixtures: Friday, 18 December 2026. */
export const CAL_TODAY = new Date(2026, 11, 18, 10, 20);
export const CAL_TODAY_ISO = '2026-12-18';

const entry = (over: Partial<CalendarEntry> & Pick<CalendarEntry, 'id' | 'title' | 'startsOn'>): CalendarEntry => ({
  kind: 'appointment',
  endsOn: over.startsOn,
  startTime: null,
  endTime: null,
  place: null,
  source: null,
  gremiumIds: [],
  mine: false,
  myAnswer: null,
  ...over,
});

/** The entries of a Kalender: a meeting, a card, Termine, and a Termin over several days. */
export const CAL_ENTRIES: readonly CalendarEntry[] = [
  entry({ id: 'e1', title: 'Gespräch mit dem Rektorat', startsOn: '2026-12-11', startTime: '10:00:00', endTime: '11:00:00' }),
  entry({ id: 'e2', title: 'Sprechstunde', startsOn: '2026-12-16', startTime: '09:30:00', endTime: '11:00:00' }),
  entry({ id: 'e3', kind: 'card', title: 'Angebot Technik einholen', startsOn: '2026-12-18', source: 'AStA-Board' }),
  entry({
    id: 'e4',
    title: 'Jour fixe Finanzreferat',
    startsOn: '2026-12-18',
    startTime: '14:00:00',
    endTime: '15:30:00',
    source: 'Haushaltsausschuss',
    place: 'AStA-Büro',
    myAnswer: 'accept',
  }),
  entry({ id: 'e5', title: 'Kurzer Abgleich', startsOn: '2026-12-18', startTime: '14:30:00', endTime: '14:45:00' }),
  entry({
    id: 'e6',
    kind: 'meeting',
    title: '35. Sitzung des Studierendenparlaments',
    startsOn: '2026-12-17',
    startTime: '18:00:00',
    endTime: '20:00:00',
    source: 'Studierendenparlament',
  }),
  entry({ id: 'e7', title: 'Klausurtagung', startsOn: '2026-12-23', endsOn: '2026-12-25' }),
  entry({ id: 'e8', kind: 'external', title: 'Senatssitzung', startsOn: '2026-12-22', startTime: '14:00:00', endTime: '17:00:00', source: 'Senatstermine' }),
];

const LOOK_LEAVE: EntryLook = { tone: 'accent', band: true };
const LOOK_ASKED: EntryLook = { tone: 'accent', band: true, pending: true, kindText: 'Beantragt' };
const LOOK_COMP: EntryLook = { tone: 'warn', band: true };
const LOOK_SICK: EntryLook = { tone: 'neutral', band: true };

const span = (id: string, title: string, startsOn: string, endsOn: string, look: EntryLook): CalendarEntry =>
  entry({ id, kind: 'plain', title, startsOn, endsOn, look });

/** Spans with a look of their own: an approved and a requested absence (003651). */
export const CAL_SPANS: readonly CalendarEntry[] = [
  span('s1', 'Urlaub', '2026-12-07', '2026-12-08', LOOK_LEAVE),
  span('s2', 'Urlaub · Beantragt', '2026-12-28', '2026-12-31', LOOK_ASKED),
];

/** Timed blocks with a look, for the week view: the working time of each day. */
export const CAL_BLOCKS: readonly CalendarEntry[] = [
  ['2026-12-14', '08:00:00', '16:30:00'],
  ['2026-12-15', '08:00:00', '15:00:00'],
  ['2026-12-16', '08:00:00', '17:00:00'],
  ['2026-12-17', '08:00:00', '16:30:00'],
  ['2026-12-18', '08:05:00', '10:20:00'],
].map(([day, from, to], i) =>
  entry({ id: `b${i}`, kind: 'plain', title: 'Arbeitszeit', startsOn: day, startTime: from, endTime: to, look: { tone: 'accent' } }),
);

const hm = (minutes: number): string => `${Math.floor(Math.abs(minutes) / 60)}:${String(Math.abs(minutes) % 60).padStart(2, '0')}`;
const delta = (minutes: number): string => (minutes === 0 ? '±0:00' : `${minutes > 0 ? '+' : '−'}${hm(minutes)}`);

/** Free days of the fixture month, with their names. */
const FREE: Readonly<Record<string, string>> = {
  '2026-12-25': '1. Weihnachtstag',
  '2026-12-26': '2. Weihnachtstag',
  '2027-01-01': 'Neujahr',
};
const HALF: Readonly<Record<string, string>> = { '2026-12-24': 'Heiligabend', '2026-12-31': 'Silvester' };
/** The worked minutes that differ from the target. */
const WORKED: Readonly<Record<string, number>> = { '2026-12-10': 645, '2026-12-15': 420, '2026-12-16': 510 };

function summaryOf(day: CalendarDay, weekday: number): DaySummary {
  const weekend = weekday >= 5;
  const free = day.iso in FREE;
  const target = weekend || free ? 0 : weekday === 4 || day.iso in HALF ? 240 : 480;
  const past = day.iso < CAL_TODAY_ISO;
  const worked = past && target > 0 ? (WORKED[day.iso] ?? target) : 0;
  const diff = worked - target;
  const running = day.iso === CAL_TODAY_ISO;
  return {
    day: day.iso,
    value: running ? 'seit 08:05' : past && target > 0 ? hm(worked) : '',
    valueLabel: 'Ist',
    ratio: running ? 0.55 : past && target > 0 ? worked / target : null,
    target: target > 0 ? hm(target) : '',
    targetLabel: 'Soll',
    delta: past && target > 0 ? delta(diff) : '',
    deltaLabel: 'Differenz',
    deltaTone: diff > 0 ? 'accent' : diff < 0 ? 'warn' : 'neutral',
    marks:
      day.iso === '2026-12-10'
        ? [
            { icon: 'alert', label: 'Mehr als 10 Stunden' },
            { icon: 'clock', label: 'Ruhezeit prüfen' },
          ]
        : day.iso === '2026-12-15'
          ? [{ icon: 'alert', label: 'Pause fehlt' }]
          : [],
    note: FREE[day.iso] ?? HALF[day.iso] ?? '',
    off: weekend || free,
  };
}

/** One summary per day from 30 November 2026 to 3 January 2027: the month grid of December. */
export const CAL_SUMMARIES: readonly DaySummary[] = [
  ...monthDays({ year: 2026, month: 10 }, CAL_TODAY).slice(-1),
  ...monthDays({ year: 2026, month: 11 }, CAL_TODAY),
  ...monthDays({ year: 2027, month: 0 }, CAL_TODAY).slice(0, 3),
].map((day, i) => summaryOf(day, i % 7));

export const CAL_LEGEND: readonly LegendItem[] = [
  { label: 'Urlaub', look: LOOK_LEAVE },
  { label: 'Zeitausgleich', look: LOOK_COMP },
  { label: 'Krankheit', look: LOOK_SICK },
  { label: 'Beantragt', look: { tone: 'accent', pending: true } },
  { label: 'Wochenende und freie Tage', look: 'off' },
];

const offDays = (days: readonly CalendarDay[], firstWeekday: number): CalendarRow['days'] =>
  days.map((d, i) => ({ ...d, off: (firstWeekday + i) % 7 >= 5 || d.iso in FREE }));

/** 0 for Monday … 6 for Sunday, of an ISO day. */
const weekdayOf = (iso: string): number => getISODay(parseISO(iso)) - 1;

const YEAR_SPANS: readonly CalendarEntry[] = [
  span('y1', 'Urlaub', '2026-02-16', '2026-02-20', LOOK_LEAVE),
  span('y2', 'Urlaub', '2026-04-07', '2026-04-07', LOOK_LEAVE),
  span('y3', 'Urlaub', '2026-05-15', '2026-05-15', LOOK_LEAVE),
  span('y4', 'Zeitausgleich', '2026-06-19', '2026-06-19', LOOK_COMP),
  span('y5', 'Urlaub', '2026-08-03', '2026-08-21', LOOK_LEAVE),
  span('y6', 'Krankheit', '2026-10-13', '2026-10-15', LOOK_SICK),
  span('y7', 'Urlaub', '2026-12-07', '2026-12-08', LOOK_LEAVE),
  span('y8', 'Urlaub', '2026-12-28', '2026-12-31', LOOK_ASKED),
];

/** The columns of a year grid: the days 1 to 31. */
export const YEAR_COLUMNS: readonly RowsColumn[] = Array.from({ length: 31 }, (_, i) => ({
  key: String(i + 1),
  label: String(i + 1),
}));

/** Twelve rows, one per month of 2026, with 28 to 31 days, bars and a state at the row end. */
export const YEAR_ROWS: readonly CalendarRow[] = yearMonths(2026).map((ref): CalendarRow => {
  const days = monthDays(ref, CAL_TODAY);
  const first = days[0].iso;
  const last = days[days.length - 1].iso;
  return {
    key: first.slice(0, 7),
    title: monthYear(first, 'de-DE').replace(' 2026', ''),
    opens: true,
    current: ref.month === 11,
    days: offDays(days, weekdayOf(first)),
    entries: YEAR_SPANS.filter((e) => e.startsOn <= last && e.endsOn >= first),
    state:
      ref.month < 9
        ? { text: 'Abgezeichnet', tone: 'accent' }
        : ref.month === 9
          ? { text: 'Abgeschlossen', tone: 'warn' }
          : { text: 'Offen', tone: 'neutral' },
  };
});

const DECEMBER = monthDays({ year: 2026, month: 11 }, CAL_TODAY);

/** The columns of a month of persons: the day with its weekday. */
export const PERSON_COLUMNS: readonly RowsColumn[] = DECEMBER.map((d) => ({
  key: d.iso,
  label: String(d.day),
  sub: weekdayName(d.iso, 'de-DE'),
}));

const person = (key: string, name: string, sub: string, entries: readonly CalendarEntry[], action = false): CalendarRow => ({
  key,
  title: name,
  sub,
  avatar: { name },
  opens: true,
  days: offDays(DECEMBER, 1),
  entries,
  ...(action ? { action: { key: 'decide', label: 'Entscheiden' } } : {}),
});

/** Six rows, one per person, over the days of December 2026. */
export const PERSON_ROWS: readonly CalendarRow[] = [
  person('p1', 'Jonas Muster', '40 Std. pro Woche', [
    span('p1a', 'Urlaub', '2026-12-21', '2026-12-23', LOOK_LEAVE),
    span('p1b', 'Urlaub', '2026-12-28', '2027-01-08', LOOK_ASKED),
  ], true),
  person('p2', 'Mira Vogel', '20 Std. pro Woche', [
    span('p2a', 'Abwesend', '2026-12-03', '2026-12-04', LOOK_SICK),
    span('p2b', 'Zeitausgleich', '2026-12-23', '2026-12-23', { ...LOOK_COMP, pending: true }),
  ], true),
  person('p3', 'Tarek Demir', '20 Std. pro Woche', [span('p3a', 'Urlaub', '2026-12-14', '2026-12-18', LOOK_LEAVE)]),
  person('p4', 'Lena Hoffmann', '30 Std. pro Woche', [span('p4a', 'Abwesend', '2026-12-15', '2026-12-18', LOOK_SICK)]),
  person('p5', 'Paul Richter', '40 Std. pro Woche', [span('p5a', 'Urlaub', '2026-12-28', '2026-12-31', LOOK_LEAVE)]),
  person('p6', 'Erika Beispiel', '36 Std. pro Woche', [
    span('p6a', 'Urlaub', '2026-12-07', '2026-12-08', LOOK_LEAVE),
    span('p6b', 'Urlaub', '2026-12-28', '2026-12-31', LOOK_ASKED),
  ]),
];
