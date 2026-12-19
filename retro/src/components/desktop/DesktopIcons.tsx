import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { XpIcon } from "@/components/icons/XpIcon";
import { DESKTOP_ICON_APPS, APPS, useLauncher } from "@/lib/app-registry";
import {
  autoLayoutPositions,
  ICON_HEIGHT,
  ICON_WIDTH,
  type IconPosition,
} from "@/lib/desktop-icons";
import { clamp } from "@/lib/format";
import { useWindowManager } from "@/lib/window-manager";

interface DragState {
  id: string;
  pointerId: number;
  startX: number;
  startY: number;
  origX: number;
  origY: number;
  moved: boolean;
}

export default function DesktopIcons({
  positions,
  onMoveIcon,
  onIconMenu,
}: {
  positions: Record<string, IconPosition>;
  onMoveIcon: (id: string, pos: IconPosition) => void;
  onIconMenu: (id: string, x: number, y: number) => void;
}) {
  const { workspace } = useWindowManager();
  const { openApp } = useLauncher();
  const [selected, setSelected] = useState<string | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const suppressClickRef = useRef(false);

  const defaults = useMemo(
    () => autoLayoutPositions(DESKTOP_ICON_APPS, workspace.width, workspace.height),
    [workspace.width, workspace.height],
  );

  // 点桌面空白/窗口/任务栏时取消图标选中
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest?.(".dicon")) setSelected(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  const positionOf = (id: string): IconPosition => {
    const p = positions[id] ?? defaults[id] ?? { x: 10, y: 10 };
    return {
      x: clamp(p.x, 0, Math.max(0, workspace.width - ICON_WIDTH)),
      y: clamp(p.y, 0, Math.max(0, workspace.height - ICON_HEIGHT)),
    };
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>, id: string) => {
    if (e.button !== 0) return;
    const pos = positionOf(id);
    setSelected(id);
    dragRef.current = {
      id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    d.moved = true;
    onMoveIcon(d.id, {
      x: clamp(d.origX + dx, 0, Math.max(0, workspace.width - ICON_WIDTH)),
      y: clamp(d.origY + dy, 0, Math.max(0, workspace.height - ICON_HEIGHT)),
    });
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d) return;
    if (d.moved) {
      // 拖动后紧接着的 click 不应改变选中/触发打开
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    }
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div className="dicons">
      {DESKTOP_ICON_APPS.map((id) => {
        const def = APPS[id];
        if (!def) return null;
        const pos = positionOf(id);
        const label = def.label ?? def.title;
        const shortcut = id !== "mycomputer" && id !== "recycle";
        return (
          <button
            key={id}
            type="button"
            className={`dicon ${shortcut ? "dicon--shortcut" : ""} ${
              selected === id ? "is-selected" : ""
            }`}
            style={{ left: pos.x, top: pos.y, width: ICON_WIDTH }}
            title={label}
            aria-label={label}
            onPointerDown={(e) => onPointerDown(e, id)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setSelected(id);
              onIconMenu(id, e.clientX, e.clientY);
            }}
            onClick={() => {
              if (suppressClickRef.current) return;
              setSelected(id);
            }}
            onDoubleClick={() => {
              if (suppressClickRef.current) return;
              openApp(id);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") openApp(id);
            }}
          >
            <span className="dicon__glyph">
              <XpIcon name={def.icon} size={48} />
            </span>
            <span className="dicon__label">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
