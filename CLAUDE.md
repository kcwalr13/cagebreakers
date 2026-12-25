# Plot Twist: notes for Claude

Plot Twist was called Cagebreakers until M8. Players see garden words (plot, bloom, week, water, coins, seeds,
garden, request, Potting Shed, Herbarium, tool belt, path, home garden, journal, garden diary; the twists are
fences, lost labels, crossed paths, shade, runners, bean poles, elbow room, tidy plots and Zen gardens); the
code, storage keys, save-code id and web address keep the original names (cage, seal, round, ink, gold, leaf,
page, commission, scriptorium, library, satchel, `cagebreakers.*`). Write player-facing text in garden words;
the design doc's Garden words table maps the two. Fonts are bundled open fonts: Fraunces and Alegreya Sans,
Nunito (Cottage Garden), DM Sans (Greenhouse).

Kyle is the visionary; Claude builds. The design doc is the source of truth:
https://claude.ai/artifact/NJVkJZeMok9X2xViKNu7mY. Read it (docs tools) before changing gameplay, keep
it true to the build in the same step, and log calls Claude makes on its own in its Decision log.

Stop and ask Kyle only when a pillar conflicts with what can be built, a change would alter the core
loop or anything Kyle owns (vision, pillars, art direction, name, scope), or a taste call has no
defensible default. Each milestone ends at a gate only Kyle can pass.

## How the game talks

- Plain English, the way a person would explain it: short sentences, everyday words, instructions that say what to do. No
  poetic phrasing, no invented terms where a common one exists. `src/content/wording.test.ts` reads every line of player text and
  fails on phrases that were cut, each with what to say instead. Print it all with
  `WORDS=1 npx vitest run src/content/wording.test.ts --disable-console-intercept`.
- One word for each thing in Garden Siege: damage, range, attacks/s and attack speed, health, armor, ability and cooldown, XP and
  level, tile, entrance and exit, "start the wave", defeated (pests), lost (seedlings), game (never season), team, branch (element in
  the Wild Garden, whose `air` is called Wind), branch upgrade, tier 1 to 3 and legend.
- What a defender can hit is always said, first, as "Ground" or "Ground & air". Bonuses that always apply read "+20% damage", ones
  that depend on the target "2× damage to bosses", times "1.5s", distances in tiles.
- Ability text is written from the numbers in `src/content/siege-text.ts` (`effectsOf` for what an attack does, `modsText` for branch
  upgrades). Never write a number by hand where one of these can say it.

## Rules of the codebase

- `src/core` is pure and deterministic: no DOM, no `Date`, no `Math.random`. All randomness comes from
  `stream(seed, name)`. A run must be reproducible from its seed and action list.
- Balance numbers live in content data, not in code paths or the design doc.
- The app never decides a rule; it asks `src/core`.
- Nothing is fetched at runtime. Fonts and icons are bundled (`npm run assets`).
- Every interactive control is at least 44 points; the e2e suite checks it.
- Commissions must be provably possible: `src/core/commission.ts` only posts one after finding legal layouts
  (subsets of the hidden solution) that meet it. A new kind needs `measure`, `describe`, `readout`, `cellsOf`
  and a candidate in `candidates`, plus its pay and rounds in `src/content/commissions.ts`.
- Every round must have a perfect round: all three commissions met with every number placed. `planRound`
  returns the posted commissions and a `proof` layout of every number meeting all three; it lives in
  `RunState.proof`, and any tool that changes your numbers or the page (Extra, Dig) must keep one or be
  refused for free.
- Requests never fight right play: no posted kind may be broken by adding a right number (`RETIRED_KINDS` in
  `src/content/commissions.ts` lists the kinds that could, kept only so old saves read), and the required request
  is chosen so that layouts of every number you hold in right squares meet it (`DIFFICULTY.requiredRight`).
  After a change to posting, `npx tsx lab/friction.ts 40` must pass too.
- Right numbers stay: `RunState.rooted` lists cells holding their right (hidden-solution) number when the round
  began, and every proof leaves them in place (`Holding.rooted`, honored by `sampleLayout` and `findLayout`).
  No request may ever need a right number moved. Nothing on screen marks which numbers are right.
- Every number is alike: to ink, all your numbers are on the page, or all but one (`placementOf`). Token
  `round` is history, not a rule.
