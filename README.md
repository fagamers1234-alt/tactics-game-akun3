[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/fagamers1234-alt/tactics-game-akun3/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/fagamers1234-alt/tactics-game-akun3/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

# Garda Senja — Turn-Based Tactics Game

An original turn-based tactics game built for the make.fun bounty
**"Make the best turn-based tactics game"** ($100, 50 paid places).

Bounty page: https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600

**Play it:** open `game/index.html` in a desktop browser (or `node serve.ts`
then http://localhost:8080). No network requests, no libraries — vanilla JS + canvas.

## The game

The last village stands at dusk. You command the Twilight Guard — four heroes —
against waves of Shadows. A complete campaign of 5 maps, ending with the boss
**Shadow King** (the Shadow King).

- **Grid 10x8** with terrain: grass, forest (+1 defence), water and rock (blocked).
- **4 heroes**, each with a unique skill:
  - **Knight** (Knight, 30 HP) — sword, range 1, 8 dmg; *Perisai Senja* (+2 defence).
  - **Archer** (Archer, 20 HP) — bow, range 3, 6 dmg; *Tembakan Ganda* (2 x 4 dmg).
  - **Fire Mage** (Mage, 18 HP) — fire, range 2, 9 dmg; *Ledakan* (5 dmg, 3x3 area).
  - **Healer** (Healer, 18 HP) — staff, range 2, 4 dmg; *Sembuh* (+10 HP to an ally).
- **6 enemy types**: Lesser/Greater Shade, Shade Archer, fast Dusk Wraith,
  mending Shade Cultist, and the Shadow King boss. Enemies hunt the nearest
  hero, archers retreat when hurt, the boss targets the weakest hero.
- **Turn order bar**, unit panel with HP/stats/skills, battle log, win/lose screens,
  campaign score, WebAudio sound effects (mutable, no files).
- **Controls:** mouse (click a hero, a blue tile to move, a red tile with an enemy
  to attack) or keyboard (Tab cycles heroes, arrows move the cursor, Enter
  confirms, E ends the turn, R restarts, M mutes).

## Files

- `main.ts` — Node 22 entry: copies `game/` + `screenshots/` to the output dir and
  writes `dossier.json` (kit template).
- `vendor/makefun-game.ts` — copied from the make.fun kit, unchanged.
- `game/` — the static game (`index.html` + `src/*.js`, ES modules, no network).
- `screenshots/` — 4 real renders of the game's own code (title, mid-battle with
  move/attack ranges, boss map, victory).
- `shots.json` — the `?shot=` scenes behind the screenshots.

## Screenshots

Taken with headless Chrome via `shots.mjs` (serves `game/`, captures each
`?shot=` scene at 1280x720, then play-tests the real game through CDP):

1. `1-title.jpg` — cover: Map 3 Shadow River mid-battle, level-3 heroes, bridges, hills, Senja Combo meter, forecast badge
2. `2-battle.jpg` — Map 5 throne room: Shadow King, Wraith, Cultist, burn in the log, KO forecast
3. `3-boss.jpg` — Map 1 cleared: 3-star rating, score, level-up
4. `4-victory.jpg` — title screen with the four named heroes

## Verification

- `node smoke-test.mjs` — autopilot plays all 5 maps with the real rules
  (maps 1–4 won; map 5 is a hard boss fight) and stages all 4 screenshot scenes.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` — writes `dossier.json`, exit 0.

Built by Akun 3 (Joy Boy Office) in a session that started after the bounty opened.
Repo: https://github.com/fagamers1234-alt/tactics-game-akun3

Revision (round 2): named heroes with distinct silhouettes (Sena, Laras, Bara,
Sari), painted terrain with village houses, a range overlay that never hides
the board (cyan move wash, dashed-red attack diamond, red ring + forecast
badge on every foe you can hit), flanking (+2 with an ally beside the target),
counterattacks at half damage, village healing (+4 HP/round), enemy intent
markers, a Shadow King enrage nova, live damage forecast with kill/counter
check, hero roster strip, and the battle screenshot as the cover. Autopilot
now wins all 5 maps, ending in campaign victory.

Revision (round 3, after rank 3,237/10,382 in round 2): a deeper game, not a
reskin. **Senja Combo meter** — flanks (+20) and kills (+25) fill it; at 100
the next hero skill is free (no cooldown) and deals +3. **Burning** — Ember
Blast sets survivors alight for 2 damage a round. **High ground** — hills give
+1 defence and ranged units +1 damage/+1 range, with bridges over the Shadow
River. **Two new enemies with new silhouettes**: the fast Dusk Wraith (move 3,
cyan wings, dives on the back line) and the Shade Cultist (mends the horde
+5 HP a turn — kill it first). **Campaign growth**: heroes level up after every
cleared map (+3 max HP, +1 damage, Lv badges on the board), **star ratings**
(1-3) on every map clear, per-map story intros, click-to-inspect enemy panel
(trait, HP, who it hunts), richer painted terrain (wildflowers, dusk light,
bridge planks, hill banners). Screenshots are staged by playing the real
campaign forward with the autopilot, so the cover shows Shadow River in round
3 with level-3 heroes and a combo meter earned in play; the boss shot shows
the throne room with Wraith, Cultist and burn in the log. Autopilot now wins
all 5 maps, ending in campaign victory.
