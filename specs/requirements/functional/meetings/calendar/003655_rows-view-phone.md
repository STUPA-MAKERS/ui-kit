---
id: "003655"
title: The calendar rows view is a list on the phone
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-19
tests:
  - "views/calendar/src/calendar-rows-view.component.spec.ts:CalendarRowsViewPhone"
implementation:
  - views/calendar/src/calendar-rows-view.component.ts
scope:
  - views/calendar
---

# The calendar rows view is a list on the phone

At phone width, `app-calendar-rows-view` (spec 003654) must show its rows as one row group. Each row must show the title, a narrow strip with one part per day in the tone of the entry of that day, with the dashed look for a pending entry and the second surface for a day with `off`, and the state. The strip must show no text. A press on a row must emit `openRow`. The row must show no action and no column head. The legend must stay below the list.

Reason: A day column of a phone is too narrow to read or to press. The strip still shows where the spans lie, and the press opens the place with the details.

Test: A unit test renders the view at phone width with twelve rows and finds twelve list rows with a strip and no button. A press emits `openRow`.
