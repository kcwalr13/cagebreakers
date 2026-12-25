import { type Page as PWPage, expect, test } from '@playwright/test';

// Whole waves are played here, which takes a slow machine a while.
test.describe.configure({ timeout: 90_000 });

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const G = (p: PWPage, fn: string) => p.evaluate((fn) => new Function('g', `return (${fn})(g)`)((window as Any).__siege), fn);

async function go(p: PWPage, screen: string) {
  await p.goto(`./?test&nosw&screen=${screen}`);
  await p.waitForFunction(() => !!(window as Any).__run && !!(window as Any).__siege);
}
async function fresh(p: PWPage, screen = 'title') {
  await go(p, screen);
  await p.evaluate(() => localStorage.clear());
  await go(p, screen);
}

async function noSmallButtons(p: PWPage) {
  const small = await p.evaluate(() => [...document.querySelectorAll('button')]
    .map((el) => ({ label: el.getAttribute('aria-label') ?? el.textContent, r: el.getBoundingClientRect() }))
    .filter(({ r }) => r.width > 0 && (r.width < 44 || r.height < 44))
    .map(({ label, r }) => `${label} ${Math.round(r.width)}×${Math.round(r.height)}`));
  expect(small).toEqual([]);
}

// Tiles are found on screen through the page's own hook, so any garden's squares or hexagons work.
const COLS = 11;
async function squareAt(p: PWPage, row: number, col: number, cols = COLS) {
  return await G(p, `(g) => g.at(${row * cols + col})`) as { x: number; y: number };
}
async function tapSquare(p: PWPage, row: number, col: number, cols = COLS) {
  const at = await squareAt(p, row, col, cols);
  await p.mouse.click(at.x, at.y);
}

async function dragRow(p: PWPage, row: number, a: number, b: number, cols = COLS) {
  const from = await squareAt(p, row, a, cols), to = await squareAt(p, row, b, cols);
  await p.mouse.move(from.x, from.y);
  await p.mouse.down();
  for (let i = 1; i <= 12; i++) await p.mouse.move(from.x + ((to.x - from.x) * i) / 12, from.y + ((to.y - from.y) * i) / 12);
  await p.mouse.up();
}
/** The keeper comes first in a new season, then who they lead, then the free element or branch. */
async function keeper(p: PWPage, name: string, folk = 'The Wild Garden') {
  await expect(p.getByRole('dialog', { name: 'Choose your keeper' })).toBeVisible();
  await p.getByRole('button', { name: new RegExp(`^${name} the`) }).click();
  await expect(p.getByRole('dialog', { name: 'Choose your team' })).toBeVisible();
  await p.getByRole('button', { name: new RegExp(`^${folk}\\.`) }).click();
}
const kinds = (p: PWPage) => G(p, '(g) => g.state().placed.map((x) => x.kind)') as Promise<string[]>;
const info = (p: PWPage) => p.locator('.gs-info');
const close = (p: PWPage) => p.getByRole('button', { name: 'Close', exact: true }).click();
const shot = async (p: PWPage, path: string) => { await p.waitForTimeout(450); await p.screenshot({ path }); };

