import { XpIcon } from "@/components/icons/XpIcon";
import { useSystem } from "@/lib/system";

export default function ShutdownScreen() {
  const { phase, wake, restart } = useSystem();

  if (phase === "standby") {
    return (
      <div className="shutdown-screen shutdown-screen--standby" onClick={wake}>
        <div className="shutdown-screen__inner">
          <XpIcon name="standby" size={64} />
          <h1>正在待机…</h1>
        </div>
      </div>
    );
  }

  return (
    <div className="shutdown-screen">
      <div className="shutdown-screen__inner">
        <XpIcon name="shutdown" size={64} />
        <h1>现在可以安全地关闭计算机了。</h1>
        <button type="button" className="xp-btn" onClick={restart}>
          重新启动
        </button>
      </div>
    </div>
  );
}
