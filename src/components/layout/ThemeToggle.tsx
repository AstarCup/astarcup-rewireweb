import { useEffect } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { useStoredState } from "@/hooks/useStoredState";

/** 隐私模式 / 沙箱下 localStorage 可能不可用，失败时回退内存状态 */
const themeStorage = (() => {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
})();

export default function ThemeToggle({
  borderless = false,
  className,
}: {
  borderless?: boolean;
  className?: string;
}) {
  // index.html 在首帧前已按 localStorage 的 "theme" 设置 html.dark：
  // 以 DOM 类作为初始值可保持原行为，持久化仍使用同一个 key 与 "dark"/"light" 取值。
  const [theme, setTheme] = useStoredState<"light" | "dark">(
    "theme",
    document.documentElement.classList.contains("dark") ? "dark" : "light",
    { storage: themeStorage },
  );
  const dark = theme === "dark";

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    // 同步沉浸式状态栏 / 地址栏颜色，跟随应用主题（亮 #fdf6ee / 暗 #17130e）
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", dark ? "#17130e" : "#fdf6ee");
  }, [dark]);

  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={dark ? "切换到浅色模式" : "切换到深色模式"}
      title={dark ? "切换到浅色模式" : "切换到深色模式"}
      className={cn(
        "grid place-items-center rounded-[5px_5px_14px_5px] text-(--pc-slate) transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200 hover:-translate-y-0.5 hover:border-pc-primary hover:text-(--pc-ink)",
        borderless
          ? "h-11 w-11"
          : "h-10 w-10 border-2 border-(--pc-border) bg-(--pc-white) shadow-[2px_2px_0px_rgba(0,0,0,0.06)]",
        className,
      )}
    >
      {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}
