# Design

## Principles

1. **The physical board stays primary.** The app only holds state that is
   fiddly on paper: trackers, events, card text and reminders.
2. **Split by "shared vs personal" and how often it's used**, not one module per
   device. The console works like an airliner's multi-function display.
3. **No backend.** Each device runs one role on its own. A setup is shared with a
   short code or a QR/URL.
4. **Content is JSON, mechanics are TypeScript.** Airports, presets, guides and
   strings are JSON validated by schemas (`src/content/schema.ts`). Mechanics are
   typed plugins with unit tests. There is no rule mini-language until there is
   real demand for one.
5. **The screen stays on** while a game screen is open.

## Device roles

| Role | Device | Shows |
|---|---|---|
| Console | tablet or phone in landscape, above the board | flight-mode bar, warning strip, approach display, Heading compass |
| Pilot / Co-pilot | phone, portrait | own controls, placing order, flight summary (pilot cards come with Clear Skies) |
| Info board | second device in a 2-device setup | static flight info and compass |

Phone first (360–430 px wide), iPad landscape as the main target. Desktop uses
the tablet layout. The console never scrolls.

## Sync

- **Short code:** 6 Crockford base32 characters = 30 bits = 5-bit preset number
  + 25-bit seed. It rebuilds the same plane state, wind and runway on every
  device with the same preset list.
- **Long code (QR/URL):** `x` + base64url JSON `[version, seed, airportId, modules]`
  for custom setups.
- **RNG:** mulberry32. The draw order is part of the contract and is covered by
  a determinism test.

## Displays

- **Flight-mode bar:** black background, boxed columns (PHASE · RND · ALT · HDG
  · WIND · code · menu).
  - Colours: green = active, cyan = armed/next, amber = caution, red = warning,
    magenta = runway/target.
  - Fonts: B612 / B612 Mono, with the system CJK font as fallback.
- **Approach, side-view profile:**
  - X axis is the spaces to the runway; Y axis is altitude.
  - A dashed line shows the ideal descent. The display shows HIGH / LOW / ON
    PATH when you are 1.5 or more spaces off the schedule.
  - The plane's space and the next 4 are drawn full width. The spaces after
    that are squeezed into one `···+k` column.
  - Tap a space to clear one plane.
- **Radar arc** (planned): plane at the bottom, rings for spaces. On tablets it
  shows next to the profile.
- **HUD view** (planned, M2.5): green on black. The horizon banks with the Axis,
  plus heading, altitude and speed tapes and a runway outline that grows as you
  approach. It switches with the Glass view and uses the same state.

## Heading & Wind module, rules v0.1

Homebrew, to be play-tested. The rules are in `src/modules/heading/rules.ts`
and the tests in `tests/heading.test.ts`.

- **Bearings:** 16 bearings, 22.5° each (0 = N). The wind direction is where the
  wind blows *from*.
- **Setup:**
  - Draws the runway (unless the airport fixes it), the wind direction and the
    strength: 1 = breeze, 2 = strong.
  - The plane starts 2–4 bearings off the runway.
- **Wind type:** relative to the nose, within ±2 bearings is a **headwind**,
  within ±2 of the tail is a **tailwind**, and anything else is a crosswind.
- **Speed:** a tailwind adds 1 to the engine total that round; a headwind
  subtracts 1.
- **Start of round, crosswind drift (strong wind only):**
  - The Axis drifts 1 away from the wind. Wind from the right banks you left.
  - Drift stops at ±2 with a warning and never causes a crash.
  - Players can correct the drift with dice in the same round.
- **End of round, turn:** the heading turns 1 bearing per step of the Axis
  position at the end of the round, toward the low wing.
- **Landing:** the heading must be within ±1 bearing of the runway, on top of the
  normal landing conditions.

## Dice slots

Slots are sized in mm and drawn using the density table in `src/app/density.ts`
(iPhone/iPad models, generic fallback). The touch lock ignores contacts wider
than a fingertip, contacts held over 450 ms, and sliding contacts. Values are
entered on a keypad that only opens when the slot is unlocked. Manual
calibration is planned for M4. Printables use print CSS, where mm is physically
accurate.

