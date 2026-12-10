import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { FilterTabs } from "@/components/ui/FilterTabs";
import { EmptyState } from "@/components/paper/paper";
import UserAvatar from "@/components/UserAvatar";
import winnersJson from "@/data/winners.json";

interface WinnerCard {
  id: string;
  playerName: string;
  osuId: string;
  avatarUrl?: string;
  rank: number;
  country?: string;
  season: string;
  frameStyle: string;
}

interface WinnerPhoto {
  id: string;
  imageUrl: string;
  caption: string;
  season: string;
}

interface WinnersData {
  cards: WinnerCard[];
  photos: WinnerPhoto[];
  seasons?: { seasonId: string }[];
}

const winners = winnersJson as unknown as WinnersData;

const FRAMES: Record<string, string> = {
  gold: "bg-pc-yellow",
  silver: "bg-(--pc-border)",
  bronze: "bg-[#d8a76e]",
};

const rankLabels: Record<number, string> = { 1: "冠军", 2: "亚军", 3: "季军" };

export default function PhotosPage() {
  // 赛季列表由数据推导，避免在页面里写死 s1/s2
  const seasons = useMemo(() => {
    const set = new Set<string>();
    winners.seasons?.forEach((s) => set.add(s.seasonId));
    winners.cards.forEach((c) => set.add(c.season));
    winners.photos.forEach((p) => set.add(p.season));
    return [...set].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, []);
  const [season, setSeason] = useState(() => seasons[seasons.length - 1] ?? "");

  const cards = winners.cards.filter((c) => c.season === season);
  const photos = winners.photos.filter((p) => p.season === season);

  return (
    <div>
      <div className="mx-auto max-w-6xl px-4 py-10 md:px-8">
        <div className="mb-8 flex flex-wrap items-center gap-2 md:mb-10 md:gap-3">
          {/* 原 season tab 为默认尺寸按钮，用任意变体保持 FilterTabs 内按钮尺寸不变 */}
          <FilterTabs
            options={seasons.map((se) => ({ value: se, label: se.toUpperCase() }))}
            value={season}
            onChange={setSeason}
            className="[&_button]:h-10 [&_button]:rounded-xl [&_button]:px-6 [&_button]:py-3 [&_button]:text-sm"
          />
          <span className="text-sm text-(--pc-faint)">当前赛季：{season.toUpperCase()}</span>
        </div>

        {cards.length === 0 ? (
          <EmptyState label="暂无选手信息。" />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((card) => {
              const frame = FRAMES[card.frameStyle] ?? "bg-(--pc-white)";
              return (
                <div
                  key={card.id}
                  className={`rounded-2xl p-2 shadow-[4px_4px_0px_rgba(0,0,0,0.08)] ${frame}`}
                >
                  <Card className="flex flex-col items-center p-6 text-center">
                    <UserAvatar
                      username={card.playerName}
                      avatarUrl={card.avatarUrl}
                      osuId={card.osuId}
                      className="h-20 w-20 rounded-full border-2 border-(--pc-border) object-cover"
                      fallbackClassName="bg-(--pc-paper) font-bold text-2xl text-(--pc-faint)"
                      uppercase
                    />
                    <div className="mt-4 text-sm font-bold text-(--pc-faint)">
                      {rankLabels[card.rank] ?? `第 ${card.rank} 名`}
                    </div>
                    <h3 className="mt-1 font-bold text-xl text-(--pc-ink)">{card.playerName}</h3>
                    {card.country && (
                      <span className="mt-1 text-sm text-(--pc-slate)">{card.country}</span>
                    )}
                  </Card>
                </div>
              );
            })}
          </div>
        )}

        {photos.length === 0 ? (
          <EmptyState label="暂无照片。" />
        ) : (
          <div className="grid gap-8 sm:grid-cols-2">
            {photos.map((photo) => (
              <figure key={photo.id}>
                <img
                  src={photo.imageUrl}
                  alt={photo.caption}
                  loading="lazy"
                  className="w-full rounded-2xl object-cover shadow-[4px_4px_0px_rgba(0,0,0,0.08)]"
                />
                <figcaption className="mt-3 text-center text-sm text-(--pc-slate)">
                  {photo.caption}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
