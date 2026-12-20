---
id: "003652"
title: The month grid has a compact form for the phone
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-20
tests:
  - "views/calendar/src/calendar-month-view.component.spec.ts:CalendarMonthViewComponent"
implementation:
  - views/calendar/src/calendar-month-view.component.ts
scope:
  - views/calendar
---

# The month grid has a compact form for the phone

`app-calendar-month-view` must take the input `compact`. In the compact form, a cell must show only the day number, the bar of its summary (spec 003650), one dot at the number when the summary has a mark, and no text of an entry. The bar of an entry must tint the whole cell of each of its days. The tint must keep the tone and the dashed edge of its entry (spec 003651), and the day number must stay readable over it. The cell must show no value, no target, no delta, no note and no entry row. Each cell must be a press target of at least 44 px. The keys, the picked day and the accessible names must be the same as in the full form.

Reason: A phone has no room for the texts of a cell, but the bars and the tints still show where a day differs. A tint belongs to its day at one look; a thin strip below a week reads as a line. The details of the picked day stand below the grid.

Test: A unit test renders the view with `compact` and a summary with a mark and finds the bar and the dot and no value text. The accessible name of the day still names the value.
