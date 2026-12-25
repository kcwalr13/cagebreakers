import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { RUN, TOOLS, ZEN } from '../content/balance';
import { isMet, viewOf } from './commission';
import { gridOf } from './grid';
import { createRng } from './rng';
import { boardIsLatin, twistsKept } from './rules';
import {
  type RunAction, type RunSetup, type RunState, STANDARD_SETUP, act, bagCount, dealtThisRound, inkBlocker, legalCells, migrateRun, newRun, standardSetup,
  pageOf, placementOf, replay, runPage, scoreOf, valuesOf, viewNow,
} from './run';
import { STATIONS } from '../content/stations';
import { NEW_PROFILE, newProfile, setupFor } from './meta';

const CELLS = gridOf(6).cells;

const solutionCell = (s: RunState, n: number) => {
  const p = runPage(s);
  for (let c = 0; c < p.stones.length; c++) if (!p.stones[c] && p.solution[c] === n && !s.tokens.some((t) => t.cell === c)) return c;
  return -1;
};

/** Puts this round's numbers (all, or `count`) on cells where the solution has them. */
function placeOnSolution(s: RunState, count = Infinity): RunState {
  for (const t of dealtThisRound(s).slice(0, count)) {
    if (t.cell >= 0) continue;
    s = act(s, { type: 'place', id: t.id, cell: solutionCell(s, t.n) }).state;
  }
  return s;
}

function openCounts(s: RunState): number[] {
  const p = runPage(s);
  const out = new Array<number>(p.size + 1).fill(0);
  for (let c = 0; c < p.stones.length; c++) if (!p.stones[c]) out[p.solution[c]!]!++;
  return out;
}

function checkInvariants(s: RunState) {
  const p = runPage(s);
  // The bag and the tokens together are exactly the page's open cells.
  const counts = s.bag.slice();
  for (const t of s.tokens) counts[t.n]!++;
  expect(counts).toEqual(openCounts(s));
  // Tokens stand on distinct open cells, and the page obeys the Latin rule.
  const cells = s.tokens.filter((t) => t.cell >= 0).map((t) => t.cell);
  expect(new Set(cells).size).toBe(cells.length);
  expect(cells.every((c) => !p.stones[c])).toBe(true);
  expect(boardIsLatin(valuesOf(s), p.diagonal)).toBe(true);
  expect(twistsKept(p, valuesOf(s))).toBe(true);
  expect(s.gold).toBeGreaterThanOrEqual(0);
  expect(s.ink).toBeGreaterThanOrEqual(0);
  expect(s.ink).toBeLessThanOrEqual(s.setup.startInk);
  if (s.phase === 'arrange') checkProof(s);
}

/** The round's proof is a perfect round: a legal layout of every number you hold, meeting all three commissions. */
function checkProof(s: RunState) {
  const p = runPage(s);
  const proof = s.proof!;
  expect(proof).toHaveLength(p.stones.length);
  expect(boardIsLatin(proof, p.diagonal)).toBe(true);
  expect(twistsKept(p, proof)).toBe(true);
  for (let c = 0; c < p.stones.length; c++) if (p.stones[c]) expect(proof[c]).toBe(p.stones[c]);
  const placed = proof.filter((n, c) => n && !p.stones[c]).sort();
  expect(placed, 'the proof places every number you hold, and no others').toEqual(s.tokens.map((t) => t.n).sort());
  const v = viewOf(p, proof);
  for (const c of s.posted) expect(isMet(c.c, v), JSON.stringify(c.c)).toBe(true);
  // Numbers that were right when the round began stay where they stand in the perfect round.
  for (const c of s.rooted ?? []) expect(proof[c], `rooted cell ${c}`).toBe(p.solution[c]);
}

