---
id: "003240"
title: The body of a dialog scrolls in a round frame
kind: non-functional
status: draft
owner: frederikbeimgraben
updated: 2026-12-01
implementation:
  - src/lib/dialog/dialog.component.scss
scope:
  - src/lib/dialog
---

# The body of a dialog scrolls in a round frame

The body of a kit dialog must scroll in a frame with round corners (`--radius-field`, 14px). The
frame must be exactly as wide as the content: 24px inside the sides of the dialog on a wide
screen, 16px on the sheet of a phone. The content must cut hard at the edge of the frame, also at
its round corners, and must not fade (spec 000193). Above and below the frame the dialog keeps
the space that the body had before: 16px below the head and 8px above the footer plus the
footer's own space, or 24px (16px on a phone) at the bottom of a dialog without a footer. A tight
body (spec 002905) has no space above and below its frame, except at the bottom of a dialog
without a footer (spec 003239).

Reason: In the detail of a Termin the list "Antworten" scrolled under the footer and was cut at
a straight line with square corners. Everywhere else a scroll area cuts at a round edge
(Frederik, 2026-12-01: "Innere Box (um Scroll-Area) muss (wie überall anders auch) rounded
corners haben.").

Test: Screenshot of the detail of a Termin with a long list "Antworten", scrolled to the middle,
on a wide screen and on a phone, in the light and the dark theme and in the very high contrast
mode: the rows cut at round corners above the footer and below the head.
