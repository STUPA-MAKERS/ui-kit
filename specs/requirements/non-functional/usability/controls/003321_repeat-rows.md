---
id: "003321"
title: A repeat field shows each row as one card
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-09
tests:
  - "screens/src/form/form.component.spec.ts:shows each row of a repeat group as one card and hides the add row at max"
  - "screens/src/form/form.component.spec.ts:adds and removes rows of a repeat group within its limits"
implementation:
  - screens/src/form/form.component.html
  - screens/src/form/form.component.scss
scope:
  - screens/src/form
  - src/lib/form
---

# A repeat field shows each row as one card

`app-form` must show a `repeat` field (spec 002255) as one list below the label of the field. Each row must be one card. The card must show the fields of the row with their labels, in the widths of the fields. The card must have a delete button at its end. The name of the button must be the text `form.removeRow` of the kit with the number of the row. Below the rows, the field must show `app-add-row` with the `addLabel` of the field. The delete button must be absent at `min` rows. The add row must be absent at `max` rows. A row must not have a closed state.

Reason: A row of loose input boxes does not show where a row ends. One card per row shows it on each screen width. A row that is always open needs no extra press and no hidden state.

Test: Unit tests of `app-form`: each row is one card with its delete button, the add row adds a row, the delete button is absent at `min` rows, the add row is absent at `max` rows, and the jest-axe test.
