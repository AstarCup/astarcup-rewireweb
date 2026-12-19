import { useState } from "react";

/**
 * 赛季徽章：优先使用旧站 /assets/badge/{season}.svg 图片，加载失败时退回文字徽章。
 */
export default function SeasonBadge({
  season,
  label,
  className,
}: {
  season: string;
  label?: string | null;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const text = (label || season || "").toUpperCase();
  if (!season || failed) {
    return (
      <span className={className ? `xp-season-badge ${className}` : "xp-season-badge"} title={text}>
        {text}
      </span>
    );
  }
  return (
    <img
      className={className ? `xp-season-badge xp-season-badge--img ${className}` : "xp-season-badge xp-season-badge--img"}
      src={`/assets/badge/${season.toLowerCase()}.svg`}
      alt={text}
      title={text}
      loading="lazy"
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}
