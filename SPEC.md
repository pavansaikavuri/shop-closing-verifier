# Shop Closing Verifier — Product & Engineering Spec

## Problem Statement

When closing my dad's shop at night, mistakes are serious and costly. Every closing requires bringing all outside hanged goods inside, switching off the required fans and lights while keeping required fridges running, closing the inside door, locking the outside door, pulling down and locking 3 shutters (2 locks each, 6 locks total), and locking the outside fridge (2 locks). Relying on memory or a plain checklist when tired risks muscle-memory taps, flipping the wrong switch (such as turning off a fridge), or missing one of the 9 locks. I need a dead-simple, reliable way on my phone—even without internet—to verify every single step before leaving the shop.

## Solution

A mobile-first, offline-capable Progressive Web App (PWA) stored entirely on the user's phone. All closing sections are presented on one high-contrast dark-mode screen so the user can check items in whatever order they walk around the shop, while preventing "Complete Closing" until 100% of active items are verified. Locks require a deliberate two-step verification (Locked → Pull-Test Verified) to defeat habit taps, switches display high-visibility `MUST BE ON` vs `MUST BE OFF` badges, and every tap auto-saves immediately. Once complete, the session saves to a timestamped local History log (with optional photo proof and notes), and automatically resets to a fresh checklist on the next day. An in-app Settings screen lets the user add, rename, or update items and switch rules anytime without touching code.

## User Stories

1. As a shop closer, I want to open the website on my phone browser even when mobile data is off, so that weak or missing signal outside the shop never blocks my closing routine.
2. As a shop closer, I want to install the website to my phone's Home Screen, so that I can launch it like a native app in one tap every night.
3. As a shop closer, I want a high-contrast dark mode interface with large, thumb-friendly touch targets, so that I can comfortably tap and read everything one-handed in dim street lighting while holding keys.
4. As a shop closer, I want an optional light mode toggle, so that I can switch to light mode if I ever check or edit settings in bright daylight.
5. As a shop closer, I want all closing sections grouped on one scrollable screen, so that I can verify items in whatever physical order I walk through the shop.
6. As a shop closer, I want to see a live overall progress counter (for example, `11 / 16 verified`) at the top of the screen, so that I always know how many checks remain before I can leave.
7. As a shop closer, I want a dedicated section for outside hanged goods and items, so that I explicitly verify every outside display item has been brought inside the shop.
8. As a shop closer, I want a dedicated Power & Switches section listing fans, lights, and fridges, so that I check every electrical appliance before closing up.
9. As a shop closer, I want every electrical item to display an unmistakable `MUST BE OFF` or `MUST BE ON` target badge, so that I never turn off a fridge by mistake or leave a shop light/fan running overnight.
10. As a shop closer, I want extra visual emphasis on `MUST BE ON` switches (such as inside and outside fridges), so that my attention is drawn to appliances that must stay powered overnight.
11. As a shop closer, I want a dedicated Doors section showing the Inside Door as "Closed (No Lock)" and the Outside Door as "Locked (1 Lock)", so that I never confuse which door gets locked or forget to close the inside door first.
12. As a shop closer, I want a warning or reminder on the Outside Door check reminding me that the Inside Door should be closed first, so that I follow the safe physical sequence.
13. As a shop closer, I want a dedicated Shutters section listing Shutter 1, Shutter 2, and Shutter 3, each with its own Left Lock and Right Lock (6 shutter locks total), so that I verify every single padlock individually rather than guessing "shutters done."
14. As a shop closer, I want a dedicated Outside Fridge section with Lock 1 and Lock 2 (plus its power status check), so that both outside fridge locks are verified individually.
15. As a shop closer, I want every lock (the 6 shutter locks, 2 outside fridge locks, and 1 outside door lock — 9 locks total) to require a two-step verification (Step 1: Locked, Step 2: Pull-Test Verified via deliberate hold or second confirmation), so that accidental or habit taps cannot falsely mark a lock as secure.
16. As a shop closer, I want to be able to undo or reset an item's check if I realize I tapped the wrong one, so that I can correct mistakes cleanly during closing.
17. As a shop closer, I want to optionally attach a camera photo or select an image to any check item (or to the closing session), so that I have visual proof for my own peace of mind when needed.
18. As a shop closer, I want to optionally type a short note on any item (for example, "padlock stiff" or "bulb flickering"), so that I remember issues to tell my dad the next day.
19. As a shop closer, I want every single tap, note, and photo to auto-save immediately to my phone's local storage, so that closing the browser or switching apps mid-closing never loses my progress.
20. As a shop closer, I want the "Complete Closing" action to remain strictly disabled/locked until 100% of active checklist items are verified, so that it is impossible to finish early with an unverified lock or switch.
21. As a shop closer, I want tapping "Complete Closing" to show a clear green "Shop Closed & Verified" confirmation screen with the completion timestamp and total closing duration, so that I leave the shop with total confidence.
22. As a shop closer, I want every completed closing saved into a local History tab with the date, start/end timestamps, duration, verified item statuses, notes, and any attached photos, so that I can review past nights anytime.
23. As a shop closer, I want to open the app on a new calendar day and automatically receive a fresh, empty checklist while keeping previous nights safely in History, so that yesterday's green screen never tricks me into thinking tonight's shop is closed.
24. As a shop closer, I want a manual "Start New Closing" option (with confirmation if in progress), so that I can reset the checklist manually whenever needed.
25. As a shop closer, I want an in-app Settings view where I can add new items, rename existing items, change a switch's `MUST BE ON` / `MUST BE OFF` rule, change an item's verification type (Standard Check, Switch ON/OFF, or Two-Step Lock), or delete/hide items, so that the app stays accurate as the shop changes without requiring code edits.
26. As a shop closer, I want a "Restore Default Shop Checklist" option in Settings, so that I can recover the baseline layout if I accidentally delete something.

