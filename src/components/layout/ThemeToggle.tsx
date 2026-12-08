import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

export default function ThemeToggle({ borderless = false }: { borderless?: boolean }) {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    // 同步沉浸式状态栏 / 地址栏颜色，跟随应用主题（亮 #fdf6ee / 暗 #17130e）
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", dark ? "#17130e" : "#fdf6ee");
    try {
      localStorage.setItem("theme", dark ? "dark" : "light");
    } catch {
      /* ignore */
    }
  }, [dark]);

  return (
    <button
      onClick={() => setDark((d) => !d)}
      aria-label="切换深色模式"
      className={cn(
        "grid place-items-center rounded-xl text-(--pc-slate) transition-all duration-200 hover:-translate-y-0.5 hover:text-(--pc-ink)",
        borderless
          ? "h-11 w-11"
          : "h-10 w-10 border-2 border-(--pc-border) bg-(--pc-white) shadow-[2px_2px_0px_rgba(0,0,0,0.06)]",
      )}
    >
      {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}
