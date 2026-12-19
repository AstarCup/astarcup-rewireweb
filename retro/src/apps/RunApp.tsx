import { useState } from "react";
import { XpIcon } from "@/components/icons/XpIcon";
import { useLauncher, type AppProps } from "@/lib/app-registry";
import { useWindowManager } from "@/lib/window-manager";

/** 运行对话框支持的命令（大小写不敏感） */
const COMMANDS: Record<string, string> = {
  home: "home",
  ie: "home",
  iexplore: "home",
  browser: "home",
  news: "news",
  schedule: "schedule",
  players: "players",
  explorer: "mycomputer",
  mycomputer: "mycomputer",
  notepad: "notepad",
  control: "display",
  display: "display",
  winver: "about",
  about: "about",
  recycle: "recycle",
  "记事本": "notepad",
  "我的电脑": "mycomputer",
  "资讯": "news",
  "赛程": "schedule",
  "选手": "players",
  "回收站": "recycle",
};

type Resolved =
  | { kind: "app"; id: string }
  | { kind: "url"; url: string }
  | { kind: "unknown" };

function resolve(raw: string): Resolved {
  const value = raw.trim();
  if (!value) return { kind: "unknown" };
  if (/^https?:\/\//i.test(value)) return { kind: "url", url: value };
  if (/^www\./i.test(value)) return { kind: "url", url: `https://${value}` };
  const app = COMMANDS[value.toLowerCase()];
  if (app) return { kind: "app", id: app };
  return { kind: "unknown" };
}

export default function RunApp({ winId }: AppProps) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { openApp } = useLauncher();
  const { closeWindow } = useWindowManager();

  const submit = () => {
    const target = resolve(value);
    if (target.kind === "app") {
      openApp(target.id);
      closeWindow(winId);
      return;
    }
    if (target.kind === "url") {
      window.open(target.url, "_blank", "noopener,noreferrer");
      closeWindow(winId);
      return;
    }
    if (!value.trim()) {
      setError("请输入程序名、文件夹名、文档名或 Internet 资源。");
      return;
    }
    setError(
      `Windows 找不到文件 "${value.trim()}"。请确定文件名是否正确后，再试一次。`,
    );
  };

  return (
    <div className="app run-app">
      <div className="run-intro">
        <XpIcon name="run" size={40} />
        <p>
          键入程序、文件夹、文档或 Internet 资源的名称，Windows 将为您打开它。
        </p>
      </div>
      <form
        className="run-form"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label htmlFor="run-input" className="run-label">
          打开(O):
        </label>
        <input
          id="run-input"
          className="xp-input run-input"
          autoFocus
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError(null);
          }}
        />
        {error && (
          <div className="run-error" role="alert">
            {error}
          </div>
        )}
        <div className="dialog-buttons">
          <button type="submit" className="xp-btn xp-btn--primary">
            确定
          </button>
          <button type="button" className="xp-btn" onClick={() => closeWindow(winId)}>
            取消
          </button>
          <button type="button" className="xp-btn" disabled>
            浏览(B)…
          </button>
        </div>
      </form>
    </div>
  );
}
