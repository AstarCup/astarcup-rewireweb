import { XpIcon, type XpIconName } from "@/components/icons/XpIcon";
import type { AppProps } from "@/lib/app-registry";
import { useSystem } from "@/lib/system";
import { useWindowManager } from "@/lib/window-manager";

export default function ShutdownApp({ winId }: AppProps) {
  const { closeWindow } = useWindowManager();
  const { standby, shutdown, restart } = useSystem();

  const options: { key: string; label: string; hint: string; icon: XpIconName; run: () => void }[] =
    [
      { key: "standby", label: "待机", hint: "让计算机进入低功耗状态", icon: "standby", run: standby },
      { key: "shutdown", label: "关闭", hint: "安全地关闭计算机", icon: "shutdown", run: shutdown },
      { key: "restart", label: "重新启动", hint: "关闭后重新启动计算机", icon: "restart", run: restart },
    ];

  return (
    <div className="app shutdown-app">
      <div className="shutdown-head">
        <XpIcon name="shutdown" size={40} />
        <span>您想做什么？</span>
      </div>
      <div className="shutdown-options">
        {options.map((opt) => (
          <button
            key={opt.key}
            type="button"
            className="shutdown-option"
            title={opt.hint}
            onClick={() => {
              closeWindow(winId);
              opt.run();
            }}
          >
            <XpIcon name={opt.icon} size={44} />
            <span>{opt.label}</span>
          </button>
        ))}
      </div>
      <div className="dialog-buttons">
        <button type="button" className="xp-btn" onClick={() => closeWindow(winId)}>
          取消
        </button>
      </div>
    </div>
  );
}
