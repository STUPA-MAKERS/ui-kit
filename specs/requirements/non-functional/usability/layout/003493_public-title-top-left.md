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

Above the width of a phone, a public page must not show its title as visible text, because the path in the public header names the page. The title must stay a heading of level 1 for a screen reader. On a phone the path stands at the bottom and can be shortened (003492), so the title of each public page, the login page included, must have the size of the welcome title of the start page and stand centred above the content, 8 px below the public header. The start page keeps its larger welcome title, centred over its content, on every screen, and its content is centred in the window height. The error pages keep their small title below the status number.

Reason: The path already names the page, and a second name takes room. On a phone the path is far from the content and may be shortened, so the title names the page.

Test: A unit test of the public screen checks that the title is a heading of level 1 that is hidden above the phone width and visible on a phone, and a style test of the public screen, of the start page and of the login page on a phone expects the title to be large and centred.
