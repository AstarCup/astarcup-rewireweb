import { useEffect, useState } from "react";

/** matchMedia 响应式状态的单一实现（dialog / sidebar 等共用） */
export function useMediaQuery(breakpoint: number): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const onChange = () => setMatches(window.innerWidth < breakpoint);
    onChange();
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [breakpoint]);
  return matches;
}

export function useIsMobile(breakpoint = 768): boolean {
  return useMediaQuery(breakpoint);
}
