import { useMemo, useState } from "react";
import { XpIcon } from "@/components/icons/XpIcon";
import { EmptyPane, UserAvatar } from "@/components/ui/AppBits";
import winnersJson from "@/data/winners.json";
import { site } from "@/lib/site";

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

interface WinnerSeason {
  seasonId: string;
  year?: string;
  description?: string;
  matchDate?: string;
  totalParticipants?: number;
  status?: string;
}

interface WinnersData {
  cards: WinnerCard[];
  photos: WinnerPhoto[];
  seasons?: WinnerSeason[];
}

const winners = winnersJson as unknown as WinnersData;
const RANK_LABELS: Record<number, string> = { 1: "冠军", 2: "亚军", 3: "季军" };

export default function HistoryApp() {
  const seasons = useMemo(() => {
    const set = new Set<string>();
    winners.seasons?.forEach((s) => set.add(s.seasonId));
    winners.cards.forEach((c) => set.add(c.season));
    winners.photos.forEach((p) => set.add(p.season));
    return [...set].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, []);
  const [season, setSeason] = useState(() => seasons[seasons.length - 1] ?? "");

  const meta = winners.seasons?.find((s) => s.seasonId === season);
  const cards = winners.cards.filter((c) => c.season === season);
  const photos = winners.photos.filter((p) => p.season === season);

  return (
    <div className="app history-app">
      <div className="app-toolbar">
        <span className="app-toolbar__title">
          <XpIcon name="trophy" size={16} />
          历届
        </span>
        <span className="app-toolbar__spacer" />
        <span className="app-toolbar__count">当前赛季：{season.toUpperCase()}</span>
      </div>
      <div className="players-tabs">
        {seasons.map((s) => (
          <button
            key={s}
            type="button"
            className={`players-tab ${season === s ? "is-active" : ""}`}
            onClick={() => setSeason(s)}
          >
            {s.toUpperCase()}
          </button>
        ))}
      </div>
      <div className="app-scroll history-body">
        {meta && (
          <div className="history-meta">
            {meta.year && <span>{meta.year}</span>}
            {meta.description && <span>{meta.description}</span>}
            {meta.matchDate && <span>{meta.matchDate}</span>}
            {meta.totalParticipants != null && <span>{meta.totalParticipants} 人参赛</span>}
          </div>
        )}

        <div className="xp-sectionbar">
          <span className="xp-sectionbar__title">获奖选手</span>
          {cards.length > 0 && (
            <span className="app-toolbar__count">{cards.length} 名</span>
          )}
        </div>
        {cards.length === 0 ? (
          <EmptyPane text="暂无获奖记录" />
        ) : (
          <div className="history-cards">
            {cards.map((card) => (
              <a
                key={card.id}
                className={`history-card history-card--${card.frameStyle}`}
                href={site.urls.osuUser(card.osuId)}
                target="_blank"
                rel="noreferrer"
              >
                <UserAvatar
                  src={card.avatarUrl || site.urls.osuAvatar(card.osuId)}
                  size={72}
                  alt={card.playerName}
                />
                <span className="history-card__rank">{RANK_LABELS[card.rank] ?? `第 ${card.rank} 名`}</span>
                <strong>{card.playerName}</strong>
                {card.country && <span className="xp-muted">{card.country}</span>}
              </a>
            ))}
          </div>
        )}

        <div className="xp-sectionbar">
          <span className="xp-sectionbar__title">赛事照片</span>
          {photos.length > 0 && (
            <span className="app-toolbar__count">{photos.length} 张</span>
          )}
        </div>
        {photos.length === 0 ? (
          <EmptyPane text="暂无照片" />
        ) : (
          <div className="history-photos">
            {photos.map((photo) => (
              <figure key={photo.id} className="history-photo">
                <a
                  className="history-photo__link"
                  href={photo.imageUrl}
                  target="_blank"
                  rel="noreferrer"
                  title="在新窗口查看原图"
                >
                  <img
                    src={photo.imageUrl}
                    alt={photo.caption}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                </a>
                {photo.caption && <figcaption>{photo.caption}</figcaption>}
              </figure>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
