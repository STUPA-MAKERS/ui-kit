---
id: "003321"
title: A repeat field shows its rows like the Kostenaufstellung
kind: non-functional
status: draft
owner: frederikbeimgraben
updated: 2026-12-08
implementation: null
scope:
  - screens/src/form
  - src/lib/form
---

# A repeat field shows its rows like the Kostenaufstellung

`app-form` must show a `repeat` field (spec 002255) like the Kostenaufstellung of an Antrag: each row is a card of its own, and the rows of one field are one list under the label of the field.

A closed row must be one line: a chevron, the value of the first field of the row as its name, the values of the other fields after a middle dot as a smaller second line, and a delete button at the end. A row without a name must show "Ohne Titel". A tap on the line must open the row. An open row must show the chevron, its fields with their labels and the delete button, and a tap on the chevron must close it. A new row must open, and a row with an error must open. The other rows stay as they are.

Below the rows, the field must have the add row of the kit (`app-add-row`, dashed edge, plus) with the `addLabel` of the field. A repeat field with `total` must show the sum line of the Kostenaufstellung below the add row: the sigma icon, the label of `total` and its value in the monospace font. The app computes the value of `total` and gives it as data; the kit computes nothing.

`min` and `max` keep their meaning: the delete button is missing at `min` rows and the add row at `max` rows. The chevron must have `aria-expanded`, and the delete button must have the label "Zeile <n> entfernen".

Reason: A row of loose input boxes does not show where a row ends. The Kostenaufstellung shows each row as one card with its name and its sum, and people know it from the Antrag. One look for every list of rows keeps the forms the same.

Test: Unit tests of `app-form`: a closed row shows its name and the other values, a tap opens it, a new row is open, a row with an error is open, the add row adds a row, the total line shows the given value, and the jest-axe test.
