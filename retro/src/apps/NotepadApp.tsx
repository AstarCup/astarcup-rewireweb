import { useEffect, useRef, useState } from "react";
import XpMenuBar, { type XpMenu } from "@/components/ui/XpMenuBar";
import { useLauncher, type AppProps } from "@/lib/app-registry";
import { useWindowManager } from "@/lib/window-manager";

const STORAGE_KEY = "astarcup-retro:notepad";

function loadText(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export default function NotepadApp({ winId }: AppProps) {
  const { closeWindow } = useWindowManager();
  const { openApp } = useLauncher();
  const [text, setText] = useState(loadText);
  const [wrap, setWrap] = useState(true);
  const [showStatus, setShowStatus] = useState(true);
  const [confirmNew, setConfirmNew] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [hasSelection, setHasSelection] = useState(false);
  const areaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, text);
    } catch {
      // 隐私模式下写不进去也不影响编辑
    }
  }, [text]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 2400);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!confirmNew) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setConfirmNew(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmNew]);

  const focusArea = (start?: number, end?: number) => {
    window.requestAnimationFrame(() => {
      const area = areaRef.current;
      if (!area) return;
      area.focus();
      if (start !== undefined) {
        area.setSelectionRange(start, end ?? start);
      }
    });
  };

  const replaceSelection = (insert: string) => {
    const area = areaRef.current;
    if (!area) return;
    const start = area.selectionStart ?? text.length;
    const end = area.selectionEnd ?? text.length;
    setText(text.slice(0, start) + insert + text.slice(end));
    setHasSelection(false);
    focusArea(start + insert.length);
  };

  const selectedText = (): string => {
    const area = areaRef.current;
    if (!area) return "";
    return text.slice(area.selectionStart, area.selectionEnd);
  };

  const requestNew = () => {
    if (text.length === 0) {
      focusArea(0);
      return;
    }
    setConfirmNew(true);
  };

  const newDocument = () => {
    setText("");
    setConfirmNew(false);
    setHasSelection(false);
    setNotice("已新建空白文档");
    focusArea(0);
  };

  const cut = async () => {
    const value = selectedText();
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      replaceSelection("");
    } catch {
      setNotice("剪切失败：无法访问剪贴板");
    }
  };

  const copy = async () => {
    const value = selectedText();
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setNotice("已复制");
    } catch {
      setNotice("复制失败：无法访问剪贴板");
    }
  };

  const paste = async () => {
    try {
      const value = await navigator.clipboard.readText();
      if (value) replaceSelection(value);
    } catch {
      setNotice("粘贴失败：浏览器未允许读取剪贴板");
    }
  };

  const menus: XpMenu[] = [
    {
      label: "文件(F)",
      items: [
        { label: "新建(N)", shortcut: "Ctrl+N", onClick: requestNew },
        "separator",
        { label: "退出(X)", shortcut: "Alt+F4", onClick: () => closeWindow(winId) },
      ],
    },
    {
      label: "编辑(E)",
      items: [
        {
          label: "全选(A)",
          shortcut: "Ctrl+A",
          onClick: () => {
            areaRef.current?.select();
            setHasSelection(true);
          },
        },
        "separator",
        {
          label: "剪切(T)",
          shortcut: "Ctrl+X",
          disabled: !hasSelection,
          onClick: () => void cut(),
        },
        {
          label: "复制(C)",
          shortcut: "Ctrl+C",
          disabled: !hasSelection,
          onClick: () => void copy(),
        },
        { label: "粘贴(P)", shortcut: "Ctrl+V", onClick: () => void paste() },
        "separator",
        {
          label: "删除(L)",
          shortcut: "Del",
          disabled: !hasSelection,
          onClick: () => replaceSelection(""),
        },
      ],
    },
    {
      label: "格式(O)",
      items: [
        {
          label: "自动换行(W)",
          checked: wrap,
          onClick: () => setWrap((value) => !value),
        },
      ],
    },
    {
      label: "查看(V)",
      items: [
        {
          label: "状态栏(S)",
          checked: showStatus,
          onClick: () => setShowStatus((value) => !value),
        },
      ],
    },
    {
      label: "帮助(H)",
      items: [{ label: "关于记事本", onClick: () => openApp("about") }],
    },
  ];

  return (
    <div className="app notepad-app">
      <XpMenuBar menus={menus} label="记事本菜单" />
      {confirmNew && (
        <div className="notepad__confirm" role="alert">
          <span>新建文档会清空当前内容，且无法恢复。</span>
          <button type="button" className="xp-btn xp-btn--small" onClick={newDocument}>
            确定
          </button>
          <button
            type="button"
            className="xp-btn xp-btn--small"
            onClick={() => setConfirmNew(false)}
          >
            取消
          </button>
        </div>
      )}
      <textarea
        ref={areaRef}
        className={`notepad__area${wrap ? "" : " notepad__area--nowrap"}`}
        value={text}
        wrap={wrap ? "soft" : "off"}
        onChange={(e) => setText(e.target.value)}
        onSelect={(e) => {
          const area = e.currentTarget;
          setHasSelection(area.selectionStart !== area.selectionEnd);
        }}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "n") {
            e.preventDefault();
            requestNew();
          }
        }}
        spellCheck={false}
        aria-label="记事本内容"
      />
      {showStatus && (
        <div className="notepad__status">
          {notice && <span className="notepad__notice">{notice}</span>}
          <span className="notepad__count">
            字符数：{text.length} · 行数：{text ? text.split("\n").length : 0}
          </span>
        </div>
      )}
    </div>
  );
}
