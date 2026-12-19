import Desktop from "@/components/desktop/Desktop";
import { LauncherProvider } from "@/lib/app-registry";
import { SystemProvider } from "@/lib/system";
import { WindowManagerProvider } from "@/lib/window-manager";

export default function App() {
  return (
    <SystemProvider>
      <WindowManagerProvider>
        <LauncherProvider>
          <Desktop />
        </LauncherProvider>
      </WindowManagerProvider>
    </SystemProvider>
  );
}
