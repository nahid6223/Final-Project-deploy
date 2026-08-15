import WeeklyWinnerWidget from './WeeklyWinnerWidget';
import ChampionBanner from '@/features/duel/ChampionBanner';
import { useCurrentWeekly, useLatestChampion } from '@/features/duel/hooks';

/**
 * The Home "champions" row: the Weekly Movie Vote winner beside the reigning Duel
 * champion. Each widget already hides itself when its data is missing, but this
 * wrapper additionally drops the whole grid (and its surrounding spacing) when
 * BOTH are empty, so a fresh install with no winners never leaves a blank gap.
 */
export default function HomeChampionsRow() {
  const weekly = useCurrentWeekly();
  const { champion } = useLatestChampion();

  const hasWeekly = !!weekly.data;
  const hasChampion = !!champion?.winnerFilmId;
  if (!hasWeekly && !hasChampion) return null;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <WeeklyWinnerWidget />
      <ChampionBanner variant="teaser" />
    </div>
  );
}
