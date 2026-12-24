import { type Page as PWPage, expect, test } from '@playwright/test';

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
const kinds = (p: PWPage) => G(p, '(g) => g.state().placed.map((x) => x.kind)') as Promise<string[]>;
const info = (p: PWPage) => p.locator('.gs-info');
const close = (p: PWPage) => p.getByRole('button', { name: 'Close', exact: true }).click();
const shot = async (p: PWPage, path: string) => { await p.waitForTimeout(450); await p.screenshot({ path }); };

test('Garden Siege: choose a garden and a level, plant, grow, spend, and play a wave with a power', async ({ page: p }, t) => {
  await fresh(p);
  await shot(p, t.outputPath('siege-00-title.png'));
  await p.getByRole('button', { name: /Garden Siege/ }).first().click();
  await p.getByRole('button', { name: /Choose a garden/ }).click();
  await expect(p.locator('.gs-garden')).toHaveCount(8);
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
  // The first element is free, and comes before anything else.
  await expect(p.getByRole('dialog', { name: 'Pick your first element' })).toBeVisible();
  await noSmallButtons(p);
  await shot(p, t.outputPath('siege-03-element.png'));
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
  await expect(info(p)).toContainText('Grow it into');
  await expect(p.getByRole('button', { name: /Hedgehog: unlock earth first/ })).toBeVisible();
  await noSmallButtons(p);
  await p.getByRole('button', { name: /Grow into Frog/ }).click();
  expect(await kinds(p)).toEqual(['frog']);
  await p.getByRole('button', { name: /^Upgrade/ }).click();
  expect(await G(p, '(g) => g.state().placed[0].level')).toBe(1);
  await p.getByRole('button', { name: /^Aims for the first/ }).click();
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
  await expect(info(p)).toContainText('close the way');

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
  await p.getByRole('button', { name: /^Shed/ }).click();
  await expect(p.getByRole('dialog')).toContainText('Interest');
  await expect(p.getByRole('dialog')).toContainText('1 beehive');
  await p.waitForTimeout(400);
  await noSmallButtons(p);
  await p.getByRole('button', { name: /Cold frame/ }).click();
  expect(await G(p, '(g) => g.state().shed.frame')).toBe(1);
  await shot(p, t.outputPath('siege-06-shed.png'));
  await close(p);
  await p.getByRole('button', { name: 'Waves to come' }).click();
  await expect(p.getByRole('dialog')).toContainText('A gift after');
  await shot(p, t.outputPath('siege-07-waves.png'));
  await close(p);

  // The wave: a power lands where it's tapped.
  await p.getByRole('button', { name: /^Send for wave 1/ }).click();
  await expect(p.getByRole('group', { name: 'Powers' })).toBeVisible();
  await p.waitForTimeout(2500);
  await noSmallButtons(p);
  await p.screenshot({ path: t.outputPath('siege-08-wave.png') });
  await p.getByRole('button', { name: /^Acorns: ready/ }).click();
  await tapSquare(p, 1, 5);
  expect((await G(p, '(g) => g.moves()') as Any[]).map((m) => m.power)).toEqual(['acorns']);
  await expect(p.getByRole('button', { name: /^Acorns: resting/ })).toBeVisible();
  await p.getByRole('button', { name: 'Pause' }).click();
  await p.getByRole('button', { name: '4×' }).click();
  await p.getByRole('button', { name: /Finish/ }).click();
  await expect(p.locator('.gs-hud')).toContainText('Wave 2 of 20');
  await expect(info(p)).toContainText(/New|coins/);
});

test('Garden Siege: hexagons, rock and rabbit holes, looking closer, and leaving a season for another garden', async ({ page: p }, t) => {
  await fresh(p);
  await G(p, '(g) => g.start("HXGNS4", "honeycomb")');
  await go(p, 'siege');
  await p.getByRole('button', { name: /^Air/ }).click();
  // Hexagons: tap one to plant, drag across a row to plant more.
  const W = 15;
  await tapSquare(p, 4, 4, W);
  await dragRow(p, 6, 1, 7, W);
  expect((await kinds(p)).length).toBe(8);
  // Rock refuses a bramble and says what it is.
  await tapSquare(p, 3, 3, W);
  await expect(info(p)).toContainText('ock');
  // Look closer: the button, the wheel, and back to the whole garden.
  await p.getByRole('button', { name: 'Look closer' }).click();
  await shot(p, t.outputPath('siege-10-hex-zoom.png'));
  await noSmallButtons(p);
  await tapSquare(p, 11, 8, W);
  expect((await kinds(p)).length).toBe(9);
  await p.getByRole('button', { name: 'See the whole garden' }).click();
  const box = (await p.locator('.siege-board').boundingBox())!;
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.wheel(0, -400);
  await expect(p.getByRole('button', { name: 'See the whole garden' })).toBeVisible();
  await p.mouse.wheel(0, 2000);
  await expect(p.getByRole('button', { name: 'Look closer' })).toBeVisible();
  await shot(p, t.outputPath('siege-11-hex.png'));

  // The Warren: nothing grows on a rabbit hole.
  await G(p, '(g) => { g.start("WRRN42", "warren"); g.coins(99); g.act({ type: "unlock", element: "water" }); for (let k = 0; k < 12; k++) if (k !== 2) g.act({ type: "plant", cell: 12 * 12 + k }); }');
  await tapSquare(p, 2, 2, 12);
  await expect(info(p)).toContainText('abbit hole');
  await shot(p, t.outputPath('siege-12-warren.png'));

  // Another garden while a season is going: starting it asks first.
  await p.getByRole('button', { name: 'Back to title' }).click();
  await p.getByRole('button', { name: /Garden Siege/ }).first().click();
  await expect(p.getByRole('button', { name: /Keep defending/ })).toContainText('The Warren');
  await shot(p, t.outputPath('siege-13-title.png'));
  await p.getByRole('button', { name: /Another garden/ }).click();
  await p.getByRole('button', { name: /^The Water Garden/ }).click();
  await p.getByRole('button', { name: /^Start/ }).click();
  await expect(p.getByRole('dialog')).toContainText('gives it up');
  await shot(p, t.outputPath('siege-14-leave.png'));
  await p.getByRole('button', { name: /^Give it up/ }).click();
  await expect(p.locator('.siege-board')).toBeVisible();
  expect(await G(p, '(g) => g.state().map')).toBe('water');
});

