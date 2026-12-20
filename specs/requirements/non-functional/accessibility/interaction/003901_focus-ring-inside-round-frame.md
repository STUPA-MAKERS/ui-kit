---
id: "003901"
title: In a round scroll frame the focus ring stands inside the control
kind: non-functional
status: draft
owner: frederikbeimgraben
updated: 2026-12-20
implementation:
  - src/styles/base.scss
  - src/styles/display-settings.scss
  - src/styles/_round-frame.scss
scope:
  - src/lib/dialog
  - screens/src/wizard-screen
---

# In a round scroll frame the focus ring stands inside the control

A round scroll frame is exactly as wide as its content (spec 003244, 003800), so its edge cuts everything that stands outside a control.
The round scroll frames are the body of a dialog (spec 003244) and the body of the wizard (spec 003800).
Inside such a frame, the focus ring of every focused control must stand inside the edge of the control, in every display mode, so that the edge of the frame never cuts it.
The rings keep their width, their colours and their order from outside to inside: only their place moves inward.
In the modes "Eingabefelder hervorheben" (000598) and "sehr hoher Kontrast", a field shows its outer ring along its own edge and its inner ring directly inside it.
The frame stays exactly as wide as its content.
Outside a round scroll frame, the focus ring does not change.

Reason: In "sehr hoher Kontrast", the outer ring of a focused select in the dialog "Rolle hinzufügen" was cut at the left, the right and the bottom (Frederik, 2026-12-20: "broken").
A frame wider than its content cuts the rows only partly round (spec 003800), so the frame gets no room for the ring (Frederik, 2026-12-20, card: "Ring inside in round frames").

Test: Screenshots of a dialog with a focused field and a focused button, on a wide screen and on a phone, in the light and the dark theme, with more contrast, with highlighted fields and in the very high contrast mode.
In each one the whole focus ring shows, and the corners of the frame stay as before.
