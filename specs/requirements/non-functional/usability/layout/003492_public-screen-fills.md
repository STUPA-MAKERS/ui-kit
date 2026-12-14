---
id: "003492"
title: A public screen fills the window like a signed-in page
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-14
implementation: null
scope:
  - shell
  - screens
---

# A public screen fills the window like a signed-in page

A public screen must use the full width of the content area, with the gutters of the signed-in pages and without a width cap. It must be one window high: the header of the frame and the title of the screen stay in place, and only the content below the title scrolls. The content must cut hard at the top edge of its scroll area, without a fade. The crumbs of the screen must stand in the public header, directly after the logo, and not above the title.

Reason: The public pages must look and scroll like the signed-in pages.

Test: Unit tests and a jest-axe test of `app-public-screen` at phone, narrow and wide width check the full width, the scroll area and the crumbs in the header.