test('Garden Siege: choose a garden and a level, plant, grow, spend, and play a wave with a power', async ({ page: p }, t) => {
  await fresh(p);
  await shot(p, t.outputPath('siege-00-title.png'));
  await p.getByRole('button', { name: /Garden Siege/ }).first().click();
  await p.getByRole('button', { name: /Choose a garden/ }).click();
  await expect(p.locator('.gs-garden')).toHaveCount(11);
  await noSmallButtons(p);
  await shot(p, t.outputPath('siege-01-gardens.png'));
  await p.getByRole('button', { name: /^The Kitchen Garden/ }).click();
  await expect(p.getByRole('radio')).toHaveCount(4);
  await p.getByRole('radio', { name: /Master Gardener/ }).click();
  await expect(p.getByRole('dialog')).toContainText('10 seedlings');
  await p.getByRole('radio', { name: /^Gardener/ }).click();
  await p.waitForTimeout(400);
  await noSmallButtons(p);
  await shot(p, t.outputPath('siege-02-level.png'));
  await p.getByRole('button', { name: /^Start/ }).click();
  await expect(p.locator('.siege-board')).toBeVisible();
  await expect(p.locator('.gs-hud')).toContainText('Wave 1 of 20');
  // The keeper comes first, then an element, which is free.
  await expect(p.locator('.gs-keeper')).toHaveCount(4);
  await noSmallButtons(p);
  await shot(p, t.outputPath('siege-03-keeper.png'));
  await p.getByRole('button', { name: /^Bramwell the/ }).click();
  expect(await G(p, '(g) => g.state().keeper.kind')).toBe('badger');
  // His own folk, or the Wild Garden.
  await expect(p.locator('.gs-folk')).toHaveCount(2);
  await noSmallButtons(p);
  await shot(p, t.outputPath('siege-03a-folk.png'));
  await p.getByRole('button', { name: /^The Wild Garden\./ }).click();
  await expect(p.getByRole('dialog', { name: 'Pick your first element' })).toBeVisible();
  // It's plain from the start which defenders can hit the air.
  await expect(p.locator('.gs-pick .gs-hits')).toHaveText(['Ground', 'Ground', 'Ground & air', 'Ground & air']);
  await noSmallButtons(p);
  await shot(p, t.outputPath('siege-03b-element.png'));
  await p.getByRole('button', { name: /^Water/ }).click();
  expect(await G(p, '(g) => g.state().elements')).toEqual(['water']);

  // Tap a tile: a bramble for a coin. Drag along a row: a hedge in one stroke, and one undo takes it all back.
  const coins = await G(p, '(g) => g.state().coins') as number;
  await tapSquare(p, 3, 5);
  expect(await G(p, '(g) => g.state().coins')).toBe(coins - 1);
  await dragRow(p, 6, 1, 8);
  expect((await kinds(p)).length).toBe(9);
  await shot(p, t.outputPath('siege-04-hedge.png'));
  await p.getByRole('button', { name: 'Undo' }).click();
  expect((await kinds(p)).length).toBe(1);

  // Tap the bramble: grow it into a frog, then upgrade it. Earth's hedgehog is locked.
  await tapSquare(p, 3, 5);
  await expect(info(p)).toContainText('Pick what it grows into');
  await expect(p.getByRole('button', { name: /Hedgehog: unlock earth first/ })).toBeVisible();
  await noSmallButtons(p);
  await p.getByRole('button', { name: /Grow into Frog/ }).click();
  expect(await kinds(p)).toEqual(['frog']);
  await p.getByRole('button', { name: /^Upgrade/ }).click();
  expect(await G(p, '(g) => g.state().placed[0].level')).toBe(1);
  await p.getByRole('button', { name: /^Targets the first/ }).click();
  expect(await G(p, '(g) => g.state().placed[0].aim')).toBe('strong');
  await noSmallButtons(p);
  await shot(p, t.outputPath('siege-05-frog.png'));
  await p.getByRole('button', { name: /More about this frog/ }).click();
  await expect(p.getByRole('dialog')).toContainText('Frog');
  await p.waitForTimeout(400);
  await close(p);

  // A bramble that would close the way is refused, and says why.
  await G(p, `(g) => { g.coins(140); for (let k = 0; k < ${COLS - 1}; k++) g.act({ type: "plant", cell: 9 * ${COLS} + k }); }`);
  await tapSquare(p, 9, COLS - 1); // puts the frog down
  await tapSquare(p, 9, COLS - 1);
  await expect(info(p)).toContainText('block the path');

  // The brush can hold a defender: an empty tile gets the bramble and the frog together.
  await p.getByRole('button', { name: /^Plant frogs/ }).click();
  await tapSquare(p, 4, 6);
  expect((await kinds(p)).filter((k) => k === 'frog').length).toBe(2);
  await p.getByRole('button', { name: /^Plant beehives/ }).click();
  await tapSquare(p, 1, 1);
  expect((await kinds(p)).filter((k) => k === 'hive').length).toBe(1);

  // A locked defender offers its element.
  await p.getByRole('button', { name: /^Hedgehog: unlock earth/ }).click();
  await p.getByRole('button', { name: /^Unlock Earth/ }).click();
  expect(await G(p, '(g) => g.state().elements')).toEqual(['water', 'earth']);

  // The Shed.
  await p.getByRole('button', { name: /^Tree and Shed/ }).click();
  await p.getByRole('button', { name: 'Shed', exact: true }).click();
  await expect(p.getByRole('dialog')).toContainText('Interest');
  await expect(p.getByRole('dialog')).toContainText('1 beehive');
  await p.waitForTimeout(400);
  await noSmallButtons(p);
  await p.getByRole('button', { name: /Cold frame/ }).click();
  expect(await G(p, '(g) => g.state().shed.frame')).toBe(1);
  await shot(p, t.outputPath('siege-06-shed.png'));
  await close(p);
  await p.getByRole('button', { name: 'Upcoming waves' }).click();
  await expect(p.getByRole('dialog')).toContainText('Gift after this wave');
  await shot(p, t.outputPath('siege-07-waves.png'));
  await close(p);

  // The wave: a power lands where it's tapped.
  await p.getByRole('button', { name: /^Start wave 1/ }).click();
  await expect(p.getByRole('group', { name: 'Abilities' })).toBeVisible();
  await p.waitForTimeout(2500);
  await noSmallButtons(p);
  await p.screenshot({ path: t.outputPath('siege-08-wave.png') });
  await p.getByRole('button', { name: /^Acorns: ready/ }).click();
  await tapSquare(p, 1, 5);
  expect((await G(p, '(g) => g.moves()') as Any[]).map((m) => m.power)).toEqual(['acorns']);
  await expect(p.getByRole('button', { name: /^Acorns: recharging/ })).toBeVisible();
  await p.getByRole('button', { name: 'Pause' }).click();
  await p.getByRole('button', { name: '4×' }).click();
  await p.getByRole('button', { name: 'Skip' }).click();
  await expect(p.locator('.gs-hud')).toContainText('Wave 2 of 20');
  await expect(info(p)).toContainText(/New|coins/);
});

