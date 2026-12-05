# Scenario cards

One JSON file per scenario card. Files are grouped by box: `base/`, `rtp/` (the Ready to Play sheet, which revisits the base-box airports), `promo/` (Print & Play: promotional scenarios and extra airports) and `turbulence/`.

The data was read from the official PDFs:
- the Flight Log, p.6–8
- the Turbulence rulebook, p.7–11
- the Ready to Play sheet
- the Print & Play file

Each file holds only game data, plus a short description written in our own words. Never add card text or art.

## Fields

| Field | Meaning |
|---|---|
| `id` | `<box>/<CODE>-<colour>`. Together with `version` it identifies the card, e.g. `turbulence/SXM-red@1` |
| `difficulty` | `green` (Routine), `yellow` (Exceptional), `red` (Elite) or `black` (Heroic) |
| `abilities` | The number in the star (special abilities). `0` means no star |
| `modules` | The module ids shown on the card, each with a rules version |
| `legs` | The parts the flight is built from. A one-airport scenario has a single `landing` leg that points to an approach `track`. The track can belong to another airport (Ready to Play cards reuse the box's tracks) |
| `altitudeTrack` | Turbulence altitude tile `A`–`D`, if the card uses one |
| `setup` | The card's ADDITIONAL SETUP, optional. Each step is one of `{ "op": "traffic", "spaces": [1, 2] }` (a plane on each space; the plane's starting space is 1), `{ "op": "startAltitude", "feet": 5000, "reroll": false }` or `{ "op": "note", "text": { "en": "…" } }`. The app applies traffic and altitude when the flight starts |
| `rulesRef` | Where the scenario is printed |

Approach tracks (`content/tracks/…`, ids such as `base/KEF@1`) are separate parts that other files reuse. A Clear Skies flight points to one track for takeoff (flipped), one cruise track and one track for landing. The track files are not written yet.

Export files use the same shape, with every part they reference bundled in. The app saves them as `.flightbag.json`. It also accepts YAML (`.flightbag.yaml`) for import and for writing by hand.

A standard game uses only the modules on the card. Players add other modules (including homebrew) only by switching on **Custom game** in New flight.
