---
id: "003650"
title: A day of the month grid can show a summary
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-19
tests:
  - "views/calendar/src/calendar-month-view.component.spec.ts:CalendarMonthViewComponent"
  - "views/calendar/src/calendar.util.spec.ts:CalendarDaySummary"
implementation:
  - views/calendar/src/calendar-month-view.component.ts
  - views/calendar/src/calendar.util.ts
  - views/calendar/src/calendar.types.ts
scope:
  - views/calendar
---

# A day of the month grid can show a summary

`app-calendar-month-view` must take an optional summary per day and must show it in the cell of that day. A summary is data of the app:

```ts
interface DaySummary {
  readonly day: string;              // ISO date
  readonly value: string;            // the large value, for example "8:30"
  readonly valueLabel: string;       // its name for a screen reader, for example "Ist"
  readonly ratio: number | null;     // 0 to 1: the filled part of the bar; null: no bar
  readonly target: string;           // for example "8:00"; empty: no target line
  readonly targetLabel: string;      // shown before the target, for example "Soll"
  readonly delta: string;            // for example "+0:30"; empty: none
  readonly deltaLabel: string;       // its name for a screen reader
  readonly deltaTone: 'accent' | 'warn' | 'neutral';
  readonly marks: readonly { readonly icon: IconName; readonly label: string }[];
  readonly note: string;             // a name of the day, for example a free day; empty: none
  readonly off: boolean;             // the day has the second surface
}
```

`monthRows` must take the summaries as an optional third argument and must put each into its `MonthCell`. A cell with a summary must show the day number, the icons of the marks beside it, the bars of the entries, and at its foot the note, the value, the bar, and one line with the target and the delta. A cell with a summary must show no rows of single entries and no "+n weitere". A ratio above 1 must show a full bar. The view must write no text of its own into a summary: each text is a field of the summary. The accessible name of the day must name the value, the target, the delta and each mark with their labels.

Without summaries, the view must look and act as before.

Reason: A calendar of sums per day (working time, bookings) needs the same grid, the same bars and the same keys as the Kalender. A second grid would drift from the first.

Test: A unit test gives the view a summary with the ratio 0.5 and finds the value, a half bar and the delta in the cell, and all of them in the accessible name. Without summaries, the tests of (spec 002272) still pass. A jest-axe test of the view with summaries.