test('Garden Siege: hexagons, rock and rabbit holes, looking closer, and leaving a season for another garden', async ({ page: p }, t) => {
  await fresh(p);
  await G(p, '(g) => g.start("HXGNS4", "honeycomb")');
  await go(p, 'siege');
  await keeper(p, 'Vesper');
  await p.getByRole('button', { name: /^Wind/ }).click();
  // Hexagons: tap one to plant, drag across a row to plant more.
  const W = 15;
  await tapSquare(p, 4, 4, W);
  await dragRow(p, 6, 1, 7, W);
  expect((await kinds(p)).length).toBe(8);
  // Rock refuses a bramble and says what it is.
  await tapSquare(p, 3, 3, W);
  await expect(info(p)).toContainText('ock');
  // Look closer: the button, the wheel, and back to the whole garden.
  await p.getByRole('button', { name: 'Zoom in' }).click();
  await shot(p, t.outputPath('siege-10-hex-zoom.png'));
  await noSmallButtons(p);
  await tapSquare(p, 13, 8, W);
  expect((await kinds(p)).length).toBe(9);
  await p.getByRole('button', { name: 'Zoom out' }).click();
  const box = (await p.locator('.siege-board').boundingBox())!;
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.wheel(0, -400);
  await expect(p.getByRole('button', { name: 'Zoom out' })).toBeVisible();
  await p.mouse.wheel(0, 2000);
  await expect(p.getByRole('button', { name: 'Zoom in' })).toBeVisible();
  await shot(p, t.outputPath('siege-11-hex.png'));

  // The Warren: nothing grows on a rabbit hole.
  await G(p, '(g) => { g.start("WRRN42", "warren"); g.act({ type: "keeper", kind: "badger" }); g.coins(99); g.act({ type: "unlock", element: "water" }); for (let k = 0; k < 12; k++) if (k !== 0) g.act({ type: "plant", cell: 11 * 12 + k }); }');
  await tapSquare(p, 10, 5, 12);
  await expect(info(p)).toContainText('abbit hole');
  await shot(p, t.outputPath('siege-12-warren.png'));

  // Another garden while a season is going: starting it asks first.
  await p.getByRole('button', { name: 'Back to title' }).click();
  await p.getByRole('button', { name: /Garden Siege/ }).first().click();
  await expect(p.getByRole('button', { name: /Continue/ })).toContainText('The Warren');
  await shot(p, t.outputPath('siege-13-title.png'));
  await p.getByRole('button', { name: /New game/ }).click();
  await p.getByRole('button', { name: /^The Water Garden/ }).click();
  await p.getByRole('button', { name: /^Start/ }).click();
  await expect(p.getByRole('dialog')).toContainText('will erase it');
  await shot(p, t.outputPath('siege-14-leave.png'));
  await p.getByRole('button', { name: /^Erase it/ }).click();
  await expect(p.locator('.siege-board')).toBeVisible();
  expect(await G(p, '(g) => g.state().map')).toBe('water');
});

