import { useEffect } from "react";
import { XpIcon } from "@/components/icons/XpIcon";
import { useSystem } from "@/lib/system";

const BOOT_MS = 2100;

export default function BootScreen() {
  const { finishBoot } = useSystem();

  useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(finishBoot, reduced ? 250 : BOOT_MS);
    const onKey = () => finishBoot();
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [finishBoot]);

  return (
    <div
      className="boot-screen"
      role="status"
      aria-label="正在启动 AstarCup Retro"
      onClick={finishBoot}
    >
      <div className="boot-logo">
        <XpIcon name="flag" size={80} />
        <div className="boot-text">
          <span className="boot-text__microsoft">Microsoft</span>
          <span className="boot-text__windows">
            Windows<span>XP</span>
          </span>
          <span className="boot-text__edition">AstarCup Retro Edition</span>
        </div>
      </div>
      <div className="boot-progress" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
