import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import { PAGE_SWAP_EVENT } from "@/components/layout/PageTransition";

/** 用户滚动手势；恢复历史滚动位置期间一旦出现，就让位给用户 */
const SCROLL_KEYS = new Set(["PageDown", "PageUp", "Home", "End", "ArrowDown", "ArrowUp", " "]);
/** 首屏内容/接口尚未加载完时，最多等待内容撑开的时间 */
const RESTORE_TIMEOUT_MS = 3000;

/**
 * 路由切换后的滚动与焦点管理：
 * - 新导航（PUSH / REPLACE）：等页面转场真正换页后回到顶部；
 * - 历史前进/后退（POP）：按 history entry 恢复离开时的滚动位置；
 * - 恢复滚动位置时若目标页面还在加载数据，会短暂等待内容高度足够，再恢复；
 * - 内容换页后把焦点移到 <main>，方便键盘/读屏用户直接进入新页面。
 */
export default function ScrollToTop() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const locationRef = useRef(location);
  locationRef.current = location;
  const navigationTypeRef = useRef(navigationType);
  navigationTypeRef.current = navigationType;

  /** 上一次真正被替换上屏的路由；首屏 loading 揭幕不算一次页面切换 */
  const lastPathRef = useRef(location.pathname);
  const displayedKeyRef = useRef(location.key);
  const displayedPathRef = useRef(location.pathname);
  const initializedRef = useRef(false);
  const transitioningRef = useRef(false);
  const pendingTargetYRef = useRef<number | null>(null);
  const positionsRef = useRef(new Map<string, number>());
  const cancelRestoreRef = useRef<(() => void) | null>(null);

  const cancelRestore = useCallback(() => {
    cancelRestoreRef.current?.();
    cancelRestoreRef.current = null;
  }, []);

  /** 恢复 targetY；若新页面内容尚未撑开，则短暂等待后再滚动 */
  const startRestore = useCallback(
    (targetY: number) => {
      cancelRestore();
      const target = Math.max(0, targetY);
      if (target === 0) {
        window.scrollTo({ top: 0, behavior: "auto" });
        return;
      }

      let timer = 0;
      let finished = false;
      const startedAt = performance.now();
      const onUserInput = (event: Event) => {
        if (event.type === "keydown" && !SCROLL_KEYS.has((event as KeyboardEvent).key)) return;
        cancel();
      };
      const cancel = () => {
        if (finished) return;
        finished = true;
        window.clearTimeout(timer);
        window.removeEventListener("wheel", onUserInput);
        window.removeEventListener("touchstart", onUserInput);
        window.removeEventListener("pointerdown", onUserInput);
        window.removeEventListener("keydown", onUserInput);
        if (cancelRestoreRef.current === cancel) cancelRestoreRef.current = null;
      };
      cancelRestoreRef.current = cancel;
      window.addEventListener("wheel", onUserInput, { passive: true });
      window.addEventListener("touchstart", onUserInput, { passive: true });
      window.addEventListener("pointerdown", onUserInput, { passive: true });
      window.addEventListener("keydown", onUserInput, { passive: true });

      const tick = () => {
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        if (maxScroll >= target || performance.now() - startedAt > RESTORE_TIMEOUT_MS) {
          window.scrollTo({ top: Math.min(target, maxScroll), behavior: "auto" });
          cancel();
          return;
        }
        timer = window.setTimeout(tick, 80);
      };
      tick();
    },
    [cancelRestore],
  );

  /** 页面内容已完成换页：同步当前历史条目的 key，并执行待处理的滚动目标 */
  const applySwap = useCallback(() => {
    transitioningRef.current = false;
    const current = locationRef.current;
    displayedKeyRef.current = current.key;
    displayedPathRef.current = current.pathname;
    const targetY = pendingTargetYRef.current;
    pendingTargetYRef.current = null;
    if (targetY !== null) startRestore(targetY);
  }, [startRestore]);

  // 用 History API 手动管理滚动，避免浏览器在内容尚未换页时自行恢复。
  useEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    return () => {
      window.history.scrollRestoration = previous;
      cancelRestore();
    };
  }, [cancelRestore]);

  // 持续记录每个 history entry 离开时的滚动位置。
  useEffect(() => {
    const onScroll = () => {
      if (transitioningRef.current) return;
      positionsRef.current.set(displayedKeyRef.current, window.scrollY);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // 路由变化：冻结旧条目的位置，确定新条目的滚动目标，等换页后再执行。
  useLayoutEffect(() => {
    if (!initializedRef.current) {
      initializedRef.current = true;
      return;
    }
    if (location.key === displayedKeyRef.current) return;
    // 同路径的常规导航不会触发 PageTransition；先把现有行为保持为“不滚回顶部”。
    if (!transitioningRef.current && location.pathname === displayedPathRef.current) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reducedMotion) {
      // 转场前记录当前页面的最后位置；reduced-motion 下内容可能已同步换页，
      // 此时应保留滚动监听器此前保存的值，避免读到换页后的截断位置。
      positionsRef.current.set(displayedKeyRef.current, window.scrollY);
    }
    const targetY =
      navigationTypeRef.current === "POP" ? (positionsRef.current.get(location.key) ?? 0) : 0;
    pendingTargetYRef.current = targetY;
    transitioningRef.current = true;
    cancelRestore();
    // 关闭动效时 PageTransition 已同步换页，直接在这里处理。
    if (reducedMotion) applySwap();
  }, [location.key, location.pathname, applySwap, cancelRestore]);

  useEffect(() => {
    const onSwap = () => {
      if (transitioningRef.current) applySwap();

      const pathname = locationRef.current.pathname;
      if (pathname === lastPathRef.current) return;
      lastPathRef.current = pathname;
      // 路由真正切换上屏后再把焦点移到主内容，便于键盘/读屏用户直接进入新页面；
      // 首屏 loading 揭幕、同路径跳转不抢焦点。
      window.requestAnimationFrame(() => {
        document.querySelector<HTMLElement>("main")?.focus({ preventScroll: true });
      });
    };
    window.addEventListener(PAGE_SWAP_EVENT, onSwap);
    return () => window.removeEventListener(PAGE_SWAP_EVENT, onSwap);
  }, [applySwap]);

  return null;
}
