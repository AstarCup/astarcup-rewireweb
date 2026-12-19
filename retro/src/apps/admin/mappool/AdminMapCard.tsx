import { useEffect, useRef, useState, type ReactNode } from "react";
import ModChips from "@/components/mod/ModChips";
import ModIcon from "@/components/mod/ModIcon";
import { UserAvatar } from "@/components/ui/AppBits";
import { fmtLength, starColor } from "@/lib/mappool";
import { MOD_COLORS, modBase, modTextOnPaper } from "@/lib/mods";
import { site } from "@/lib/site";
import { CATEGORY_LABEL, type MapComment, type MapSelection } from "@/lib/types";
import { fmtNum } from "./helpers";

const MARQUEE_SPEED = 55;
const MARQUEE_GAP = 32;

function SongText({ label, version }: { label: string; version: string }) {
  return (
    <>
      {label}{" "}
      <span className="mp-card__song-version">[{version}]</span>
    </>
  );
}

function MarqueeSong({
  label,
  version,
  href,
}: {
  label: string;
  version: string;
  href: string;
}) {
  const anchorRef = useRef<HTMLAnchorElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const anchor = anchorRef.current;
    const text = textRef.current;
    if (!anchor || !text) return;
    const update = () => {
      const textWidth = text.scrollWidth;
      if (!anchor.clientWidth) {
        setDuration(0);
        return;
      }
      setDuration(
        textWidth > anchor.clientWidth
          ? (textWidth + MARQUEE_GAP) / MARQUEE_SPEED
          : 0,
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(anchor);
    return () => observer.disconnect();
  }, [label, version]);

  const overflowing = duration > 0;
  return (
    <a
      ref={anchorRef}
      className={`mp-card__song${overflowing ? " is-overflow" : ""}`}
      href={href}
      target="_blank"
      rel="noreferrer"
      title={`${label} [${version}]`}
    >
      <span
        className="mp-card__song-track"
        style={overflowing ? { animationDuration: `${duration}s` } : undefined}
      >
        <span className="mp-card__song-item">
          <span ref={textRef} className="mp-card__song-text">
            <SongText label={label} version={version} />
          </span>
        </span>
        {overflowing && (
          <span className="mp-card__song-item" aria-hidden="true">
            <span className="mp-card__song-text">
              <SongText label={label} version={version} />
            </span>
          </span>
        )}
      </span>
    </a>
  );
}

function CoverBadge({
  children,
  variant,
}: {
  children: ReactNode;
  variant: "approved" | "pending" | "testing" | "origin" | "custom" | "cat";
}) {
  return <span className={`xp-badge mp-badge mp-badge--${variant}`}>{children}</span>;
}

