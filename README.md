# Plot Twist

Offline puzzle games for phones on airplanes, in one garden. The **Number Garden** is a KenKen garden, planted over a few weeks; gardens run from 5×5 to 8×8, and every one has exactly one solution. **Dewfall** is a logic puzzle: a slug crossed the garden in the night, and you find its one trail from the clues the morning leaves. **Garden Siege** is tower defense with mazing: plant hedges so the pests walk the long way round, and defenders to stop them.

No number may repeat in a row or column, and an outlined plot blooms only when its numbers hit the target in its corner. Each week deals a few more numbers and brings three requests ("Row 3 adds up to 12 or more", "Make a × plot bloom", "Plant a 5 in row 2"). Anything in the garden can move, but a number in its right square never has to: requests only ever ask for more, never for a square left empty, and planting your numbers where they truly go meets the required one. When a request seems to need a number moved, that number is wrong. Miss the required one and a drop of water dries up; bonus requests and blooming plots pay coins. In harvest week the last numbers go in, and the garden is full.

Between gardens, a finished garden earns seeds. The map has five regions of gardens, 34 in all, each with a twist: stars open each region, seeds open the paths between gardens, and five gardens stay hidden until you find them. Some gardens twist the puzzle itself: fences (a < or > between two squares), lost labels (plots show only their target), crossed paths (the long diagonals count), and in the Botanic Garden shade (even numbers only), runners (two numbers one apart), bean poles (numbers climb from root to tip), elbow room (no number touches itself, even at a corner) and tidy plots (no repeats in a plot); Zen gardens have no requests and no water, just the puzzle. Every finished garden leaves a seed packet for your home garden, where plants grow with every week you water. There's a Daily Garden of each size with a streak bonus, a Weekly Garden with a new twist every Monday, a journal of goals worth seeds, the Potting Shed's tools, upgrades, looks and garden ornaments, and the Herbarium keeps every garden you've grown, with a diary of each week's requests.

In Dewfall, you find the trail a slug took across the garden, from the entrance at the top to the seedling bed at the bottom. Numbers on the edges say how many trail squares are in each row and column (mist hides some of them), and clues sit on the squares: dew counts the trail in the eight squares around it, a leaf in the four next to it, and a scarecrow in the direction it faces. The trail goes straight through a pebble and turns on an acorn. Every puzzle has one solution, and you never have to guess. There are seven chapters, each adding a clue, and three new puzzles every day. The lantern reveals a square when you're stuck, but then you only get one star of the two.

Garden Siege is a tower defense game. Pests come in at the entrance and head for your seedlings, and you have to survive 20 waves. Pick one of eleven gardens and one of four difficulty levels; each garden you win at each level is a medal. Between waves you plant brambles, which block the way and do a little damage. Pests always take the shortest open path, so walls of brambles make them walk farther. Everything else grows from a bramble: beehives, which earn coins, and defenders, which attack. Which defenders you get depends on your team. There are five: the Wild Garden (water, earth, wind and sun, where any two combine into a hybrid), the Burrow, the Dusk, the Flock and the Undergrowth. Each has its own tree, from starters to one legend, and its own bonus. Every branch also has two upgrades to buy, each a choice of two. Defenders are marked Ground or Ground & air, and only the second kind can hit flying pests. Flying pests go over your maze and moles go under it, but both slow down across anything you've planted. Where you put a defender matters: rich soil makes it stronger, and the game shows how much of the path it has in range.

You also choose a keeper, a hero who fights with your defenders. Bramwell the badger blocks pests on the path, Vesper the fox hunts the strongest one, Pip the robin raises the damage of nearby defenders, and Old Moss the tortoise hits whole groups. You decide where they stand. They earn XP when pests are defeated, get a choice of two skills at each new level, and have an ability to use during a wave.

Every game has its own waves, and you can see all of them ahead of time. Snails turn into slugs, swarms split, grasshoppers jump thin walls twice, moles dig under the maze, caterpillars turn into moths, shield bugs give others armor, wasps stun defenders, and bosses come on waves 10 and 20. After waves 3, 8, 13 and 18 you choose one of three gifts. During a wave you can drop acorns, call down rain, or start the next wave early for extra coins. Unspent coins earn interest, and the Shed sells upgrades for the whole garden. After a win you can keep playing for as long as you last, and there's a Daily Siege that's the same for everyone.

