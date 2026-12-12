# Ashen Spire — a roguelike deckbuilder

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/yuyun56/ashen-spire-deck/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/yuyun56/ashen-spire-deck/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

![Ashen Spire combat](screenshots/1-combat.jpg)

Nine floors of ash and ember stand between you and **The Ashen Warden**.
Climb a branching map of battles, elites, rests, shops and strange events,
draft a deck one card at a time, read every enemy's telegraphed intent, and
spend your 3 energy wisely — or become part of the spire.

## The run

- **Branching map** — 9 floors, 3–4 rooms each, every path reaching the boss.
  Choose fights for gold and cards, elites for relics, rests to heal or
  upgrade, shops to buy and thin your deck, events to gamble.
- **Card combat** — a 5-card hand, 3 energy, draw/discard/reshuffle, exhaust,
  powers, and multi-enemy fights with click-or-key targeting.
- **Telegraphed intents** — every enemy shows exactly what it will do:
  attack (with damage and hit count), block, buff, debuff or poison.
- **Statuses** — Block, Strength, Weak (−25% damage dealt), Vulnerable
  (+50% damage taken) and Poison that ticks through block.
- **Drafting** — after each battle, take 1 of 3 cards or skip to stay lean.
  28 original cards across four schools (ember, ash, smoke, venom), each with
  an upgraded form; 10 relics; 4 events; a curse if you dig too greedily.
- **Win / lose** — slay the Warden or fall on the climb; either way you get a
  score and full run statistics.

## Controls

| Input | Action |
|---|---|
| Click / tap | Play a card, choose a target, pick a room |
| `1`–`9` | Play the card in that hand slot |
| `Q` / `W` / `E` | Target enemy 1 / 2 / 3 |
| `Enter` / `Space` | End turn |
| `D` | Deck viewer |
| `H` | Help |
| `Esc` | Close dialog / cancel targeting |

Add `?seed=N` to the address to replay the same spire — maps, encounters,
drafts and shuffles are all deterministic per seed. Screenshot staging:
`?shot=combat|map|reward|boss&seed=N`.

## Run it

Static files, no build step, no network, no libraries. Serve `game/` with any
static server, or use the bundled one (Node 22):

```sh
node serve.ts            # http://localhost:8080
```

Hand-in entrypoint (copies `game/` + `screenshots/` to the output directory
and writes `dossier.json` via the vendored make.fun library):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html`, `game/style.css` — page shell and the ember-and-ash theme
- `game/src/data.js` — cards, enemies, relics, events (pure content)
- `game/src/logic.js` — deterministic engine: seeded RNG, map generation,
  combat rules (no DOM, testable headlessly)
- `game/src/main.js` — screens, hand-drawn inline-SVG sprites, input, sound
- `screenshots/` — 4 real renders (combat cover, map, reward draft, boss)
- `vendor/makefun-game.ts` — the kit's dossier library, unmodified

## License

MIT — see [LICENSE](LICENSE).