export default function AdminMapCard({
  map,
  comments,
  selected,
  disabled,
  added,
  onToggleSelect,
  onEdit,
  onTogglePadding,
  onToggleApproved,
  onComments,
  onDelete,
}: {
  map: MapSelection;
  comments: MapComment[];
  selected: boolean;
  disabled: boolean;
  added: boolean;
  onToggleSelect: () => void;
  onEdit: () => void;
  onTogglePadding: () => void;
  onToggleApproved: () => void;
  onComments: () => void;
  onDelete: () => void;
}) {
  const cover = map.coverUrl;
  const base = modBase(map);
  const color = MOD_COLORS[base] ?? "#666";
  const stats: { label: string; value: string; color?: string }[] = [
    { label: "★", value: fmtNum(map.starRating), color: starColor(map.starRating) },
    { label: "AR", value: fmtNum(map.ar) },
    { label: "CS", value: fmtNum(map.cs) },
    { label: "OD", value: fmtNum(map.od) },
    { label: "HP", value: fmtNum(map.hp) },
    { label: "BPM", value: fmtNum(map.bpm) },
    { label: "时长", value: fmtLength(map.totalLength) },
    { label: "MaxCombo", value: map.maxCombo != null ? String(map.maxCombo) : "-" },
  ];
  if (map.moddedStats?.totalHitObjects != null) {
    stats.push({ label: "物件数", value: fmtNum(map.moddedStats.totalHitObjects, 0) });
  }
  const selector = map.selectedByUsername || map.selectedBy || "选图人未知";
  const songLabel =
    [map.artist_unicode || map.artist, map.title_unicode || map.title]
      .filter(Boolean)
      .join(" - ") || "未知曲目";

  return (
    <article
      className={`mp-card${map.approved ? " mp-card--approved" : ""}${added ? " mp-row-new" : ""}`}
      data-map-id={map.id}
    >
      <div
        className="mp-card__cover"
        style={
          cover
            ? {
                backgroundImage: `url("${cover}")`,
              }
            : undefined
        }
      >
        <div className="mp-card__cover-badges">
          {map.approved ? (
            <CoverBadge variant="approved">已审核</CoverBadge>
          ) : (
            <CoverBadge variant="pending">待审核</CoverBadge>
          )}
          {map.padding && <CoverBadge variant="testing">测图中</CoverBadge>}
        </div>
        {!map.approved && (
          <label className="mp-card__check" title="批量选择">
            <input
              type="checkbox"
              checked={selected}
              disabled={disabled}
              onChange={onToggleSelect}
            />
          </label>
        )}
        <div className="mp-card__cover-tags">
          {map.category && (
            <CoverBadge variant="cat">{CATEGORY_LABEL[map.category] ?? map.category}</CoverBadge>
          )}
          {map.isOrigin && <CoverBadge variant="origin">原创</CoverBadge>}
          {map.isCustome && <CoverBadge variant="custom">定制</CoverBadge>}
        </div>
      </div>

      <div className="mp-card__body">
        <div className="mp-card__head">
          <span className="mp-card__mod" style={{ color: modTextOnPaper(color) }}>
            <ModIcon acronym={base} size={16} />
            {map.modGroup ?? "NM"}
            {map.modPosition ?? ""}
          </span>
          <ModChips map={map} />
        </div>

        <MarqueeSong
          label={songLabel}
          version={map.version}
          href={map.url || site.urls.osuBeatmap(map.beatmapId)}
        />
        <div className="mp-card__sub">
          <span>谱师：{map.creator || "-"}</span>
          <span>BID：{map.beatmapId}</span>
        </div>

        <div className="mp-card__stats">
          {stats.map((cell) => (
            <div key={cell.label} className="mp-card__stat">
              <span>{cell.label}</span>
              <strong style={cell.color ? { color: cell.color } : undefined}>{cell.value}</strong>
            </div>
          ))}
        </div>

        <div className="mp-card__selector">
          <UserAvatar
            src={
              map.selectedByAvatar ||
              (map.selectedBy ? site.urls.osuAvatar(map.selectedBy) : null)
            }
            size={22}
            alt={selector}
          />
          <span title={selector}>选图人：{selector}</span>
        </div>

        {map.comment && (
          <div className="mp-card__note" title={map.comment}>
            备注：{map.comment}
          </div>
        )}

        {comments.length > 0 && (
          <div className="mp-card__comments">
            {comments.slice(0, 2).map((comment) => (
              <button
                key={comment.id}
                type="button"
                className="mp-comment-preview"
                title={`${comment.username}：${comment.comment}`}
                onClick={onComments}
              >
                <strong>{comment.username}</strong>：{comment.comment}
              </button>
            ))}
            {comments.length > 2 && (
              <span className="mp-comment-more">还有 {comments.length - 2} 条…</span>
            )}
          </div>
        )}

        <div className="mp-card__actions">
          <button type="button" className="xp-btn xp-btn--small" disabled={disabled} onClick={onEdit}>
            编辑
          </button>
          <button
            type="button"
            className="xp-btn xp-btn--small"
            disabled={disabled}
            onClick={onTogglePadding}
          >
            {map.padding ? "取消测图" : "标为测图"}
          </button>
          <button
            type="button"
            className="xp-btn xp-btn--small"
            disabled={disabled}
            onClick={onToggleApproved}
          >
            {map.approved ? "取消通过" : "通过"}
          </button>
          <button
            type="button"
            className="xp-btn xp-btn--small"
            disabled={disabled}
            onClick={onComments}
          >
            {`评论${comments.length > 0 ? ` (${comments.length})` : ""}`}
          </button>
          <button
            type="button"
            className="xp-btn xp-btn--small"
            disabled={disabled}
            onClick={onDelete}
          >
            删除
          </button>
        </div>
      </div>
    </article>
  );
}
