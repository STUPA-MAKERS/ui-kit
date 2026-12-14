---
id: "003493"
title: Every public page has its title of 28 px at the top left
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-14
replaces:
  - "000677"
implementation: null
scope:
  - shell
---

# Every public page has its title of 28 px at the top left

The title of every public page must have a font size of 28 px and must stand at the top left of the content, at the gutter. This applies also to the login page. The start page keeps a larger welcome title, centred over its content, and its content is centred in the window height. The error pages keep their small title below the status number.

Reason: The same title in the same place on each page makes the public pages look like one site.

Test: A style test of the start page and the login page expects the login title to use the same size token and the same start position as a public screen, and the start page title to be centred.