test('Garden Siege: a wall right across sends pests through a rabbit hole, and is refused only when none leads out', async ({ page: p }, t) => {
  await fresh(p);
  await G(p, '(g) => { g.start("BRRWS7", "oldwall"); g.act({ type: "keeper", kind: "badger" }); g.act({ type: "folk", folk: "wild" }); g.act({ type: "unlock", element: "earth" }); }');
  await go(p, 'siege');
  // Drag a wall from one side to the stones: allowed, and it says what pests will do.
  await dragRow(p, 7, 0, 5, 13);
  expect((await kinds(p)).length).toBe(6);
  await expect(info(p)).toContainText('go through a rabbit hole');
  await shot(p, t.outputPath('siege-15-under-the-wall.png'));
  // Shutting the hole too is refused, and says why.
  await tapSquare(p, 5, 0, 13);
  await tapSquare(p, 6, 1, 13);
  await expect(info(p)).toContainText('a way out, on foot or through a rabbit hole');
  expect((await kinds(p)).length).toBe(7);
  // The wave plays: pests get to the seedlings by the holes, and only that way.
  await G(p, '(g) => { g.wave(); g.finish(); }');
  expect(await G(p, '(g) => g.state().wave')).toBe(2);
  // The Warren can be cut in two as well.
  await G(p, '(g) => { g.start("WRRN42", "warren"); g.act({ type: "keeper", kind: "badger" }); g.act({ type: "folk", folk: "wild" }); g.act({ type: "unlock", element: "earth" }); g.coins(99); for (let k = 0; k < 12; k++) g.act({ type: "plant", cell: 5 * 12 + k }); }');
  expect((await kinds(p)).length).toBe(12);
  await shot(p, t.outputPath('siege-16-warren-cut.png'));
});

