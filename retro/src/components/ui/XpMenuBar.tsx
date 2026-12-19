import { useEffect, useRef, useState } from "react";

export interface XpMenuItem {
  label: string;
  shortcut?: string;
  disabled?: boolean;
  checked?: boolean;
  onClick?: () => void;
}

export type XpMenuEntry = XpMenuItem | "separator";

export interface XpMenu {
  label: string;
  items: XpMenuEntry[];
}

/**
 * Windows XP 风格菜单栏：点击展开、打开状态下悬停切换菜单、点击外部或 Esc 关闭。
 * 只负责下拉交互，具体菜单项由各应用传入。
 */
export default function XpMenuBar({
  menus,
  label = "应用菜单",
}: {
  menus: XpMenu[];
  label?: string;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    if (open === null) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className="xp-menubar" role="menubar" aria-label={label} ref={rootRef}>
      {menus.map((menu, index) => {
        const expanded = open === index;
        return (
          <div
            key={menu.label}
            className="xp-menubar__menu"
            onPointerEnter={() => {
              if (open !== null) setOpen(index);
            }}
          >
            <button
              type="button"
              className={`xp-menubar__trigger${expanded ? " is-open" : ""}`}
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={expanded}
              onClick={() => setOpen(expanded ? null : index)}
            >
              {menu.label}
            </button>
            {expanded && (
              <div className="xp-menu-dropdown" role="menu" aria-label={menu.label}>
                {menu.items.map((entry, itemIndex) => {
                  if (entry === "separator") {
                    return (
                      <div
                        key={`sep-${itemIndex}`}
                        className="xp-menu-dropdown__sep"
                        role="separator"
                      />
                    );
                  }
                  return (
                    <button
                      key={entry.label}
                      type="button"
                      className="xp-menu-dropdown__item"
                      disabled={entry.disabled}
                      role={entry.checked === undefined ? "menuitem" : "menuitemcheckbox"}
                      aria-checked={
                        entry.checked === undefined ? undefined : entry.checked
                      }
                      onClick={() => {
                        setOpen(null);
                        entry.onClick?.();
                      }}
                    >
                      <span className="xp-menu-dropdown__check" aria-hidden="true">
                        {entry.checked ? "✓" : ""}
                      </span>
                      <span className="xp-menu-dropdown__label">{entry.label}</span>
                      {entry.shortcut && (
                        <span className="xp-menu-dropdown__shortcut">{entry.shortcut}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
