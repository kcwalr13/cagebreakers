/**
 * Garden Siege's gardens: a picture of each, with the medals won there. Picking one opens a card with
 * what makes it different and the level to play it at.
 */
import { useState } from 'preact/hooks';
import { SEASON_WAVES, SKILLS, SKILL_IDS, type SkillId } from '../../content/siege';
import { MAPS, type MapDef, mapById } from '../../content/siege-maps';
import { fieldOf } from '../../core/siege/field';
import { Icon } from '../Icon';
import { goBack, screen, sheet } from '../nav';
import { GardenPicture, theGarden } from './Portrait';
import { loadSiege, siegeBook, siegeMedals, startSiege } from './state';

/** What sets a garden apart, in a few words. */
function factsOf(m: MapDef): string[] {
  const f = fieldOf(m), has = (t: string) => f.terrain.includes(t as never);
  return [`${f.w}×${f.h} ${m.shape === 'hex' ? 'hexagons' : 'squares'}`, f.entries.length > 1 && `${f.entries.length} entrances`, f.exits.length > 1 && `${f.exits.length} exits`, has('rock') && 'Rock', has('pond') && 'Ponds', has('mud') && 'Mud',
    has('rich') && 'Rich soil', has('hole') && 'Rabbit holes'].filter((x): x is string => !!x);
}

/** A garden's four medals: one for each level it's been held at, gold when no seedling was lost. */
export function Medals({ map, big = false }: { map: string; big?: boolean }) {
  const marks = siegeBook.value.marks[map] ?? {};
  return (
    <span class={`gs-medals${big ? ' big' : ''}`} role="img" aria-label={SKILL_IDS.filter((id) => marks[id]?.won).map((id) => `${SKILLS[id].name} medal`).join(', ') || 'No medals yet'}>
      {SKILL_IDS.map((id) => <Icon key={id} name="medal" class={`ico${marks[id]?.won ? ' won' : ''}${marks[id]?.clean ? ' clean' : ''}`} />)}
    </span>
  );
}

export function SiegeGardens() {
  const m = siegeMedals.value;
  return (
    <div class="column siege-gardens">
      <header class="header">
        <button class="icon-btn" aria-label="Back to title" onClick={goBack}><Icon name="back" /></button>
        <div class="title"><div class="title-page">Choose a garden</div></div>
        <span class="gs-medal-count" aria-label={`${m.have} of ${m.of} medals`}><Icon name="medal" class="ico won" />{m.have}/{m.of}</span>
      </header>
      <ul class="gs-grid">
        {MAPS.map((g) => (
          <li key={g.id}>
            <button class="gs-garden" onClick={() => (sheet.value = { kind: 'siege-garden', map: g.id })} aria-label={`${g.name}: ${g.blurb}`}>
              <span class="gs-garden-pic"><GardenPicture map={g} width={170} height={132} /></span>
              <span class="gs-garden-name">{g.name}</span>
              <Medals map={g.id} />
            </button>
          </li>
        ))}
      </ul>
      <div class="bottom-pad" />
    </div>
  );
}

/** One garden: what it asks of you, the level to play it at, and a season to start. */
export function SiegeGarden({ map }: { map: string }) {
  const g = mapById(map), marks = siegeBook.value.marks[map] ?? {};
  const [skill, setSkill] = useState<SkillId>(siegeBook.value.last.skill), [sure, setSure] = useState(false);
  const saved = loadSiege('main'), going = saved && saved.phase === 'build' && (saved.wave > 1 || saved.placed.length > 0) ? saved : null;
  const go = () => { if (going && !sure) { setSure(true); return; } startSiege(undefined, map, skill); screen.value = 'siege'; };
  return (
    <>
      <div class="sheet-head"><h2>{g.name}</h2><button class="icon-btn" onClick={() => (sheet.value = null)} aria-label="Close"><Icon name="close" /></button></div>
      {sure ? null : <div class="gs-garden-top">
        <GardenPicture map={g} width={116} />
        <div><p>{g.blurb}</p><span class="gs-facts">{factsOf(g).map((x) => <span key={x}>{x}</span>)}</span></div>
      </div>}
      <div class="gs-levels" role="radiogroup" aria-label="Difficulty">
        {SKILL_IDS.map((id) => {
          const k = SKILLS[id], mk = marks[id];
          return (
            <button key={id} role="radio" aria-checked={skill === id} class={`gs-level${skill === id ? ' on' : ''} l-${id}`} onClick={() => { setSkill(id); setSure(false); }}>
              <Icon name="medal" class={`ico${mk?.won ? ' won' : ''}${mk?.clean ? ' clean' : ''}`} />
              <span class="gs-level-text"><b>{k.name}</b><small>{skill === id ? k.rules.join(' · ') : k.blurb}</small></span>
              <span class="gs-level-best">{mk ? <>{mk.best}{mk.beyond ? <small>+{mk.beyond} waves</small> : null}</> : null}</span>
            </button>
          );
        })}
      </div>
      {sure ? <p class="warn-text">You have a game in progress in {theGarden(mapById(going!.map).name)}, on wave {going!.wave}. Starting a new one will erase it.</p> : null}
      <button class={`btn primary wide${sure ? ' danger' : ''}`} onClick={go}>{sure ? 'Erase it and start' : `Start (${SEASON_WAVES} waves)`}</button>
    </>
  );
}