test('Garden Siege: gifts, hybrids, calling a wave early, a season won, its medal, and playing on', async ({ page: p }, t) => {
  await fresh(p);
  await G(p, '(g) => g.start("HYBRDS", "kitchen", "sprout")');
  await go(p, 'siege');
  await keeper(p, 'Old Moss');
  await p.getByRole('button', { name: /^Water/ }).click();
  // Wave 1, with wave 2 called in on top of it.
  await p.getByRole('button', { name: /^Start wave 1/ }).click();
  await p.getByRole('button', { name: '4×' }).click();
  const call = p.getByRole('button', { name: /^Start wave 2 now/ });
  await call.click({ timeout: 25_000 });
  await p.getByRole('button', { name: 'Skip' }).click();
  await expect(p.locator('.gs-hud')).toContainText('Wave 3 of 20');

  // Two waves are enough for Old Moss to learn a skill.
  await p.getByRole('dialog', { name: 'Choose a skill' }).getByRole('button', { name: /Moss underfoot/ }).click();

  // A mazed garden through the hooks, with every element and defenders at their best beside the way.
  await G(p, `(g) => {
    g.coins(4000);
    for (const e of ["water", "earth", "air", "sun"]) g.act({ type: "unlock", element: e });
    for (const [row, gap] of [[2, 10], [4, 0], [6, 10], [8, 0], [10, 10]]) for (let k = 0; k < 11; k++) if (k !== gap) g.act({ type: "plant", cell: row * 11 + k });
    g.set({ seedlings: 60 });
    const kinds = ["frog", "hedgehog", "thrush", "marigold"];
    g.state().placed.forEach((x, i) => { g.act({ type: "grow", id: x.id, into: kinds[i % 4] }); g.act({ type: "upgrade", id: x.id }); g.act({ type: "upgrade", id: x.id }); });
  }`);
  const frog = await G(p, '(g) => g.state().placed.find((x) => x.kind === "frog").cell') as number;
  await tapSquare(p, Math.floor(frog / COLS), frog % COLS);
  await expect(p.getByRole('button', { name: /Grow into Toad/ })).toBeVisible();
  await expect(p.getByRole('button', { name: /Grow into Bullfrog/ })).toBeVisible();
  await noSmallButtons(p);
  await shot(p, t.outputPath('siege-20-hybrid.png'));
  await p.getByRole('button', { name: /Grow into Salamander/ }).click();
  expect((await kinds(p)).filter((k) => k === 'salamander').length).toBe(1);

  // A hybrid at its best grows once more with a third element, and there's room for one of each.
  await p.getByRole('button', { name: /^Upgrade/ }).click();
  await p.getByRole('button', { name: /^Upgrade/ }).click();
  await expect(p.getByRole('button', { name: /Grow into Adder/ })).toBeVisible();
  await noSmallButtons(p);
  await shot(p, t.outputPath('siege-20b-great.png'));
  await p.getByRole('button', { name: /Grow into Kingfisher/ }).click();
  expect((await kinds(p)).filter((k) => k === 'kingfisher').length).toBe(1);
  // And at the very top, one legend, once all four elements are open.
  await p.getByRole('button', { name: /^Upgrade/ }).click();
  await p.getByRole('button', { name: /^Upgrade/ }).click();
  await p.getByRole('button', { name: /Grow into White stag/ }).click();
  expect((await kinds(p)).filter((k) => k === 'whitestag').length).toBe(1);
  await noSmallButtons(p);
  await shot(p, t.outputPath('siege-20c-legend.png'));

  // After wave 3, a gift: it waits while the garden is looked at, and has to be picked before the next wave.
  await G(p, '(g) => g.act({ type: "wave" })');
  // The keeper's skill waits until the gift is chosen.
  const gifts = p.getByRole('dialog', { name: 'Choose a gift' });
  await expect(gifts).toBeVisible();
  await p.waitForTimeout(500);
  await noSmallButtons(p);
  await shot(p, t.outputPath('siege-21-gift.png'));
  await p.getByRole('button', { name: 'Look at my garden' }).click();
  await expect(gifts).toHaveCount(0);
  await p.getByRole('button', { name: 'Choose a gift' }).click();
  await p.getByRole('button', { name: /Get 3 new ones/ }).click();
  await p.locator('.gs-gift').first().click();
  expect((await G(p, '(g) => g.state().gifts') as string[]).length).toBe(1);
  await expect(p.locator('.gs-end')).toHaveCount(0);

  // The rest of the season.
  await G(p, '(g) => { for (let i = 0; i < 25 && g.state().phase === "build"; i++) { const s = g.state(); if (s.offer) g.act({ type: "gift", gift: s.offer[0] }); g.act({ type: "wave" }); } }');
  await expect(p.locator('.gs-end-verdict h1')).toBeVisible();
  expect(await G(p, '(g) => g.state().phase')).toBe('won');
  await G(p, '(g) => g.record()');
  await expect(p.locator('.gs-end')).toContainText('Sprout medal');
  await noSmallButtons(p);
  await shot(p, t.outputPath('siege-22-end.png'));
  await p.getByRole('button', { name: /^Keep playing/ }).click();
  await expect(p.locator('.gs-hud')).toContainText('Wave 21');
  await p.getByRole('button', { name: 'Game menu' }).click();
  await shot(p, t.outputPath('siege-23-menu.png'));
  await p.getByRole('button', { name: /Other gardens/ }).click();
  await expect(p.locator('.gs-garden').first().getByRole('img', { name: /Sprout medal/ })).toBeVisible();
});

test('Garden Siege: the siege of the day keeps its own place, and the field guide', async ({ page: p }, t) => {
  await fresh(p);
  await G(p, '(g) => g.start("MEADW2", "meadow")');
  await go(p, 'title');
  await p.getByRole('button', { name: /Garden Siege/ }).first().click();
  await p.getByRole('button', { name: /^Daily Siege/ }).click();
  await expect(p.locator('.siege-board')).toBeVisible();
  expect(await G(p, '(g) => typeof g.state().day')).toBe('string');
  // The day chooses the keeper, the same for everyone.
  expect(await G(p, '(g) => [typeof g.state().keeper.kind, typeof g.state().folk]')).toEqual(['string', 'string']);
  await p.locator('.gs-pick').first().click();
  await p.getByRole('button', { name: 'Game menu' }).click();
  await p.getByRole('button', { name: 'Guide', exact: true }).click();
  const guide = p.getByRole('dialog');
  // Every folk has its page: its rule, its tree and its grafts.
  for (const [name, one] of [['Burrow', 'Wolverine'], ['Dusk', 'Barn owl'], ['Flock', 'Peregrine'], ['Undergrowth', 'Flytrap'], ['Wild', 'Porcupine']] as const) {
    await guide.locator('.gs-folkseg button').filter({ hasText: new RegExp(`^${[...name].join('\\u00AD?')}`) }).click();
    await expect(guide).toContainText(one);
    await noSmallButtons(p);
  }
  await guide.getByRole('button', { name: /^White stag/ }).click();
  await expect(guide).toContainText('Legend, needs all 4 elements');
  await shot(p, t.outputPath('siege-30-defenders.png'));
  await guide.getByRole('button', { name: 'Keepers' }).click();
  await expect(guide).toContainText('Old Moss the Tortoise');
  await noSmallButtons(p);
  await shot(p, t.outputPath('siege-30b-keepers.png'));
  await guide.getByRole('button', { name: 'Pests' }).click();
  await expect(guide).toContainText('Grasshopper');
  await shot(p, t.outputPath('siege-31-pests.png'));
  await guide.getByRole('button', { name: 'Rules' }).click();
  await expect(guide).toContainText('Build a maze');
  await expect(guide).toContainText('What the words mean');
  await close(p);
  // Back out: the player's own season is still there.
  await p.getByRole('button', { name: 'Back to title' }).click();
  await go(p, 'title');
  await expect(p.getByRole('button', { name: /^Daily Siege/ })).toBeVisible();
  await expect.poll(() => p.evaluate(() => JSON.parse(localStorage.getItem('cagebreakers.siege')!).map)).toBe('meadow');
});