- Pages are 5×5 to 8×8 (`Page.size`, numbers 1 to size). Read geometry from `gridOf(page.size)`; never assume 6.
  Every page variant except the legacy 6×6 ones (`standard`, `cloister`, `bare`, `counting`, kept so saved gardens keep
  their pages) has exactly one solution (`PageRules.unique`, checked by `src/core/solve.ts`). Season shapes per size
  live in `SEASONS` in `src/content/stations.ts`; `standardSetup(size)` is each size's Daily Garden.
- Twists live on the page: `Page.fences` (greater-than signs between neighbours, drawn from the solution),
  `Page.hidden` (plots show only their target; `makes`/`isSealed(cage, values, hidden)` accept any operation, and
  operation requests are never posted), `Page.diagonal` (both long diagonals count), `Page.shade` (even numbers
  only), `Page.runners` (neighbours one apart), `Page.poles` (numbers climb from root to tip), `Page.elbow` (no
  number touches itself at a corner) and `Page.tidy` (no repeats in a plot). Every twist is a rule about one square
  or a pair, drawn from the solution, so any subset of the solution keeps it. `src/core/twists.ts` compiles them
  once per page (`constraintsOf`): `isLegal`, `brokenBy` (the refusal's reason) and `solve` all read it, so twisted
  pages have one solution too. A new page variant must leave the existing variants' pages unchanged.
- A Zen garden is `RunSetup.zen`: one week with every number, no commissions (the proof is the solution), no water;
  blooms pay `ZEN.bloomGold` and full bloom `ZEN.perfectGold`. Its stars are finish, full bloom, full bloom without Hint.
- A run carries its `RunSetup` (station, page variant, rounds, deal, ink, gold, tools, enabled kinds). Read the
  page with `runPage(s)`, never `pageOf(s.seed)`, so variants and erased stones apply. The Daily Gardens always
  use `standardSetup(size)`.
- The scriptorium profile is pure (`src/core/meta.ts`, v2); `recordRun` counts each run once by its id and also keeps
  the daily streak, the Weekly Garden, the journal's counts, hidden gardens found and a seed packet for the home garden
  (`src/core/home.ts`). The app passes dates in as 'YYYY-MM-DD' strings; `src/core/calendar.ts` does the arithmetic.
  `migrateProfile` reads v1 profiles and keeps every garden that was open as a bought path. Regions and gardens live
  in `src/content/stations.ts`, the shop in `src/content/meta.ts`, the home garden in `src/content/home.ts`, and goals,
  the daily bonus and the Weekly Garden in `src/content/journal.ts`. A finished garden's `LibraryEntry.diary` keeps
  each week's requests and whether they were met (`RoundRecord.asked`).
- Plot Twist has three games, picked on the title (`src/app/mode.ts`): the Number Garden (everything above), Dewfall
  (`src/core/dewfall`, `src/content/dewfall.ts`, `src/app/dewfall`) and Garden Siege (`src/core/siege`,
  `src/content/siege.ts`, `src/app/siege`). Dewfall's core is pure like the rest. Every clue compiles to "exactly n of these squares are
  trail" (`countsOfClue`), and `deduce` solves by sound rules alone (depth 0) or with trying a square each way (depth
  1, at most `maxTries`); the generator (`makePuzzle`) keeps only clue sets `deduce` solves, so every puzzle has one
  trail and needs no guessing. A new clue kind needs `countsOfClue`, a place in `cluePool`, a `ClueMark` drawing and a
  line in the help; the brute-force test in `dewfall.test.ts` checks it against every trail on small boards. The book's
  puzzles come from `stream('dewfall.book', '<chapter>:<k>')` and the daily ones from `stream('dewfall.daily:<day>',
  size)`; a change to the generator changes them, and saved marks whose fingerprint no longer fits are dropped.
  Player text calls them the trail, counts, mist, dew, leaves, scarecrows, pebbles, acorns, glints and the lantern.
  After a change to trails, clues or chapter shapes: `npx tsx lab/dewfall.ts 20`.
