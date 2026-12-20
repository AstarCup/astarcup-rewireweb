import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { Crown } from "lucide-react";
import { FilterTabs } from "@/components/ui/FilterTabs";
import { EmptyState, PageHeader, SectionTitle } from "@/components/paper/paper";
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

const FRAME_COLORS: Record<string, string> = {
  gold: "var(--pc-yellow)",
  silver: "#c9bead",
  bronze: "#d8a76e",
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
      <PageHeader title="赛事相册" tag="GALLERY / 历届" accent="var(--pc-yellow)" />
      <div className="mx-auto max-w-6xl px-4 py-10 md:px-8 md:py-12">
        <div className="paper-toolbar mb-9 flex flex-wrap items-center gap-2 p-2.5">
          <FilterTabs
            options={seasons.map((se) => ({ value: se, label: se.toUpperCase() }))}
            value={season}
            onChange={setSeason}
          />
          <span className="ml-auto px-2 text-xs text-(--pc-faint)">
            当前赛季：<span className="font-bold text-(--pc-ink)">{season.toUpperCase()}</span>
          </span>
        </div>

        <SectionTitle tag="PODIUM" accent="var(--pc-yellow)" className="mb-5">
          赛季荣誉
        </SectionTitle>
        {cards.length === 0 ? (
          <EmptyState label="暂无选手信息。" />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((card, index) => {
              const accent = FRAME_COLORS[card.frameStyle] ?? "var(--pc-teal)";
              return (
                <article
                  key={card.id}
                  className="paper-ticket paper-ticket--lift reveal-on-scroll group relative text-center"
                  style={
                    {
                      "--paper-accent": accent,
                      "--paper-tilt": index % 2 === 0 ? "-0.35deg" : "0.35deg",
                    } as CSSProperties
                  }
                >
                  <span
                    aria-hidden
                    className="pointer-events-none absolute top-2 right-4 font-display text-[5.5rem] leading-none font-black text-transparent opacity-50 transition-transform duration-200 group-hover:rotate-3"
                    style={{ WebkitTextStroke: `2px ${accent}` }}
                  >
                    {card.rank}
                  </span>
                  <div className="relative p-6">
                    <span className="paper-kicker mb-4">
                      {card.rank === 1 && (
                        <Crown aria-hidden className="h-3.5 w-3.5 text-pc-yellow" />
                      )}
                      {rankLabels[card.rank] ?? `第 ${card.rank} 名`}
                    </span>
                    <div className="relative mx-auto w-fit">
                      <span
                        aria-hidden
                        className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-full"
                        style={{ backgroundColor: accent }}
                      />
                      <UserAvatar
                        username={card.playerName}
                        avatarUrl={card.avatarUrl}
                        osuId={card.osuId}
                        className="relative h-20 w-20 border-[3px] border-(--pc-white) object-cover shadow-[2px_2px_0_rgba(0,0,0,0.12)]"
                        fallbackClassName="bg-(--pc-paper) text-2xl font-bold text-(--pc-faint)"
                        uppercase
                      />
                    </div>
                    <h3 className="mt-4 text-xl leading-tight font-black text-(--pc-ink)">
                      {card.playerName}
                    </h3>
                    {card.country && (
                      <span className="mt-1 inline-block text-xs font-bold tracking-[0.14em] text-(--pc-faint) uppercase">
                        {card.country}
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <SectionTitle tag="GALLERY" accent="var(--pc-blue)" className="mt-14 mb-5">
          现场照片
        </SectionTitle>
        {photos.length === 0 ? (
          <EmptyState label="暂无照片。" />
        ) : (
          <div className="columns-1 gap-8 sm:columns-2">
            {photos.map((photo, index) => (
              <figure
                key={photo.id}
                className="paper-photo paper-photo--lift reveal-on-scroll mb-8 break-inside-avoid"
                style={
                  {
                    "--paper-accent": index % 2 === 0 ? "var(--pc-blue)" : "var(--pc-yellow)",
                    "--photo-tilt": index % 2 === 0 ? "-0.4deg" : "0.4deg",
                  } as CSSProperties
                }
              >
                <div className="p-2.5 pb-0">
                  <img
                    src={photo.imageUrl}
                    alt={photo.caption}
                    loading="lazy"
                    className="w-full rounded-[4px_4px_12px_4px] border-2 border-(--pc-border) object-cover"
                  />
                </div>
                <figcaption className="flex items-center justify-center gap-2 px-4 py-3.5 text-center text-sm text-(--pc-slate)">
                  <span
                    aria-hidden
                    className="h-2 w-2 shrink-0 rounded-[1px_1px_2px_1px]"
                    style={{
                      backgroundColor: index % 2 === 0 ? "var(--pc-blue)" : "var(--pc-yellow)",
                    }}
                  />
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