test('Garden Siege: a keeper is moved, sent, called, tires, and learns a skill', async ({ page: p }, t) => {
  await fresh(p);
  await G(p, '(g) => g.start("KEEPS4", "kitchen", "sprout")');
  await go(p, 'siege');
  await keeper(p, 'Bramwell');
  await p.getByRole('button', { name: /^Water/ }).click();
  const post = () => G(p, '(g) => g.state().keeper.post') as Promise<number>;

  // Between waves: tap him, then a tile, and one undo takes it back.
  const from = await post();
  await tapSquare(p, Math.floor(from / COLS), from % COLS);
  await expect(info(p)).toContainText('Tap a tile to move him there');
  await noSmallButtons(p);
  await shot(p, t.outputPath('siege-40-lead.png'));
  await tapSquare(p, 3, 5);
  expect(await post()).toBe(3 * COLS + 5);
  await p.getByRole('button', { name: 'Undo' }).click();
  expect(await post()).toBe(from);
  // Or drag him in one go. Nothing is planted on the way.
  const a = await squareAt(p, Math.floor(from / COLS), from % COLS), b = await squareAt(p, 4, 5);
  await p.mouse.move(a.x, a.y);
  await p.mouse.down();
  for (let i = 1; i <= 10; i++) await p.mouse.move(a.x + ((b.x - a.x) * i) / 10, a.y + ((b.y - a.y) * i) / 10);
  await p.mouse.up();
  expect(await post()).toBe(4 * COLS + 5);
  expect(await kinds(p)).toEqual([]);

  // During a wave: a tap sends him, and his call goes off.
  await p.getByRole('button', { name: /^Start wave 1/ }).click();
  await p.waitForTimeout(1500);
  await tapSquare(p, 6, 5);
  await p.getByRole('button', { name: /^Bramwell: Roar, ready/ }).click();
  await expect(p.getByRole('button', { name: /^Bramwell: Roar, recharging/ })).toBeVisible();
  const moves = await G(p, '(g) => g.moves()') as Any[];
  expect(moves.map((m) => m.do)).toEqual(['go', 'keeper']);
  await noSmallButtons(p);
  await p.screenshot({ path: t.outputPath('siege-41-roar.png') });
  await p.getByRole('button', { name: 'Skip' }).click();
  // He starts the next wave where he was last sent.
  expect(await post()).toBe(6 * COLS + 5);

  // Eight pests are enough for level 2: one skill of two, now or later.
  const skills = p.getByRole('dialog', { name: 'Choose a skill' });
  if (!(await skills.count())) await G(p, '(g) => g.set({ keeper: { ...g.state().keeper, learned: 10 } })');
  await expect(skills).toBeVisible();
  await p.waitForTimeout(500);
  await noSmallButtons(p);
  await shot(p, t.outputPath('siege-42-skill.png'));
  await p.getByRole('button', { name: 'Choose later' }).click();
  await expect(skills).toHaveCount(0);
  await p.getByRole('button', { name: /^Bramwell, level 2: new skill/ }).click();
  await p.waitForTimeout(400);
  await noSmallButtons(p);
  await p.getByRole('button', { name: /Broad back/ }).click();
  expect(await G(p, '(g) => g.state().keeper.skills')).toEqual(['broadback']);
  await shot(p, t.outputPath('siege-43-keeper.png'));
  await close(p);
  // The season comes back with him in it.
  await go(p, 'siege');
  expect(await G(p, '(g) => [g.state().keeper.kind, g.state().keeper.skills.length]')).toEqual(['badger', 1]);
});