- Garden Siege's core is pure too, and a wave has no randomness at all: `stepWave` moves a `WaveSim` one tick
  (`SIEGE.tick` seconds), the app steps it only to show it, and `finishWave` turns the finished wave into the next
  state. What the player does during a wave (`WaveMove`: cast a power, call the next wave) is kept with its tick, so a
  wave replays from its state and moves. A season is played in a garden (`SiegeState.map`, a `MapDef` in
  `src/content/siege-maps.ts` drawn as rows of letters); `fieldOf` builds its `Field` of squares or hexagons (odd rows
  shifted; tile middles 1 apart, read from `f.mids`, never assume a grid) with lawn, rock, pond, mud, rich soil and
  rabbit holes, entries (gaps, taken in turn) and exits (gates). Every garden takes a tidy maze: an odd number of rows,
  with rock, ponds and rich soil on the odd (wall) rows and mud and holes on the even ones; `npx tsx lab/mazes.ts --draw` shows the
  fit, which should be near 90% or better (a garden with rabbit holes can be lower: a tangle that loops through them walks some tiles twice, so look
  at whether the tidy maze walks nearly every tile between the walls). `OLD_MAPS` keeps the gardens as they were before Dec 25 for games begun on them
  (`gardenOf` gives the current one). Read the field with `fieldNow(s)` and the ways with
  `walksNow(s)`. The only thing planted is a bramble; everything else grows from one: a beehive, or a defender from the
  season's folk (below), which grows on at its best (`growthsOf`, whose `lock` says in words what's missing).
  Planting refuses a bramble that would leave any entry no way out. Pests leave on foot when they can;
  walled in, they make for the rabbit hole that gets them out (`stepsOut`, fewest holes first, then the shortest), so a maze may shut the
  way on foot. A pest uses each pair of holes once and walks over a hole it couldn't get out from again. Grasshoppers never leap into a hole, so
  one plant all round shuts it to them too. Pests `walks`, `flies`, `hops` (over walls one plant
  thick, `SIEGE.leaps` times at most) or `digs` (straight under). What flies or digs crosses planted tiles at `SIEGE.crossing` of its
  speed (`isCrossing`), a moth out of a caterpillar sits for `SIEGE.takeOff` seconds where anything can strike it (`isAloft`), and
  whatever passes the maze by grows less from wave to wave (`Pest.grows`). `src/core/siege/waves.ts` picks each wave's theme from the season's seed and shares
  out a strength budget by each pest's `threat`; `SKILLS` holds the four levels; `src/core/siege/stats.ts` works out what
  a defender does with its companions, the Shed and the gifts, and both the sim and the screen read it. Gifts (`GIFTS`,
  offered by `giftAfter` and `offerFor`) and powers (`POWERS`) are content too. The season book
  (`src/core/siege/book.ts`) keeps a mark for each garden at each level, the pests met and the daily seasons. A season
  lost scores only its waves held, so it can never outscore one won. Saves are `SiegeState` v7 (`migrateSiege` moves v2
  to v6 on; older seasons are the Wild Garden's, and one from before keepers may still choose one).
- A season has one folk (`SiegeState.folk`, null until chosen): the Wild Garden, or the keeper's own (`FOLK` in
  `src/content/siege-folk.ts`, with their branches, defenders, `RULE` numbers and `GRAFTS`). `Element` means any `Branch`; a
  branch's first defender is `BRANCHES[e].defender`. Tiers are 1 (starters), 2 (forks and hybrids), 3 (great defenders, one of
  each to a garden, needing a second branch) and 4 (one legend, needing every branch). A graft is only `Mods` on every defender
  of its branch, so a new one needs content alone; a new trick needs a field in `Tricks`, a line in `strikeOf`
  (`src/core/siege/stats.ts`), its effect in `sim.ts` and its words in `effectsOf` (`src/content/siege-text.ts`). The rules live in `statsOf` (kin,
  nightfall by `isNight`, deep roots) and the `move` action (wings). `FOLK[*].harm` keeps the folk level with each other. Moths,
  wasps, moles and grasshoppers pass the maze by, so their strength is kept low and `SIEGE.toughness` high: raise one of them
  and a straight path starts to beat a maze. Player text calls a folk a
  team and a graft a branch upgrade.
- A season has one keeper, a hero who fights (`SiegeState.keeper`, a `KeeperNow`). Who they are, their `Traits` and
  their five pairs of skills are content (`src/content/keepers.ts`); `src/core/siege/keeper.ts` works out levels, the
  pair to choose from and `traitsOf`, and the sim's `Hero` (`stepHero`, `heroCall`, `learn` in `sim.ts`) walks, holds
  pests up, strikes, tires and rests. A skill only changes numbers in `Traits` (`add`, `times`, `set`), so a new one
  needs content and an icon (`k` + its id in `scripts/assets.mjs`), and new behaviour needs a trait. Sending a keeper
  somewhere mid-wave and using their call are `WaveMove`s (`go`, `keeper`), so waves still replay. A keeper's harm grows by
  `KEEPER.harm` a level up to the last skill and `KEEPER.late` after, far slower than pests do, so towers carry the late waves.
  Keepers must make a maze worth more, never replace it: Bramwell reaches over the hedges beside him for that reason. Player text calls
  them keepers, with health (`spirit`), skills and an ability (`call`).
