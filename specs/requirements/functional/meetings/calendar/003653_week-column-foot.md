---
id: "003653"
title: The week view can show a summary below each day
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-19
tests:
  - "views/calendar/src/calendar-week-view.component.spec.ts:CalendarWeekViewComponent"
implementation:
  - views/calendar/src/calendar-week-view.component.ts
scope:
  - views/calendar
---

# The week view can show a summary below each day

`app-calendar-week-view` must take the optional input `summaries` with the type `DaySummary` of (spec 003650). With summaries, the view must show a foot row below the hours: in the column of each day the value with its label, the target with its label and the delta with its label and tone. The foot row must stay in view while the hours scroll. The head of the day must show the icons of the marks. The note must show in the row above the hours. A day with `off` must have the second surface in its column. The view must write no text of its own into the foot.

Without summaries, the view must show no foot row and must look as before.

Reason: The blocks show when something happened, and the sums below show how much. Both belong to the same column.

Test: A unit test gives the view seven summaries and finds seven foot cells with three labelled values each. It scrolls the hours and still finds the foot row in view. Without summaries it finds no foot row.
