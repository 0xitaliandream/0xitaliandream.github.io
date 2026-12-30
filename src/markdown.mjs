// Zero-dependency Markdown renderer: covers what a personal blog needs.
// Everything is escaped; raw HTML in posts is not allowed.

const escapeHtml = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function safeUrl(raw) {
  const url = raw.trim();
  if (/^(javascript|data|vbscript):/i.test(url)) return '#';
  return url;
}

function inline(text) {
  const tokens = [];
  const stash = (html) => {
    tokens.push(html);
    return `\u0000${tokens.length - 1}\u0000`;
  };

  // Code spans first, so their content is never touched by other rules.
  let s = text.replace(/`([^`\n]+)`/g, (_, code) => stash(`<code>${escapeHtml(code)}</code>`));
  s = escapeHtml(s);

  // Images before links.
  s = s.replace(
    /!\[([^\]]*)\]\(([^)\s]+)\)/g,
    (_, alt, url) => `<img src="${safeUrl(url)}" alt="${alt}" loading="lazy">`
  );

  // Links.
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
    const href = safeUrl(url);
    const external = /^https?:\/\//i.test(href);
    return `<a href="${href}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a>`;
  });

  // Autolinks: <https://example.com>
  s = s.replace(
    /&lt;(https?:\/\/[^\s&]+)&gt;/g,
    (_, url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`
  );

  // Emphasis.
  s = s.replace(/\*\*(?=\S)(.+?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|\W)__(?=\S)(.+?)__(?=\W|$)/g, '$1<strong>$2</strong>');
  s = s.replace(/(^|[^\w*])\*(?=\S)([^*]+?)\*(?![\w*])/g, '$1<em>$2</em>');
  s = s.replace(/(^|[^\w])_(?=\S)([^_]+?)_(?!\w)/g, '$1<em>$2</em>');
  s = s.replace(/~~(?=\S)(.+?)~~/g, '<del>$1</del>');

  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => tokens[Number(i)]);
}

const isBlank = (l) => /^\s*$/.test(l);
const isFence = (l) => /^```/.test(l);
const isHeading = (l) => /^#{1,6}\s+/.test(l);
const isHr = (l) => /^\s*(?:(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,})$/.test(l);
const isQuote = (l) => /^\s*>\s?/.test(l);
const isUl = (l) => /^\s*[-*+]\s+/.test(l);
const isOl = (l) => /^\s*\d+[.)]\s+/.test(l);
const isBlockStart = (l) =>
  isBlank(l) || isFence(l) || isHeading(l) || isHr(l) || isQuote(l) || isUl(l) || isOl(l);

function renderBlocks(lines) {
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (isBlank(line)) {
      i++;
      continue;
    }

    if (isFence(line)) {
      const lang = line.replace(/^```/, '').trim();
      const buf = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        buf.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      const attr = lang ? ` data-lang="${escapeHtml(lang)}"` : '';
      out.push(`<pre${attr}><code>${escapeHtml(buf.join('\n'))}</code></pre>`);
      continue;
    }

    if (isHr(line)) {
      out.push('<hr>');
      i++;
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (heading) {
      // Posts already have an <h1> (the title), so "#" renders as h2.
      const level = Math.max(2, heading[1].length);
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      i++;
      continue;
    }

    if (isQuote(line)) {
      const buf = [];
      while (i < lines.length && isQuote(lines[i])) {
        buf.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      out.push(`<blockquote>\n${renderBlocks(buf)}\n</blockquote>`);
      continue;
    }

    if (isUl(line)) {
      const items = [];
      while (i < lines.length && isUl(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*+]\s+/, ''));
        i++;
      }
      out.push(`<ul>\n${items.map((it) => `  <li>${inline(it)}</li>`).join('\n')}\n</ul>`);
      continue;
    }

    if (isOl(line)) {
      const items = [];
      while (i < lines.length && isOl(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ''));
        i++;
      }
      out.push(`<ol>\n${items.map((it) => `  <li>${inline(it)}</li>`).join('\n')}\n</ol>`);
      continue;
    }

    const buf = [];
    while (i < lines.length && !isBlockStart(lines[i])) {
      buf.push(lines[i].trim());
      i++;
    }
    out.push(`<p>${inline(buf.join('\n'))}</p>`);
  }

  return out.join('\n');
}

export function renderMarkdown(md) {
  const lines = String(md).replace(/\r\n?/g, '\n').split('\n');
  return renderBlocks(lines);
}

export { escapeHtml };
