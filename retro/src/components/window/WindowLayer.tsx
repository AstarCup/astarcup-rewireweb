import { useWindowManager } from "@/lib/window-manager";
import WindowFrame from "@/components/window/WindowFrame";

export default function WindowLayer() {
  const { windows } = useWindowManager();
  return (
    <div className="window-layer">
      {windows
        .filter((w) => !w.minimized)
        .map((w) => (
          <WindowFrame key={w.id} win={w} />
        ))}
    </div>
  );
}
