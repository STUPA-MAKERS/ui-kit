---
id: "003901"
title: In a round scroll frame the focus ring stands inside the control
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-21
implementation:
  - src/styles/base.scss
  - src/styles/display-settings.scss
  - src/styles/_round-frame.scss
  - src/styles/_list-pane.scss
scope:
  - src/lib/dialog
  - screens/src/wizard-screen
  - src/styles
---

# In a round scroll frame the focus ring stands inside the control

A round scroll frame is exactly as wide as its content (spec 003244, 003800, 000193), so its edge cuts everything that stands outside a control.
The round scroll frames are the body of a dialog (spec 003244), the body of the wizard (spec 003800) and the page body of the administration sheet on a wide screen (`framed-detail`, spec 000193).
The page body of the administration sheet must have no extra room at its sides for a focus ring: its frame is exactly as wide as the fields, so that a row that scrolls past its lower end is cut fully round.
Inside such a frame, the focus ring of every focused control must stand inside the edge of the control, in every display mode, so that the edge of the frame never cuts it.
The rings keep their width, their colours and their order from outside to inside: only their place moves inward.
In the modes "Eingabefelder hervorheben" (000598) and "sehr hoher Kontrast", a field shows its outer ring along its own edge and its inner ring directly inside it.
The frame stays exactly as wide as its content.
Outside a round scroll frame, the focus ring does not change.

Reason: In "sehr hoher Kontrast", the outer ring of a focused select in the dialog "Rolle hinzufügen" was cut at the left, the right and the bottom (Frederik, 2026-12-20: "broken").
A frame wider than its content cuts the rows only partly round (spec 003800), so the frame gets no room for the ring (Frederik, 2026-12-20, card: "Ring inside in round frames").
The page body of the administration sheet had 6px of room for the ring, so an opened row on "Rollen & Rechte" was cut square at the lower corners (Frederik, 2026-12-21: "corner rounding"; card: the scroll area of all Verwaltung pages becomes exactly as wide as the content, with the focus ring inside).

Test: Screenshots of a dialog with a focused field and a focused button, on a wide screen and on a phone, and of "Rollen & Rechte" with an opened role, a focused field and a row cut at the lower end, in the light and the dark theme, with more contrast, with highlighted fields and in the very high contrast mode.
In each one the whole focus ring shows, and the rows cut fully round at the corners of the frame.