## Implementation Decisions

- **Pure Client-Side Architecture (No Backend):** All application state, checklist configuration, active session progress, and closing history live locally on the user's device. Zero authentication, server API, or cloud database is used.
- **Offline-First PWA Layer:** Include a Web App Manifest (app name, icons, standalone display mode, theme colors) and a Service Worker that pre-caches the app shell assets so the app opens and functions fully offline from a phone's Home Screen after the initial visit.
- **Two-Tier Local Persistence Module:**
  - **Structured State (`localStorage`):** Persist active checklist configuration (sections and items), current in-progress closing session (date key, start timestamp, per-item verification state, step timestamps, notes), theme preference, and completed closing history metadata.
  - **Media Blob Store (`IndexedDB`):** Persist optional photo attachments separately from `localStorage` to avoid the 5 MB string quota limit, linking stored photo IDs to session/history items and cleaning up orphaned blobs if a user removes a photo or clears history.
- **Verification State Model:**
  - `check` items (e.g., Outside Hanged Goods, Inside Door Closed): binary unverified → verified state with timestamp.
  - `switch` items (Fans, Lights, Fridges): carry a required target state (`MUST_BE_ON` or `MUST_BE_OFF`), optional board/warning hint, and transition from unverified → confirmed in target state.
  - `lock` items (Outside Door lock, 6 Shutter locks, 2 Outside Fridge locks): three-state progression (`unlocked` → `locked` → `pull_verified`), requiring a deliberate second step (such as a press-and-hold or explicit pull-test confirmation) before counting toward completion.
- **Daily Rollover & Session Lifecycle:**
  - Each active session records the local calendar date key when started.
  - On app load, if the previous session was completed on an earlier calendar day (or abandoned from a prior day—prompting or starting fresh cleanly while preserving unfinished notice if desired), the app initializes a fresh checklist for the new day without modifying completed History entries.
  - Completion requires every active item in the current configuration to reach its fully verified terminal state.
- **Navigation & Screen Architecture:**
  - Three lightweight top-level views accessible from a bottom mobile navigation bar: **Checklist** (tonight's closing), **History** (past verified closings + photo/note inspection), and **Settings** (customizing sections/items/switches/theme).
- **Pre-loaded Default Inventory:**
  - Pre-seed realistic default items matching the exact shop layout (Outside Hanged Goods; Fans/Lights `MUST BE OFF` + Inside/Outside Fridges `MUST BE ON`; Inside Door Closed + Outside Door Locked; 3 Shutters × Left/Right Locks; Outside Fridge Lock 1 & Lock 2), editable anytime in Settings (and refined once switchboard questionnaire details are filled in).

## Testing Decisions

- **Primary Test Seam (Highest Seam — End-to-End Browser Tests):**
  - Test the entire application through real mobile-viewport browser interactions (rendering the built app and interacting via clicks, holds, form inputs, and reloads).
  - Verify external user-visible behavior only (never internal state shapes or implementation details):
    - Completing standard checks, `MUST BE ON`/`MUST BE OFF` switches, and two-step lock pull-tests updates progress accurately and enables "Complete Closing" only at 100%.
    - Reloading the page mid-closing restores every verified check, lock step, and note.
    - Completing closing transitions to the verified confirmation screen and records a timestamped entry in History.
    - Advancing the system/browser clock to the next day resets the active checklist while keeping the completed entry in History.
    - Adding, renaming, editing ON/OFF rules, and deleting items in Settings immediately updates the active checklist and completion denominator.
- **Secondary Test Seam (Pure Session & Rollover Logic, if separated):**
  - If date rollover or two-step verification rules are extracted into a pure state module, test only its public inputs and outputs (initial session, verify transitions, completion eligibility, day rollover) rather than internal data structures.
- **Prior Art:**
  - Brand-new greenfield project with no existing test suite; Playwright mobile-viewport E2E tests (and unit tests for pure rollover/verification rules if needed) establish the baseline test suite.

## Out of Scope

- Cloud synchronization, user accounts, or multi-device login
- Remote live dashboard for the shop owner's phone or automated WhatsApp/SMS sending
- Smart-home / IoT hardware integration with physical locks or electrical switches
- Multi-shop support or role-based employee permissions

## Further Notes

- The exact switchboard names and specific light/fan/fridge labels are captured in `to-questionnaire-shop-switches.md`. Once filled in (or during initial use), those exact names and warning labels can be pre-loaded directly or entered via Settings.
- All file-path-free implementation choices above are ready to translate into the working app once the testing seams are confirmed.
