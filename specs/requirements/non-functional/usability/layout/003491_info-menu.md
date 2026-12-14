---
id: "003491"
title: The menu Info holds the copyright line and the legal links
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-14
implementation: null
scope:
  - shell
---

# The menu Info holds the copyright line and the legal links

The button group of the public header must have the button "Info" between "Hilfe" and "Anmelden". The rail must have the entry "Info" directly after "Hilfe". On a phone, "Mehr" must show "Info" directly after "Hilfe". Each of them must open the menu "Info". The menu must show the copyright line and the legal links of the framework config, the same in each frame.

Reason: The footer is gone (spec 003490), and its content must stay one click away on every screen, with and without a login.

Test: A unit test of the shell checks the button in the public header, the entry in the rail and in "Mehr", and the content of the menu.
