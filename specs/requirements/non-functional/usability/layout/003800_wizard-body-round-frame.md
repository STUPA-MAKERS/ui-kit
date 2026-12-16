---
id: "003800"
title: The body of the wizard scrolls in a round frame
kind: non-functional
status: draft
owner: frederikbeimgraben
updated: 2026-12-16
implementation:
  - screens/src/wizard-screen/wizard-screen.component.scss
scope:
  - screens
---

# The body of the wizard scrolls in a round frame

On a desktop, the body of a step of the wizard screen (spec 003494) must scroll in a frame with round corners (`--radius-field`, 14px).
The frame must be as wide as the content plus 6px on each side, the room of a focus ring, as in the detail of the Verwaltung.
The content must cut hard at the edge of the frame, also at its round corners (spec 000193), and never at a straight line across the whole sheet.
The frame must start 20px under the step title, as before.
The space between the end of the content and the footer must stay 28px, as before.
The phone layout does not change.

Reason: On "Antrag stellen", the rows of the Antragsarten were cut at a straight line above the footer (Frederik, 2026-12-16: "Innere Scroll-Area muss abgerundet schneiden!").
A dialog has the same frame (spec 003244).

Test: Screenshots of the step "Antragsart wählen" with more Antragsarten than fit, scrolled to the middle.
They show a wide and a narrow window, the light and the dark theme and the very high contrast mode.
In each one the rows cut at round corners above the footer and below the step title.
