import { useEffect, useMemo, useRef, useState } from "react";
import { EMOJI_PACKS } from "@/lib/emoji-data";
import { renderMarkdown } from "@/lib/markdown";

interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

const ALL_PACKS = "__all__";

function ToolButton({
  label,
  title,
  onClick,
}: {
  label: string;
  title: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="md-editor__tool"
      title={title}
      aria-label={title}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

/** 资讯 / 规则共用的轻量 Markdown 编辑器：工具栏 + 源码 + 实时预览。 */
export default function MarkdownEditor({
  value,
  onChange,
  placeholder,
}: MarkdownEditorProps) {
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const emojiWrapRef = useRef<HTMLDivElement>(null);
  const imageWrapRef = useRef<HTMLDivElement>(null);
  const pendingSelection = useRef<{ start: number; end: number } | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [emojiPackId, setEmojiPackId] = useState(EMOJI_PACKS[0]?.id ?? ALL_PACKS);
  const [imageOpen, setImageOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const html = useMemo(() => renderMarkdown(value), [value]);

  useEffect(() => {
    const pending = pendingSelection.current;
    if (!pending) return;
    pendingSelection.current = null;
    const area = areaRef.current;
    if (!area) return;
    area.focus();
    area.setSelectionRange(pending.start, pending.end);
  }, [value]);

  useEffect(() => {
    if (!emojiOpen && !imageOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (emojiOpen && !emojiWrapRef.current?.contains(target)) setEmojiOpen(false);
      if (imageOpen && !imageWrapRef.current?.contains(target)) setImageOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setEmojiOpen(false);
        setImageOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [emojiOpen, imageOpen]);

  const selection = () => {
    const area = areaRef.current;
    return {
      start: area?.selectionStart ?? value.length,
      end: area?.selectionEnd ?? value.length,
    };
  };

  const replaceRange = (
    start: number,
    end: number,
    text: string,
    selStart: number,
    selEnd: number,
  ) => {
    const next = value.slice(0, start) + text + value.slice(end);
    if (next === value) return;
    pendingSelection.current = { start: selStart, end: selEnd };
    onChange(next);
  };

  const wrapInline = (marker: string, placeholderText: string) => {
    const { start, end } = selection();
    const selected = value.slice(start, end);
    const inner = selected || placeholderText;
    const innerStart = start + marker.length;
    replaceRange(
      start,
      end,
      `${marker}${inner}${marker}`,
      innerStart,
      innerStart + inner.length,
    );
  };

  const insertLink = () => {
    const { start, end } = selection();
    const label = value.slice(start, end) || "链接文字";
    const url = "https://";
    const urlStart = start + label.length + 3;
    replaceRange(
      start,
      end,
      `[${label}](${url})`,
      urlStart,
      urlStart + url.length,
    );
  };

  /** 对当前选择覆盖的整行做变换。 */
  const blockLines = (transform: (lines: string[]) => string[]) => {
    const { start, end } = selection();
    const lineStart = value.lastIndexOf("\n", start - 1) + 1;
    const nextBreak = value.indexOf("\n", end);
    const lineEnd = nextBreak === -1 ? value.length : nextBreak;
    const block = value.slice(lineStart, lineEnd);
    const nextBlock = transform(block.split("\n")).join("\n");
    const collapsed = start === end;
    const caret = lineStart + nextBlock.length;
    replaceRange(
      lineStart,
      lineEnd,
      nextBlock,
      collapsed ? caret : lineStart,
      collapsed ? caret : caret,
    );
  };

  const setHeading = (level: number) => {
    const prefix = `${"#".repeat(level)} `;
    blockLines((lines) => lines.map((line) => prefix + line.replace(/^#{1,6}\s+/, "")));
  };

  const togglePrefix = (prefix: string) => {
    blockLines((lines) => {
      const allPrefixed = lines.every((line) => line.startsWith(prefix));
      return lines.map((line) =>
        allPrefixed ? line.slice(prefix.length) : `${prefix}${line}`,
      );
    });
  };

  const insertCodeBlock = () => {
    const { start, end } = selection();
    const selected = value.slice(start, end) || "code";
    const before = start > 0 && value[start - 1] !== "\n" ? "\n" : "";
    const after = end < value.length && value[end] !== "\n" ? "\n" : "";
    const text = `${before}\`\`\`\n${selected}\n\`\`\`${after}`;
    const innerStart = start + before.length + 4;
    replaceRange(start, end, text, innerStart, innerStart + selected.length);
  };

  const insertTable = () => {
    const { start, end } = selection();
    const before = start > 0 && value[start - 1] !== "\n" ? "\n" : "";
    const after = end < value.length && value[end] !== "\n" ? "\n" : "";
    const table = "| 列 1 | 列 2 |\n| --- | --- |\n| 内容 | 内容 |";
    const cellStart = start + before.length + 2;
    replaceRange(start, end, `${before}${table}${after}`, cellStart, cellStart + 3);
  };

  const insertHorizontalRule = () => {
    const { start, end } = selection();
    const before = start > 0 && value[start - 1] !== "\n" ? "\n" : "";
    const after = end < value.length && value[end] !== "\n" ? "\n" : "";
    const text = `${before}---${after}`;
    const caret = start + before.length + 3;
    replaceRange(start, end, text, caret, caret);
  };

  const insertImage = () => {
    const url = imageUrl.trim();
    if (!url) return;
    const alt = imageAlt.trim() || "图片";
    const { start, end } = selection();
    const text = `![${alt}](${url})`;
    const urlStart = start + alt.length + 4;
    replaceRange(start, end, text, urlStart, urlStart + url.length);
    setImageOpen(false);
    setImageUrl("");
    setImageAlt("");
  };

  const insertEmoji = (token: string) => {
    const { start, end } = selection();
    const text = `:${token}: `;
    replaceRange(start, end, text, start + text.length, start + text.length);
    setEmojiOpen(false);
  };

  const emojiList = useMemo(() => {
    if (emojiPackId === ALL_PACKS) return EMOJI_PACKS.flatMap((pack) => pack.emojis);
    return EMOJI_PACKS.find((pack) => pack.id === emojiPackId)?.emojis ?? [];
  }, [emojiPackId]);

  const charCount = value.length;
  const lineCount = value ? value.split("\n").length : 0;

  return (
    <div className="md-editor">
      <div className="md-editor__toolbar" role="toolbar" aria-label="Markdown 工具栏">
        <ToolButton label="H1" title="一级标题" onClick={() => setHeading(1)} />
        <ToolButton label="H2" title="二级标题" onClick={() => setHeading(2)} />
        <span className="md-editor__sep" aria-hidden="true" />
        <ToolButton label="B" title="加粗" onClick={() => wrapInline("**", "粗体")} />
        <ToolButton label="I" title="斜体" onClick={() => wrapInline("*", "斜体")} />
        <ToolButton label="S" title="删除线" onClick={() => wrapInline("~~", "删除线")} />
        <span className="md-editor__sep" aria-hidden="true" />
        <ToolButton label="•" title="无序列表" onClick={() => togglePrefix("- ")} />
        <ToolButton label="1." title="有序列表" onClick={() => togglePrefix("1. ")} />
        <ToolButton label="❝" title="引用" onClick={() => togglePrefix("> ")} />
        <span className="md-editor__sep" aria-hidden="true" />
        <ToolButton label="</>" title="代码块" onClick={insertCodeBlock} />
        <ToolButton label="链接" title="插入链接" onClick={insertLink} />
        <div className="md-editor__image-wrap" ref={imageWrapRef}>
          <ToolButton
            label="图片"
            title="插入图片"
            onClick={() => {
              setEmojiOpen(false);
              setImageOpen((open) => !open);
            }}
          />
          {imageOpen && (
            <form
              className="md-editor__image-panel"
              onSubmit={(event) => {
                event.preventDefault();
                insertImage();
              }}
            >
              <input
                className="xp-input"
                type="url"
                placeholder="图片 URL"
                aria-label="图片 URL"
                value={imageUrl}
                autoFocus
                onChange={(event) => setImageUrl(event.target.value)}
              />
              <input
                className="xp-input"
                placeholder="替代文本"
                aria-label="替代文本"
                value={imageAlt}
                onChange={(event) => setImageAlt(event.target.value)}
              />
              <div className="md-editor__image-actions">
                <button
                  type="submit"
                  className="xp-btn xp-btn--small xp-btn--primary"
                  disabled={!imageUrl.trim()}
                >
                  插入
                </button>
                <button
                  type="button"
                  className="xp-btn xp-btn--small"
                  onClick={() => setImageOpen(false)}
                >
                  取消
                </button>
              </div>
            </form>
          )}
        </div>
        <ToolButton label="表格" title="插入表格" onClick={insertTable} />
        <ToolButton label="—" title="插入分割线" onClick={insertHorizontalRule} />
        <div className="md-editor__emoji-wrap" ref={emojiWrapRef}>
          <ToolButton
            label="表情"
            title="插入表情"
            onClick={() => {
              setImageOpen(false);
              setEmojiOpen((open) => !open);
            }}
          />
          {emojiOpen && (
            <div className="md-editor__emoji-panel" role="dialog" aria-label="插入表情">
              <div className="md-editor__emoji-head">
                <select
                  className="xp-select"
                  value={emojiPackId}
                  aria-label="表情包"
                  onChange={(event) => setEmojiPackId(event.target.value)}
                >
                  <option value={ALL_PACKS}>全部表情</option>
                  {EMOJI_PACKS.map((pack) => (
                    <option key={pack.id} value={pack.id}>
                      {pack.name} ({pack.emojis.length})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="xp-btn xp-btn--small"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => setEmojiOpen(false)}
                >
                  关闭
                </button>
              </div>
              <div className="md-editor__emoji-grid">
                {emojiList.map((emoji, index) => (
                  <button
                    key={`${emoji.token}-${index}`}
                    type="button"
                    className="md-editor__emoji-item"
                    title={`:${emoji.token}:`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => insertEmoji(emoji.token)}
                  >
                    <img
                      src={emoji.url}
                      alt={emoji.name}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="md-editor__panes">
        <div className="md-editor__pane">
          <div className="md-editor__pane-title">Markdown</div>
          <textarea
            ref={areaRef}
            className="md-editor__input"
            value={value}
            placeholder={placeholder}
            spellCheck={false}
            aria-label="Markdown 正文"
            onChange={(event) => onChange(event.target.value)}
          />
        </div>
        <div className="md-editor__pane">
          <div className="md-editor__pane-title">预览</div>
          {value.trim() ? (
            <div
              className="md-body md-editor__preview"
              // renderMarkdown 内部已转义文本，只输出受控标签
              dangerouslySetInnerHTML={{ __html: html }}
            />
          ) : (
            <div className="md-editor__preview md-editor__empty">暂无内容</div>
          )}
        </div>
      </div>
      <div className="md-editor__status">
        <span>{charCount} 字符</span>
        <span>{lineCount} 行</span>
      </div>
    </div>
  );
}