describe('a run', () => {
  it('starts with round 1 dealt and its commissions posted', () => {
    const s = newRun('STARTA');
    expect(s.round).toBe(1);
    expect(s.ink).toBe(RUN.startInk);
    expect(dealtThisRound(s)).toHaveLength(RUN.deal[0]!);
    expect(s.need).toBe(RUN.deal[0]! - 1);
    expect(s.posted.length).toBeGreaterThanOrEqual(2);
    checkInvariants(s);
  });

  it('refuses a number its row or column already holds, and printed cells', () => {
    let s = newRun('LEGALA');
    const p = runPage(s);
    const t = dealtThisRound(s)[0]!;
    const legal = new Set(legalCells(s, t.id));
    for (let c = 0; c < CELLS; c++) {
      const r = act(s, { type: 'place', id: t.id, cell: c });
      expect(r.ok, `cell ${c}`).toBe(legal.has(c));
      if (p.stones[c]) expect(r.reason).toMatch(/stone/);
      else if (!r.ok) expect(r.reason).toMatch(/already a \d in (row|column) \d/);
    }
    s = act(s, { type: 'place', id: t.id, cell: [...legal][0]! }).state;
    expect(s.tokens.find((x) => x.id === t.id)!.cell).toBe([...legal][0]);
  });

  it('swaps numbers when one is dropped on another, or sends the other to your hand', () => {
    let s = newRun('SWAPPA');
    const [a, b] = dealtThisRound(s);
    s = placeOnSolution(s, 2);
    const ca = s.tokens.find((t) => t.id === a!.id)!.cell, cb = s.tokens.find((t) => t.id === b!.id)!.cell;
    const r = act(s, { type: 'place', id: a!.id, cell: cb });
    if (r.ok) {
      const after = r.state.tokens.find((t) => t.id === b!.id)!.cell;
      expect([ca, -1]).toContain(after);
      checkInvariants(r.state);
    }
    // Lifting a number puts it in your hand.
    s = act(s, { type: 'place', id: a!.id, cell: -1 }).state;
    expect(s.tokens.find((t) => t.id === a!.id)!.cell).toBe(-1);
  });

  it("won't ink until enough of this round's numbers and all earlier ones are on the page", () => {
    let s = newRun('INKWAIT');
    expect(act(s, { type: 'ink' }).ok).toBe(false);
    expect(inkBlocker(s)).toMatch(/Plant \d more/);
    s = placeOnSolution(s, s.need);
    expect(inkBlocker(s)).toBeNull();
    s = act(s, { type: 'ink' }).state;
    expect(s.round).toBe(2);
    // The unplaced number went back to the bag; the placed ones stay.
    expect(s.tokens.filter((t) => t.round === 1)).toHaveLength(RUN.deal[0]! - 1);
    // Every number counts alike: one may stay in your hand, whenever it was dealt, but not two.
    const [old, other] = s.tokens.filter((t) => t.round === 1);
    s = placeOnSolution(s);
    s = act(s, { type: 'place', id: old!.id, cell: -1 }).state;
    expect(inkBlocker(s)).toBeNull();
    s = act(s, { type: 'place', id: other!.id, cell: -1 }).state;
    expect(inkBlocker(s)).toBe('Plant 1 more number');
    checkInvariants(s);
  });

  it('takes every number off the page into your hand at once', () => {
    let s = placeOnSolution(newRun('CLEARS'));
    expect(act(newRun('CLEARS'), { type: 'clear' }).ok).toBe(false);
    s = act(s, { type: 'clear' }).state;
    expect(s.tokens.every((t) => t.cell === -1)).toBe(true);
    expect(valuesOf(s)).toEqual(runPage(s).stones);
    checkInvariants(s);
  });

  it('spills ink for a missed required commission', () => {
    // Find a round 1 where placing on the solution misses the required commission.
    for (const seed of ['MISSAA', 'MISSBB', 'MISSCC', 'MISSDD', 'MISSEE', 'MISSFF', 'MISSGG', 'MISSHH']) {
      let s = placeOnSolution(newRun(seed));
      const req = s.posted.find((p) => p.required)!;
      if (isMet(req.c, viewNow(s))) continue;
      const missed = act(s, { type: 'ink' });
      expect(missed.inked!.required).toBe(false);
      expect(missed.state.ink).toBe(RUN.startInk - 1);
      return;
    }
    throw new Error('no seed missed its first required commission');
  });

  it('pays gold for bounties met and for each sealed cage', () => {
    let s = placeOnSolution(newRun('PAYDAY'));
    const r = act(s, { type: 'ink' });
    const rec = r.inked!;
    expect(r.state.gold).toBe(rec.bountyGold + rec.sealGold + rec.fullHandGold);
    expect(rec.sealGold).toBe(rec.seals * RUN.sealGold);
    s = r.state;
    expect(s.records).toHaveLength(1);
  });

  it('pays the full-hand bonus for placing every new number, never in the final round', () => {
    const s = newRun('FULLHAND');
    const some = act(placeOnSolution(s, s.need), { type: 'ink' });
    expect(some.inked!.fullHand).toBe(false);
    expect(some.inked!.fullHandGold).toBe(0);
    expect(placementOf(placeOnSolution(s, s.need)).full).toBe(false);
    const every = placeOnSolution(s);
    expect(placementOf(every)).toMatchObject({ placed: s.tokens.length, hand: [], spare: 1, bonus: RUN.fullHandGold, full: true });
    const all = act(every, { type: 'ink' });
    expect(all.inked!.fullHand).toBe(true);
    expect(all.state.gold).toBe(all.inked!.bountyGold + all.inked!.sealGold + RUN.fullHandGold);
    // The final round must place everything, so there's no bonus to earn.
    let f = newRun('FULLHAND');
    while (f.round < RUN.rounds) f = act({ ...placeOnSolution(f), ink: RUN.startInk }, { type: 'ink' }).state;
    expect(placementOf(f).bonus).toBe(0);
    const last = act(placeOnSolution(f), { type: 'ink' });
    expect(last.inked!.fullHand).toBe(false);
  });

  it('fills the whole page by the final round, then scores the run', () => {
    let s = newRun('FULLPG');
    while (s.phase === 'arrange') {
      if (s.round === RUN.rounds) {
        expect(s.need).toBe(dealtThisRound(s).length);
        expect(s.posted[0]!.c.kind).toBe('fill-page');
        expect(bagCount(s.bag)).toBe(0);
      }
      s = placeOnSolution(s);
      // Keep the run alive whatever the commissions say.
      s = { ...s, ink: RUN.startInk };
      s = act(s, { type: 'ink' }).state;
    }
    expect(s.phase).toBe('done');
    expect(s.records).toHaveLength(RUN.rounds);
    expect(valuesOf(s).every((n) => n > 0)).toBe(true);
    expect(scoreOf(s).total).toBe(s.gold + s.ink * RUN.inkBonus);
  });

  it('ends the run when the last drop of ink is spilled', () => {
    let s = newRun('RUINED');
    for (let i = 0; i < 40 && s.phase === 'arrange'; i++) {
      s = placeOnSolution(s, s.need);
      const req = s.posted.find((p) => p.required);
      s = { ...s, ink: 1 };
      const r = act(s, { type: 'ink' });
      s = r.state;
      if (req && r.inked!.required === false) { expect(s.phase).toBe('ruined'); return; }
    }
  });

  it.each([5, 7, 8] as const)('grows a %i×%i garden to harvest, every week perfect', (size) => {
    for (const seed of ['SZAAAA', 'SZBBBB', 'SZCCCC']) {
      let s = newRun(seed, { setup: standardSetup(size) });
      expect(runPage(s).size).toBe(size);
      while (s.phase === 'arrange') {
        checkInvariants(s);
        expect(s.posted).toHaveLength(3);
        const page = runPage(s), proof = s.proof!, right = new Set(s.rooted ?? []);
        const free = new Map<number, number[]>();
        for (let c = 0; c < page.stones.length; c++) if (proof[c] && !page.stones[c] && !right.has(c)) free.set(proof[c]!, [...(free.get(proof[c]!) ?? []), c]);
        for (const t of s.tokens) {
          if (t.cell >= 0 && right.has(t.cell)) continue;
          const r = act(s, { type: 'place', id: t.id, cell: free.get(t.n)!.shift()! });
          expect(r.ok, r.reason).toBe(true);
          s = r.state;
        }
        expect(s.posted.every((p) => isMet(p.c, viewNow(s)))).toBe(true);
        s = act(s, { type: 'ink' }).state;
      }
      expect(s.phase).toBe('done');
      expect(s.records).toHaveLength(standardSetup(size).rounds);
      expect(valuesOf(s)).toEqual(runPage(s).solution);
    }
  }, 30_000);

  it('never asks you to move a number that is right: a perfect round keeps every one where it stands', () => {
    for (const seed of ['ROOTAA', 'ROOTBB', 'ROOTCC', 'ROOTDD', 'ROOTEE', 'ROOTFF']) {
      // Each round, place this round's numbers where the hidden solution has them, and never move
      // one again: the proof's layout is always reachable by moving only the new numbers.
      let s = newRun(seed);
      while (s.phase === 'arrange') {
        const page = runPage(s);
        const right = new Set(s.tokens.filter((t) => t.cell >= 0 && page.solution[t.cell] === t.n).map((t) => t.cell));
        expect([...right].sort((a, b) => a - b)).toEqual(s.rooted);
        const proof = s.proof!;
        for (const c of right) expect(proof[c]).toBe(page.solution[c]);
        // Move the new numbers into the proof's other cells.
        const free = new Map<number, number[]>();
        for (let c = 0; c < page.stones.length; c++) if (proof[c] && !page.stones[c] && !right.has(c)) free.set(proof[c]!, [...(free.get(proof[c]!) ?? []), c]);
        for (const t of s.tokens) {
          if (t.cell >= 0 && right.has(t.cell)) continue;
          const cell = free.get(t.n)!.shift()!;
          const r = act(s, { type: 'place', id: t.id, cell });
          expect(r.ok, r.reason).toBe(true);
          s = r.state;
        }
        const met = s.posted.map((p) => isMet(p.c, viewNow(s)));
        expect(met.every(Boolean)).toBe(true);
        s = act(s, { type: 'ink' }).state;
      }
      expect(s.phase).toBe('done');
    }
  });

  it.each(['shade-garden', 'strawberry-patch', 'bean-rows', 'parterre', 'topiary', 'physic-garden', 'knot-garden'] as const)(
    'grows the %s to harvest, every week perfect and every twist kept', (id) => {
      for (const seed of ['TWAAAA', 'TWBBBB']) {
        let s = newRun(seed, { setup: setupFor(newProfile(), id) });
        while (s.phase === 'arrange') {
          checkInvariants(s);
          const page = runPage(s), proof = s.proof!, right = new Set(s.rooted ?? []);
          const free = new Map<number, number[]>();
          for (let c = 0; c < page.stones.length; c++) if (proof[c] && !page.stones[c] && !right.has(c)) free.set(proof[c]!, [...(free.get(proof[c]!) ?? []), c]);
          // Lift everything first, so a number never waits on a square its twin still holds.
          for (const t of s.tokens) if (t.cell >= 0 && !right.has(t.cell)) s = act(s, { type: 'place', id: t.id, cell: -1 }).state;
          for (const t of s.tokens) {
            if (t.cell >= 0) continue;
            const r = act(s, { type: 'place', id: t.id, cell: free.get(t.n)!.shift()! });
            expect(r.ok, r.reason).toBe(true);
            s = r.state;
          }
          expect(s.posted.every((p) => isMet(p.c, viewNow(s)))).toBe(true);
          s = act(s, { type: 'ink' }).state;
        }
        expect(s.phase).toBe('done');
        expect(valuesOf(s)).toEqual(runPage(s).solution);
      }
    }, 30_000);

  it('shows a hidden number with the Lens', () => {
    let s = { ...newRun('LENSES'), gold: 5 };
    const p = runPage(s);
    const stone = p.stones.findIndex((n) => n > 0);
    expect(act(s, { type: 'lens', cell: stone }).ok).toBe(false);
    const cell = p.stones.findIndex((n) => n === 0);
    s = act(s, { type: 'lens', cell }).state;
    expect(s.revealed).toEqual([cell]);
    expect(s.gold).toBe(5 - TOOLS.lens);
    expect(act(s, { type: 'lens', cell }).ok).toBe(false);
  });

  it('a Zen garden deals every number at once, asks for nothing, and pays for blooms', () => {
    const setup = setupFor(NEW_PROFILE, 'herb-spiral');
    let s = newRun('ZENRUN', { setup });
    expect(s.posted).toEqual([]);
    expect(bagCount(s.bag)).toBe(0);
    expect(s.round).toBe(s.setup.rounds);
    expect(s.setup.tools).toEqual(['lens']);
    expect(act({ ...s, gold: 50, setup: { ...s.setup, tools: ['inkwell'] } }, { type: 'inkwell' }).reason).toMatch(/don't use water/);
    s = placeOnSolution(s);
    const r = act(s, { type: 'ink' });
    expect(r.state.phase).toBe('done');
    const cages = runPage(s).cages.length;
    expect(r.inked).toMatchObject({ required: null, inkSpilled: 0, seals: cages, sealGold: cages * ZEN.bloomGold, perfect: true, perfectGold: ZEN.perfectGold });
    expect(scoreOf(r.state).total).toBe(cages * ZEN.bloomGold + ZEN.perfectGold);
  });

  it('closes battle-era saves and restores current ones', () => {
    expect(migrateRun({ v: 2, seed: 'OLDRUN', clash: 3 })).toBeNull();
    expect(migrateRun(null)).toBeNull();
    const s = newRun('KEEPME');
    expect(migrateRun(JSON.parse(JSON.stringify(s)))).toEqual(s);
    // A run saved while Swap and Shield existed keeps only the tools that still do.
    const old = JSON.parse(JSON.stringify({ ...s, setup: { ...s.setup, tools: ['redraw', 'lens', 'blotter'] } }));
    expect(migrateRun(old)!.setup.tools).toEqual(['lens']);
  });
});

/** A state-aware random player: mostly sensible moves, plus refusals and every tool. */
function randomActions(seed: string, steps: number, salt: number, setup: RunSetup = STANDARD_SETUP): { state: RunState; actions: RunAction[] } {
  const rng = createRng(`${seed}:${salt}`);
  let s = newRun(seed, { setup });
  const actions: RunAction[] = [];
  for (let i = 0; i < steps && s.phase === 'arrange'; i++) {
    const roll = rng.next();
    let a: RunAction;
    if (roll < 0.55) {
      const t = rng.pick(s.tokens);
      const legal = legalCells(s, t.id);
      a = { type: 'place', id: t.id, cell: legal.length && rng.next() < 0.85 ? rng.pick(legal) : rng.int(-1, runPage(s).stones.length - 1) };
    } else if (roll < 0.75) {
      if (inkBlocker(s)) {
        for (const t of s.tokens) if (t.cell < 0 && (t.round < s.round || rng.next() < 0.8)) {
          const c = solutionCell(s, t.n);
          if (c >= 0) { const step: RunAction = { type: 'place', id: t.id, cell: c }; s = act(s, step).state; actions.push(step); }
        }
      }
      a = { type: 'ink' };
    } else {
      // Tools: give the run gold sometimes so they get used, through an action-free state edit.
      const tool = rng.pick(['lens', 'quill', 'gilder', 'eraser', 'inkwell'] as const);
      a = tool === 'lens' || tool === 'eraser' ? { type: tool, cell: rng.int(0, runPage(s).stones.length - 1) } : { type: tool };
    }
    const r = act(s, a);
    if (!r.ok) expect(r.state).toBe(s);
    s = r.state;
    actions.push(a);
    checkInvariants(s);
  }
  return { state: s, actions };
}

/** Every station's setup, carrying every tool, with gold to spend. */
const RICH: RunSetup[] = [
  { ...STANDARD_SETUP, startGold: 40, tools: ['lens', 'quill', 'gilder', 'eraser', 'inkwell'] },
  ...STATIONS.map((st) => ({ ...setupFor(NEW_PROFILE, st.id), startGold: 40, tools: ['lens', 'quill', 'gilder', 'eraser', 'inkwell'] as RunSetup['tools'] })),
];

describe('random play', () => {
  it('never breaks the rules, and replays exactly from seed, setup and actions', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('RNDAAA', 'RNDBBB', 'RNDCCC', 'RNDDDD', 'RNDEEE', 'RNDFFF', 'RNDGGG', 'RNDHHH'),
        fc.integer({ min: 0, max: 1e6 }),
        fc.constantFrom(...RICH),
        (seed, salt, setup) => {
          const { state, actions } = randomActions(seed, 120, salt, setup);
          expect(replay(seed, actions, { setup })).toEqual(state);
        },
      ),
      { numRuns: 50, seed: 20261024 },
    );
  }, 30_000); // About 5 s on its own: heavy enough to need room when the suite runs in parallel.
});