**Play:** https://kcwalr13.github.io/cagebreakers/ — open it once with a connection, add it to your home screen, and it works in airplane mode from then on.

**Play logs:** each game's moves are kept on the phone, so a game can be replayed exactly. Nothing is sent anywhere: a log leaves the phone only when you share it from Settings, or from the end of a Garden Siege game.

The design lives in the [Plot Twist design doc](https://claude.ai/artifact/NJVkJZeMok9X2xViKNu7mY).

The game was called Cagebreakers until M8. The code, the web address, save codes and storage keys keep that name and the original words (cage, seal, page, ink, gold, leaf, station, scriptorium), so saves carry over; only what players see speaks garden. The design doc's Garden words table maps one to the other.

## Status

| Milestone | What it adds | State |
| --- | --- | --- |
| M1 · The Page | Generated pages, numbers placed by drag or tap, the Latin rule, cages that seal in gold | Built |
| M2 · First Blood | 12 units, the combat simulator, clash playback and a result that explains the fight | Built |
| M3 · The Run | Shop, gold, claims, merges, 15 clashes, opponents, three Keepers, save and resume | Built |
| M4 · The Roster | 30 species, Kins, Callings, the Misprints (Blank, Smudge, Domino), tools and relics, bot balancing | Built |
| M5 · Flight-Ready | Settings and quiet sound, the Daily Page, the Codex, save codes, a first chapter that teaches by playing, an art pass | Built |
| M6 · Commissions | The battle is retired: numbers are the only pieces, each round deals more of them under three commissions, and the final round fills the page | Built |
| M7 · The Scriptorium | Gold leaf, a map of six stations with stars, a shop of tools, upgrades and styles, the satchel and the library | Built |
| M8 · Plot Twist | The whole game becomes a garden with the same rules: plots that bloom, weeks, water, coins and seeds, and four looks (Botanical, Night Garden, Cottage Garden and Greenhouse); right numbers never have to move, a season is six weeks, gardens of 5×5, 7×7 and 8×8 with a Daily Garden of each size, and every page has one solution | Built |
| M9 · The Grounds | Four regions with paths bought with seeds and hidden gardens; fences, lost labels, crossed paths and Zen gardens; a daily streak with a grace day; the Weekly Garden; a journal of goals; and a home garden that grows as you play. A second build: requests that never fight right play, a garden diary, and the Botanic Garden with five more twists | Built |
| M10 · Night Watch | A second game on the title: tower defense where you can't see the path. Played and retired: it splits into Dewfall and Garden Siege | Retired |
| M11 · Dewfall | The trail puzzle on its own: counts, mist, dew, leaves, pebbles, acorns and scarecrows; a book of seven chapters and three daily puzzles | Built |
| M12 · Garden Siege | Tower defense with mazing: hedges to shape the pests' path, layered pests, defenders with upgrades and hybrid picks, over 20 waves. A second build answers Kyle's notes: a bigger garden, brambles that scratch, and a tech tree of elements, defenders and hybrids grown from brambles. A third adds eight gardens (rock, ponds, mud, rich soil, rabbit holes, two gaps, a great lawn, hexagons) with pinch zoom, and an economy of interest, beehives and the Shed. A fourth is a full pass over the game: painted gardens and drawn creatures on a canvas, new screens, four levels, seeded waves, five new pests and two new bosses, elder defenders, companions, gifts, powers, a season book of medals, and a siege of the day. A fifth adds four keepers with 40 skills between them, and a third tier of four great defenders. A sixth adds the folk: four new races of 13 defenders, a rule for each, legends at the top of every tree, and 64 grafts (now teams and branch upgrades). A seventh rewrites the text of all three games in plain English, with every ability written one way from its own numbers. An eighth rebalances it around the maze: keepers level more gently, flying pests and moles slow down across anything planted, rich soil is worth more, and all eight gardens are redrawn to take a tidy maze. A ninth lets a maze shut the way on foot when a rabbit hole still leads out, and adds three gardens built around them: the Stream, the Old Wall and Rabbit Run | Built |

## Working on it

```sh
npm install
npm run dev         # local server
npm test            # core unit and property tests
npm run e2e         # phone-sized end-to-end tests against the production build (run npm run build first)
npm run lab -- 2000 six # page generator statistics for a kind of page (five, six, seven, eight, …)
npx tsx lab/runs.ts 400   # three bots play full runs: the balance report, checked against the design targets
npx tsx lab/runs.ts 200 all 8  # the same on another size of garden (5, 7 or 8)
npx tsx lab/meta.ts       # every garden for the bots, and how fast a Careful player progresses across the map
npx tsx lab/calibrate.ts 120 espalier  # star marks for a map garden
npx tsx lab/friction.ts 40     # how often requests fight a player who plants numbers where they truly go
npx tsx lab/dewfall.ts 20      # Dewfall: how each chapter's and daily puzzles are made, and how hard they are
npx tsx lab/siege.ts 8 -v      # Garden Siege: bots play whole seasons in every garden at every level (--maps, --levels, --bots, --economy, --keepers, --folk, --folks, --table, and --eco with --economy)
npx tsx lab/who.ts 1 --bots Chaser --folk all --to 45   # Garden Siege: the keeper's share of the damage, and which pests get through
npx tsx lab/mazes.ts --draw    # Garden Siege: how well each garden takes a maze
npx tsx lab/place.ts           # Garden Siege: what good placement is worth
npx tsx lab/towers.ts burrow   # Garden Siege: how much each defender (or, with --grafts, each branch upgrade) adds to the same garden
npx tsx lab/replay.ts plot-twist-log.txt  # plays a shared play log again and reports how each game went (--game 2, --full)
npm run assets      # re-copy fonts and regenerate the icon module
node scripts/app-icons.mjs  # re-render home-screen icons
```

Every push to `main` runs the tests and deploys to GitHub Pages.

## Layout

- `src/core` — the rules: seeded randomness, page generation (with its twists) and a solver that proves one solution, legality and sealing, commissions (and the proof that all three can be met before they're posted), the run as a pure state machine, the scriptorium profile (leaf, stars, paths, the streak, the journal, the library) and the home garden. `src/core/dewfall` is Dewfall: the hidden trail, its clues, a logic solver that proves each puzzle has one trail and can be reasoned out, the generator, and attempts and the profile as pure functions. `src/core/siege` is Garden Siege: a field of squares or hexagons built from a garden's map, the pests' shortest ways (through rabbit holes too), each season's waves from its seed, a wave simulated in fixed ticks, the keeper who walks it, the season as a pure state machine, and the book of medals. Pure TypeScript; no screen, no clock, no randomness except from the seed.
- `src/content` — game data: the shape of a run, tool prices, commission pay and difficulty, the regions and gardens, the shop, the home garden's plants and ornaments, and the journal's goals; `src/content/dewfall.ts` holds Dewfall's chapters and daily puzzle shapes, `src/content/siege.ts` Garden Siege's levels, pests, defenders, season, gifts, powers, the Shed and the economy, `src/content/siege-folk.ts` its teams (`folk`), their defenders and branch upgrades (`grafts`), `src/content/siege-text.ts` the words for every ability, written from its numbers, `src/content/siege-maps.ts` its gardens and `src/content/keepers.ts` its keepers and their skills.
- `src/app` — the interface: Preact, SVG board, pointer input, storage behind one adapter.
- `lab` — headless tools that run on a developer machine and never ship.
- `e2e` — Playwright tests at iPhone and Android sizes, including an offline reload.

The build uses a relative base path and keeps storage behind `src/app/storage.ts`, so it can be wrapped as an App Store or Play Store app later without changing game code. The steps are in [docs/app-stores.md](docs/app-stores.md).

## Credits

Icons by Lorc, Delapouite and contributors at [game-icons.net](https://game-icons.net), CC BY 3.0. Typefaces Fraunces (Undercase Type), Alegreya Sans (Huerta Tipográfica), Nunito and DM Sans, all under the SIL Open Font License (licenses in `src/app/fonts`).
