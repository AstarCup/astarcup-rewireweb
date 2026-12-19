import { modIconUrl } from "@/lib/modMeta";

/** osu! 官方 MOD 图标（public/mod-icons） */
export default function ModIcon({
  acronym,
  size = 18,
  tinted = false,
}: {
  acronym: string;
  size?: number;
  /** 用 currentColor 着色（放在彩色 MOD 徽章上时使用） */
  tinted?: boolean;
}) {
  const src = modIconUrl(acronym);
  if (!src) return null;
  if (tinted) {
    return (
      <span
        className="mp-mod-icon mp-mod-icon--mask"
        style={{
          width: size,
          height: size,
          WebkitMaskImage: `url("${src}")`,
          maskImage: `url("${src}")`,
        }}
        aria-hidden="true"
      />
    );
  }
  return (
    <img
      className="mp-mod-icon"
      src={src}
      style={{ height: size }}
      alt=""
      loading="lazy"
      draggable={false}
    />
  );
}
