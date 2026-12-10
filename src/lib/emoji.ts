/** 表情短码统一为 `:name:` 形式（EmojiPicker / BoardStickers / MarkdownEditor / markdown 共用） */
export function emojiToken(name: string): string {
  const trimmed = name.replace(/^:+|:+$/g, "").trim();
  return trimmed ? `:${trimmed}:` : "";
}
