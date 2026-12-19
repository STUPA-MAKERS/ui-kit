---
id: "002248"
title: The calendar screen has a fixed interface
kind: style
status: approved
owner: frederikbeimgraben
updated: 2026-12-19
implementation:
  - views/calendar/src/calendar-screen.component.ts
scope:
  - shell
  - src/lib
  - screens
  - views/calendar
---

# The calendar screen has a fixed interface

`app-calendar-screen` must have this interface:

```ts
head: ScreenHead                 // no visible title on a wide screen (001771)
levels: readonly CalendarLevel[] // the level control; one level: no control
view: string                     // the key of the shown level
day: string                      // ISO date
entries: LoadState<readonly CalendarEntry[]> // 002272
summaries?: readonly DaySummary[]            // 003650, 003653
rows?: readonly CalendarRow[]                // 003654, for a level with the grid `rows`
columns?: readonly RowsColumn[]              // 003654; default the days of the shown span
legend?: readonly LegendItem[]               // 003654, below each grid
scope?: { readonly label: string; readonly value: string; readonly options: readonly SelectOption[] }
search?: boolean                 // default false
filters?: readonly FilterDef[]   // in a row of their own below the search (001946)
actions?: readonly Action[]
phone?: 'days' | 'grid'          // default days

interface CalendarLevel {
  readonly key: string;
  readonly label: string;
  readonly grid: 'week' | 'month' | 'rows';
  readonly step: 'week' | 'month' | 'year';  // the step of the stepper and the span of the title
}
```

Slots: `screenPanel` (optional, the content of the panel beside the grid, with kit components; without it the panel is the day list of the picked day) and `screenBelow` (optional, a block below the grid in the column of the grid).

Outputs: `viewChange`, `dayChange`, `rangeChange: { from, to }`, `entryOpen: id`, `create: { start, end? }`, `query`, `scopeChange: value`, `rowOpen: row`, `rowAction: { row, key }`, `action: { key }`.

Behaviour:

- The head is one row: the scope selection when there is one, the stepper with the title of the shown span between its two buttons, the level control, and at the end one button group with "Heute" and the actions (spec 001771). The screen writes the title from the step and the day. The scope selection shows no count (spec 000560).
- The grid of a level is the month grid, the week view or the rows view of `/views/calendar`. The screen builds no grid of its own.
- Wide: the grid and beside it the panel with a fixed width. Narrow: the panel below the grid.
- Phone with `days`: a list of days (spec 000726) without the level control.
- Phone with `grid`: the title of the page, the stepper, the level control over the whole width, the compact month grid (spec 003652), the week view or the list form of the rows view (spec 003655), then the panel, and the first action as a FAB (spec 000198).
- The browser keeps the last picked level per page (spec 000728).

The Kalender page and each other calendar page of an app must render this screen. An app must not build the stepper, the level control or the panel frame itself.

Reason: The calendar page then needs only data, and a second page with a calendar (working time, bookings) gets the same head, the same grids and the same panel without a copy.

Test: Unit tests and a jest-axe test of `app-calendar-screen` with the fixtures of `/testing`, at phone, narrow and wide width: with the two levels of the Kalender, and with three levels, a scope and the panel slot.
