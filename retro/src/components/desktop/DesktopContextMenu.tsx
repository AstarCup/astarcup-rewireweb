import type { PointerEvent as ReactPointerEvent } from "react";

export default function DesktopContextMenu({
  x,
  y,
  onArrange,
  onRefresh,
  onOpenDisplay,
}: {
  x: number;
  y: number;
  onArrange: () => void;
  onRefresh: () => void;
  onOpenDisplay: () => void;
}) {
  const stop = (e: ReactPointerEvent) => e.stopPropagation();

  return (
    <div
      className="contextmenu"
      role="menu"
      style={{ left: x, top: y }}
      onPointerDown={stop}
      onContextMenu={(e) => e.preventDefault()}
    >
      <button type="button" className="contextmenu__item" onClick={onArrange} role="menuitem">
        <span className="contextmenu__check" aria-hidden="true" />
        排列图标(I)
      </button>
      <button type="button" className="contextmenu__item" onClick={onRefresh} role="menuitem">
        <span className="contextmenu__check" aria-hidden="true" />
        刷新(E)
      </button>
      <div className="contextmenu__sep" role="separator" />
      <button type="button" className="contextmenu__item" onClick={onOpenDisplay} role="menuitem">
        <span className="contextmenu__check" aria-hidden="true" />
        属性(R)
      </button>
    </div>
  );
}