test('Garden Siege: the Flock flies, takes grafts and climbs its tree, and night falls on the Dusk', async ({ page: p }, t) => {
  await fresh(p);
  await G(p, '(g) => g.start("FKKKS7", "kitchen", "sprout")');
  await go(p, 'siege');
  await keeper(p, 'Pip', 'The Flock');
  await expect(p.getByRole('dialog', { name: 'Pick your first branch' })).toBeVisible();
  await noSmallButtons(p);
  await shot(p, t.outputPath('siege-50-branch.png'));
  await p.getByRole('button', { name: /^Song/ }).click();
  expect(await G(p, '(g) => [g.state().folk, g.state().elements[0]]')).toEqual(['flock', 'song']);
  await G(p, '(g) => { g.coins(900); for (const cell of [35, 36, 57]) g.act({ type: "plant", cell }); g.act({ type: "grow", id: 1, into: "wren" }); }');

  // A bird flies to another bramble for nothing.
  await tapSquare(p, 3, 2);
  await p.getByRole('button', { name: /^Move this wren/ }).click();
  await expect(info(p)).toContainText('Tap any bramble');
  await noSmallButtons(p);
  const coins = await G(p, '(g) => g.state().coins');
  await tapSquare(p, 5, 2);
  expect(await G(p, '(g) => g.state().placed.find((x) => x.kind === "wren").cell')).toBe(57);
  expect(await G(p, '(g) => g.state().coins')).toBe(coins);

  // The tree: who grows into whom, a branch to open, and a graft that counts at once.
  await p.getByRole('button', { name: /^Tree and Shed/ }).click();
  const tree = p.getByRole('dialog');
  await expect(tree).toContainText('Golden eagle');
  await p.waitForTimeout(400);
  await noSmallButtons(p);
  await shot(p, t.outputPath('siege-51-tree.png'));
  await tree.getByRole('button', { name: /^Swallow/ }).click();
  await tree.getByRole('button', { name: /^Unlock sky/ }).click();
  expect(await G(p, '(g) => g.state().elements')).toEqual(['song', 'sky']);
  await tree.getByRole('button', { name: /^Shrill/ }).click();
  await tree.getByRole('button', { name: /^Harmony/ }).click();
  expect(await G(p, '(g) => g.state().grafts')).toEqual(['shrill', 'harmony']);
  await expect(tree.getByRole('button', { name: /^Carrying notes/ })).toBeDisabled();
  await tree.locator('.gs-graftset').first().scrollIntoViewIfNeeded();
  await shot(p, t.outputPath('siege-52-grafts.png'));
  await close(p);
  // Growing: the wren at its best forks in two.
  if (!(await p.getByRole('button', { name: /^Upgrade/ }).count())) await tapSquare(p, 5, 2);
  await p.getByRole('button', { name: /^Upgrade/ }).click();
  await p.getByRole('button', { name: /^Upgrade/ }).click();
  await expect(p.getByRole('button', { name: /Grow into Blackbird/ })).toBeVisible();
  await noSmallButtons(p);
  await shot(p, t.outputPath('siege-53-fork.png'));
  await p.getByRole('button', { name: /Grow into Skylark/ }).click();
  expect(await kinds(p)).toContain('skylark');

  // The Dusk: wave 2 comes at night, and the season comes back with everything in it.
  await G(p, '(g) => { g.start("FKKKS7", "meadow", "sprout"); g.act({ type: "keeper", kind: "fox" }); g.act({ type: "folk", folk: "dusk" }); g.act({ type: "unlock", element: "wings" }); g.coins(200); g.act({ type: "wave" }); }');
  await expect(p.getByRole('img', { name: 'Night wave' })).toBeVisible();
  await p.waitForTimeout(1200);
  await shot(p, t.outputPath('siege-54-night.png'));
  await p.getByRole('button', { name: 'Upcoming waves' }).click();
  await expect(p.locator('.gs-waves li').first()).toContainText('Night wave');
  await close(p);
  await go(p, 'siege');
  expect(await G(p, '(g) => [g.state().folk, g.state().elements[0], g.state().wave]')).toEqual(['dusk', 'wings', 2]);
});
