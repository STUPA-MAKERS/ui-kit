---
id: "003654"
title: The calendar rows view shows rows of days with bars
kind: style
status: approved
owner: frederikbeimgraben
updated: 2026-12-20
implementation:
  - views/calendar/src/calendar-rows-view.component.ts
  - views/calendar/src/calendar-legend.component.ts
scope:
  - views/calendar
---

# The calendar rows view shows rows of days with bars

`/views/calendar` must export `app-calendar-rows-view`: a grid with one row per thing (a month, a person) and one column per day. It must have this interface:

```ts
columns: readonly { readonly key: string; readonly label: string; readonly sub?: string }[]  // "17", "Fr"
rows: readonly CalendarRow[]
selectedDay?: string | null
label: string                       // the name of the grid for a screen reader
legend?: readonly { readonly label: string; readonly look: EntryLook | 'off' }[]
loading?: boolean

interface CalendarRow {
  readonly key: string;
  readonly title: string;
  readonly sub?: string;            // a muted line under the title: data, never a hint
  readonly avatar?: AvatarRef;      // shows before the title
  readonly opens?: boolean;         // the title is a button
  readonly current?: boolean;       // the row of today: the title is strong
  readonly days: readonly (CalendarDay & { readonly off?: boolean })[];  // one per column from the first on; fewer leave the last columns empty
  readonly entries: readonly CalendarEntry[];
  readonly state?: { readonly text: string; readonly tone: 'accent' | 'warn' | 'neutral' };
  readonly action?: Action;         // one button at the end of the row
}
```

Outputs: `selectDay: { row, day }`, `openRow: row`, `rowAction: { row, key }`.

Behaviour:

- Each day is a segment as in the month grid (spec 001780), with the second surface for a day with `off` and the edge of today. In the very high contrast mode (spec 000605), a day with `off` must be filled with the text colour, and the sample of the legend for such a day too.
- The entries of a row are bars over its days from `weekBars`, with the look of (spec 003651) and the title inside the bar when it fits. Bars that overlap take lanes.
- The title column and the column of state and action stay in view when the days scroll sideways. The scroll edge has no fade.
- The arrow keys move the picked day in the row and between the rows, Home and End go to the first and the last day of the row.
- The legend is a line of samples below the rows. The view writes no text of its own.
- The view knows no route, no permission and no server.

The year grid of twelve months and the grid of persons over the days of a month must be this one view with different rows.

Reason: The month grid and the week view have seven columns of weekdays, so neither can show a year or several persons. One view for each grid of rows over days keeps the bars, the keys and the looks the same as in the other calendar views.

Test: Unit tests give the view twelve rows with 28 to 31 days and find the empty last columns, a bar over five days and the state at the row end. A press on a day emits `selectDay` with the row. A jest-axe test with the fixtures of `/testing`.
