import { useEffect, useState } from "react";
import { Download, PlusSquare, Share2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const DISMISS_KEY = "pwa-install-dismissed";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIOS(): boolean {
  const ua = window.navigator.userAgent;
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

/**
 * 移动端「安装为应用」入口。
 * - Chrome / Edge：接管 beforeinstallprompt，点击后弹原生安装框
 * - iOS Safari：没有原生安装 API，展示「分享 → 添加到主屏幕」引导
 * - 已经以独立模式启动、或用户选择不再提示时，不再显示
 */
export default function InstallApp() {
  const isMobile = useIsMobile();
  const [standalone, setStandalone] = useState(isStandalone);
  const [ios] = useState(isIOS);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return window.localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [deferredPrompt, setDeferredPrompt] = useState<InstallPromptEvent | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setStandalone(true);
      setDeferredPrompt(null);
    };
    const onDisplayModeChange = () => setStandalone(isStandalone());

    const displayMode = window.matchMedia("(display-mode: standalone)");
    displayMode.addEventListener("change", onDisplayModeChange);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      displayMode.removeEventListener("change", onDisplayModeChange);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // localStorage 不可用时仅本次会话隐藏
    }
    setDismissed(true);
    setGuideOpen(false);
  };

  const install = async () => {
    if (!deferredPrompt) {
      setGuideOpen(true);
      return;
    }
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    if (choice.outcome === "accepted") setStandalone(true);
    else setDismissed(true);
  };

  if (!isMobile || standalone || dismissed || (!deferredPrompt && !ios)) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => void install()}
        aria-label="安装为应用"
        className={cn(
          "fixed bottom-[calc(env(safe-area-inset-bottom)+1.25rem)] left-[max(1rem,env(safe-area-inset-left))] z-40",
          "flex items-center gap-2 rounded-full border-2 border-(--pc-border) bg-(--pc-white) px-3.5 py-2",
          "text-xs font-bold text-(--pc-ink) shadow-[3px_3px_0px_rgba(0,0,0,0.12)]",
          "transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_rgba(0,0,0,0.14)] active:translate-y-0",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pc-primary/40",
        )}
      >
        <Download className="h-4 w-4 text-pc-primary" strokeWidth={2.5} />
        安装应用
      </button>

      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>添加到主屏幕</DialogTitle>
            <DialogDescription>
              添加后会像 App 一样全屏打开，没有浏览器地址栏。
            </DialogDescription>
          </DialogHeader>
          <ol className="space-y-3 text-sm text-(--pc-ink)">
            <li className="flex items-start gap-2">
              <Share2 className="mt-0.5 h-4 w-4 shrink-0 text-pc-primary" />
              点击浏览器底部的「分享」按钮
            </li>
            <li className="flex items-start gap-2">
              <PlusSquare className="mt-0.5 h-4 w-4 shrink-0 text-pc-primary" />
              选择「添加到主屏幕」
            </li>
            <li className="flex items-start gap-2">
              <Download className="mt-0.5 h-4 w-4 shrink-0 text-pc-primary" />
              确认后，从桌面图标打开即可全屏使用
            </li>
          </ol>
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={dismiss}>
              不再提示
            </Button>
            <Button size="sm" onClick={() => setGuideOpen(false)}>
              知道了
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