- Garden Siege's screen: the garden is one canvas. `src/app/siege/art.ts` draws every creature with the tools in `art-kit.ts` (the folk's are in `art-folk.ts`), `scene.ts` the ground,
  trails and hedges in each of the four looks (`LOOKS`), and `stage.ts` puts a frame together and draws effects; the
  stage goes still 20 seconds after the last touch, and at once with less motion. `Board.tsx` holds the gestures,
  `Dock.tsx` the bar and the dock (which keeps one height), `Overlays.tsx` choices, banners, first steps and the season's
  end, `Guide.tsx` the sheets, `Tree.tsx` choosing a folk, the tree, grafts and the Shed's tab, `Keeper.tsx` everything about keepers, `Gardens.tsx` the picker. Styles are in `siege.css` (`gs-`). New creatures need a drawing
  in `art.ts` or `art-folk.ts`, checked in all looks with `/lab/art.html` and `/lab/gardens.html` under `npx vite`. Tests find tiles with
  `__siege.at(cell)`. Player text calls them pests, brambles, defenders, hybrids, companions, gifts, abilities
  (Acorns, Downpour), beehives, interest, the Shed, gardens, levels, medals, waves, seedlings and coins. The title's three covers (`src/app/Covers.tsx`) are drawn with the same art.
- What Garden Siege's balance protects (Kyle's call on Dec 25): the maze and good placement win, not the keeper, and flyers are
  rarely what ends a game. `npx tsx lab/who.ts 1 --bots Chaser --folk all --to 45` says, a few waves at a time, the keeper's share of
  the damage (under a third by wave 16, falling after) and which pests took the seedlings (walkers and bosses first);
  `npx tsx lab/place.ts` what good placement is worth (about twice). In `lab/siege.ts` Sloppy (half a maze), Plain (none) and
  Solo (brambles and a keeper) should win no games as a Gardener, and Careless (defenders on any bramble) far fewer than Hands.
  `--set SIEGE.crossing=0.6,PESTS.moth.hp=5` tries numbers without editing them.
- After a change to pests, defenders, waves, levels, gifts, gardens or the economy: `npx tsx lab/siege.ts 8 -v`. In every
  garden Hands (a plain mazer that uses its powers) wins most seasons at Sprout and Gardener, some at Green Thumb and
  few at Master Gardener; Plain, with no maze, wins far fewer than Mazer at Gardener (keepers and the shape of `SIEGE.toughness` both move this); Brambles, with no defenders, loses
  about wave 8; Idle loses by wave 3. `--bots Keen --levels master` (slow) looks for a master-level win,
  `--table` gives one line for each folk over every garden (add `--folk dusk` for one of them; run the folk side by side, it's slow)
  and `npx tsx lab/towers.ts [folk] [--grafts]` says how much each defender or graft adds. `--economy` compares ways of spending, and `--keepers` compares the four and none (they should come out close, and
  well ahead of none). `--keeper fox` and `--skills left` fix who and which skills.
- Every game is kept as a play log on the phone (`src/core/playlog.ts` says what one is, `src/app/playlog.ts` writes them): the
  state it began in, then each move with the seconds since the last, so it can be played again exactly on the build it was
  played on. It leaves the phone only when the player shares it from Settings or a finished game's page; it's never in a save
  code. A new action or `WaveMove` is logged by itself if it goes through the three `state.ts` files' own `act`, but it must be
  plain JSON and the core must stay deterministic, or old logs stop matching. `e2e/playlog.spec.ts` checks that a game played
  by touch replays exactly.
- When Kyle shares a log (an attached `plot-twist-log.txt`, or pasted text with a line that starts `PTLOG1`): save it to a file
  outside the repo and run `npx tsx lab/replay.ts <file>` (`--game 2` for one game, `--full` for the garden every fifth wave).
  It replays each game on its own build and says, wave by wave, the path, defenders, the keeper's share of the damage, what got
  through and what he did. Read what he did before changing numbers: one player's games outrank the bots.
- After a balance change: `npx tsx lab/runs.ts 400` must meet the design doc's Verification targets, and on a change that
  touches other sizes, `npx tsx lab/runs.ts 200 all 5` (and 7, 8) too. After a
  station, price, leaf, goal or home-garden change: `npx tsx lab/meta.ts` must pass too. A new map garden's star marks
  come from `npx tsx lab/calibrate.ts 120 <id>`.
- Before shipping: `npm run typecheck && npm test && npm run build && npm run e2e`, then look at the
  screenshots in `test-results/`.
