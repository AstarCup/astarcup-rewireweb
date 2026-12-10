import UserAvatar from "@/components/UserAvatar";
import type { MatchSchedule } from "@/lib/types";

/**
 * 赛程对阵：compact 为移动端两行紧凑排版，非 compact 为桌面横排居中对阵。
 * 断点由调用方保留（sm:hidden / hidden sm:flex），两种布局各自渲染一份。
 */
export default function MatchupRow({
  item,
  winner,
  hasScore,
  compact = false,
}: {
  item: MatchSchedule;
  winner: 1 | 2 | null;
  hasScore: boolean;
  compact?: boolean;
}) {
  const name1 = item.player1Username ?? `#${item.player1OsuId ?? "-"}`;
  const name2 = item.player2Username ?? `#${item.player2OsuId ?? "-"}`;

  if (compact) {
    return (
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 sm:hidden">
        {/* 红方 */}
        <UserAvatar
          username={name1}
          osuId={item.player1OsuId ?? undefined}
          className="h-10 w-10 shrink-0 rounded-full border-2 border-(--pc-border) object-cover"
        />
        <div className="min-w-0">
          {winner === 1 && (
            <span className="block text-[10px] font-black leading-none tracking-wide text-pc-yellow">
              WIN
            </span>
          )}
          <span className="block truncate text-sm font-bold leading-tight text-pc-primary">
            {name1}
          </span>
        </div>
        <span className="font-display text-2xl font-black leading-none text-pc-primary">
          {hasScore ? item.redScore : "—"}
        </span>

        {/* 蓝方 */}
        <UserAvatar
          username={name2}
          osuId={item.player2OsuId ?? undefined}
          className="h-10 w-10 shrink-0 rounded-full border-2 border-(--pc-border) object-cover"
        />
        <div className="min-w-0">
          {winner === 2 && (
            <span className="block text-[10px] font-black leading-none tracking-wide text-pc-yellow">
              WIN
            </span>
          )}
          <span className="block truncate text-sm font-bold leading-tight text-pc-blue">
            {name2}
          </span>
        </div>
        <span className="font-display text-2xl font-black leading-none text-pc-blue">
          {hasScore ? item.blueScore : "—"}
        </span>
      </div>
    );
  }

  return (
    <div className="hidden items-center justify-center gap-5 sm:flex">
      <div className="flex min-w-0 items-center gap-3">
        <UserAvatar
          username={name1}
          osuId={item.player1OsuId ?? undefined}
          className="h-14 w-14 shrink-0 rounded-full border-2 border-(--pc-border) object-cover"
        />
        <div className="flex min-w-0 flex-col items-start">
          {winner === 1 && (
            <span className="text-xs font-black tracking-wide text-pc-yellow">WIN</span>
          )}
          <span className="truncate text-lg font-bold leading-tight text-pc-primary">
            {name1}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        {hasScore ? (
          <>
            <span className="font-display text-5xl font-black leading-none text-pc-primary">
              {item.redScore}
            </span>
            <span className="text-sm font-bold text-(--pc-faint)">vs</span>
            <span className="font-display text-5xl font-black leading-none text-pc-blue">
              {item.blueScore}
            </span>
          </>
        ) : (
          <span className="text-sm font-bold text-(--pc-faint)">vs</span>
        )}
      </div>

      <div className="flex min-w-0 items-center gap-3">
        <div className="flex min-w-0 flex-col items-end">
          {winner === 2 && (
            <span className="text-xs font-black tracking-wide text-pc-yellow">WIN</span>
          )}
          <span className="truncate text-lg font-bold leading-tight text-pc-blue">
            {name2}
          </span>
        </div>
        <UserAvatar
          username={name2}
          osuId={item.player2OsuId ?? undefined}
          className="h-14 w-14 shrink-0 rounded-full border-2 border-(--pc-border) object-cover"
        />
      </div>
    </div>
  );
}
