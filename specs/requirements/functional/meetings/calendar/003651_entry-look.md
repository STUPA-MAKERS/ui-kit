---
id: "003651"
title: An entry can carry its own look
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-20
tests:
  - "views/calendar/src/calendar-month-view.component.spec.ts:CalendarMonthViewComponent"
  - "views/calendar/src/calendar.util.spec.ts:CalendarEntryLook"
implementation:
  - views/calendar/src/calendar.types.ts
  - views/calendar/src/calendar.util.ts
  - views/calendar/src/_look.scss
  - views/calendar/src/calendar-month-view.component.ts
  - views/calendar/src/calendar-week-view.component.ts
  - views/calendar/src/calendar-day-list-view.component.ts
  - views/calendar/src/calendar-rows-view.component.ts
scope:
  - views/calendar
---

# An entry can carry its own look

`CalendarEntry` must take the kind `plain` and an optional field `look`:

```ts
interface EntryLook {
  readonly tone?: 'accent' | 'warn' | 'neutral';  // the fill of the bar, the block and the chip; default neutral
  readonly pending?: boolean;                     // a dashed edge and no fill
  readonly band?: boolean;                        // a bar in the month grid also for one day
  readonly icon?: IconName | null;                // in place of the icon of the kind; null: no icon
  readonly kindText?: string;                     // in place of the text of the kind
}
```

An entry of the kind `plain` must have no icon and no kind text unless its look gives them, and must count to no kind of the filter "Art". The month grid, the week view, the day list and the rows view (spec 003654) must apply the look to the bar, the block, the chip and the row of the entry. In the very high contrast mode (spec 000605), a tone must not be the only difference: a pending entry must keep the dashed edge. In that mode, a bar of the month grid, a bar of the rows view and a sample of the legend must also show a pattern for its tone: `accent` is hatched, `warn` is dotted, `neutral` has only the edge. A pending bar must have no pattern. A text in a bar with a pattern must stand on the page colour.

An entry without a look must look as before.

Reason: An app shows spans that are no meeting, card or Termin, for example an absence, and states such as requested. Tones and a dashed edge are the two looks that such spans need.

Test: A unit test gives the month grid a `plain` entry of one day with `band` and `pending` and finds one dashed bar and no entry row. An entry without a look renders as in the tests of (spec 002272).
