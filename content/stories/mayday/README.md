# Mayday drafts (not loaded by the app)

Real emergency landings kept for the planned **Mayday** homebrew pack. A story goes on a card
only when the card's rules play the real event, so these wait until Mayday has the matching rules:

| Story | Needs (Mayday rule) | Airport |
|---|---|---|
| `jal-516` Japan Airlines 516 | changed landing brake | HND |
| `us-airways-1549` US Airways 1549 | engine failure (bird strike) | LGA |
| `british-airways-38` British Airways 38 | both engines lose thrust on short final | LHR |
| `lot-16` LOT Polish Airlines 16 | gear malfunction, belly landing | WAW |
| `british-airways-9` British Airways 9 | all engines out, restart midway | KUL |

`pixi run validate` still checks every draft against the Story schema.
Move a file up to `content/stories/` and set `"story"` on its card once the card plays the event.
