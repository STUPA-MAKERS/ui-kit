---
id: "002792"
title: A row or a field shows code in the monospace font
kind: style
status: approved
owner: frederikbeimgraben
updated: 2026-12-22
implementation:
  - src/lib/list-item/list-item.component.ts
  - src/lib/screen/screen.types.ts
  - src/lib/switch/switch.component.ts
  - src/lib/input/input.component.ts
  - screens/src/settings-screen/settings-screen.component.ts
scope:
  - src/lib/list-item
  - src/lib/switch
  - src/lib/input
  - screens
---

# A row or a field shows code in the monospace font

`app-list-item` must have the input `code` with the values `title` and `sub`, and `ListRow` must have the field `code` with the values `title` and `meta`. With `title`, the title must show in the monospace font at the small text size. With `sub` or `meta`, the line below the title must show in the monospace font. `app-list-detail-screen` and `app-record-section` must pass the field to the row. `SettingsRow` of `app-settings-screen` must have the field `code` with the value `meta`, and `app-switch` must have the input `codeHint`. With them, the line below the label must show in the monospace font. `app-input` must have the input `code`, and a text field of a form (spec 002255) must have the field `code`. With them, the value of the field must show in the monospace font.

Reason: A rule ID, a path, a file name or a key is code, and the spec explorer shows it in the monospace font, so the reader can tell it from a title.

Test: A unit test of `app-list-item` with each value, a unit test of `app-switch` with `codeHint`, a unit test of `app-settings-screen` with a row with `code`, and a unit test of `app-input` with `code`.