test('Garden Siege: gifts, hybrids, calling a wave early, a season won, its medal, and playing on', async ({ page: p }, t) => {
  await fresh(p);
  await G(p, '(g) => g.start("HYBRDS", "kitchen", "sprout")');
  await go(p, 'siege');
  await p.getByRole('button', { name: /^Water/ }).click();
  // Wave 1, with wave 2 called in on top of it.
  await p.getByRole('button', { name: /^Send for wave 1/ }).click();
  await p.getByRole('button', { name: '4×' }).click();
  const call = p.getByRole('button', { name: /^Call wave 2 now/ });
  await call.click({ timeout: 25_000 });
  await p.getByRole('button', { name: /Finish/ }).click();
  await expect(p.locator('.gs-hud')).toContainText('Wave 3 of 20');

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

  // After wave 3, a gift: it waits while the garden is looked at, and has to be picked before the next wave.
  await G(p, '(g) => g.act({ type: "wave" })');
  const gifts = p.getByRole('dialog', { name: 'Pick a gift' });
  await expect(gifts).toBeVisible();
  await p.waitForTimeout(500);
  await noSmallButtons(p);
  await shot(p, t.outputPath('siege-21-gift.png'));
  await p.getByRole('button', { name: 'See the garden' }).click();
  await expect(gifts).toHaveCount(0);
  await p.getByRole('button', { name: 'Pick a gift' }).click();
  await p.getByRole('button', { name: /Swap all three/ }).click();
  await p.locator('.gs-gift').first().click();
  expect((await G(p, '(g) => g.state().gifts') as string[]).length).toBe(1);

  // The rest of the season.
  await G(p, '(g) => { for (let i = 0; i < 25 && g.state().phase === "build"; i++) { const s = g.state(); if (s.offer) g.act({ type: "gift", gift: s.offer[0] }); g.act({ type: "wave" }); } }');
  await expect(p.locator('.gs-end-verdict h1')).toBeVisible();
  expect(await G(p, '(g) => g.state().phase')).toBe('won');
  await G(p, '(g) => g.record()');
  await expect(p.locator('.gs-end')).toContainText('Sprout medal');
  await noSmallButtons(p);
  await shot(p, t.outputPath('siege-22-end.png'));
  await p.getByRole('button', { name: /^Play on/ }).click();
  await expect(p.locator('.gs-hud')).toContainText('Wave 21');
  await p.getByRole('button', { name: 'Season menu' }).click();
  await shot(p, t.outputPath('siege-23-menu.png'));
  await p.getByRole('button', { name: /Other gardens/ }).click();
  await expect(p.locator('.gs-garden').first().getByRole('img', { name: /Sprout medal/ })).toBeVisible();
});

test('Garden Siege: the siege of the day keeps its own place, and the field guide', async ({ page: p }, t) => {
  await fresh(p);
  await G(p, '(g) => g.start("MEADW2", "meadow")');
  await go(p, 'title');
  await p.getByRole('button', { name: /Garden Siege/ }).first().click();
  await p.getByRole('button', { name: /^Siege of the day/ }).click();
  await expect(p.locator('.siege-board')).toBeVisible();
  expect(await G(p, '(g) => typeof g.state().day')).toBe('string');
  await p.getByRole('button', { name: /^Earth/ }).click();
  await p.getByRole('button', { name: 'Field guide' }).click();
  const guide = p.getByRole('dialog');
  await expect(guide).toContainText('Porcupine');
  await shot(p, t.outputPath('siege-30-defenders.png'));
  await guide.getByRole('button', { name: 'Pests' }).click();
  await expect(guide).toContainText('Grasshopper');
  await shot(p, t.outputPath('siege-31-pests.png'));
  await guide.getByRole('button', { name: 'How to play' }).click();
  await expect(guide).toContainText('Make them walk');
  await close(p);
  // Back out: the player's own season is still there.
  await p.getByRole('button', { name: 'Back to title' }).click();
  await go(p, 'title');
  await expect(p.getByRole('button', { name: /^Siege of the day/ })).toBeVisible();
  await expect.poll(() => p.evaluate(() => JSON.parse(localStorage.getItem('cagebreakers.siege')!).map)).toBe('meadow');
});
