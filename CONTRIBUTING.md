# Contributing

Thanks for helping! Most contributions are **content** (JSON files) and need no
programming. Game **mechanics** are TypeScript plugins with unit tests.

## Ground rules

- Write everything in your own words. Never copy text, art or scans from the
  Sky Team rulebook or any other published material. Point to rulebook sections
  instead ("Rulebook: Landing").
- Every user-facing string needs both `en` and `zh-Hant`. If you only speak
  one, open the PR anyway and ask for a translation.
- Content is CC BY-SA 4.0 and code is MIT. By opening a PR you agree to that.

## Add an airport

1. Copy `content/airports/training-field.json` to `content/airports/<your-id>.json`.
   The file name must match `id`, in kebab-case.
2. Fill in the fields:
   - `code`: 3–4 capital letters/digits. Use a fictional code, not a real
     airport's.
   - `altitudes`: the altitude shown in each round. The last one must be `0`
     (the landing round).
   - `spaces`: approach spaces from the start (index 0) to the airport (last).
     `traffic` is the number of planes on that space at the start.
   - `runwayHeading` (optional): 0–15, where 0 = N, 4 = E, 8 = S, 12 = W.
     Leave it out to draw it from the flight seed.
   - `author`, `license` (`CC-BY-SA-4.0`), `source` (`community`).
3. Run `pixi run validate`.
4. To make it available by short code, add a preset to
   `content/presets/presets.json` with the next free `num` (0–31). **Never
   renumber or reuse a preset number**: old flight codes depend on it.

## Translate

UI strings live in `src/i18n/en.json` and `src/i18n/zh-Hant.json`. Both files
must have the same keys and the same `{parameters}`; `pixi run validate`
checks this.

## Write a module (code)

Modules implement `ModulePlugin` in `src/engine/types.ts`:

- `setup(rng, ctx)` draws the module's starting state from the seeded RNG.
  The order of draws is part of the sync contract, so add new draws at the end.
- `onRoundStart` / `onRoundEnd` may change the game draft and return reminders
  (i18n keys) for the console.
- `landingChecks` adds items to the landing checklist.

Keep rules in a pure `rules.ts` with unit tests (see `src/modules/heading/`),
then register the plugin in `src/modules/registry.ts`. Append it at the end,
because registry order fixes the draw order.

## Before you open a PR

```sh
pixi run validate && pixi run check && pixi run test && pixi run build
```

`pixi run screenshots` captures key screens at phone and tablet sizes with your
installed Edge or Chrome (start `pixi run dev` first).
