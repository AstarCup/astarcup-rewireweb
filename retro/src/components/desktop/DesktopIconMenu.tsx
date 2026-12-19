import type { PointerEvent as ReactPointerEvent } from "react";

export default function DesktopIconMenu({
  x,
  y,
  onOpen,
  onArrange,
  onRefresh,
}: {
  x: number;
  y: number;
  onOpen: () => void;
  onArrange: () => void;
  onRefresh: () => void;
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
      <button
        type="button"
        className="contextmenu__item contextmenu__item--default"
        onClick={onOpen}
        role="menuitem"
      >
        <span className="contextmenu__check" aria-hidden="true" />
        打开(O)
      </button>
      <div className="contextmenu__sep" role="separator" />
      <button type="button" className="contextmenu__item" onClick={onArrange} role="menuitem">
        <span className="contextmenu__check" aria-hidden="true" />
        排列图标(I)
      </button>
      <button type="button" className="contextmenu__item" onClick={onRefresh} role="menuitem">
        <span className="contextmenu__check" aria-hidden="true" />
        刷新(E)
      </button>
    </div>
  );
}
