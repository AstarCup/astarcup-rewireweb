import type { ReactNode } from "react";
import Logo from "@/components/layout/Logo";

/** 登录 / 绑定类页面的统一纸艺外框：大 Logo + 两侧纸片与描边底字 */
export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate overflow-hidden bg-(--pc-paper)">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <span className="absolute top-8 -left-12 h-44 w-56 -rotate-6 rounded-[18px_18px_44px_18px] bg-pc-yellow/20" />
        <span className="absolute top-24 -right-10 h-48 w-48 rotate-12 rounded-[16px_16px_48px_16px] bg-pc-teal/20" />
        <span className="absolute bottom-4 left-[8%] hidden h-28 w-36 rotate-3 rounded-[12px_12px_32px_12px] bg-pc-blue/15 md:block" />
        <span
          className="absolute top-1/2 left-1/2 hidden -translate-x-1/2 -translate-y-1/2 font-display text-[11rem] leading-none font-black tracking-tighter text-transparent opacity-50 select-none md:block"
          style={{ WebkitTextStroke: "2px var(--pc-border)" }}
        >
          ASTAR
        </span>
      </div>
      <div className="relative mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-10 md:px-8 md:py-16">
        <div className="mb-7 flex items-center gap-3">
          <Logo full className="h-14 w-auto -rotate-1" />
        </div>
        {children}
      </div>
    </div>
  );
}
