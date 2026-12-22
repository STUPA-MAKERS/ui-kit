---
id: "003908"
title: The hint of a switch sits 2 px below its label
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-22
implementation:
  - src/lib/switch/switch.component.ts
scope:
  - src/lib/switch
---

# The hint of a switch sits 2 px below its label

The label and the hint of `app-switch` must be one text block with 2 px between them. The switch must stand at the end edge of the row, centred on the height of this block.

Reason: The text of a settings row without a switch has 2 px between its label and the line below. A switch that centres only its label leaves 10 px above the hint, so the same kind of row looks different.

Test: A source test of the stylesheet of `app-switch` expects a grid with a row gap of 2 px, the label and the hint in the first column and the switch in the second column, over both rows when the switch has a hint. A screenshot shows a switch with a hint.
