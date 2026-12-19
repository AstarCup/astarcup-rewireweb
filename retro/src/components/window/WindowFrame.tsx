import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import { XpIcon } from "@/components/icons/XpIcon";
import { APPS } from "@/lib/app-registry";
import { clamp } from "@/lib/format";
import { useWindowManager, type WindowState } from "@/lib/window-manager";

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  origX: number;
  origY: number;
}

interface ResizeStart {
  pointerId: number;
  dir: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

const GRIP_DIRS = ["n", "e", "s", "w", "ne", "nw", "se", "sw"] as const;

function GlyphMin() {
  return (
    <svg viewBox="0 0 9 9" width="9" height="9" aria-hidden="true">
      <path d="M1.5 7.5h6" stroke="currentColor" strokeWidth="1.6" fill="none" />
    </svg>
  );
}

function GlyphMax({ restore }: { restore: boolean }) {
  return restore ? (
    <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
      <rect x="3.2" y="1.2" width="5.6" height="5.6" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="M1.6 3.6h5.2v5.2H1.6z" fill="none" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  ) : (
    <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
      <rect x="1.5" y="1.5" width="7" height="7" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M1.5 3.4h7" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

function GlyphClose() {
  return (
    <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
      <path
        d="M1.6 1.6l6.8 6.8M8.4 1.6L1.6 8.4"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

/**
 * 单个窗口：统一使用 Windows XP Luna 窗口外观。
 * 拖动/缩放用 Pointer Events + pointer capture，标题栏双击切换最大化。
 */
export default function WindowFrame({ win }: { win: WindowState }) {
  const wm = useWindowManager();
  const dragRef = useRef<DragState | null>(null);
  const resizeRef = useRef<ResizeStart | null>(null);

  const active = wm.activeId === win.id && !win.minimized;
  const bounds = win.maximized
    ? { x: 0, y: 0, width: wm.workspace.width, height: wm.workspace.height }
    : { x: win.x, y: win.y, width: win.width, height: win.height };

  const def = APPS[win.appId];
  const AppComponent = def?.component;

  const onTitlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button")) return;
    if (!active) wm.focusWindow(win.id);
    const ws = wm.workspace;
    let origX = win.x;
    let origY = win.y;
    if (win.maximized) {
      // XP 行为：拖动最大化窗口时先还原，并让光标保持在标题栏上的相对位置
      const ratio = clamp(e.clientX / Math.max(1, ws.width), 0.08, 0.92);
      origX = e.clientX - win.width * ratio;
      origY = Math.max(0, e.clientY - 15);
      wm.updateWindow(win.id, { maximized: false, x: origX, y: origY });
    }
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX,
      origY,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  };

  const onTitlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const ws = wm.workspace;
    const x = clamp(d.origX + e.clientX - d.startX, 80 - win.width, ws.width - 80);
    const y = clamp(d.origY + e.clientY - d.startY, 0, Math.max(0, ws.height - 30));
    wm.moveWindow(win.id, x, y);
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const onTitleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    if (win.maximizable) wm.toggleMaximize(win.id);
  };

  const beginResize = (e: ReactPointerEvent<HTMLDivElement>, dir: string) => {
    if (e.button !== 0 || win.maximized) return;
    e.stopPropagation();
    const handle = e.currentTarget;
    resizeRef.current = {
      pointerId: e.pointerId,
      dir,
      startX: e.clientX,
      startY: e.clientY,
      x: win.x,
      y: win.y,
      width: win.width,
      height: win.height,
    };
    const start = resizeRef.current;
    handle.setPointerCapture(e.pointerId);

    const onMove = (ev: PointerEvent) => {
      const cur = resizeRef.current;
      if (!cur || cur.pointerId !== ev.pointerId) return;
      const dx = ev.clientX - start.startX;
      const dy = ev.clientY - start.startY;
      let { x, y, width, height } = start;
      if (cur.dir.includes("e")) width = Math.max(win.minWidth, start.width + dx);
      if (cur.dir.includes("s")) height = Math.max(win.minHeight, start.height + dy);
      if (cur.dir.includes("w")) {
        width = Math.max(win.minWidth, start.width - dx);
        x = start.x + (start.width - width);
      }
      if (cur.dir.includes("n")) {
        height = Math.max(win.minHeight, start.height - dy);
        y = start.y + (start.height - height);
      }
      wm.resizeWindow(win.id, { x, y, width, height });
    };
    const onUp = (ev: PointerEvent) => {
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onUp);
      handle.removeEventListener("pointercancel", onUp);
      if (handle.hasPointerCapture(ev.pointerId)) handle.releasePointerCapture(ev.pointerId);
      resizeRef.current = null;
    };
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onUp);
    handle.addEventListener("pointercancel", onUp);
    e.preventDefault();
  };

  return (
    <div
      className={[
        "win",
        "win--luna",
        active ? "is-active" : "is-inactive",
        win.maximized ? "is-maximized" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={{
        left: bounds.x,
        top: bounds.y,
        width: bounds.width,
        height: bounds.height,
        zIndex: win.z,
      }}
      role="dialog"
      aria-label={win.title}
      onPointerDown={() => {
        if (!active) wm.focusWindow(win.id);
      }}
    >
      <div className="win__frame">
        <div
          className="win__titlebar"
          onPointerDown={onTitlePointerDown}
          onPointerMove={onTitlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onDoubleClick={onTitleDoubleClick}
        >
          <XpIcon
            name={win.icon}
            size={15}
            className="win__icon"
          />
          <span className="win__title">{win.title}</span>
          <div className="win__controls" onPointerDown={(e) => e.stopPropagation()}>
            {win.minimizable && (
              <button
                type="button"
                className="win__btn win__btn--min"
                aria-label="最小化"
                title="最小化"
                onClick={() => wm.minimizeWindow(win.id)}
              >
                <GlyphMin />
              </button>
            )}
            {win.maximizable && (
              <button
                type="button"
                className="win__btn win__btn--max"
                aria-label={win.maximized ? "还原" : "最大化"}
                title={win.maximized ? "还原" : "最大化"}
                onClick={() => wm.toggleMaximize(win.id)}
              >
                <GlyphMax restore={win.maximized} />
              </button>
            )}
            {win.closable && (
              <button
                type="button"
                className="win__btn win__btn--close"
                aria-label="关闭"
                title="关闭"
                onClick={() => wm.closeWindow(win.id)}
              >
                <GlyphClose />
              </button>
            )}
          </div>
        </div>
        <div className="win__content">
          {AppComponent ? <AppComponent winId={win.id} appProps={win.props} /> : null}
        </div>
      </div>

      {win.resizable &&
        !win.maximized &&
        GRIP_DIRS.map((dir) => (
          <div
            key={dir}
            className={`win__grip win__grip--${dir}`}
            onPointerDown={(e) => beginResize(e, dir)}
            aria-hidden="true"
          />
        ))}
    </div>
  );
}
