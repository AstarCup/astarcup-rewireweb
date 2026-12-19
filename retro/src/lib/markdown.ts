/**
 * 精简 Markdown → 安全 HTML 渲染器（资讯正文、比赛手册共用）。
 * 支持：标题、段落、换行、引用、有序/无序列表、代码块、行内代码、链接、图片、
 * GFM 表格、~~删除线~~、自定义表情 `:token:`（映射自 emoji-data）。
 * 所有文本先转义再加标记；链接/图片只放行 http(s)、mailto 与站内相对路径。
 */
import { EMOJI_MAP } from "@/lib/emoji-data";

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** 只放行安全 scheme 与站内相对路径，阻断 javascript:/data: 等注入。 */
function safeUrl(url: string): string {
  const trimmed = url.trim();
  if (/^(https?:|mailto:|\/|\.\/|\.\.\/|#)/i.test(trimmed)) return trimmed;
  return "";
}

function renderInline(raw: string): string {
  // 先摘出行内代码，避免里面的 * / _ 被后续规则改写
  const codes: string[] = [];
  let text = raw.replace(/`([^`\n]+)`/g, (_all, code: string) => {
    codes.push(code);
    return `\uE000${codes.length - 1}\uE001`;
  });

  text = escapeHtml(text);

  // 自定义表情 `:token:` → 表情图片（token 只允许中英文/数字/下划线/连字符）
  text = text.replace(/:([\u4e00-\u9fa5A-Za-z0-9_-]+):/g, (all, token: string) => {
    const url = EMOJI_MAP[token];
    return url
      ? `<img src="${url}" alt=":${token}:" title=":${token}:" class="md-emoji" loading="lazy" />`
      : all;
  });

  // 图片 ![alt](url "title")
  text = text.replace(
    /!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g,
    (all, alt: string, url: string, title?: string) => {
      const safe = safeUrl(url);
      if (!safe) return all;
      const titleAttr = title ? ` title="${title}"` : "";
      return `<img src="${safe}" alt="${alt || "image"}"${titleAttr} loading="lazy" onerror="this.style.display='none'" />`;
    },
  );

  // 链接 [text](url "title")
  text = text.replace(
    /\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g,
    (all, label: string, url: string, title?: string) => {
      const safe = safeUrl(url);
      if (!safe) return all;
      return `<a href="${safe}"${title ? ` title="${title}"` : ""} target="_blank" rel="noopener noreferrer">${label}</a>`;
    },
  );

  // 自动链接
  text = text.replace(
    /(^|[\s(])((?:https?:\/\/)[^\s<)]+)/g,
    (_all, prefix: string, url: string) =>
      `${prefix}<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`,
  );

  text = text.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/__([^_\n]+)__/g, "<strong>$1</strong>");
  text = text.replace(/~~([^~\n]+)~~/g, "<del>$1</del>");
  text = text.replace(/(^|[\s>（(])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  text = text.replace(/\uE000(\d+)\uE001/g, (_all, idx: string) =>
    `<code>${escapeHtml(codes[Number(idx)] ?? "")}</code>`,
  );

  return text;
}

export function renderMarkdown(source: string): string {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const html: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // 代码块
    const fence = /^```(.*)$/.exec(line);
    if (fence) {
      const buf: string[] = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        buf.push(lines[i]);
        i += 1;
      }
      i += 1; // 跳过结束 fence
      html.push(`<pre class="md-pre"><code>${escapeHtml(buf.join("\n"))}</code></pre>`);
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      html.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
      i += 1;
      continue;
    }

    if (/^\s*([-*_])\s*(\1\s*){2,}$/.test(line)) {
      html.push("<hr />");
      i += 1;
      continue;
    }

    // 引用块
    if (/^\s*>\s?/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        buf.push(lines[i].replace(/^\s*>\s?/, ""));
        i += 1;
      }
      html.push(`<blockquote>${buf.map((l) => `<p>${renderInline(l)}</p>`).join("")}</blockquote>`);
      continue;
    }

    // GFM 表格：连续 | 行；第二行是 |---|---| 分隔行时去掉
    if (/^\s*\|/.test(line)) {
      const rows: string[][] = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        rows.push(
          lines[i]
            .trim()
            .replace(/^\|/, "")
            .replace(/\|$/, "")
            .split("|")
            .map((c) => c.trim()),
        );
        i += 1;
      }
      if (rows.length === 0) continue;
      const isSep = (r: string[]) => r.length > 0 && r.every((c) => /^:?-{1,}:?$/.test(c));
      if (rows.length > 1 && isSep(rows[1])) rows.splice(1, 1);
      const [head, ...body] = rows;
      html.push(
        `<div class="table-scroll"><table><thead><tr>${head
          .map((c) => `<th>${renderInline(c)}</th>`)
          .join("")}</tr></thead><tbody>${body
          .map((r) => `<tr>${r.map((c) => `<td>${renderInline(c)}</td>`).join("")}</tr>`)
          .join("")}</tbody></table></div>`,
      );
      continue;
    }

    // 无序 / 有序列表
    const ul = /^\s*[-*+]\s+/.test(line);
    const ol = /^\s*\d+\.\s+/.test(line);
    if (ul || ol) {
      const re = ul ? /^\s*[-*+]\s+/ : /^\s*\d+\.\s+/;
      const items: string[] = [];
      while (i < lines.length && re.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(re, ""))}</li>`);
        i += 1;
      }
      html.push(ul ? `<ul>${items.join("")}</ul>` : `<ol>${items.join("")}</ol>`);
      continue;
    }

    if (/^\s*$/.test(line)) {
      i += 1;
      continue;
    }

    // 段落：连续普通行合并，保留软换行
    const para: string[] = [];
    while (
      i < lines.length &&
      !/^\s*$/.test(lines[i]) &&
      !/^(```|#{1,6}\s|\s*>|\s*\|)/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !/^\s*([-*_])\s*(\1\s*){2,}$/.test(lines[i])
    ) {
      para.push(renderInline(lines[i]));
      i += 1;
    }
    if (para.length > 0) html.push(`<p>${para.join("<br />")}</p>`);
  }

  return html.join("\n");
}
