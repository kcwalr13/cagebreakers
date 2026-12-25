/** Garden Siege's playing screen: the bar, the garden, and the dock, with whatever comes up over them. */
import { siege, startSiege, playing } from './state';
import { Board } from './Board';
import { Dock, Hud } from './Dock';
import { KeeperChoice, SkillChoice } from './Keeper';
import { FolkChoice } from './Tree';
import { Banner, FirstElement, FirstSteps, GiftChoice, SeasonEnd } from './Overlays';

export function SiegeScreen() {
  const s = siege.value;
  if (!s) { startSiege(); return null; }
  if (s.phase !== 'build' && !playing.value) return <SeasonEnd s={s} />;
  return (
    <div class="column run siege">
      <Hud s={s} />
      <div class="siege-wrap">
        <Board key={s.map} s={s} />
        <Banner />
        <FirstSteps s={s} />
      </div>
      <Dock s={s} />
      <GiftChoice s={s} />
      <SkillChoice s={s} />
      <KeeperChoice s={s} />
      <FolkChoice s={s} />
      <FirstElement s={s} />
    </div>
  );
}
