function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderInline(text) {
  const escaped = escapeHtml(text);
  return escaped.replace(/`([^`]+)`/g, "<code>$1</code>");
}

export function markdownToHtml(markdown) {
  const lines = markdown.replaceAll("\r\n", "\n").split("\n");
  const html = [];
  let paragraph = [];
  let listItems = [];

  function flushParagraph() {
    if (paragraph.length === 0) {
      return;
    }

    html.push(`<p>${renderInline(paragraph.join(" "))}</p>`);
    paragraph = [];
  }

  function flushList() {
    if (listItems.length === 0) {
      return;
    }

    const items = listItems.map((item) => `<li>${renderInline(item)}</li>`).join("");
    html.push(`<ul>${items}</ul>`);
    listItems = [];
  }

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed === "") {
      flushParagraph();
      flushList();
      continue;
    }

    if (trimmed.startsWith("#")) {
      flushParagraph();
      flushList();
      const match = trimmed.match(/^(#+)\s+(.*)$/);
      if (!match) {
        paragraph.push(trimmed);
        continue;
      }

      const level = Math.min(match[1].length, 6);
      html.push(`<h${level}>${renderInline(match[2])}</h${level}>`);
      continue;
    }

    if (trimmed.startsWith("- ")) {
      flushParagraph();
      listItems.push(trimmed.slice(2));
      continue;
    }

    flushList();
    paragraph.push(trimmed);
  }

  flushParagraph();
  flushList();
  return html.join("\n");
}

export function renderHtmlDocument({ title, body, canonicalUrl = "" }) {
  const canonicalTag = canonicalUrl ? `<link rel="canonical" href="${escapeHtml(canonicalUrl)}">` : "";

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(title)}</title>
    ${canonicalTag}
    <style>
      :root {
        color-scheme: light;
        --bg: #f4f0e8;
        --surface: rgba(255, 252, 245, 0.92);
        --text: #1a1a16;
        --muted: #5c564f;
        --border: rgba(26, 26, 22, 0.12);
        --accent: #b2502f;
        --accent-soft: rgba(178, 80, 47, 0.12);
      }

      * {
        box-sizing: border-box;
      }

      body {
        margin: 0;
        min-height: 100vh;
        font-family: Georgia, "Times New Roman", serif;
        color: var(--text);
        background:
          radial-gradient(circle at top, rgba(178, 80, 47, 0.18), transparent 28rem),
          linear-gradient(180deg, #efe4d3 0%, var(--bg) 100%);
      }

      main {
        width: min(54rem, calc(100vw - 2rem));
        margin: 3rem auto;
        padding: 2.5rem;
        border: 1px solid var(--border);
        border-radius: 1.5rem;
        background: var(--surface);
        box-shadow: 0 2rem 4rem rgba(26, 26, 22, 0.08);
      }

      h1, h2, h3 {
        font-family: "Palatino Linotype", Palatino, serif;
        line-height: 1.1;
        margin: 0 0 1rem;
      }

      h1 {
        font-size: clamp(2rem, 4vw, 3rem);
      }

      h2 {
        margin-top: 2rem;
        font-size: 1.5rem;
      }

      p, li {
        font-size: 1rem;
        line-height: 1.7;
        color: var(--text);
      }

      ul {
        padding-left: 1.2rem;
      }

      code {
        padding: 0.1rem 0.35rem;
        border-radius: 0.35rem;
        background: var(--accent-soft);
        color: var(--accent);
        font-size: 0.92em;
      }

      .eyebrow {
        display: inline-block;
        margin-bottom: 1rem;
        padding: 0.3rem 0.65rem;
        border-radius: 999px;
        border: 1px solid var(--border);
        color: var(--muted);
        letter-spacing: 0.04em;
        text-transform: uppercase;
        font-size: 0.72rem;
      }

      .meta {
        margin-top: 2rem;
        color: var(--muted);
        font-size: 0.95rem;
      }
    </style>
  </head>
  <body>
    <main>
      ${body}
    </main>
  </body>
</html>`;
}
