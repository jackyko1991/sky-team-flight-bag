# Flight Bag · Sky Team fan companion

An unofficial, open-source companion app for the cooperative board game
**Sky Team**. It runs in the browser, installs as an app (PWA), and works
offline. It sits next to your physical copy of the game. It does not replace it.

**▶ Open the app: <https://jackyko1991.github.io/sky-team-flight-bag/>**
(on a phone, use “Add to Home Screen” to install it)

> Unofficial fan project. Not affiliated with Le Scorpion Masqué.
> You need a physical copy of Sky Team to play.

## What it does

- **Device roles.** One device is the **Console** above the board, in landscape.
  Phones can be the **Pilot**, **Co-pilot** or an **Info board**. There is no
  server: the console shows a 6-character flight code and a QR code, and every
  device that joins rebuilds the same setup.
- **Glass console.** The top panel is styled like an airliner's flight-mode bar.
  The approach is shown as a side view (distance to runway against altitude,
  with a dashed ideal descent path). Tap a traffic diamond to clear it.
- **Heading & Wind module** (homebrew, v0.1). The plane turns through 16
  bearings based on its Axis. A tailwind speeds you up, a headwind slows you
  down, and a strong crosswind pushes the Axis. You must land lined up with the
  runway. See [docs/DESIGN.md](docs/DESIGN.md#heading--wind-module-rules-v01).
- **Guides.** Setup checklist, round guide and printing guide, in English and
  Traditional Chinese (繁體中文).
- **Screen stays on** while a game screen is open (Screen Wake Lock API).
- **Dice slots** are drawn at real millimetres from a table of device screen
  densities. A touch lock ignores a die resting on the glass.

## Run it locally

The toolchain is managed by [pixi](https://pixi.sh), which installs Node.js and
pnpm for you.

```sh
pixi run dev        # dev server on http://localhost:5181/sky-team-flight-bag/
pixi run test       # unit tests
pixi run validate   # check every content file and translation
pixi run check      # type check
pixi run build      # production build in dist/
```

## Deploy

Push to `main`. The GitHub Actions workflow validates, tests and builds the
site, then deploys it to GitHub Pages. To enable it, set **Settings → Pages →
Source** to **GitHub Actions**. The base path is the repository name, so forks
work without changes.

## Contributing

New airports, translations, strategies and modules are welcome. See
[CONTRIBUTING.md](CONTRIBUTING.md).

## Credits and licences

- Code: MIT ([LICENSE](LICENSE)). Content in `content/`: CC BY-SA 4.0
  ([CONTENT-LICENSE.md](CONTENT-LICENSE.md)).
- *Sky Team* is designed by Luc Rémond and published by Le Scorpion Masqué.
  Official print-and-play files are linked from the app, not hosted here.
- *Clear Skies* is a fan expansion by Guthrie Allen:
  <https://guthrieallen.itch.io/clear-skies>.
- B612 font by Airbus, Intactile Design and ENAC (SIL Open Font License).
