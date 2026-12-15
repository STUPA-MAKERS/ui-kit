---
id: "003493"
title: A public page shows its title only on a phone
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-15
replaces:
  - "000677"
implementation: null
scope:
  - shell
---

# A public page shows its title only on a phone

Above the width of a phone, a public page must not show its title as visible text, because the path in the public header names the page. The title must stay a heading of level 1 for a screen reader. On a phone the public header has no path, so the title must stand at the top left of the content, at the gutter, with a font size of 28 px. The login page is the exception on a phone: its title has the size of the welcome title of the start page and stands centred in the free room above its tiles. The start page keeps its larger welcome title, centred over its content, on every screen, and its content is centred in the window height. The error pages keep their small title below the status number.

Reason: The path already names the page, and a second name takes room. On a phone the title is the only name of the page.

Test: A unit test of the public screen checks that the title is a heading of level 1 that is hidden above the phone width and visible on a phone, and a style test of the start page and of the login page on a phone expects the title to be centred.