## Content and IP

- **Official game:** guides are in our own words and point to rulebook
  sections. Print-and-play PDFs are linked, never hosted.
- **Clear Skies (Guthrie Allen):** trackers and card names only until the author
  gives permission. The app always shows a donation link.
- **Solo mode:** this follows a fan variant ("Unofficially Solo Series #1",
  YouTube). We will summarise it in our own words and credit the creator.

## Roadmap

- **M1, foundation:** shell, roles, EN/繁中, wake lock, PWA/offline, setup,
  round and printing guides, CI deploy. ✅
- **M2, MVP:** Glass console (flight-mode bar + side-view profile + compass),
  Heading plugin, dice slots (density table + touch lock), short code + QR. ✅
  Then deploy publicly and contact the Clear Skies author.
- **M2.5:** HUD view, radar arc.
- **M3, Clear Skies:** takeoff/cruise/landing state machine, seatbelt sign,
  plane/pilot cards (text once permission is granted), flak alert.
- **M4, community:** strategy pages, community module/airport loader, manual
  dice calibration, printable layouts with a check ruler.
- **M5, solo mode**, then optional Mayday / Jetstream / A→B routes with dynamic
  difficulty and landing grades.

### Digital Approach and Altitude cards (agreed 2026-12-09, built 2026-12-14)

The cockpit is too much for most tables. The app's main job is to replace the
printed tracks, so a **Tracks** view becomes the default flight panel and the
cockpit becomes an optional mode.

- **Data:** no new content. Approach tracks come from `content/approach/`
  (spaces, airplanes, turn tabs); the Altitude card is 6000 → 0 with alternating
  first-player arrows and Reroll icons from `REROLL_ALTS` (green/yellow side:
  6000 and 2000; red/black side: 6000).
- **View:** both cards side by side, in our own drawing (same layout as the
  printed cards, own icons, no official art). Our plane marks the current space
  on each; spaces behind it are greyed. Strip below: ADVANCE +1/+2, tap an
  airplane to clear it, Reroll and Coffee counts, END ROUND, UNDO. Works upright.
- **Where:** Menu → Flight panel has two modes, **Tracks** (default) and
  **Cockpit**, saved per device; DEV 1 on the Devices card defaults to Tracks.
  Both modes share one flight state, so switching mid-flight is fine.
- **Build order (tests with each step):**
  1. Engine `approachView(track, state)`: per space, past/current/airplanes
     left/turn tab active; tests run over every track file.
  2. Tracks view and the mode switch.
  3. Test flights: TER (Print & Play), PRG red (Ready to Play), YUL green (base).
- **Decisions (user, 2026-12-09):**
  1. Plane is a per-flight choice: **digital plane** (the app also tracks Axis
     and flags bad turns and crashes) or **physical plane** (the app shows only
     the tracks; players check Axis on the board).
  2. The tracks move like the real cards: the current space stays in the same
     place on screen and the cards slide down under it (Altitude when a round
     ends, Approach when the plane advances).
  3. Our own drawing, same layout as the printed cards, our own icons.
  4. Ready to Play revisits default to the tile side matching the card colour.
  5. Layout: the two tracks on the left and right of the screen, as on the
     board (Approach left, Altitude right), with the strip between or below.
  6. Home: the Continue flight card gets a **TRACKS** button above **COCKPIT**,
     so either view is one tap away.
- **Built (2026-12-14):** `engine/tracks.ts` (approachView, altitudeView,
  advance, tracksStatus; tests in `tests/tracks.test.ts`, run over every track
  file) and `pages/Tracks.svelte`. Routes: `#/panel` opens this device's view
  (setting `panelView`, Tracks by default); `#/tracks` and `#/cockpit` open one
  view and remember it. Plane mode is `FlightState.plane` ('board' | 'app'), so
  it syncs. Landing check: A from the tracks, C from the Axis in App mode, the
  rest ticked by the players. Traffic die: tap the icons on the Current Position.
